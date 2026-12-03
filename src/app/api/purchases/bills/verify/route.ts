import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { sql } from "@/lib/db";
import { verifyPaystackTransaction } from "@/lib/paystack";
import { paymentMatchesTransaction } from "@/lib/payment-integrity";
import { fulfillBillCheckout, refreshBillCheckout } from "@/lib/bill-checkout";

export async function GET(request: NextRequest) {
  const user = await requireAuth();
  if (!user) return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
  const reference = request.nextUrl.searchParams.get("reference");
  if (!reference) return NextResponse.json({ success: false, error: "Reference required" }, { status: 400 });
  try {
    const rows = await sql`SELECT amount, status, metadata FROM transactions WHERE reference = ${reference} AND user_id = ${user.id} AND type = 'bill_payment' LIMIT 1`;
    if (!rows.length) return NextResponse.json({ success: false, error: "Order not found" }, { status: 404 });
    if (rows[0].status === "pending") {
      const verified = await verifyPaystackTransaction(reference);
      if (!verified.success || verified.data?.status !== "success") return NextResponse.json({ success: true, data: { status: "pending", reference } });
      if (!paymentMatchesTransaction(rows[0], verified.data)) return NextResponse.json({ success: false, error: "Payment amount or currency mismatch" }, { status: 400 });
      await sql`UPDATE transactions SET metadata = metadata || '{"payment_verified":true}'::jsonb WHERE reference = ${reference}`;
      await fulfillBillCheckout(reference);
    }
    if (rows[0].status === "processing") await refreshBillCheckout(reference);
    const updated = await sql`SELECT status, metadata FROM transactions WHERE reference = ${reference}`;
    const tx = updated[0];
    return NextResponse.json({ success: tx.status !== "refunded", data: { status: tx.status === "completed" ? "success" : tx.status === "processing" ? "pending" : tx.status, receipt: tx.metadata?.receipt, reference }, error: tx.status === "refunded" ? "Provider failed; your wallet has been refunded." : undefined });
  } catch { return NextResponse.json({ success: false, error: "Could not verify this order. Please retry." }, { status: 503 }); }
}
