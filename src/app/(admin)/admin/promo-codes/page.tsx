import { ManagedRecords } from "@/components/admin/managed-records";

export default function Page() {
  return <ManagedRecords title="Promo codes" table="promo_codes" readOnly={false} />;
}
