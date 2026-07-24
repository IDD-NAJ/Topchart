export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { sql } from "@/lib/db";
import { verifyPaystackTransaction } from "@/lib/paystack";

/**
 * Sweep endpoint: verifies ALL of the logged-in user's pending deposit
 * transactions against Paystack. Fixes cases where a payment was confirmed
 * by Paystack but the local transaction still shows "pending" (e.g. the
 * user closed the tab before client-side verification completed).
 */
export async function POST() {
  try {
    const cookieStore = await cookies();
    const sessionToken = cookieStore.get("session_token")?.value;

    if (!sessionToken) {
      return NextResponse.json(
        { success: false, error: "Unauthorized - Please log in" },
        { status: 401 }
      );
    }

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

    // Pending deposits from the last 48 hours (older ones are stale)
    const pendingTxs = await sql`
      SELECT id, reference, amount, type, metadata
      FROM transactions
      WHERE user_id = ${userId}
        AND status = 'pending'
        AND reference IS NOT NULL
        AND created_at > NOW() - INTERVAL '48 hours'
      ORDER BY created_at DESC
      LIMIT 20
    `;

    if (pendingTxs.length === 0) {
      return NextResponse.json({
        success: true,
        data: { checked: 0, updated: 0, results: [] },
      });
    }

    let updated = 0;
    const results: Array<{ reference: string; status: string }> = [];

    for (const tx of pendingTxs) {
      try {
        const verifyResult = await verifyPaystackTransaction(tx.reference);
        if (!verifyResult.success || !verifyResult.data) {
          results.push({ reference: tx.reference, status: "unverifiable" });
          continue;
        }

        const paystackData = verifyResult.data;

        if (paystackData.status === "success") {
          const txMetadata = (tx.metadata || {}) as Record<string, unknown>;
          const txType = String(txMetadata.payment_type || tx.type || "").toLowerCase();

          if (txType === "deposit") {
            // Credit wallet atomically, guarding against double-credit
            await sql`
              WITH updated_tx AS (
                UPDATE transactions
                SET status = 'success',
                    metadata = COALESCE(metadata, '{}'::jsonb) || ${JSON.stringify({
                      swept_at: new Date().toISOString(),
                      paystack_id: paystackData.id,
                      paid_at: paystackData.paid_at,
                      channel: paystackData.channel,
                      gateway_response: paystackData.gateway_response,
                    })}::jsonb,
                    payment_channel = ${paystackData.channel},
                    paid_at = ${paystackData.paid_at ? new Date(paystackData.paid_at).toISOString() : null},
                    updated_at = NOW()
                WHERE reference = ${tx.reference}
                  AND status = 'pending'
                RETURNING user_id, amount
              )
              UPDATE users
              SET wallet_balance = COALESCE(wallet_balance, 0) + (SELECT amount FROM updated_tx),
                  total_deposits = COALESCE(total_deposits, 0) + (SELECT amount FROM updated_tx)
              WHERE id::text = (SELECT user_id FROM updated_tx)
                AND EXISTS (SELECT 1 FROM updated_tx)
            `;
          } else {
            // Non-deposit purchases: mark success but do not credit wallet
            await sql`
              UPDATE transactions
              SET status = 'success',
                  metadata = COALESCE(metadata, '{}'::jsonb) || ${JSON.stringify({
                    swept_at: new Date().toISOString(),
                    paystack_id: paystackData.id,
                    paid_at: paystackData.paid_at,
                    channel: paystackData.channel,
                    gateway_response: paystackData.gateway_response,
                  })}::jsonb,
                  updated_at = NOW()
              WHERE reference = ${tx.reference}
                AND status = 'pending'
            `;
          }
          updated++;
          results.push({ reference: tx.reference, status: "success" });
        } else if (paystackData.status === "failed" || paystackData.status === "abandoned") {
          await sql`
            UPDATE transactions
            SET status = 'failed',
                metadata = COALESCE(metadata, '{}'::jsonb) || ${JSON.stringify({
                  swept_at: new Date().toISOString(),
                  paystack_status: paystackData.status,
                  gateway_response: paystackData.gateway_response,
                })}::jsonb,
                updated_at = NOW()
            WHERE reference = ${tx.reference}
              AND status = 'pending'
          `;
          updated++;
          results.push({ reference: tx.reference, status: "failed" });
        } else {
          results.push({ reference: tx.reference, status: "pending" });
        }
      } catch {
        results.push({ reference: tx.reference, status: "error" });
      }
    }

    return NextResponse.json({
      success: true,
      data: { checked: pendingTxs.length, updated, results },
    });
  } catch (error) {
    console.error("Pending payment sweep error:", error);
    return NextResponse.json(
      { success: false, error: "Failed to verify pending payments" },
      { status: 500 }
    );
  }
}
