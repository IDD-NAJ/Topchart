import { paymentMatchesTransaction } from "@/lib/payment-integrity";
export const dynamic = "force-dynamic";

import { sql } from "@/lib/db";
import { verifyPaystackTransaction } from "@/lib/paystack";
import { checkAndCreditReferrer } from "@/lib/referral-utils";
import { finalizeResellerApplicationPayment } from "@/lib/reseller-payment";
import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const reference = searchParams.get("reference");

    if (!reference) {
      return NextResponse.json(
        { success: false, error: "Reference is required" },
        { status: 400 }
      );
    }

    // Get the session token from cookies
    const cookieStore = await cookies();
    const sessionToken = cookieStore.get("session_token")?.value;

    if (!sessionToken) {
      return NextResponse.json(
        { success: false, error: "Unauthorized - Please log in" },
        { status: 401 }
      );
    }

    // Verify the session
    const sessions = await sql`
      SELECT s.user_id
      FROM auth_sessions s
      WHERE s.token = ${sessionToken}
        AND s.expires_at > NOW()
    `;

    if (sessions.length === 0) {
      return NextResponse.json(
        { success: false, error: "Session expired" },
        { status: 401 }
      );
    }

    const userId = sessions[0].user_id;

    // Check if transaction exists and belongs to user
    const existingTx = await sql`
      SELECT id, status, amount, user_id, type, metadata
      FROM transactions
      WHERE reference = ${reference}
    `;

    if (existingTx.length === 0) {
      return NextResponse.json(
        { success: false, error: "Transaction not found" },
        { status: 404 }
      );
    }

    const transaction = existingTx[0];

    // Verify ownership
    if (transaction.user_id !== userId) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 403 }
      );
    }

    const txMetadata = (transaction.metadata || {}) as Record<string, unknown>;
    const txType = String(txMetadata.payment_type || transaction.type || "").toLowerCase();
    const isResellerPayment = txType === "reseller_application";

    if (isResellerPayment) {
      let paystackData: Awaited<ReturnType<typeof verifyPaystackTransaction>>["data"] | undefined;
      if (transaction.status !== "success") {
        const verifyResult = await verifyPaystackTransaction(reference);
        if (!verifyResult.success || verifyResult.data?.status !== "success") {
          return NextResponse.json(
            { success: false, error: verifyResult.error || "Reseller payment is not successful" },
            { status: 400 }
          );
        }
        paystackData = verifyResult.data;
      }

      const finalized = await finalizeResellerApplicationPayment({
        reference,
        transactionId: String(transaction.id),
        applicationId:
          typeof txMetadata.application_id === "string"
            ? txMetadata.application_id
            : undefined,
        paystackData,
        actor: "user",
        reason: "generic_verify_route_reseller_reconcile",
      });
      if (!finalized.ok) {
        return NextResponse.json(
          { success: false, error: finalized.message },
          { status: 400 }
        );
      }
      return NextResponse.json({
        success: true,
        data: {
          status: "success",
          amount: Number(transaction.amount),
          reference,
          message: finalized.message,
          resellerApproved: true,
        },
      });
    }

    if (transaction.status === "success" || transaction.status === "completed") {
      return NextResponse.json({
        success: true,
        data: {
          status: "success",
          amount: Number(transaction.amount),
          reference,
          message: "Payment already verified",
        },
      });
    }

    // Verify with Paystack
    const verifyResult = await verifyPaystackTransaction(reference);

    if (!verifyResult.success) {
      return NextResponse.json(
        { success: false, error: verifyResult.error },
        { status: 400 }
      );
    }

    const paystackData = verifyResult.data!;
    const paystackStatus = paystackData.status;

    if (paystackStatus === "success") {
      if (!paymentMatchesTransaction(transaction, paystackData)) return NextResponse.json({ success: false, error: "Payment amount or currency does not match" }, { status: 400 });
      const paidAmount = paystackData.amount / 100;
      
      // Update transaction and credit wallet in a single operation
      // Note: We use user_id instead of userId, and wallet_balance directly in users table
      await sql`
        WITH updated_tx AS (
          UPDATE transactions
          SET status = 'success',
              metadata = COALESCE(metadata, '{}'::jsonb) || ${JSON.stringify({
                verified_at: new Date().toISOString(),
                paystack_id: paystackData.id,
                paid_at: paystackData.paid_at,
                channel: paystackData.channel,
                gateway_response: paystackData.gateway_response,
                customer_email: paystackData.customer.email,
              })}::jsonb,
              payment_channel = ${paystackData.channel},
              card_type = ${paystackData.authorization?.card_type},
              card_last4 = ${paystackData.authorization?.last4},
              bank_name = ${paystackData.authorization?.bank},
              paid_at = ${paystackData.paid_at ? new Date(paystackData.paid_at).toISOString() : null},
              ip_address = ${paystackData.ip_address},
              updated_at = NOW()
            WHERE reference = ${reference}
              AND status != 'success'
            RETURNING user_id, amount
        )
        UPDATE users
        SET wallet_balance = COALESCE(wallet_balance, 0) + (SELECT amount FROM updated_tx),
            total_deposits = COALESCE(total_deposits, 0) + (SELECT amount FROM updated_tx)
        WHERE id::text = (SELECT user_id FROM updated_tx)
          AND EXISTS (SELECT 1 FROM updated_tx)
      `;

      // Get updated balance
      const userResult = await sql`
        SELECT wallet_balance FROM users WHERE id = ${userId}
      `;

      // Check if this deposit qualifies the referrer for a reward
      await checkAndCreditReferrer(userId, paidAmount);

      return NextResponse.json({
        success: true,
        data: {
          status: "success",
          amount: paidAmount,
          reference,
          message: "Payment verified and wallet credited",
          newBalance: Number(userResult[0]?.wallet_balance || 0),
        },
      });
    } else if (paystackStatus === "failed" || paystackStatus === "abandoned") {
      // Update transaction status
      await sql`
        UPDATE transactions
        SET status = 'failed',
            metadata = COALESCE(metadata, '{}'::jsonb) || ${JSON.stringify({
              verified_at: new Date().toISOString(),
              paystack_status: paystackStatus,
              gateway_response: paystackData.gateway_response,
            })}::jsonb
        WHERE reference = ${reference}
      `;

      return NextResponse.json({
        success: false,
        data: {
          status: paystackStatus,
          reference,
          message: paystackData.gateway_response || "Payment was not successful",
        },
      });
    } else {
      // Payment is still pending
      return NextResponse.json({
        success: true,
        data: {
          status: "pending",
          reference,
          message: "Payment is still being processed",
        },
      });
    }
  } catch (error) {
    console.error("Payment verification error:", error);
    return NextResponse.json(
      { success: false, error: "Failed to verify payment" },
      { status: 500 }
    );
  }
}
