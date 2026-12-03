export function paymentMatchesTransaction(
  transaction: { amount: unknown; metadata?: Record<string, unknown> | null },
  payment: { amount: unknown; currency?: string },
): boolean {
  const amount = Number(transaction.amount);
  const charge = Number(transaction.metadata?.charge_amount ?? amount);
  const paid = Number(payment.amount);
  return Number.isFinite(charge) && charge > 0 && Number.isSafeInteger(paid) && paid >= Math.round(charge * 100) && payment.currency?.toUpperCase() === "GHS";
}
