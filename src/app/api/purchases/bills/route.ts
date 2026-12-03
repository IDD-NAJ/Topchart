import { NextRequest, NextResponse } from "next/server"
import { randomUUID, createHash } from "node:crypto";
import { z } from "zod";
import { requireAuth } from "@/lib/auth";
import { sql, withTransaction } from "@/lib/db";
import { billService } from "@/lib/bills/service";
import { fulfillBillCheckout } from "@/lib/bill-checkout";
import { initializePaystackTransaction } from "@/lib/paystack";
import { withRateLimit } from "@/lib/rate-limit";

const schema = z.object({ providerId: z.string().min(1).max(100), accountNumber: z.string().min(3).max(100), amount: z.number().positive().max(50000), paymentMethod: z.enum(["wallet", "paystack"]), variationCode: z.string().optional(), idempotencyKey: z.string().uuid() });
async function purchase(request: NextRequest) {
  const user = await requireAuth();
  if (!user) return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
  try {
    const parsed = schema.safeParse(await request.json());
    if (!parsed.success) return NextResponse.json({ success: false, error: "Enter valid payment details and try again." }, { status: 400 });
    const input = parsed.data;
    const services = await billService.getServices();
    const service = services.find(item => item.id === input.providerId);
    if (!service) return NextResponse.json({ success: false, error: "This bill provider is currently unavailable." }, { status: 503 });
    if (input.amount < service.minAmount || input.amount > service.maxAmount || Math.abs(Math.round(input.amount * 100) - input.amount * 100) > 0.000001) return NextResponse.json({ success: false, error: `Amount must be between ${service.minAmount} and ${service.maxAmount}, with at most two decimal places.` }, { status: 400 });
    if (service.variations?.length && !service.variations.some(variation => variation.code === input.variationCode && variation.amount === input.amount)) return NextResponse.json({ success: false, error: "Choose a valid service plan." }, { status: 400 });
    const reference = `BILL-${createHash("sha256").update(`${user.id}:${input.idempotencyKey}`).digest("hex").slice(0, 32)}`;
    const chargeAmount = Math.round(input.amount * 1.04 * 100) / 100;
    await withTransaction(async query => {
      await query("SELECT pg_advisory_xact_lock(hashtext($1))", [reference]);
      const existing = await query("SELECT id FROM transactions WHERE reference = $1", [reference]);
      if (existing.length) return;
      if (input.paymentMethod === "wallet") {
        const debited = await query("UPDATE users SET wallet_balance = wallet_balance - $1 WHERE id = $2 AND wallet_balance >= $1 RETURNING id", [input.amount, user.id]);
        if (!debited.length) throw new Error("INSUFFICIENT_FUNDS");
      }
      await query("INSERT INTO transactions (id, user_id, type, amount, status, reference, description, payment_method, currency, metadata, created_at, updated_at) VALUES ($1,$2,'bill_payment',$3,'pending',$4,$5,$6,'GHS',$7::jsonb,NOW(),NOW())", [randomUUID(), user.id, input.amount, reference, `Bill payment: ${service.name}`, input.paymentMethod, JSON.stringify({ payment_type: "bill_payment", service_id: service.id, account_number: input.accountNumber, phone_number: user.phone, variation_code: input.variationCode, payment_verified: input.paymentMethod === "wallet", charge_amount: input.paymentMethod === "paystack" ? chargeAmount : input.amount })]);
    });
    const transactions = await sql`SELECT amount, status, payment_method, metadata FROM transactions WHERE reference = ${reference} AND user_id = ${user.id}`;
    const current = transactions[0];
    if (Number(current.amount) !== input.amount || current.metadata.service_id !== input.providerId || current.metadata.account_number !== input.accountNumber) return NextResponse.json({ success: false, error: "Payment details changed. Start a new checkout." }, { status: 409 });
    if (current.payment_method !== input.paymentMethod) return NextResponse.json({ success: false, error: "This request was already submitted with another payment method." }, { status: 409 });
    if (input.paymentMethod === "paystack" && current.status === "pending") {
      if (current.metadata?.authorization_url) return NextResponse.json({ success: true, authorizationUrl: current.metadata.authorization_url, reference });
      const base = process.env.NEXT_PUBLIC_APP_URL || "https://topchart.store";
      const result = await initializePaystackTransaction(user.email, Math.round(chargeAmount * 100), reference, { user_id: user.id, payment_type: "bill_payment" }, `${base}/dashboard/bills/callback?reference=${reference}`);
      if (!result.success || !result.data) return NextResponse.json({ success: false, error: "Could not start payment. Please retry." }, { status: 502 });
      await sql`UPDATE transactions SET metadata = metadata || ${JSON.stringify({ authorization_url: result.data.authorization_url })}::jsonb WHERE reference = ${reference}`;
      return NextResponse.json({ success: true, authorizationUrl: result.data.authorization_url, reference });
    }
    if (input.paymentMethod === "wallet") await fulfillBillCheckout(reference);
    const updated = await sql`SELECT status, metadata FROM transactions WHERE reference = ${reference}`;
    const status = updated[0]?.status;
    return NextResponse.json({ success: status !== "refunded", data: { orderId: reference, reference, amount: input.amount, status }, error: status === "refunded" ? "The provider could not complete your payment. Your wallet has been refunded." : undefined });
  } catch (error) {
    return NextResponse.json({ success: false, error: error instanceof Error && error.message === "INSUFFICIENT_FUNDS" ? "Insufficient wallet balance." : "Could not complete the request. Check transaction history before retrying." }, { status: 503 });
  }
}
export const POST = withRateLimit({ type: "payment" })(purchase);
