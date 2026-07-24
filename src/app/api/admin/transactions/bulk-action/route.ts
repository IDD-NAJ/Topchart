import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";
import { sql } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function POST(request: NextRequest) {
  try {
    const admin = await requireAdmin();
    if (!admin.ok) {
      return NextResponse.json({ success: false, error: admin.error }, { status: admin.status });
    }

    const { action, transactionIds, status, reason } = await request.json();

    if (!action || !Array.isArray(transactionIds) || transactionIds.length === 0) {
      return NextResponse.json({ success: false, error: "Invalid request parameters" }, { status: 400 });
    }

    const timestamp = new Date().toISOString();
    let processed = 0;
    let failed = 0;

    if (action === "update-status") {
      if (!status) {
        return NextResponse.json({ success: false, error: "Status is required for update-status action" }, { status: 400 });
      }

      const adminNotes = {
        edited_at: timestamp,
        edited_by: admin.user?.id || "unknown",
        edited_by_email: admin.user?.email || "unknown",
        bulk_action: "status-update",
        new_status: status,
      };

      for (const txId of transactionIds) {
        try {
          const current = await sql`
            SELECT metadata FROM transactions WHERE id = ${txId}
          `;

          if (Array.isArray(current) && current.length > 0) {
            const oldNotes = current[0].metadata?.admin_notes || [];
            const newNotes = Array.isArray(oldNotes) ? [...oldNotes, adminNotes] : [adminNotes];

            await sql`
              UPDATE transactions
              SET status = ${status}, metadata = metadata || '{}'::jsonb || ${JSON.stringify({ admin_notes: newNotes })}::jsonb
              WHERE id = ${txId}
            `;
            processed++;
          }
        } catch {
          failed++;
        }
      }
    } else if (action === "refund") {
      for (const txId of transactionIds) {
        try {
          const txResult = await sql`
            SELECT id, user_id, amount, currency, status, metadata FROM transactions WHERE id = ${txId}
          `;

          if (!Array.isArray(txResult) || txResult.length === 0) {
            failed++;
            continue;
          }

          const tx = txResult[0];
          if (tx.status === "refunded") {
            failed++;
            continue;
          }

          const refundNotes = {
            refunded_at: timestamp,
            refunded_by: admin.user?.id || "unknown",
            refunded_by_email: admin.user?.email || "unknown",
            bulk_refund: true,
            reason: reason || "Bulk admin refund",
          };

          const oldNotes = tx.metadata?.admin_notes || [];
          const newNotes = Array.isArray(oldNotes) ? [...oldNotes, refundNotes] : [refundNotes];

          await sql`
            UPDATE transactions
            SET status = 'refunded', metadata = metadata || '{}'::jsonb || ${JSON.stringify({ admin_notes: newNotes })}::jsonb
            WHERE id = ${txId}
          `;

          // Add refund to user wallet
          if (tx.user_id) {
            await sql`
              UPDATE users SET wallet_balance = COALESCE(wallet_balance, 0) + ${tx.amount}
              WHERE id = ${tx.user_id}
            `;

            await sql`
              INSERT INTO transactions (user_id, type, amount, status, reference, source, currency, metadata)
              VALUES (${tx.user_id}, 'refund', ${tx.amount}, 'completed', ${'bulk-refund-' + txId}, 'Bulk admin refund', ${tx.currency}, ${JSON.stringify({ original_transaction_id: txId })}::jsonb)
            `;
          }
          processed++;
        } catch {
          failed++;
        }
      }
    } else {
      return NextResponse.json({ success: false, error: "Unknown action" }, { status: 400 });
    }

    return NextResponse.json(
      { success: true, message: "Bulk action completed", processed, failed, total: transactionIds.length },
      { status: 200 }
    );
  } catch (error: any) {
    console.error("Bulk transaction action error:", error);
    return NextResponse.json({ success: false, error: error?.message || "Internal server error" }, { status: 500 });
  }
}
