import "server-only";
import { sql } from "@/lib/db";
import { getBalance } from "@/lib/datamart";
import { getBalance as pvaBalance } from "@/lib/pvadeals";
import { getBalanceData } from "@/lib/nineproxy";
import { getBalance as reloadlyBalance } from "@/lib/reloadly";
import { billService } from "@/lib/bills/service";

export const credentialNames = ["PAYSTACK_SECRET_KEY","DATAMART_API_KEY","DATAMART_WEBHOOK_SECRET","PVADEALS_API_KEY","HUBNET_API_KEY","NINEPROXY_API_KEY","SUPABASE_SERVICE_ROLE_KEY","EMAIL_PASS","PLATFORM_ENCRYPTION_KEY","AUDIT_SIGNING_KEY","CRON_SECRET","BACKUP_ATTESTATION_SECRET"];
export function configurationReadiness() { return credentialNames.map(name => ({ name, configured: Boolean(process.env[name]) })); }
export async function runProviderChecks() {
  const checks = [
    { provider: "datamart", configured: Boolean(process.env.DATAMART_API_KEY), run: async () => { const result = await getBalance(); if (!result.success) throw new Error("Provider request failed"); return { balance: Number.isFinite(Number((result.data as unknown as Record<string, unknown>)?.balance)) ? Number((result.data as unknown as Record<string, unknown>)?.balance) : null }; } },
    { provider: "pvadeals", configured: Boolean(process.env.PVADEALS_API_KEY), run: async () => { const result = await pvaBalance(); if (!result.success) throw new Error("Provider request failed"); return { balance: result.data?.credits ?? null }; } },
    { provider: "nineproxy", configured: Boolean(process.env.NINEPROXY_API_KEY), run: async () => { const result = await getBalanceData(); if (!result.success) throw new Error("Provider request failed"); return { balance: null }; } },
    { provider: "reloadly", configured: Boolean(process.env.RELOADLY_CLIENT_ID && process.env.RELOADLY_CLIENT_SECRET), run: async () => { const result = await reloadlyBalance(); if (!result.success) throw new Error("Provider request failed"); return { balance: result.data?.balance ?? null }; } },
    { provider: "bills", configured: Boolean(process.env.VTPASS_API_KEY || process.env.DATAMART_API_KEY), run: async () => { const services = await billService.getServices(); if (!services.length) throw new Error("No bill services available"); return { balance: null }; } },
  ];
  const results = [];
  for (const check of checks) {
    const start = Date.now();
    let status = "not_configured", message = "Credentials have not been configured", balance: number | null = null;
    if (check.configured) {
      try { const result = await check.run(); balance = result.balance; status = Date.now() - start > 2000 ? "degraded" : "healthy"; message = "Read-only provider check completed"; }
      catch { status = "unavailable"; message = "Provider could not be reached or rejected the configured credentials"; }
    }
    await sql`INSERT INTO platform_provider_checks(provider,status,latency_ms,balance,message) VALUES(${check.provider},${status},${check.configured ? Date.now() - start : null},${balance},${message})`;
    results.push({ provider: check.provider, status });
  }
  return results;
}
