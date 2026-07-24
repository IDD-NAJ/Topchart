import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";
import { sql } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const admin = await requireAdmin();
    if (!admin.ok) {
      return NextResponse.json({ success: false, error: admin.error }, { status: admin.status });
    }

    const { id } = await params;
    const { refundReason } = await request.json();

    // Fetch transaction
    const txResult = await sql`
      SELECT id, user_id, amount, currency, status, metadata
      FROM transactions
      WHERE id = ${id}
    `;

    if (!Array.isArray(txResult) || txResult.length === 0) {
      return NextResponse.json({ success: false, error: "Transaction not found" }, { status: 404 });
    }

    const tx = txResult[0];

    // Check if already refunded
    if (tx.status === "refunded") {
      return NextResponse.json({ success: false, error: "Transaction already refunded" }, { status: 400 });
    }

    // Update transaction status to refunded
    const timestamp = new Date().toISOString();
    const refundNotes = {
      refunded_at: timestamp,
      refunded_by: admin.userId || "unknown",
      refunded_by_email: admin.email || "unknown",
      reason: refundReason || "Admin refund",
    };

    const oldNotes = tx.metadata?.admin_notes || [];
    const newNotes = Array.isArray(oldNotes) ? [...oldNotes, refundNotes] : [refundNotes];

    await sql`
      UPDATE transactions
      SET
        status = 'refunded',
        metadata = metadata || '{}'::jsonb || ${JSON.stringify({ admin_notes: newNotes })}::jsonb
      WHERE id = ${id}
    `;

    // Add refund amount to user wallet
    if (tx.user_id) {
      await sql`
        UPDATE users
        SET wallet_balance = COALESCE(wallet_balance, 0) + ${tx.amount}
        WHERE id = ${tx.user_id}
      `;

      // Create a wallet transaction record for the refund
      await sql`
        INSERT INTO transactions (user_id, type, amount, status, reference, source, currency, metadata)
        VALUES (${tx.user_id}, 'refund', ${tx.amount}, 'completed', ${'refund-' + id}, 'Admin refund', ${tx.currency}, ${JSON.stringify({ original_transaction_id: id, reason: refundReason })}::jsonb)
      `;
    }

    return NextResponse.json(
      { success: true, message: "Transaction refunded and amount added to user wallet", amount: tx.amount },
      { status: 200 }
    );
  } catch (error: any) {
    console.error("Refund transaction error:", error);
    return NextResponse.json({ success: false, error: error?.message || "Internal server error" }, { status: 500 });
  }
}
