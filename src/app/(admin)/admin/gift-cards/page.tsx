import { ManagedRecords } from "@/components/admin/managed-records";

export default function Page() {
  return <ManagedRecords title="Gift card pricing" table="pricing_giftcards" readOnly={false} />;
}
