export const dynamic = "force-dynamic";

import { sql } from "@/lib/db";
import { verifyPaystackTransaction } from "@/lib/paystack";
import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  try {
    const auth = request.headers.get("authorization") || "";
    const secret = process.env.CRON_SECRET || "";
    if (!secret || auth !== `Bearer ${secret}`) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    const pending = await sql`
      SELECT id, reference, type, status, metadata, user_id
      FROM transactions
      WHERE status = 'pending'
      ORDER BY updated_at DESC
      LIMIT 200
    `;

    let fixed = 0;

    for (const row of pending as Array<{ id: string; reference: string; type: string; status: string; metadata: any; user_id?: string }>) {
      const type = String(row.type || (row.metadata?.payment_type || "")).toLowerCase();

      if (type === 'giftcard' || type === 'bill_payment') {
        const verify = await verifyPaystackTransaction(row.reference);
        if (verify.success && verify.data?.status === 'success') {
          await sql`UPDATE transactions SET metadata = COALESCE(metadata, '{}'::jsonb) || '{"reconciliation_required":true}'::jsonb WHERE id = ${row.id}`;
          fixed += 1;
        }
      }
    }

    return NextResponse.json({ success: true, fixed, scanned: pending.length });
  } catch (error) {
    console.error("Admin reconcile error:", error);
    return NextResponse.json({ success: false, error: "Failed to reconcile" }, { status: 500 });
  }
}
