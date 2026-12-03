import { requireAdmin } from "@/lib/admin-auth";
import { syncAllPendingOrders } from "@/lib/datamart-v2";
import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Public endpoint to auto-verify all pending DataMart transactions.
 * Queries DataMart API for order status updates and updates local status.
 * Called after checkout/Paystack success to sweep pending orders.
 */
export async function POST(request: NextRequest) {
  const admin = await requireAdmin();
  if (!admin.ok) return NextResponse.json({ success: false, error: admin.error }, { status: admin.status });
  try {
    const body = await request.json().catch(() => ({}));
    
    // Optional: limit number of orders to verify (for performance)
    // Default: 50, max: 200
    const maxOrders = Math.min(Math.max(1, parseInt(body.maxOrders ?? "50", 10)), 200);

    console.log("[VerifyAll] Starting auto-verify for all pending DataMart orders", { maxOrders });

    // Use the existing syncAllPendingOrders function from datamart-v2
    const result = await syncAllPendingOrders(maxOrders);

    console.log("[VerifyAll] Completed", {
      checked: result.checked,
      updated: result.updated,
      failed: result.failed,
      skipped: result.skipped,
      errors: result.errors.length,
    });

    return NextResponse.json({
      success: true,
      message: `Auto-verify completed: ${result.checked} checked, ${result.updated} updated, ${result.failed} failed, ${result.skipped} skipped.`,
      summary: {
        checked: result.checked,
        updated: result.updated,
        failed: result.failed,
        skipped: result.skipped,
        errorCount: result.errors.length,
      },
      errors: result.errors.length > 0 ? result.errors.slice(0, 5) : [], // Return first 5 errors
    });
  } catch (error) {
    console.error("[VerifyAll] Error during auto-verify:", error);
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : "Auto-verify failed",
        message: "Failed to verify pending DataMart transactions",
      },
      { status: 500 }
    );
  }
}

/**
 * GET endpoint to check the count of pending orders waiting to be verified.
 */
export async function GET() {
  const admin = await requireAdmin();
  if (!admin.ok) return NextResponse.json({ success: false, error: admin.error }, { status: admin.status });
  try {
    const { sql } = await import("@/lib/db");

    const [row] = await sql`
      SELECT 
        COUNT(*) as total_pending,
        COUNT(CASE WHEN status = 'pending' THEN 1 END) as pending_count,
        COUNT(CASE WHEN status = 'waiting' THEN 1 END) as waiting_count,
        COUNT(CASE WHEN status = 'processing' THEN 1 END) as processing_count
      FROM datamart_orders
      WHERE status IN ('pending', 'waiting', 'processing')
        AND order_reference IS NOT NULL
    ` as Array<{
      total_pending: string;
      pending_count: string;
      waiting_count: string;
      processing_count: string;
    }>;

    const stats = {
      totalPending: parseInt(row?.total_pending ?? "0", 10),
      pending: parseInt(row?.pending_count ?? "0", 10),
      waiting: parseInt(row?.waiting_count ?? "0", 10),
      processing: parseInt(row?.processing_count ?? "0", 10),
    };

    return NextResponse.json({
      success: true,
      message: "Pending order counts retrieved",
      stats,
      readyToVerify: stats.totalPending > 0,
    });
  } catch (error) {
    console.error("[VerifyAll] Error retrieving pending order stats:", error);
    return NextResponse.json(
      {
        success: false,
        error: "Failed to retrieve pending order stats",
      },
      { status: 500 }
    );
  }
}
