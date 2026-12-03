import { Suspense } from "react";
import { AccountWorkspace } from "@/components/platform/account-workspace";
export default function Page() { return <Suspense fallback={<p role="status">Loading account settings…</p>}><AccountWorkspace section="preferences" /></Suspense>; }
