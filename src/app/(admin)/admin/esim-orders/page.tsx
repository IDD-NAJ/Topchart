import { ManagedRecords } from "@/components/admin/managed-records";

export default function Page() {
  return <ManagedRecords title="eSIM orders" table="esim_orders" readOnly={true} />;
}
