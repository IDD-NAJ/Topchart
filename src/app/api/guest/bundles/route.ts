export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import { getDataPackages, resolveNetworkCode, getNetworkDisplayName } from "@/lib/datamart";

export const runtime = "nodejs";

// Fallback plans shown only when DataMart is unreachable
const FALLBACK_PLANS: Record<string, { id: string; capacity: string; price: number; }[]> = {
  YELLO: [
    { id: "mtn-1gb", capacity: "1", price: 5.00 },
    { id: "mtn-2gb", capacity: "2", price: 10.00 },
    { id: "mtn-5gb", capacity: "5", price: 23.00 },
    { id: "mtn-10gb", capacity: "10", price: 44.00 },
  ],
  TELECEL: [
    { id: "tc-1gb", capacity: "1", price: 5.00 },
    { id: "tc-2gb", capacity: "2", price: 10.00 },
    { id: "tc-5gb", capacity: "5", price: 23.00 },
  ],
  AT_PREMIUM: [
    { id: "at-1gb", capacity: "1", price: 5.00 },
    { id: "at-2gb", capacity: "2", price: 10.00 },
    { id: "at-5gb", capacity: "5", price: 23.00 },
  ],
};

function capacityToMb(capacity: string): number {
  const n = parseFloat(capacity);
  if (isNaN(n)) return 0;
  // DataMart capacity is in GB when >= 1, MB otherwise
  return n >= 1 ? n * 1024 : n * 1024;
}

function formatSizeLabel(capacity: string): string {
  const n = parseFloat(capacity);
  if (isNaN(n)) return capacity;
  if (n >= 1) return `${n} GB`;
  return `${Math.round(n * 1024)} MB`;
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const networkParam = searchParams.get("network");

    if (!networkParam) {
      return NextResponse.json(
        { success: false, error: "Network parameter required" },
        { status: 400 }
      );
    }

    // Resolve to DataMart network code
    const networkCode = resolveNetworkCode(networkParam);
    const networkDisplayName = getNetworkDisplayName(networkCode) || networkParam;

    // Fetch live plans from DataMart
    const result = await getDataPackages(networkCode);

    if (result.success && result.data && result.data.length > 0) {
      const bundles = result.data
        .filter((pkg) => pkg.inStock)
        .map((pkg) => ({
          id: `${networkCode}-${pkg.capacity}`,
          capacity: pkg.capacity,
          network_name: networkDisplayName,
          network_code: networkCode,
          size_label: formatSizeLabel(pkg.capacity),
          size_mb: capacityToMb(pkg.capacity),
          validity_label: "30 Days",
          validity_hours: 720,
          price: parseFloat(pkg.price),
          is_popular: false,
        }))
        .sort((a, b) => a.price - b.price);

      return NextResponse.json({
        success: true,
        bundles,
        network: networkDisplayName,
        fetchedAt: new Date().toISOString(),
      });
    }

    // DataMart unavailable — use fallback plans
    const fallbackKey = (["YELLO", "TELECEL", "AT_PREMIUM"].includes(networkCode)
      ? networkCode
      : "YELLO") as keyof typeof FALLBACK_PLANS;

    const fallbackBundles = FALLBACK_PLANS[fallbackKey].map((plan) => ({
      id: plan.id,
      capacity: plan.capacity,
      network_name: networkDisplayName,
      network_code: networkCode,
      size_label: formatSizeLabel(plan.capacity),
      size_mb: capacityToMb(plan.capacity),
      validity_label: "30 Days",
      validity_hours: 720,
      price: plan.price,
      is_popular: false,
    }));

    return NextResponse.json({
      success: true,
      bundles: fallbackBundles,
      network: networkDisplayName,
      fetchedAt: new Date().toISOString(),
      note: "Prices are indicative. Live pricing temporarily unavailable.",
    });
  } catch (error) {
    console.error("[guest/bundles] Error:", error);
    return NextResponse.json(
      { success: false, error: "Failed to load bundles", bundles: [] },
      { status: 500 }
    );
  }
}
