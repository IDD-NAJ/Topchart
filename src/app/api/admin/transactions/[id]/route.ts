import { requireAdmin } from "@/lib/admin-auth";
import { sql } from "@/lib/db";
import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const admin = await requireAdmin();
    if (!admin.ok) {
      return NextResponse.json({ success: false, error: admin.error }, { status: admin.status });
    }

    const { id } = await params;
    const rows = await sql`
      SELECT
        t.id,
        t.user_id,
        t.type,
        t.amount,
        t.status,
        t.reference,
        t.source AS description,
        t.currency,
        t.metadata,
        t.created_at,
        u.email AS user_email,
        u.first_name AS user_first_name,
        u.last_name AS user_last_name
      FROM transactions t
      LEFT JOIN users u ON u.id::text = t.user_id::text
      WHERE t.id = ${id}
    `;

    if (!Array.isArray(rows) || rows.length === 0) {
      return NextResponse.json({ success: false, error: "Transaction not found" }, { status: 404 });
    }

    return NextResponse.json({ success: true, transaction: rows[0] }, { status: 200 });
  } catch (error: any) {
    console.error("Fetch transaction error:", error);
    return NextResponse.json({ success: false, error: error?.message || "Internal server error" }, { status: 500 });
  }
}

export async function PUT(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const admin = await requireAdmin();
    if (!admin.ok) {
      return NextResponse.json({ success: false, error: admin.error }, { status: admin.status });
    }

    const { id } = await params;
    const body = await request.json();
    const { status, amount, currency, description } = body;

    // Fetch current transaction
    const current = await sql`
      SELECT id, status, amount, currency, source, metadata
      FROM transactions
      WHERE id = ${id}
    `;

    if (!Array.isArray(current) || current.length === 0) {
      return NextResponse.json({ success: false, error: "Transaction not found" }, { status: 404 });
    }

    const tx = current[0];
    const changes: Record<string, any> = {};
    if (status && status !== tx.status) changes.status = { old: tx.status, new: status };
    if (amount && amount !== tx.amount) changes.amount = { old: tx.amount, new: amount };
    if (currency && currency !== tx.currency) changes.currency = { old: tx.currency, new: currency };
    if (description && description !== tx.source) changes.description = { old: tx.source, new: description };

    if (Object.keys(changes).length === 0) {
      return NextResponse.json({ success: true, message: "No changes to apply" }, { status: 200 });
    }

    // Build admin_notes
    const timestamp = new Date().toISOString();
    const adminNotes = {
      edited_at: timestamp,
      edited_by: admin.userId || "unknown",
      edited_by_email: admin.email || "unknown",
      changes,
    };

    const oldNotes = tx.metadata?.admin_notes || [];
    const newNotes = Array.isArray(oldNotes) ? [...oldNotes, adminNotes] : [adminNotes];

    // Update transaction
    const updated = await sql`
      UPDATE transactions
      SET
        status = COALESCE(${status}, status),
        amount = COALESCE(${amount}, amount),
        currency = COALESCE(${currency}, currency),
        source = COALESCE(${description}, source),
        metadata = metadata || '{}'::jsonb || ${JSON.stringify({ admin_notes: newNotes })}::jsonb
      WHERE id = ${id}
      RETURNING id, status, amount, currency, source AS description, metadata
    `;

    return NextResponse.json({ success: true, transaction: updated[0] }, { status: 200 });
  } catch (error: any) {
    console.error("Update transaction error:", error);
    return NextResponse.json({ success: false, error: error?.message || "Internal server error" }, { status: 500 });
  }
}

export async function DELETE(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const admin = await requireAdmin();
    if (!admin.ok) {
      return NextResponse.json({ success: false, error: admin.error }, { status: admin.status });
    }

    const { id } = await params;

    const existing = await sql`SELECT id, reference, status FROM transactions WHERE id = ${id}`;
    if (!Array.isArray(existing) || existing.length === 0) {
      return NextResponse.json({ success: false, error: "Transaction not found" }, { status: 404 });
    }

    await sql`DELETE FROM transactions WHERE id = ${id}`;

    console.log(
      `[Admin] Transaction ${id} (${existing[0].reference}) deleted by ${admin.email || admin.userId || "unknown"}`
    );

    return NextResponse.json({ success: true, message: "Transaction deleted" }, { status: 200 });
  } catch (error: any) {
    console.error("Delete transaction error:", error);
    return NextResponse.json({ success: false, error: error?.message || "Internal server error" }, { status: 500 });
  }
}
