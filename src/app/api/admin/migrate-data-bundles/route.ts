export const dynamic = "force-dynamic";

import { requireAdmin } from "@/lib/admin-auth";
import { sqlUnsafe } from "@/lib/db";
import fs from "fs";
import { NextResponse } from "next/server";
import path from "path";

export const runtime = "nodejs";

export async function POST() {
  try {
    const adminCheck = await requireAdmin();
    if (!adminCheck.ok) {
      return NextResponse.json(
        { success: false, error: adminCheck.error },
        { status: adminCheck.status }
      );
    }

    const sqlContent = fs.readFileSync(
      path.join(process.cwd(), 'src/scripts/022-create-data-bundles-tables.sql'),
      'utf8'
    );

    await sqlUnsafe(sqlContent);

    return NextResponse.json({
      success: true,
      message: "Data bundles tables created successfully"
    });
  } catch (error) {
    console.error("Migration error:", error);
    return NextResponse.json(
      { success: false, error: error instanceof Error ? error.message : "Migration failed" },
      { status: 500 }
    );
  }
}
