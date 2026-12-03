"use client";
import { useState } from "react";
import { RefreshCw, Loader2, Inbox } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "@/components/ui/table";

export type Row = Record<string, any>;
export async function platformFetch(url: string) {
  const response = await fetch(url, { credentials: "include", cache: "no-store" });
  const result = await response.json().catch(() => ({}));
  if (!response.ok || result.success === false) throw new Error(result.error || "This service is unavailable. Please retry.");
  return result;
}
export async function platformPost(url: string, body: unknown) {
  const response = await fetch(url, { method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const result = await response.json().catch(() => ({}));
  if (!response.ok || result.success === false) throw new Error(result.error || "This action could not be completed.");
  return result;
}
export function titleCase(value: string) { return value.replace(/_/g, " ").replace(/([a-z])([A-Z])/g, "$1 $2").replace(/^./, character => character.toUpperCase()); }
export function displayValue(value: unknown) {
  if (value === null || value === undefined || value === "") return "—";
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (typeof value === "object") return JSON.stringify(value);
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}T/.test(value)) return new Date(value).toLocaleString();
  return String(value);
}
export function Status({ value }: { value: unknown }) {
  const status = String(value || "pending").toLowerCase();
  const good = ["success","completed","verified","healthy","executed","approved","resolved","matched"].includes(status);
  const bad = ["failed","rejected","unavailable","mismatch","critical"].includes(status);
  return <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${good ? "bg-emerald-50 text-emerald-800" : bad ? "bg-red-50 text-red-800" : "bg-amber-50 text-amber-900"}`}>{titleCase(status)}</span>;
}
export function LoadingOrError({ loading, error, retry }: { loading: boolean; error?: Error; retry: () => void }) {
  if (error) return <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-6 text-red-950"><h2 className="font-semibold">This section couldn’t load</h2><p className="my-3 text-sm leading-6">{error.message}</p><Button variant="outline" onClick={retry}><RefreshCw className="mr-2 size-4" />Try again</Button></div>;
  if (loading) return <div role="status" className="flex items-center justify-center gap-3 rounded-2xl border bg-card p-12"><Loader2 className="size-5 animate-spin" />Loading…</div>;
  return null;
}
export function DataList({ rows, columns, actions, empty = "No records yet" }: { rows: Row[]; columns: string[]; actions?: (row: Row) => React.ReactNode; empty?: string }) {
  if (!rows.length) return <div className="flex flex-col items-center rounded-2xl border bg-card p-10 text-center"><Inbox className="mb-4 size-8 text-muted-foreground" /><p className="font-medium">{empty}</p><p className="mt-2 text-sm text-muted-foreground">New activity will appear here.</p></div>;
  return <div className="overflow-hidden rounded-2xl border bg-card"><Table><TableHeader><TableRow>{columns.map(column => <TableHead key={column}>{titleCase(column)}</TableHead>)}{actions && <TableHead>Actions</TableHead>}</TableRow></TableHeader><TableBody>{rows.map((row, index) => <TableRow key={row.id || row.sequence || index}>{columns.map(column => <TableCell key={column} className="max-w-64 truncate" title={displayValue(row[column])}>{column === "status" || column === "severity" ? <Status value={row[column]} /> : displayValue(row[column])}</TableCell>)}{actions && <TableCell><div className="flex items-center gap-2">{actions(row)}</div></TableCell>}</TableRow>)}</TableBody></Table></div>;
}
export function DetailList({ value }: { value: Row }) {
  return <dl className="space-y-3">{Object.entries(value).filter(([key]) => !/secret|password|token|encrypted|public_key/i.test(key)).map(([key, item]) => <div key={key} className="border-b pb-3 last:border-0"><dt className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{titleCase(key)}</dt><dd className="mt-1 break-words whitespace-pre-wrap text-sm">{typeof item === "object" && item !== null ? <pre className="overflow-x-auto whitespace-pre-wrap text-xs">{JSON.stringify(item, null, 2)}</pre> : displayValue(item)}</dd></div>)}</dl>;
}
export function Field({ label, name, value, onChange, type = "text", required = true, placeholder, min, max }: { label: string; name: string; value: string; onChange: (value: string) => void; type?: string; required?: boolean; placeholder?: string; min?: number; max?: number }) {
  return <div className="space-y-2"><Label htmlFor={name}>{label}</Label><Input id={name} type={type} value={value} onChange={event => onChange(event.target.value)} required={required} placeholder={placeholder} min={min} max={max} step={type === "number" ? "any" : undefined} className="h-11" /></div>;
}
export function ActionForm({ title, children, submit, button = "Save changes", onDone, disabled = false }: { title: string; children: React.ReactNode; submit: () => Promise<unknown>; button?: string; onDone?: (value: any) => void; disabled?: boolean }) {
  const [busy, setBusy] = useState(false), [error, setError] = useState(""), [done, setDone] = useState(false);
  return <form className="rounded-2xl border bg-card p-5 sm:p-6" onSubmit={async event => { event.preventDefault(); if (disabled) return; setBusy(true); setError(""); setDone(false); try { const result = await submit(); onDone?.(result); setDone(true); } catch (failure) { setError(failure instanceof Error ? failure.message : "Please try again"); } finally { setBusy(false); } }}><h2 className="mb-5 text-lg font-semibold">{title}</h2><div className="space-y-4">{children}{error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-900">{error}</p>}{done && <p role="status" className="text-sm text-emerald-800">Request completed successfully.</p>}{disabled && <p className="text-sm text-muted-foreground">Your role has read-only access to this action.</p>}<Button type="submit" disabled={busy || disabled}>{busy ? <><Loader2 className="mr-2 size-4 animate-spin" />Working…</> : button}</Button></div></form>;
}
