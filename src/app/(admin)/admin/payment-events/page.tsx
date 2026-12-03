import { ManagedRecords } from "@/components/admin/managed-records";

export default function Page() {
  return <ManagedRecords title="Payment events" table="payment_events" readOnly={true} />;
}
