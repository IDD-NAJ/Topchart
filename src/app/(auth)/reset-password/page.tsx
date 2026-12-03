import { Suspense } from "react";
import { PasswordRecovery } from "@/components/password-recovery";
export default function Page() { return <Suspense fallback={<p role="status">Loading…</p>}><PasswordRecovery reset /></Suspense>; }
