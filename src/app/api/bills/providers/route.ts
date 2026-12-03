import { NextResponse } from "next/server"
import { billService } from "@/lib/bills/service";

export async function GET() {
  try { return NextResponse.json({ success: true, data: await billService.getServices() }); }
  catch { return NextResponse.json({ success: false, error: "Bill providers are unavailable. Please try again later." }, { status: 503 }); }
}
