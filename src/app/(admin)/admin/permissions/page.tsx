import { ManagedRecords } from "@/components/admin/managed-records";

export default function Page() {
  return <ManagedRecords title="Permissions" table="permissions" readOnly={false} />;
}
