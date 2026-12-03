import { ManagedRecords } from "@/components/admin/managed-records";

export default function Page() {
  return <ManagedRecords title="Marketing assets" table="marketing_assets" readOnly={false} />;
}
