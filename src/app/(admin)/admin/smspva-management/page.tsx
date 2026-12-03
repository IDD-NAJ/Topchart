import { ManagedRecords } from "@/components/admin/managed-records";

export default function Page() {
  return <ManagedRecords title="International number services" table="smspva_services" readOnly={false} />;
}
