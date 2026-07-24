export const dynamic = "force-dynamic";
export const runtime  = "nodejs";

import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";
import { sql, sqlUnsafe } from "@/lib/db";

/**
 * Admin Networks API
 * Source of truth: data_bundle_categories, joined with networks
 * (via "networkId") for the operator code and brand color.
 */

export async function GET() {
  const auth = await requireAdmin();
  if (!auth.ok) return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });

  const rows = await sql`
    SELECT
      c.id,
      c."networkId"                        AS network_id,
      COALESCE(n.code, UPPER(SPLIT_PART(c.name, ' ', 1))) AS code,
      c.name,
      n.color,
      c.is_active,
      c.sort_order,
      c.created_at,
      c.updated_at
    FROM data_bundle_categories c
    LEFT JOIN networks n ON n.id = c."networkId"
    ORDER BY c.sort_order ASC, c.name ASC
  `;

  const counts = await sql`
    SELECT category_id, COUNT(*) AS bundle_count
    FROM data_bundles
    WHERE category_id IS NOT NULL
    GROUP BY category_id
  `;
  const countMap: Record<string, number> = {};
  for (const r of counts) countMap[String(r.category_id)] = Number(r.bundle_count);

  const networks = rows.map((r) => ({
    ...r,
    bundle_count: countMap[String(r.id)] ?? 0,
  }));

  return NextResponse.json({ success: true, networks });
}

export async function POST(request: NextRequest) {
  const auth = await requireAdmin();
  if (!auth.ok) return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });

  const body = await request.json();
  const { code, name, color, is_active } = body;
  if (!code || !name) return NextResponse.json({ success: false, error: "code and name required" }, { status: 400 });

  // Reuse an existing network operator by code, or create a new one
  const existing = await sql`SELECT id FROM networks WHERE code = ${code.toUpperCase()} LIMIT 1`;
  let networkId: string;
  if (existing.length > 0) {
    networkId = String(existing[0].id);
    if (color) {
      await sql`UPDATE networks SET color = ${color}, updated_at = NOW() WHERE id = ${networkId}`;
    }
  } else {
    const created = await sql`
      INSERT INTO networks (id, code, name, color, is_active, created_at, updated_at)
      VALUES (gen_random_uuid(), ${code.toUpperCase()}, ${name}, ${color ?? null}, ${is_active ?? true}, NOW(), NOW())
      RETURNING id
    `;
    networkId = String(created[0].id);
  }

  const rows = await sql`
    INSERT INTO data_bundle_categories ("networkId", name, is_active, sort_order, created_at, updated_at)
    VALUES (${networkId}, ${name}, ${is_active ?? true}, 0, NOW(), NOW())
    RETURNING *
  `;

  return NextResponse.json({ success: true, network: rows[0] });
}

export async function PATCH(request: NextRequest) {
  const auth = await requireAdmin();
  if (!auth.ok) return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });

  const body = await request.json();
  const { id, code, name, color, is_active } = body;
  if (!id) return NextResponse.json({ success: false, error: "id required" }, { status: 400 });

  // Update the category row
  await sqlUnsafe(
    `UPDATE data_bundle_categories SET
       name       = COALESCE($1, name),
       is_active  = COALESCE($2, is_active),
       updated_at = NOW()
     WHERE id = $3`,
    [name ?? null, is_active ?? null, id]
  );

  // Propagate code / color to the linked network operator
  if (code || color) {
    const cat = await sql`SELECT "networkId" FROM data_bundle_categories WHERE id = ${id}`;
    const networkId = cat[0]?.networkId;
    if (networkId) {
      await sqlUnsafe(
        `UPDATE networks SET
           code       = COALESCE($1, code),
           color      = COALESCE($2, color),
           updated_at = NOW()
         WHERE id = $3`,
        [code ? code.toUpperCase() : null, color ?? null, networkId]
      );
    }
  }

  return NextResponse.json({ success: true, message: "Network updated" });
}

export async function DELETE(request: NextRequest) {
  const auth = await requireAdmin();
  if (!auth.ok) return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });

  const { id } = await request.json();
  if (!id) return NextResponse.json({ success: false, error: "id required" }, { status: 400 });

  await sql`DELETE FROM data_bundle_categories WHERE id = ${id}`;
  return NextResponse.json({ success: true, message: "Network deleted" });
}
