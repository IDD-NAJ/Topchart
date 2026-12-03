"use client";
import Link from "next/link";
import { RefreshCw, CircleHelp } from "lucide-react";
import { Button } from "@/components/ui/button";
export function PublicDataState({ title = "This section couldn’t load" }: { title?: string }) {
  return <section role="alert" className="public-data-state"><span><CircleHelp size={25} /></span><h2>{title}</h2><p>Please try again in a moment. Our support team can help if you need something sooner.</p><div><Button variant="outline" onClick={() => window.location.reload()}><RefreshCw size={16} />Try again</Button><Button variant="ghost" asChild><Link href="/support">Contact support</Link></Button></div></section>;
}
