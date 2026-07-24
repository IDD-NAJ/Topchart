export const dynamic = "force-dynamic";
export const runtime = "nodejs";

import { NextResponse } from "next/server";
import { sqlUnsafe } from "@/lib/db";
import { requireAdmin } from "@/lib/admin-auth";
import { getDataPackages } from "@/lib/datamart";

/**
 * Syncs the Datamart catalogue into the datamart_data_packages table,
 * which is the source of truth for the admin Data Bundles page.
 */

function parseCapacityGb(capacity: string): number | null {
  if (!capacity) return null;
  const num = parseFloat(capacity);
  if (isNaN(num)) return null;
  const lower = capacity.toLowerCase();
  if (lower.includes("mb")) return Math.max(1, Math.round(num / 1024));
  return Math.round(num); // Datamart capacities are GB
}

function parsePrice(priceStr: string): number {
  const n = parseFloat(priceStr);
  return isNaN(n) ? 0 : n;
}

export async function POST() {
  const adminCheck = await requireAdmin();
  if (!adminCheck.ok) {
    return NextResponse.json(
      { success: false, error: adminCheck.error },
      { status: adminCheck.status }
    );
  }

  const networks = ["YELLO", "TELECEL", "AT_PREMIUM"] as const;
  let totalInserted = 0;
  let totalUpdated = 0;
  const errors: string[] = [];

  for (const networkCode of networks) {
    try {
      const result = await getDataPackages(networkCode);
      if (!result.success || !result.data) {
        errors.push(`Failed to fetch packages for ${networkCode}: ${result.error}`);
        continue;
      }

      const packages = Array.isArray(result.data)
        ? result.data
        : Object.values(result.data as Record<string, unknown[]>).flat();

      for (const pkg of packages as any[]) {
        const rawCapacity = String(pkg.capacity ?? pkg.mb ?? "");
        const capacityGb = parseCapacityGb(rawCapacity);
        const price = parsePrice(String(pkg.price ?? "0"));
        if (capacityGb == null || price <= 0) continue;

        const capacity = String(capacityGb);

        try {
          const updated = (await sqlUnsafe(
            `UPDATE datamart_data_packages
             SET price = $1, mb = $2, fetched_at = NOW()
             WHERE network = $3 AND capacity = $4
             RETURNING id`,
            [price, capacityGb, networkCode, capacity]
          )) as any[];

          if (updated.length > 0) {
            totalUpdated++;
          } else {
            await sqlUnsafe(
              `INSERT INTO datamart_data_packages (id, network, capacity, mb, price, fetched_at)
               VALUES (gen_random_uuid(), $1, $2, $3, $4, NOW())`,
              [networkCode, capacity, capacityGb, price]
            );
            totalInserted++;
          }
        } catch (err: any) {
          errors.push(`Error syncing ${networkCode} ${capacity}GB: ${err?.message}`);
        }
      }
    } catch (networkErr: any) {
      if (networkErr?.message?.includes("Missing required environment variables")) {
        return NextResponse.json({
          success: false,
          warning: "Datamart API not configured. Set the API environment variable.",
        }, { status: 200 });
      }
      errors.push(`Network error for ${networkCode}: ${networkErr?.message}`);
    }
  }

  return NextResponse.json({
    success: true,
    inserted: totalInserted,
    updated: totalUpdated,
    data: {
      inserted: totalInserted,
      updated: totalUpdated,
      errors: errors.length,
      errorMessages: errors.slice(0, 10),
    },
  });
}
