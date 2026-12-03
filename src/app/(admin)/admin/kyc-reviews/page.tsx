import { ManagedRecords } from "@/components/admin/managed-records";

export default function Page() {
  return <ManagedRecords title="KYC reviews" table="kyc_submissions" readOnly={true} />;
}
