import { ManagedRecords } from "@/components/admin/managed-records";

export default function Page() {
  return <ManagedRecords title="Roles" table="roles" readOnly={false} />;
}
