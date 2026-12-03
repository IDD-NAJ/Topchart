import { NextResponse } from "next/server";

export async function POST() {
  return NextResponse.json({ success: false, error: "Gift card checkout is unavailable until provider fulfillment is configured. Contact support for existing orders." }, { status: 503 });
}
