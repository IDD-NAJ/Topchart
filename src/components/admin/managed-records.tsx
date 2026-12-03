"use client";

import { useState } from "react";
import useSWR from "swr";
import { toast } from "sonner";
import { Download, Plus, Search, Pencil, Trash2, RefreshCw, Inbox, Loader2 } from "lucide-react";
import { adminFetcher, adminMutate, exportToCsv } from "@/lib/admin-fetcher";
import { AdminPageShell } from "@/components/admin/AdminPageShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter, AlertDialogCancel, AlertDialogAction } from "@/components/ui/alert-dialog";
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "@/components/ui/table";

type Column = { name: string; dataType: string; isNullable: boolean; defaultValue: string | null; isPrimaryKey: boolean };
type RecordRow = Record<string, unknown>;
type RecordsResponse = { rows: RecordRow[]; columns: Column[]; primaryKeys: string[]; pagination: { total: number } };
const label = (name: string) => name.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/_/g, " ").replace(/^./, character => character.toUpperCase());
const sensitive = /password|secret|token|credential/i;
const timestamps = /^(created_at|updated_at|createdAt|updatedAt)$/;
const display = (value: unknown) => value == null ? "—" : typeof value === "boolean" ? value ? "Yes" : "No" : typeof value === "object" ? JSON.stringify(value) : String(value);

export function ManagedRecords({ title, table, readOnly = false }: { title: string; table: string; readOnly?: boolean }) {
  const [query, setQuery] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(0);
  const [editor, setEditor] = useState<{ row: RecordRow | null } | null>(null);
  const [form, setForm] = useState<RecordRow>({});
  const [deleteRow, setDeleteRow] = useState<RecordRow | null>(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const base = `/api/admin/db/${encodeURIComponent(table)}`;
  const { data, error, isLoading, isValidating, mutate } = useSWR<RecordsResponse>(`${base}?limit=25&offset=${page * 25}&q=${encodeURIComponent(search)}`, adminFetcher, { keepPreviousData: true, shouldRetryOnError: false });
  const columns = (data?.columns || []).filter(column => !sensitive.test(column.name));
  const shown = columns.filter(column => column.name !== "id").slice(0, 7);
  const primaryKey = data?.primaryKeys?.length === 1 ? data.primaryKeys[0] : null;
  const total = Number(data?.pagination.total || 0);
  const fields = columns.filter(column => !timestamps.test(column.name) && (!column.isPrimaryKey || (!editor?.row && !column.defaultValue)));
  const rows = data?.rows || [];

  const openEditor = (row: RecordRow | null) => {
    setEditor({ row }); setFormError("");
    setForm(row ? Object.fromEntries(columns.filter(column => !column.isPrimaryKey && !timestamps.test(column.name)).map(column => [column.name, row[column.name]])) : {});
  };
  const save = async (event: React.FormEvent) => {
    event.preventDefault(); setSaving(true); setFormError("");
    try {
      await adminMutate(base, editor?.row ? "PUT" : "POST", { data: form, ...(editor?.row && primaryKey ? { id: editor.row[primaryKey] } : {}) });
      toast.success(editor?.row ? "Changes saved" : "Record created"); setEditor(null); await mutate();
    } catch (failure) { setFormError(failure instanceof Error ? failure.message : "Could not save this record"); }
    finally { setSaving(false); }
  };
  const remove = async () => {
    if (!deleteRow || !primaryKey) return;
    setSaving(true);
    try { await adminMutate(base, "DELETE", { id: deleteRow[primaryKey] }); toast.success("Record deleted"); setDeleteRow(null); await mutate(); }
    catch (failure) { toast.error(failure instanceof Error ? failure.message : "Could not delete record"); }
    finally { setSaving(false); }
  };

  return <AdminPageShell title={title} description={readOnly ? "Review activity, search records, and export the current page." : "Search, create, and manage records in one place."} actions={<>
    <Button variant="outline" onClick={() => mutate()} disabled={isValidating} aria-label="Refresh records"><RefreshCw className={`size-4 ${isValidating ? "animate-spin" : ""}`} /></Button>
    <Button variant="outline" disabled={!rows.length} onClick={() => exportToCsv(`${table}-page-${page + 1}.csv`, rows.map(row => Object.fromEntries(columns.map(column => [column.name, row[column.name]]))))}><Download className="mr-2 size-4" />Export page</Button>
    {!readOnly && <Button disabled={!data || Boolean(error)} onClick={() => openEditor(null)}><Plus className="mr-2 size-4" />Add record</Button>}
  </>}>
    <form className="flex max-w-xl gap-2" onSubmit={event => { event.preventDefault(); setPage(0); setSearch(query); }}>
      <div className="relative min-w-0 flex-1"><Search className="absolute left-3 top-3 size-4 text-muted-foreground" /><Input aria-label={`Search ${title.toLowerCase()}`} className="h-11 pl-10" placeholder={`Search ${title.toLowerCase()}…`} value={query} onChange={event => setQuery(event.target.value)} /></div><Button type="submit" variant="outline" className="h-11">Search</Button>
    </form>
    {error ? <div role="alert" className="rounded-xl border border-destructive/25 bg-destructive/5 p-5"><h2 className="font-semibold">Couldn’t load {title.toLowerCase()}</h2><p className="mt-2 text-sm text-muted-foreground">{error.message}</p><Button variant="outline" className="mt-4" onClick={() => mutate()}>Try again</Button></div> : isLoading ? <div role="status" className="flex justify-center gap-3 rounded-xl border bg-card p-12"><Loader2 className="size-5 animate-spin" />Loading records…</div> : <section className="overflow-hidden rounded-2xl border bg-card shadow-sm">
      <Table><TableHeader><TableRow>{shown.map(column => <TableHead key={column.name}>{label(column.name)}</TableHead>)}{!readOnly && primaryKey && <TableHead className="text-right">Actions</TableHead>}</TableRow></TableHeader>
        <TableBody>{rows.map((row, index) => <TableRow key={primaryKey ? String(row[primaryKey]) : index}>{shown.map(column => <TableCell key={column.name} className="max-w-64 truncate" title={display(row[column.name])}>{display(row[column.name])}</TableCell>)}{!readOnly && primaryKey && <TableCell className="text-right"><Button variant="ghost" size="icon" aria-label={`Edit record ${row[primaryKey]}`} onClick={() => openEditor(row)}><Pencil className="size-4" /></Button><Button variant="ghost" size="icon" className="text-destructive" aria-label={`Delete record ${row[primaryKey]}`} onClick={() => setDeleteRow(row)}><Trash2 className="size-4" /></Button></TableCell>}</TableRow>)}</TableBody>
      </Table>
      {!rows.length && <div className="flex flex-col items-center p-12 text-center"><Inbox className="mb-4 size-9 text-muted-foreground" /><h2 className="font-semibold">No records found</h2><p className="mt-2 text-sm text-muted-foreground">{search ? "Try another search term." : "New records will appear here."}</p></div>}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t p-4 text-sm"><p className="text-muted-foreground">{total ? `${page * 25 + 1}–${Math.min((page + 1) * 25, total)} of ${total}` : "0 records"}</p><div className="flex gap-2"><Button variant="outline" size="sm" disabled={!page || isValidating} onClick={() => setPage(value => value - 1)}>Previous</Button><Button variant="outline" size="sm" disabled={(page + 1) * 25 >= total || isValidating} onClick={() => setPage(value => value + 1)}>Next</Button></div></div>
    </section>}
    <Dialog open={Boolean(editor)} onOpenChange={open => { if (!open && !saving) setEditor(null); }}><DialogContent className="max-h-[85dvh] overflow-y-auto sm:max-w-xl"><DialogHeader><DialogTitle>{editor?.row ? "Edit record" : "Add record"}</DialogTitle><DialogDescription>Required fields are marked with an asterisk.</DialogDescription></DialogHeader>
      <form onSubmit={save} className="space-y-4">{fields.map(column => <div className="space-y-2" key={column.name}><Label htmlFor={`field-${column.name}`}>{label(column.name)}{!column.isNullable && !column.defaultValue ? " *" : ""}</Label>
        {column.dataType === "boolean" ? <select id={`field-${column.name}`} className="h-11 w-full rounded-md border bg-background px-3 text-sm" value={String(form[column.name] ?? "")} onChange={event => setForm({ ...form, [column.name]: event.target.value === "" ? null : event.target.value === "true" })} required={!column.isNullable && !column.defaultValue}><option value="">Choose…</option><option value="true">Yes</option><option value="false">No</option></select> : <Input id={`field-${column.name}`} required={!column.isNullable && !column.defaultValue} type={/int|numeric|decimal|real|double/.test(column.dataType) ? "number" : "text"} step="any" value={form[column.name] == null ? "" : typeof form[column.name] === "object" ? JSON.stringify(form[column.name]) : String(form[column.name])} onChange={event => setForm({ ...form, [column.name]: event.target.value })} />}
      </div>)}{formError && <p role="alert" className="text-sm text-destructive">{formError}</p>}<div className="flex justify-end gap-2 pt-3"><Button type="button" variant="outline" disabled={saving} onClick={() => setEditor(null)}>Cancel</Button><Button type="submit" disabled={saving}>{saving ? "Saving…" : "Save record"}</Button></div></form>
    </DialogContent></Dialog>
    <AlertDialog open={Boolean(deleteRow)} onOpenChange={open => { if (!open && !saving) setDeleteRow(null); }}><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>Delete this record?</AlertDialogTitle><AlertDialogDescription>This permanently deletes the selected record. This action cannot be undone.</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel disabled={saving}>Cancel</AlertDialogCancel><AlertDialogAction disabled={saving} onClick={event => { event.preventDefault(); remove(); }}>{saving ? "Deleting…" : "Delete record"}</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog>
  </AdminPageShell>;
}
