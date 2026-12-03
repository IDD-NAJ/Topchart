import "server-only";
import { sql } from "@/lib/db";
import { billService } from "@/lib/bills/service";

export async function fulfillBillCheckout(reference: string) {
  const rows = await sql`
    UPDATE transactions SET status = 'processing', updated_at = NOW()
    WHERE reference = ${reference} AND status = 'pending'
      AND metadata->>'payment_verified' = 'true'
    RETURNING user_id, amount, metadata
  `;
  if (!rows.length) return;
  const tx = rows[0];
  const metadata = tx.metadata as Record<string, string>;
  const result = await billService.pay({ serviceId: metadata.service_id, accountNumber: metadata.account_number, phoneNumber: metadata.phone_number, amount: Number(tx.amount), reference, variationCode: metadata.variation_code || undefined });
  if (result.status === "failed") {
    await sql`
      WITH claimed AS (
        UPDATE transactions SET status = 'refunded',
          metadata = metadata || ${JSON.stringify({ refunded_to_wallet: true, provider_message: result.message })}::jsonb,
          updated_at = NOW()
        WHERE reference = ${reference} AND status = 'processing'
          AND COALESCE(metadata->>'refunded_to_wallet', 'false') <> 'true'
        RETURNING user_id, amount
      )
      UPDATE users SET wallet_balance = COALESCE(wallet_balance, 0) + claimed.amount
      FROM claimed WHERE users.id::text = claimed.user_id::text
    `;
    return;
  }
  await sql`
    UPDATE transactions SET status = ${result.status === "success" ? "completed" : "processing"},
      metadata = metadata || ${JSON.stringify({ provider_reference: result.transactionId, provider_message: result.message, receipt: result.transactionId || null, provider: result.provider })}::jsonb,
      updated_at = NOW() WHERE reference = ${reference} AND status = 'processing'
  `;
}

export async function refreshBillCheckout(reference: string) {
  const result = await billService.checkStatus(reference);
  if (result.status !== "success") return;
  await sql`UPDATE transactions SET status = 'completed', metadata = metadata || ${JSON.stringify({ receipt: result.transactionId || null, provider_reference: result.transactionId, provider_message: result.message })}::jsonb, updated_at = NOW() WHERE reference = ${reference} AND status = 'processing'`;
}
