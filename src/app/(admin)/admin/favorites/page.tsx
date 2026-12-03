import { ManagedRecords } from "@/components/admin/managed-records";

export default function Page() {
  return <ManagedRecords title="Saved recipients" table="favorites" readOnly={false} />;
}
