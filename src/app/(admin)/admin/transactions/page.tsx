"use client"

import React, { useState } from "react"
import useSWR from "swr"
import { toast } from "sonner"
import { adminFetcher, exportToCsv, formatCurrency, formatDateTime } from "@/lib/admin-fetcher"
import { AdminPageShell, AdminTableShell, AdminTableHeader, EmptyState, StatCard } from "@/components/admin/AdminPageShell"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Skeleton } from "@/components/ui/skeleton"
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table"
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select"
import {
  Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle,
} from "@/components/ui/dialog"
import { Search, Download, RefreshCw, Eye, ArrowLeftRight, TrendingUp, CheckCircle2, Clock, XCircle, Edit3, DollarSign, Trash2 } from "lucide-react"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"

interface AdminTransaction {
  id: string
  user_id: string
  type: string
  amount: number
  status: string
  reference: string
  description: string | null
  currency: string | null
  metadata: any
  created_at: string
  user_email: string | null
  user_first_name: string | null
  user_last_name: string | null
}

interface TransactionsResponse {
  success: boolean
  transactions: AdminTransaction[]
  total: number
}

const PAGE_SIZE = 25

function statusVariant(s: string): "default" | "secondary" | "destructive" | "outline" {
  const v = s?.toUpperCase()
  if (v === "SUCCESS" || v === "COMPLETED") return "default"
  if (v === "PENDING"  || v === "PROCESSING") return "secondary"
  if (v === "FAILED"   || v === "CANCELLED")  return "destructive"
  return "outline"
}

export default function AdminTransactionsPage() {
  const [search, setSearch] = useState("")
  const [query, setQuery]   = useState("")
  const [status, setStatus] = useState("all")
  const [type, setType]     = useState("all")
  const [page, setPage]     = useState(1)
  const [detail, setDetail] = useState<AdminTransaction | null>(null)
  const [actionLoading, setActionLoading] = useState<null | "verify" | "cancel" | "update" | "refund" | "delete">(null)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [editMode, setEditMode] = useState(false)
  const [editData, setEditData] = useState({ status: "", amount: "", currency: "", description: "" })
  const [refundReason, setRefundReason] = useState("")
  const [selectedTxIds, setSelectedTxIds] = useState<Set<string>>(new Set())
  const [bulkAction, setBulkAction] = useState("")
  const [bulkReason, setBulkReason] = useState("")

  const params = new URLSearchParams()
  if (query)          params.set("q", query)
  if (status !== "all") params.set("status", status)
  if (type   !== "all") params.set("type", type)
  params.set("limit",  String(PAGE_SIZE))
  params.set("offset", String((page - 1) * PAGE_SIZE))

  const { data, error, isLoading, mutate } = useSWR<TransactionsResponse>(
    `/api/admin/transactions?${params}`,
    adminFetcher
  )

  const txns  = data?.transactions ?? []
  const total = data?.total ?? 0
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))

  async function runAction(action: "verify" | "cancel") {
    if (!detail) return
    setActionLoading(action)
    try {
      const res = await fetch(`/api/admin/transactions/${detail.id}/action`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      })
      const result = await res.json()
      if (result.success) {
        toast.success(result.message || (action === "verify" ? "Transaction verified" : "Transaction cancelled"))
        setDetail(null)
        mutate()
      } else {
        toast.error(result.error || "Action failed")
      }
    } catch {
      toast.error("Network error — please try again")
    } finally {
      setActionLoading(null)
    }
  }

  async function updateTransaction() {
    if (!detail) return
    setActionLoading("update")
    try {
      const res = await fetch(`/api/admin/transactions/${detail.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: editData.status || undefined,
          amount: editData.amount ? Number(editData.amount) : undefined,
          currency: editData.currency || undefined,
          description: editData.description || undefined,
        }),
      })
      const result = await res.json()
      if (result.success) {
        toast.success("Transaction updated")
        setDetail(null)
        setEditMode(false)
        setEditData({ status: "", amount: "", currency: "", description: "" })
        mutate()
      } else {
        toast.error(result.error || "Update failed")
      }
    } catch {
      toast.error("Network error — please try again")
    } finally {
      setActionLoading(null)
    }
  }

  async function refundTransaction() {
    if (!detail) return
    setActionLoading("refund")
    try {
      const res = await fetch(`/api/admin/transactions/${detail.id}/refund`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refundReason }),
      })
      const result = await res.json()
      if (result.success) {
        toast.success(`Refunded ${formatCurrency(result.amount)} to user wallet`)
        setDetail(null)
        setRefundReason("")
        mutate()
      } else {
        toast.error(result.error || "Refund failed")
      }
    } catch {
      toast.error("Network error — please try again")
    } finally {
      setActionLoading(null)
    }
  }

  async function deleteTransaction() {
    if (!detail) return
    setActionLoading("delete")
    try {
      const res = await fetch(`/api/admin/transactions/${detail.id}`, { method: "DELETE" })
      const result = await res.json()
      if (result.success) {
        toast.success("Transaction deleted")
        setDetail(null)
        setConfirmDelete(false)
        mutate()
      } else {
        toast.error(result.error || "Delete failed")
      }
    } catch {
      toast.error("Network error — please try again")
    } finally {
      setActionLoading(null)
    }
  }

  async function executeBulkAction() {
    if (selectedTxIds.size === 0 || !bulkAction) return
    const confirmed = confirm(`Confirm ${bulkAction} for ${selectedTxIds.size} transactions?`)
    if (!confirmed) return
    
    setActionLoading("update")
    try {
      const res = await fetch(`/api/admin/transactions/bulk-action`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: bulkAction,
          transactionIds: Array.from(selectedTxIds),
          status: bulkAction === "update-status" ? "completed" : undefined,
          reason: bulkReason,
        }),
      })
      const result = await res.json()
      if (result.success) {
        toast.success(`Bulk action completed: ${result.processed}/${result.total} succeeded`)
        setSelectedTxIds(new Set())
        setBulkAction("")
        setBulkReason("")
        mutate()
      } else {
        toast.error(result.error || "Bulk action failed")
      }
    } catch {
      toast.error("Network error — please try again")
    } finally {
      setActionLoading(null)
    }
  }

  const successCount = txns.filter((t) => t.status?.toUpperCase() === "SUCCESS" || t.status?.toUpperCase() === "COMPLETED").length
  const pendingCount = txns.filter((t) => t.status?.toUpperCase() === "PENDING").length
  const revenue      = txns
    .filter((t) => t.status?.toUpperCase() === "SUCCESS" || t.status?.toUpperCase() === "COMPLETED")
    .reduce((s, t) => s + Number(t.amount ?? 0), 0)

  return (
    <AdminPageShell
      title="Transactions"
      description="All platform transactions across users"
      icon={ArrowLeftRight}
      actions={
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => mutate()} disabled={isLoading}>
            <RefreshCw className={`h-4 w-4 mr-1.5 ${isLoading ? "animate-spin" : ""}`} />
            Refresh
          </Button>
          <Button
            variant="outline" size="sm"
            onClick={() => {
              if (!txns.length) { toast.info("No transactions to export"); return }
              exportToCsv(`transactions-${new Date().toISOString().slice(0, 10)}.csv`,
                txns.map((t) => ({ id: t.id, reference: t.reference, user: t.user_email || t.user_id, type: t.type, amount: t.amount, status: t.status, created: t.created_at })))
              toast.success(`Exported ${txns.length} transactions`)
            }}
          >
            <Download className="h-4 w-4 mr-1.5" /> Export
          </Button>
        </div>
      }
    >
      {/* Bulk Action Toolbar */}
      {selectedTxIds.size > 0 && (
        <div className="bg-muted/50 border border-border rounded-lg p-4 flex items-center gap-4">
          <p className="text-sm font-medium flex-1">{selectedTxIds.size} transaction(s) selected</p>
          <Select value={bulkAction} onValueChange={setBulkAction}>
            <SelectTrigger className="h-9 w-40"><SelectValue placeholder="Select action..." /></SelectTrigger>
            <SelectContent>
              <SelectItem value="update-status">Update Status</SelectItem>
              <SelectItem value="refund">Refund All</SelectItem>
            </SelectContent>
          </Select>
          <Button size="sm" variant="secondary" onClick={() => setSelectedTxIds(new Set())}>Clear</Button>
          <Button size="sm" onClick={executeBulkAction} disabled={!bulkAction || actionLoading !== null}>
            {actionLoading === "update" ? <RefreshCw className="h-4 w-4 animate-spin mr-1.5" /> : null}
            Execute
          </Button>
        </div>
      )}

      {/* Stats */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <StatCard label="Total"     value={isLoading ? <Skeleton className="h-8 w-16" /> : total.toLocaleString()}          icon={ArrowLeftRight} />
        <StatCard label="Successful" value={isLoading ? <Skeleton className="h-8 w-16" /> : successCount.toLocaleString()} icon={CheckCircle2}   accent />
        <StatCard label="Pending"   value={isLoading ? <Skeleton className="h-8 w-16" /> : pendingCount.toLocaleString()}   icon={Clock} />
        <StatCard label="Revenue"   value={isLoading ? <Skeleton className="h-8 w-24" /> : formatCurrency(revenue)}         icon={TrendingUp}     accent />
      </div>

      {/* Table */}
      <AdminTableShell>
        <AdminTableHeader>
          <div className="flex flex-wrap items-center gap-2 flex-1">
            <form onSubmit={(e) => { e.preventDefault(); setPage(1); setQuery(search.trim()) }} className="flex gap-2">
              <div className="relative">
                <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Reference, email..."
                  className="pl-8 h-9 w-56"
                />
              </div>
              <Button type="submit" variant="secondary" size="sm" className="h-9">Search</Button>
            </form>
            <Select value={status} onValueChange={(v) => { setStatus(v); setPage(1) }}>
              <SelectTrigger className="h-9 w-36"><SelectValue placeholder="All statuses" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All statuses</SelectItem>
                {["success","pending","failed","cancelled","processing"].map((s) => (
                  <SelectItem key={s} value={s} className="capitalize">{s}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={type} onValueChange={(v) => { setType(v); setPage(1) }}>
              <SelectTrigger className="h-9 w-32"><SelectValue placeholder="All types" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All types</SelectItem>
                {["data","airtime","wallet","bill","verification","referral"].map((t) => (
                  <SelectItem key={t} value={t} className="capitalize">{t}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <p className="text-xs text-muted-foreground shrink-0">
            Page {page}/{totalPages} — {total.toLocaleString()} total
          </p>
        </AdminTableHeader>

        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-10">
                  <input type="checkbox" className="h-4 w-4 rounded" checked={selectedTxIds.size === txns.length && txns.length > 0} onChange={(e) => {
                    if (e.target.checked) setSelectedTxIds(new Set(txns.map(t => t.id)))
                    else setSelectedTxIds(new Set())
                  }} />
                </TableHead>
                <TableHead>Reference</TableHead>
                <TableHead>User</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Amount</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Description</TableHead>
                <TableHead>Date</TableHead>
                <TableHead className="text-right">Details</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                Array.from({ length: 8 }).map((_, i) => (
                  <TableRow key={i}>
                    {Array.from({ length: 8 }).map((__, j) => (
                      <TableCell key={j}><Skeleton className="h-4 w-full" /></TableCell>
                    ))}
                  </TableRow>
                ))
              ) : error ? (
                <TableRow>
                  <TableCell colSpan={8} className="text-center text-destructive py-10">
                    {(error as any).message || "Failed to load transactions"}
                  </TableCell>
                </TableRow>
              ) : txns.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={8}>
                    <EmptyState icon={ArrowLeftRight} title="No transactions found" description="Try adjusting your filters" />
                  </TableCell>
                </TableRow>
              ) : (
                txns.map((t) => (
                  <TableRow key={t.id} className="group">
                    <TableCell className="w-10">
                      <input type="checkbox" className="h-4 w-4 rounded" checked={selectedTxIds.has(t.id)} onChange={(e) => {
                        const newSet = new Set(selectedTxIds)
                        if (e.target.checked) newSet.add(t.id)
                        else newSet.delete(t.id)
                        setSelectedTxIds(newSet)
                      }} />
                    </TableCell>
                    <TableCell className="font-mono text-xs max-w-[120px] truncate">{t.reference || "—"}</TableCell>
                    <TableCell className="text-sm">
                      {t.user_email ? (
                        <div>
                          <p className="font-medium text-foreground">{t.user_first_name} {t.user_last_name}</p>
                          <p className="text-xs text-muted-foreground truncate max-w-[140px]">{t.user_email}</p>
                        </div>
                      ) : <span className="text-muted-foreground text-xs">{t.user_id?.slice(0, 8)}…</span>}
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline" className="text-xs capitalize">{t.type}</Badge>
                    </TableCell>
                    <TableCell className="font-semibold text-sm">{formatCurrency(Number(t.amount ?? 0))}</TableCell>
                    <TableCell>
                      <Badge variant={statusVariant(t.status)} className="text-xs capitalize">{t.status}</Badge>
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground max-w-[160px] truncate">
                      {t.description || "—"}
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground whitespace-nowrap">
                      {formatDateTime(t.created_at)}
                    </TableCell>
                    <TableCell>
                      <div className="flex justify-end opacity-0 group-hover:opacity-100 transition-opacity">
                        <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => setDetail(t)}>
                          <Eye className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-border px-4 py-3">
            <p className="text-xs text-muted-foreground">Page {page} of {totalPages}</p>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Previous</Button>
              <Button variant="outline" size="sm" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>Next</Button>
            </div>
          </div>
        )}
      </AdminTableShell>

      {/* Detail Dialog */}
      <Dialog open={!!detail} onOpenChange={() => { setDetail(null); setEditMode(false); setEditData({ status: "", amount: "", currency: "", description: "" }); setRefundReason(""); setConfirmDelete(false) }}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editMode ? "Edit Transaction" : "Transaction Details"}</DialogTitle>
            <DialogDescription className="font-mono text-xs">{detail?.reference || detail?.id}</DialogDescription>
          </DialogHeader>
          {detail && (
            <div className="space-y-4 text-sm">
              {editMode ? (
                <div className="space-y-4 border-b border-border pb-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <Label>Status</Label>
                      <Select value={editData.status} onValueChange={(v) => setEditData({ ...editData, status: v })}>
                        <SelectTrigger className="mt-1.5"><SelectValue placeholder="No change" /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="">No change</SelectItem>
                          <SelectItem value="pending">Pending</SelectItem>
                          <SelectItem value="completed">Completed</SelectItem>
                          <SelectItem value="failed">Failed</SelectItem>
                          <SelectItem value="cancelled">Cancelled</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div>
                      <Label>Amount</Label>
                      <Input type="number" value={editData.amount} onChange={(e) => setEditData({ ...editData, amount: e.target.value })} placeholder="No change" className="mt-1.5" />
                    </div>
                    <div>
                      <Label>Currency</Label>
                      <Input value={editData.currency} onChange={(e) => setEditData({ ...editData, currency: e.target.value })} placeholder="No change" className="mt-1.5" />
                    </div>
                  </div>
                  <div>
                    <Label>Description</Label>
                    <Textarea value={editData.description} onChange={(e) => setEditData({ ...editData, description: e.target.value })} placeholder="No change" className="mt-1.5" rows={3} />
                  </div>
                  <div className="flex gap-2">
                    <Button size="sm" onClick={updateTransaction} disabled={actionLoading !== null}>
                      {actionLoading === "update" ? <RefreshCw className="h-4 w-4 animate-spin mr-1.5" /> : <CheckCircle2 className="h-4 w-4 mr-1.5" />}
                      Save Changes
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => setEditMode(false)}>Cancel</Button>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-x-6 gap-y-3">
                  {[
                    ["ID",          detail.id],
                    ["Type",        detail.type],
                    ["Amount",      formatCurrency(Number(detail.amount))],
                    ["Status",      detail.status],
                    ["Currency",    detail.currency ?? "GHS"],
                    ["User",        detail.user_email ?? detail.user_id],
                    ["Description", detail.description ?? "—"],
                    ["Date",        formatDateTime(detail.created_at)],
                  ].map(([label, value]) => (
                    <div key={label}>
                      <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground mb-0.5">{label}</p>
                      <p className="font-medium break-all">{value}</p>
                    </div>
                  ))}
                </div>
              )}

              {detail.metadata?.admin_notes && !editMode && (
                <div className="border-t border-border pt-4">
                  <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground mb-2">Admin Notes</p>
                  <pre className="text-xs bg-muted rounded p-3 overflow-auto max-h-32">{JSON.stringify(detail.metadata.admin_notes, null, 2)}</pre>
                </div>
              )}

              {!editMode && (
                <div className="border-t border-border pt-4 space-y-4">
                  <div className="flex flex-wrap gap-2">
                    <Button size="sm" variant="secondary" onClick={() => { setEditMode(true); setEditData({ status: detail.status, amount: String(detail.amount), currency: detail.currency || "", description: detail.description || "" }) }}>
                      <Edit3 className="h-4 w-4 mr-1.5" /> Edit
                    </Button>
                    <Button size="sm" variant="destructive" onClick={() => setRefundReason(refundReason ? "" : "pending")}>
                      <DollarSign className="h-4 w-4 mr-1.5" /> Refund
                    </Button>
                    <Button size="sm" variant="outline" className="text-destructive border-destructive/40 hover:bg-destructive/10 hover:text-destructive" onClick={() => setConfirmDelete(true)}>
                      <Trash2 className="h-4 w-4 mr-1.5" /> Delete
                    </Button>
                  </div>

                  {confirmDelete && (
                    <div className="rounded-lg border border-destructive/40 bg-destructive/5 p-3 space-y-2">
                      <p className="text-sm font-medium text-destructive">
                        Permanently delete this transaction? This cannot be undone.
                      </p>
                      <div className="flex gap-2">
                        <Button size="sm" variant="destructive" onClick={deleteTransaction} disabled={actionLoading !== null}>
                          {actionLoading === "delete" ? <RefreshCw className="h-4 w-4 animate-spin mr-1.5" /> : <Trash2 className="h-4 w-4 mr-1.5" />}
                          Confirm Delete
                        </Button>
                        <Button size="sm" variant="outline" onClick={() => setConfirmDelete(false)}>Cancel</Button>
                      </div>
                    </div>
                  )}

                  {refundReason !== "" && (
                    <div className="space-y-2">
                      <Label>Refund Reason</Label>
                      <Textarea value={refundReason} onChange={(e) => setRefundReason(e.target.value)} placeholder="Enter refund reason..." rows={2} />
                      <div className="flex gap-2">
                        <Button size="sm" onClick={refundTransaction} disabled={actionLoading !== null}>
                          {actionLoading === "refund" ? <RefreshCw className="h-4 w-4 animate-spin mr-1.5" /> : <CheckCircle2 className="h-4 w-4 mr-1.5" />}
                          Confirm Refund
                        </Button>
                        <Button size="sm" variant="outline" onClick={() => setRefundReason("")}>Cancel</Button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </AdminPageShell>
  )
}
