export const rolePermissions = {
  owner: ["*"],
  finance: ["overview.read", "payments.read", "payments.propose", "payments.approve", "refunds.propose", "pricing.read", "pricing.propose", "pricing.approve", "audit.read", "analytics.read"],
  support: ["overview.read", "support.read", "support.reply", "customers.read", "orders.read", "refunds.propose", "incidents.read"],
  content: ["overview.read", "content.read", "content.write", "pricing.read", "incidents.read"],
  operations: ["overview.read", "orders.read", "providers.read", "providers.check", "webhooks.read", "webhooks.retry", "fraud.read", "fraud.review", "kyc.read", "kyc.review", "incidents.read", "incidents.write", "backups.read", "analytics.read", "bulk.propose", "bulk.approve"],
} as const;
export type PlatformRole = keyof typeof rolePermissions;
export function hasPermission(role: string | null | undefined, permission: string) {
  const permissions: readonly string[] = rolePermissions[role as PlatformRole] || [];
  return permissions.includes("*") || permissions.includes(permission);
}
export function permissionForPath(path: string, method = "GET") {
  const write = !["GET", "HEAD", "OPTIONS"].includes(method);
  if (/\/(?:db|tables|comprehensive-tables|admin-management|permissions|roles|repair|migrate|run-migration)/.test(path)) return "access.manage";
  if (/\/admin\/(?:transactions|payments|resellers\/commissions|guest-orders)/.test(path)) return write ? "payments.propose" : "payments.read";
  if (/\/(?:media|homepage|cms|navigation|seo|marketing-assets|popup-banners)/.test(path)) return write ? "content.write" : "content.read";
  if (/\/(?:data-bundles|tiers|pricing|gift-cards|proxy-services|verification-pricing)/.test(path)) return write ? "pricing.propose" : "pricing.read";
  if (/\/(?:users|active-users)/.test(path)) return write ? "access.manage" : "customers.read";
  if (/\/(?:audit|audit-logs)/.test(path)) return "audit.read";
  if (/\/(?:analytics|stats)/.test(path)) return "analytics.read";
  if (/\/(?:fraud|disputes)/.test(path)) return write ? "fraud.review" : "fraud.read";
  if (/\/(?:kyc-reviews)/.test(path)) return write ? "kyc.review" : "kyc.read";
  if (/\/(?:service-status)/.test(path)) return write ? "incidents.write" : "incidents.read";
  if (/\/(?:orders|purchases)/.test(path)) return write ? "payments.propose" : "orders.read";
  if (path === "/admin" || /\/admin\/(?:health|auth)$/.test(path)) return "overview.read";
  return write ? "access.manage" : "providers.read";
}
export function normalizeRecipient(value: string) {
  const digits = value.replace(/[\s()+-]/g, "");
  const local = digits.startsWith("233") ? "0" + digits.slice(3) : digits;
  if (!/^(?:020|024|025|026|027|050|053|054|055|056|057|058|059)[0-9]{7}$/.test(local)) throw new Error("Enter a valid Ghanaian mobile number");
  const prefix = local.slice(0, 3);
  const network = ["024", "025", "053", "054", "055", "058", "059"].includes(prefix) ? "MTN" : ["020", "050"].includes(prefix) ? "Telecel" : "AirtelTigo";
  return { phone: local, network, warning: "Number portability may change the network. Confirm it with the recipient." };
}
export const protectedTables = /^(platform_|auth_|sessions$|password_reset|admin_|users$|wallets$|transactions$|payment_|ledger_|roles$|permissions$|role_)/;
export function canEditTable(table: string) { return /^[a-z_][a-z0-9_]*$/i.test(table) && !protectedTables.test(table); }
export function canonicalJson(value: unknown): string {
  if (Array.isArray(value)) return "[" + value.map(canonicalJson).join(",") + "]";
  if (value && typeof value === "object") return "{" + Object.entries(value).filter(([, item]) => item !== undefined).sort(([a], [b]) => a.localeCompare(b)).map(([key, item]) => JSON.stringify(key) + ":" + canonicalJson(item)).join(",") + "}";
  return JSON.stringify(value) ?? "null";
}
