import type { ReactNode } from "react";
import { robotsMetadata } from "@/lib/seo/site";
export const metadata = { robots: robotsMetadata(false), alternates: { canonical: null } };
export default function Layout({ children }: { children: ReactNode }) { return children; }
