"use client";

import { Button } from "@/components/ui/button";
import { AlertCircle,RefreshCw } from "lucide-react";
import Link from "next/link";

export function WorkspaceError({ reset, admin = false }: { reset: () => void; admin?: boolean }) {
  return <section role="alert" className="mx-auto my-10 flex max-w-lg flex-col items-center rounded-2xl border bg-card p-6 text-center shadow-sm sm:p-10">
    <div className="mb-5 rounded-full bg-destructive/10 p-4 text-destructive"><AlertCircle className="size-7" /></div>
    <h1 className="text-xl font-semibold">This page couldn’t load</h1>
    <p className="mt-3 text-sm leading-6 text-muted-foreground">Check your connection and try again. If you were submitting a purchase or changing a record, check its current status before repeating the action.</p>
    <div className="mt-6 flex flex-wrap justify-center gap-3"><Button onClick={reset}><RefreshCw className="mr-2 size-4" />Try again</Button><Button variant="outline" asChild><Link href={admin ? "/admin" : "/dashboard"}>Back to overview</Link></Button></div>
  </section>;
}
