import { notFound } from "next/navigation";
import { controlSections } from "@/lib/platform/catalog";
import { OperationsWorkspace } from "@/components/platform/operations-workspace";
export default async function Page({ params }: { params: Promise<{ section: string }> }) {
  const { section } = await params;
  if (!controlSections.some(item => item.key === section)) notFound();
  return <OperationsWorkspace section={section} />;
}
