import { ManagedRecords } from "@/components/admin/managed-records";

export default function Page() {
  return <ManagedRecords title="eSIM products" table="esim_products" readOnly={false} />;
}
