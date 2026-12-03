import { NextRequest, NextResponse } from "next/server";
import { getGuestOrderByTracking } from "@/lib/guest-orders";
import { publicOrder, validTrackingNumber } from "@/lib/public-order";
import { withRateLimit } from "@/lib/rate-limit";
export const dynamic = "force-dynamic";
export const GET = withRateLimit({ type: "public", maxRequests: 20 })(async (request: NextRequest) => lookup(request.nextUrl.searchParams.get("tracking") || ""));
async function lookup(value: string) {
  const tracking = value.trim().toUpperCase();
  if (!validTrackingNumber(tracking)) return NextResponse.json({ success: false, error: "Enter a valid tracking number" }, { status: 400 });
  try {
    const order = await getGuestOrderByTracking(tracking);
    if (!order) return NextResponse.json({ success: false, error: "Order not found" }, { status: 404 });
    return NextResponse.json({ success: true, order: publicOrder(order) }, { headers: { "Cache-Control": "private, no-store" } });
  } catch {
    return NextResponse.json({ success: false, error: "Order tracking is temporarily unavailable" }, { status: 503 });
  }
}
