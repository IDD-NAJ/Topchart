import "server-only";
import { sql } from "@/lib/db";
import { currentActor, actorSecurity, PlatformError } from "./core";

export async function canonicalBundlePrice(identifier: string, network: string) {
  const normalized = /yello|mtn/i.test(network) ? "mtn" : /telecel|vodafone/i.test(network) ? "telecel" : /airtel|tigo|^at/i.test(network) ? "airteltigo" : network.toLowerCase();
  const rows = await sql`SELECT to_jsonb(b) AS bundle,n.name AS network FROM data_bundles b JOIN networks n ON n.id::text = COALESCE(to_jsonb(b)->>'networkId',to_jsonb(b)->>'network_id') WHERE (b.id::text = ${identifier} OR COALESCE(to_jsonb(b)->>'datamartPlanId',to_jsonb(b)->>'datamart_plan_id',to_jsonb(b)->>'datamart_capacity') = ${identifier}) AND (regexp_replace(LOWER(n.name),'[^a-z]','','g') = ${normalized} OR n.id::text = ${network}) AND COALESCE((to_jsonb(b)->>'isActive')::boolean,(to_jsonb(b)->>'is_active')::boolean,false) = true LIMIT 1`;
  if (!rows.length) throw new PlatformError(404, "This bundle is unavailable. Choose a current plan.");
  const bundle = rows[0].bundle;
  const override = Number(bundle.priceOverride ?? bundle.price_override ?? 0), markup = Number(bundle.markupPercent ?? bundle.markup_percent ?? 0), base = Number(bundle.price);
  const price = override > 0 ? override : Math.round(base * (1 + Math.max(markup, 0) / 100) * 100) / 100;
  if (!Number.isFinite(price) || price <= 0) throw new PlatformError(503, "This bundle has invalid pricing");
  return price;
}
export async function assertPurchaseIdentity(amount: number) {
  const actor = await currentActor(), state = await actorSecurity(actor.id, actor.email, actor.role, actor.tokenHash);
  if (state.mfaRequired && !state.mfaVerified) throw new PlatformError(403, "Complete verification in Security before purchasing");
  const preferences = await sql`SELECT step_up_threshold FROM platform_preferences WHERE user_id = ${actor.id}`;
  if (amount >= Number(preferences[0]?.step_up_threshold || 500) && !state.elevated) throw new PlatformError(403, "Confirm your identity in Security before this purchase");
}
