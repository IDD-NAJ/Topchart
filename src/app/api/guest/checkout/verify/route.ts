import { NextRequest, NextResponse } from "next/server";
import { verifyPaystackTransaction } from "@/lib/paystack";
import { processGuestOrderPayment } from "@/lib/guest-fulfillment";
import { withRateLimit } from "@/lib/rate-limit";
export const dynamic = "force-dynamic";
export const GET = withRateLimit({ type: "payment" })(async (request: NextRequest) => {
  const reference = request.nextUrl.searchParams.get("reference");
  if (!reference || !/^[a-zA-Z0-9_.=-]{8,150}$/.test(reference)) return NextResponse.json({ success: false, error: "A valid payment reference is required" }, { status: 400 });
  try {
    const verified = await verifyPaystackTransaction(reference);
    if (!verified.success || !verified.data) return NextResponse.json({ success: false, error: "Payment could not be verified" }, { status: 400 });
    const result = await processGuestOrderPayment(reference, verified.data);
    if (!result.found) return NextResponse.json({ success: false, error: "Order not found" }, { status: 404 });
    return NextResponse.json({ success: result.payment_status === "success", ...result });
  } catch {
    return NextResponse.json({ success: false, error: "Payment verification is unavailable. Check your order status before retrying." }, { status: 503 });
  }
});
