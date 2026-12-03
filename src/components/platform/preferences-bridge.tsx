"use client";
import { useEffect } from "react";
import useSWR from "swr";
import { useAuth } from "@/lib/auth-context";
import { platformFetch } from "./shared";
export function PreferencesBridge() {
  const { user } = useAuth();
  const { data, mutate } = useSWR(user ? "/api/account/control?section=preferences" : null, platformFetch, { shouldRetryOnError: false, revalidateOnFocus: false });
  useEffect(() => { const refresh = () => { mutate(); }; window.addEventListener("platform:preferences", refresh); return () => window.removeEventListener("platform:preferences", refresh); }, [mutate]);
  useEffect(() => { const preferences = data?.preferences?.accessibility; document.documentElement.dataset.fontScale = preferences?.fontScale || "normal"; document.documentElement.dataset.contrast = preferences?.contrast || "normal"; document.documentElement.dataset.reduceMotion = preferences?.reduceMotion ? "true" : "false"; }, [data]);
  return null;
}
export function IncidentNotice() {
  const { data } = useSWR("/api/platform/incidents", platformFetch, { refreshInterval: 60000, shouldRetryOnError: false });
  if (!data?.incidents?.length) return null;
  return <aside aria-label="Service notices" className="mb-5 space-y-2">{data.incidents.map((incident: { id: string; title: string; message: string; pause_purchases: boolean }) => <div key={incident.id} role={incident.pause_purchases ? "alert" : "status"} className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950"><p className="font-semibold">{incident.title}{incident.pause_purchases ? " · purchases paused" : ""}</p><p className="mt-2 leading-6">{incident.message}</p></div>)}</aside>;
}
