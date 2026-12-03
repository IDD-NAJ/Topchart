"use client";
import { useState } from "react";
import useSWR from "swr";
interface LogoData { success: boolean; url: string; mediaType: string; altText: string }
const fetcher = async (url: string): Promise<LogoData | null> => { const response = await fetch(url); return response.ok ? response.json() : null; };
export function BrandLockup() {
  return <span className="brand-lockup"><span className="brand-symbol" aria-hidden="true"><img src="/logo.svg" alt="" /></span><span className="brand-type">topchart<span>Everyday, connected.</span></span></span>;
}
export function DynamicHeaderLogo() {
  const { data } = useSWR<LogoData | null>("/api/content/header-logo", fetcher, { revalidateOnFocus: false, dedupingInterval: 300000 });
  const [failed, setFailed] = useState(false);
  const url = data?.url;
  if (!url || url === "/logo.svg" || failed) return <BrandLockup />;
  if (data.mediaType === "video") return <video src={url} autoPlay loop muted playsInline poster="/icon.png" className="h-14 max-w-[190px] object-contain" onError={() => setFailed(true)} aria-label={data.altText || "Topchart"} />;
  return <img src={url} alt={data.altText || "Topchart"} className="h-14 max-w-[190px] object-contain" loading="eager" onError={() => setFailed(true)} />;
}
