import { randomBytes } from "node:crypto";
import type { GuestOrder } from "./guest-orders";

export function generateTrackingNumber() {
  const date = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  return `TCG-${date}-${randomBytes(16).toString("hex").toUpperCase()}`;
}

export function validTrackingNumber(value: string) {
  return /^TCG-\d{8}-(?:[A-Z0-9]{4}|[A-F0-9]{32})$/.test(value);
}

export function publicOrder(order: GuestOrder) {
  const details: Record<string, unknown> = {};
  for (const key of ["name", "network", "sizeMb", "validityHours", "base_price_ghs", "service_charge_ghs", "total_ghs"]) {
    const value = order.product_details[key];
    if (typeof value === "string" || typeof value === "number") details[key] = value;
  }
  return {
    tracking_number: order.tracking_number, product_type: order.product_type, product_details: details,
    amount_ghs: order.amount_ghs, payment_status: order.payment_status, fulfillment_status: order.fulfillment_status,
    datamart_order_status: order.datamart_order_status, created_at: order.created_at, updated_at: order.updated_at,
    customer_email_masked: order.customer_email.replace(/^([^@])[^@]*@/, "$1***@"),
  };
}
