import Link from "next/link";
import { PackageSearch } from "lucide-react";
import { BrandLockup } from "@/components/dynamic-header-logo";
import { Button } from "@/components/ui/button";
export function CommerceRecoveryState({ title = "Let’s find your order.", message }: { title?: string; message: string }) {
  return <div className="commerce-recovery"><header><Link href="/" aria-label="Topchart home"><BrandLockup /></Link><Link href="/support">Get help</Link></header><main><span><PackageSearch size={30} strokeWidth={1.6} /></span><p className="eyebrow">YOUR NEXT STEP</p><h1>{title}</h1><p>{message}</p><Button asChild><Link href="/track">Track an order</Link></Button><Link href="/support" className="commerce-recovery-help">Contact support</Link></main></div>;
}
