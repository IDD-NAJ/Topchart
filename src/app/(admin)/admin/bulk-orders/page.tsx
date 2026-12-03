import { ManagedRecords } from "@/components/admin/managed-records";

export default function Page() {
  return <ManagedRecords title="Bulk orders" table="bulk_orders" readOnly={true} />;
}
