import { NextResponse } from "next/server";

export async function POST() {
  return NextResponse.json({ success: false, error: "Debug logging endpoint retired" }, { status: 410 });
}
