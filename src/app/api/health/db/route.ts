import { sql } from "@/lib/db";
import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const startTime = Date.now();
  
  try {
    const result = await sql`SELECT 1 as health_check, now() as server_time`;
    const latency = Date.now() - startTime;
    
    return NextResponse.json({
      status: "healthy",
      latency_ms: latency,
      server_time: result[0]?.server_time,
      message: "Database connection successful"
    }, { status: 200 });
  } catch (error) {
    const latency = Date.now() - startTime;

    
    console.error("[Health Check] Database error:", error);
    
    return NextResponse.json({
      status: "unhealthy",
      latency_ms: latency,


      message: "Database connection failed"
    }, { status: 503 });
  }
}
