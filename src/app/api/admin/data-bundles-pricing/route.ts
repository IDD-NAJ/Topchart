export const dynamic = "force-dynamic";
export const runtime  = "nodejs";

import { NextRequest, NextResponse } from "next/server";
import { sql, sqlUnsafe } from "@/lib/db";
import { requireAdmin } from "@/lib/admin-auth";

/**
 * Admin Data Bundles API
 * Source of truth: datamart_data_packages (synced from Datamart).
 * Pricing overrides / flags are overlaid from the data_bundles table,
 * joined via the conventional id "dm_<NETWORK>_<capacity>gb".
 */

const NETWORK_DISPLAY: Record<string, string> = {
  YELLO: "MTN",
  TELECEL: "Telecel",
  AT_PREMIUM: "AirtelTigo",
  AT: "AirtelTigo",
};

function displayName(network: string): string {
  return NETWORK_DISPLAY[network] ?? network;
}

function overlayId(network: string, capacity: string): string {
  return `dm_${network}_${capacity}gb`;
}

export async function GET(request: NextRequest) {
  try {
    const adminCheck = await requireAdmin();
    if (!adminCheck.ok) {
      return NextResponse.json(
        { success: false, error: adminCheck.error },
        { status: adminCheck.status }
      );
    }

    const { searchParams } = new URL(request.url);
    const network = searchParams.get("network");

    const baseQuery = `
      SELECT
        p.id,
        p.network,
        p.capacity,
        p.mb,
        p.price                                   AS "providerPrice",
        p.fetched_at                              AS "fetchedAt",
        b.id                                      AS "overlayId",
        COALESCE(b.price_override, b."priceOverride") AS "priceOverride",
        COALESCE(b.markup_percent, b."markupPercent") AS "markupPercent",
        COALESCE(b."isActive", true)              AS "isActive",
        COALESCE(b."isPopular", false)            AS "isPopular",
        COALESCE(b.is_featured, b."isFeatured", false) AS "isFeatured",
        b.stock,
        COALESCE(b.validity_hours, b."validityHours") AS "validityHours",
        COALESCE(b.updated_at, b."updatedAt", p.fetched_at) AS "updatedAt"
      FROM datamart_data_packages p
      LEFT JOIN data_bundles b
        ON b.id = 'dm_' || p.network || '_' || p.capacity || 'gb'
      ${network ? "WHERE p.network = $1" : ""}
      ORDER BY p.network, p.mb ASC
    `;

    const result = network
      ? await sqlUnsafe(baseQuery, [network])
      : await sqlUnsafe(baseQuery, []);

    const bundles = (result as any[]).map((row: Record<string, unknown>) => {
      const providerPrice = Number(row.providerPrice) || 0;
      const priceOverride = row.priceOverride != null ? Number(row.priceOverride) : null;
      const markupPercent = row.markupPercent != null ? Number(row.markupPercent) : null;
      const effectivePrice =
        priceOverride != null
          ? priceOverride
          : markupPercent != null
          ? providerPrice * (1 + markupPercent / 100)
          : providerPrice;

      const network = String(row.network ?? "");
      const capacity = String(row.capacity ?? "");

      return {
        id: String(row.id),
        networkId: network,
        network,
        networkName: displayName(network),
        name: `${displayName(network)} ${capacity}GB`,
        capacity,
        sizeMb: row.mb != null ? Number(row.mb) * 1024 : null,
        validityHours: row.validityHours != null ? Number(row.validityHours) : null,
        providerPrice,
        priceOverride,
        markupPercent,
        effectivePrice: Math.round(effectivePrice * 100) / 100,
        isPopular: Boolean(row.isPopular),
        isActive: Boolean(row.isActive),
        isFeatured: Boolean(row.isFeatured),
        stock: row.stock != null ? Number(row.stock) : null,
        datamartPlanId: capacity,
        datamartPlanType: "capacity",
        updatedAt: row.updatedAt ? String(row.updatedAt) : null,
      };
    });

    return NextResponse.json({ success: true, data: bundles });
  } catch (error) {
    console.error("Admin pricing GET error:", error);
    return NextResponse.json(
      { success: false, data: [], error: "Failed to fetch data packages" },
      { status: 500 }
    );
  }
}

/** Upsert an overlay row in data_bundles for a given datamart package */
async function upsertOverlay(
  pkg: { network: string; capacity: string; price: number },
  updates: {
    priceOverride?: number | null;
    markupPercent?: number | null;
    isActive?: boolean;
    isPopular?: boolean;
    isFeatured?: boolean;
    stock?: number | null;
  }
) {
  const id = overlayId(pkg.network, pkg.capacity);
  const name = `${displayName(pkg.network)} ${pkg.capacity}GB`;

  await sqlUnsafe(
    `INSERT INTO data_bundles
       (id, name, price, price_override, "priceOverride", markup_percent, "markupPercent",
        "isActive", "isPopular", is_featured, "isFeatured", stock,
        "datamartPlanId", "datamartPlanType", created_at, updated_at, "createdAt", "updatedAt")
     VALUES
       ($1, $2, $3, $4, $4, $5, $5,
        COALESCE($6, true), COALESCE($7, false), COALESCE($8, false), COALESCE($8, false), $9,
        $10, 'capacity', NOW(), NOW(), NOW(), NOW())
     ON CONFLICT (id) DO UPDATE SET
       price_override  = $4,
       "priceOverride" = $4,
       markup_percent  = $5,
       "markupPercent" = $5,
       "isActive"      = COALESCE($6, data_bundles."isActive"),
       "isPopular"     = COALESCE($7, data_bundles."isPopular"),
       is_featured     = COALESCE($8, data_bundles.is_featured),
       "isFeatured"    = COALESCE($8, data_bundles."isFeatured"),
       stock           = $9,
       updated_at      = NOW(),
       "updatedAt"     = NOW()`,
    [
      id,
      name,
      pkg.price,
      updates.priceOverride ?? null,
      updates.markupPercent ?? null,
      updates.isActive ?? null,
      updates.isPopular ?? null,
      updates.isFeatured ?? null,
      updates.stock ?? null,
      pkg.capacity,
    ]
  );
}

export async function PATCH(request: NextRequest) {
  try {
    const adminCheck = await requireAdmin();
    if (!adminCheck.ok) {
      return NextResponse.json(
        { success: false, error: adminCheck.error },
        { status: adminCheck.status }
      );
    }

    const body = await request.json();
    const { id, updates, bulkUpdate } = body;

    // ── Bulk update (per datamart network) ───────────────────────────────────
    if (bulkUpdate) {
      const { networkCode, mode, amount } = bulkUpdate;

      if (!networkCode) {
        return NextResponse.json(
          { success: false, error: "Network code is required for bulk updates" },
          { status: 400 }
        );
      }

      const packages = (await sqlUnsafe(
        `SELECT network, capacity, price FROM datamart_data_packages WHERE network = $1`,
        [networkCode]
      )) as Array<{ network: string; capacity: string; price: number }>;

      if (packages.length === 0) {
        return NextResponse.json(
          { success: false, error: `No packages found for ${networkCode}` },
          { status: 404 }
        );
      }

      if (mode === "fixed" && amount !== undefined) {
        const fixedAmount = Number(amount);
        if (isNaN(fixedAmount)) {
          return NextResponse.json({ success: false, error: "Invalid amount" }, { status: 400 });
        }
        for (const pkg of packages) {
          await upsertOverlay(pkg, {
            priceOverride: Number(pkg.price) + fixedAmount,
            markupPercent: null,
          });
        }
        return NextResponse.json({
          success: true,
          message: `Added GH₵${fixedAmount.toFixed(2)} to ${packages.length} ${displayName(networkCode)} packages`,
        });
      }

      if (mode === "percent" && amount !== undefined) {
        const pct = Number(amount);
        if (isNaN(pct)) {
          return NextResponse.json({ success: false, error: "Invalid percentage" }, { status: 400 });
        }
        for (const pkg of packages) {
          await upsertOverlay(pkg, { markupPercent: pct, priceOverride: null });
        }
        return NextResponse.json({
          success: true,
          message: `Applied ${pct}% markup to ${packages.length} ${displayName(networkCode)} packages`,
        });
      }

      if (mode === "clear") {
        for (const pkg of packages) {
          await upsertOverlay(pkg, { markupPercent: null, priceOverride: null });
        }
        return NextResponse.json({
          success: true,
          message: `Cleared pricing overrides for ${displayName(networkCode)}`,
        });
      }

      return NextResponse.json(
        { success: false, error: "Invalid bulk update mode" },
        { status: 400 }
      );
    }

    // ── Single package update ─────────────────────────────────────────────────
    if (!id || !updates) {
      return NextResponse.json(
        { success: false, error: "Package ID and updates are required" },
        { status: 400 }
      );
    }

    const pkgRows = (await sqlUnsafe(
      `SELECT network, capacity, price FROM datamart_data_packages WHERE id = $1`,
      [id]
    )) as Array<{ network: string; capacity: string; price: number }>;

    if (pkgRows.length === 0) {
      return NextResponse.json({ success: false, error: "Package not found" }, { status: 404 });
    }

    const { priceOverride, markupPercent, isActive, isFeatured, isPopular, stock } = updates;

    await upsertOverlay(pkgRows[0], {
      priceOverride: priceOverride !== undefined ? priceOverride : null,
      markupPercent: markupPercent !== undefined ? markupPercent : null,
      isActive: isActive !== undefined ? Boolean(isActive) : undefined,
      isFeatured: isFeatured !== undefined ? Boolean(isFeatured) : undefined,
      isPopular: isPopular !== undefined ? Boolean(isPopular) : undefined,
      stock: stock !== undefined && stock !== null ? Number(stock) : null,
    });

    return NextResponse.json({ success: true, message: "Package updated successfully" });
  } catch (error) {
    console.error("Admin pricing PATCH error:", error);
    return NextResponse.json(
      { success: false, error: "Failed to update data package" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const adminCheck = await requireAdmin();
    if (!adminCheck.ok) {
      return NextResponse.json({ success: false, error: adminCheck.error }, { status: adminCheck.status });
    }

    const body = await request.json();
    const { network, name, size_mb, price, price_override, markup_percent, is_active, is_popular, is_featured, stock } = body;

    if (!network || price == null) {
      return NextResponse.json({ success: false, error: "network and price are required" }, { status: 400 });
    }

    // Map friendly names to datamart network codes
    const reverseMap: Record<string, string> = {
      MTN: "YELLO", TELECEL: "TELECEL", VODAFONE: "TELECEL",
      AIRTELTIGO: "AT_PREMIUM", AT: "AT_PREMIUM",
    };
    const netCode = reverseMap[String(network).toUpperCase()] ?? String(network).toUpperCase();

    // Derive capacity in GB from size_mb or from the name (e.g. "5GB")
    let capacityGb: number | null = size_mb ? Math.max(1, Math.round(Number(size_mb) / 1024)) : null;
    if (capacityGb == null && name) {
      const m = String(name).match(/(\d+(?:\.\d+)?)\s*GB/i);
      if (m) capacityGb = Number(m[1]);
    }
    if (capacityGb == null) {
      return NextResponse.json(
        { success: false, error: "Provide size (MB) or include the capacity in the name, e.g. '5GB'" },
        { status: 400 }
      );
    }

    const rows = (await sqlUnsafe(
      `INSERT INTO datamart_data_packages (id, network, capacity, mb, price, fetched_at)
       VALUES (gen_random_uuid(), $1, $2, $3, $4, NOW())
       RETURNING id`,
      [netCode, String(capacityGb), capacityGb, Number(price)]
    )) as Array<{ id: string }>;

    // Apply any initial overrides / flags via the overlay
    if (price_override != null || markup_percent != null || is_active === false || is_popular || is_featured || stock != null) {
      await upsertOverlay(
        { network: netCode, capacity: String(capacityGb), price: Number(price) },
        {
          priceOverride: price_override ?? null,
          markupPercent: markup_percent ?? null,
          isActive: is_active ?? true,
          isPopular: is_popular ?? false,
          isFeatured: is_featured ?? false,
          stock: stock ?? null,
        }
      );
    }

    return NextResponse.json({ success: true, message: "Package created", id: rows[0]?.id });
  } catch (error) {
    console.error("Admin pricing POST error:", error);
    return NextResponse.json({ success: false, error: "Failed to create data package" }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const adminCheck = await requireAdmin();
    if (!adminCheck.ok) {
      return NextResponse.json({ success: false, error: adminCheck.error }, { status: adminCheck.status });
    }

    const { id } = await request.json();
    if (!id) return NextResponse.json({ success: false, error: "id required" }, { status: 400 });

    const pkgRows = (await sqlUnsafe(
      `SELECT network, capacity FROM datamart_data_packages WHERE id = $1`,
      [id]
    )) as Array<{ network: string; capacity: string }>;

    await sqlUnsafe(`DELETE FROM datamart_data_packages WHERE id = $1`, [id]);

    // Remove the overlay row too, if it exists
    if (pkgRows.length > 0) {
      await sqlUnsafe(`DELETE FROM data_bundles WHERE id = $1`, [
        overlayId(pkgRows[0].network, pkgRows[0].capacity),
      ]);
    }

    return NextResponse.json({ success: true, message: "Package deleted" });
  } catch (error) {
    console.error("Admin pricing DELETE error:", error);
    return NextResponse.json({ success: false, error: "Failed to delete data package" }, { status: 500 });
  }
}
