import { NextResponse } from "next/server";
import { sql } from "@/lib/db";
export async function GET() {
  try {
    const rows = await sql`SELECT id,service,title,message,status,pause_purchases,starts_at,ends_at FROM platform_incidents WHERE status <> 'resolved' AND starts_at <= NOW() AND (ends_at IS NULL OR ends_at > NOW()) ORDER BY created_at DESC LIMIT 20`;
    return NextResponse.json({ success: true, incidents: rows }, { headers: { "Cache-Control": "no-store" } });
  } catch { return NextResponse.json({ success: false, incidents: [], error: "Incident status is unavailable" }, { status: 503 }); }
}
