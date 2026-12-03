import { ManagedRecords } from "@/components/admin/managed-records";

export default function Page() {
  return <ManagedRecords title="Proxy pricing" table="pricing_proxies" readOnly={false} />;
}
