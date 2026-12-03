"use server";

import { requireAdmin } from "@/lib/admin-auth";
import { sql } from "@/lib/db";
import { getCurrentUser } from "./auth";

export interface Transaction {
  id: string;
  user_id: string;
  type: "deposit" | "data";
  amount: number;
  status: "pending" | "success" | "failed";
  reference: string;
  description: string | null;
  network: string | null;
  phone_number: string | null;
  data_plan: string | null;
  payment_method: string | null;
  metadata: Record<string, unknown> | null;
  created_at: string;
  // Paystack-specific fields
  paystack_reference: string | null;
  paystack_access_code: string | null;
  payment_channel: string | null;
  currency: string | null;
  fees: number | null;
  paid_at: string | null;
}

export interface TransactionResult {
  success: boolean;
  error?: string;
  transaction?: Transaction;
  newBalance?: number;
}


export async function fundWallet(
  amount: number,
  paymentMethod: string
): Promise<TransactionResult> {
  void amount;
  void paymentMethod;
  return { success: false, error: "Use the verified payment checkout to fund your wallet." };
}

export async function purchaseData(
  amount: number,
  phoneNumber: string,
  network: string,
  dataPlan: string
): Promise<TransactionResult> {
  void amount;
  void phoneNumber;
  void network;
  void dataPlan;
  return { success: false, error: "Deprecated action. Use /api/purchases route for data purchases." };
}

export async function getTransactions(
  type?: "deposit" | "data",
  limit = 50
): Promise<Transaction[]> {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return [];
    }

    let result;
    if (type) {
      result = await sql`
        SELECT * FROM transactions 
        WHERE user_id = ${user.id} AND type = ${type}
        ORDER BY created_at DESC
        LIMIT ${limit}
      `;
    } else {
      result = await sql`
        SELECT * FROM transactions 
        WHERE user_id = ${user.id}
        ORDER BY created_at DESC
        LIMIT ${limit}
      `;
    }

    return result as Transaction[];
  } catch (error) {
    console.error("Get transactions error:", error);
    return [];
  }
}

export async function getTransactionByReference(
  reference: string
): Promise<Transaction | null> {
  try {
    const user = await getCurrentUser();
    if (!user) return null;
    const result = await sql`
      SELECT * FROM transactions 
      WHERE reference = ${reference} AND user_id = ${user.id}
    `;

    if (result.length === 0) {
      return null;
    }

    return result[0] as Transaction;
  } catch (error) {
    console.error("Get transaction error:", error);
    return null;
  }
}

export async function confirmPurchase(reference: string): Promise<{ success: boolean; error?: string }> {
  try {
    const admin = await requireAdmin();
    if (!admin.ok) return { success: false, error: admin.error };
    const tx = await sql`
      SELECT type, status, amount
      FROM transactions
      WHERE reference = ${reference}
      LIMIT 1
    `;

    if (tx.length === 0) {
      return { success: false, error: "Transaction not found" };
    }

    const row = tx[0] as any;
    const type = (row.type || "").toUpperCase();
    if (type !== "DATA") {
      return { success: false, error: "Not a data transaction" };
    }

    const status = (row.status || "").toUpperCase();
    if (status !== "PENDING") {
      return { success: false, error: "Transaction is not pending" };
    }

    await sql`
      UPDATE transactions
      SET status = 'SUCCESS',
          metadata = COALESCE(metadata, '{}'::jsonb) || ${JSON.stringify({
            confirmed_at: new Date().toISOString(),
          })}::jsonb
      WHERE reference = ${reference}
    `;

    return { success: true };
  } catch (error) {
    console.error("Confirm purchase error:", error);
    return { success: false, error: "Failed to confirm purchase" };
  }
}
