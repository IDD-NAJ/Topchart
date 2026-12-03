'use client'

import {
  AdminPageShell,
  AdminTableShell,
  AdminTableHeader,
  EmptyState,
  StatCard,
} from '@/components/admin/AdminPageShell'
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { Switch } from '@/components/ui/switch'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Textarea } from '@/components/ui/textarea'
import { adminFetcher,adminMutate } from '@/lib/admin-fetcher'
import { Image, RefreshCw, Plus, Pencil, Eye, Trash2, Search, X, UserPlus } from 'lucide-react'
import { useEffect,useRef,useState } from 'react'
import { toast } from 'sonner'
import useSWR from 'swr'

interface UserSearchResult {
  id: string
  first_name: string | null
  last_name: string | null
  email: string
}

function UserTargetPicker({
  value,
  onChange,
}: {
  value: string // comma-separated UUIDs
  onChange: (v: string) => void
}) {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<UserSearchResult[]>([])
  const [searching, setSearching] = useState(false)
  const [showDropdown, setShowDropdown] = useState(false)
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const selectedIds = value
    ? value.split(',').map((s) => s.trim()).filter(Boolean)
    : []

  const [resolvedUsers, setResolvedUsers] = useState<Map<string, string>>(new Map())

  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current)
    if (query.length < 2) { setResults([]); setShowDropdown(false); return }
    debounceRef.current = setTimeout(async () => {
      setSearching(true)
      try {
        const res = await fetch(`/api/admin/users?q=${encodeURIComponent(query)}&limit=10`, { credentials: 'include' })
        const data = await res.json()
        const users: UserSearchResult[] = Array.isArray(data.users) ? data.users : []
        setResults(users)
        setShowDropdown(users.length > 0)
        // Cache display names
        setResolvedUsers((prev) => {
          const next = new Map(prev)
          users.forEach((u) => {
            const name = [u.first_name, u.last_name].filter(Boolean).join(' ') || u.email
            next.set(u.id, name)
          })
          return next
        })
      } catch {
        setResults([])
      } finally {
        setSearching(false)
      }
    }, 300)
  }, [query])

  const addUser = (user: UserSearchResult) => {
    if (selectedIds.includes(user.id)) return
    const name = [user.first_name, user.last_name].filter(Boolean).join(' ') || user.email
    setResolvedUsers((prev) => new Map(prev).set(user.id, name))
    onChange([...selectedIds, user.id].join(', '))
    setQuery('')
    setResults([])
    setShowDropdown(false)
  }

  const removeUser = (id: string) => {
    onChange(selectedIds.filter((s) => s !== id).join(', '))
  }

  return (
    <div className="space-y-2">
      {/* Selected users */}
      {selectedIds.length > 0 && (
        <div className="flex flex-wrap gap-1.5 p-2 rounded-lg border bg-muted/20 min-h-[40px]">
          {selectedIds.map((id) => (
            <span
              key={id}
              className="inline-flex items-center gap-1 rounded-full bg-primary/10 text-primary text-xs px-2 py-0.5 font-medium"
            >
              {resolvedUsers.get(id) ?? id.slice(0, 8) + '…'}
              <button aria-label="Remove recipient" type="button" onClick={() => removeUser(id)} className="hover:text-destructive transition-colors">
                <X className="h-2.5 w-2.5" />
              </button>
            </span>
          ))}
        </div>
      )}

      {/* Search input */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground pointer-events-none" />
        <Input
          className="pl-9 h-9 text-sm"
          placeholder="Search users by name or email…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onFocus={() => results.length > 0 && setShowDropdown(true)}
          onBlur={() => setTimeout(() => setShowDropdown(false), 150)}
        />
        {searching && (
          <RefreshCw className="absolute right-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground animate-spin" />
        )}
        {showDropdown && (
          <div className="absolute z-50 top-full mt-1 left-0 right-0 bg-card border border-border rounded-lg shadow-lg overflow-hidden max-h-48 overflow-y-auto">
            {results.map((user) => {
              const name = [user.first_name, user.last_name].filter(Boolean).join(' ')
              const alreadySelected = selectedIds.includes(user.id)
              return (
                <button
                  key={user.id}
                  type="button"
                  onMouseDown={() => addUser(user)}
                  disabled={alreadySelected}
                  className="w-full text-left px-3 py-2 hover:bg-muted/50 transition-colors flex items-center justify-between gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <div>
                    <p className="text-sm font-medium">{name || user.email}</p>
                    <p className="text-xs text-muted-foreground truncate">{user.email}</p>
                  </div>
                  {alreadySelected ? (
                    <Badge variant="secondary" className="text-xs shrink-0">Added</Badge>
                  ) : (
                    <UserPlus className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                  )}
                </button>
              )
            })}
          </div>
        )}
      </div>
      <p className="text-xs text-muted-foreground">
        {selectedIds.length} user{selectedIds.length !== 1 ? 's' : ''} selected
      </p>
    </div>
  )
}

interface PopupBanner {
  id: string
  title: string
  content: string
  image_url?: string | null
  link_url?: string | null
  link_text?: string | null
  target_type: string
  target_user_ids?: string[]
  target_segment?: string | null
  is_active: boolean
  start_date: string
  end_date?: string | null
  priority: number
  show_once_per_session: boolean
  dismissible: boolean
  created_at: string
  updated_at: string
  dismissals?: number
}

interface BannersResponse {
  success: boolean
  data?: PopupBanner[]
}

const defaultForm = {
  title: '',
  content: '',
  image_url: '',
  link_url: '',
  link_text: '',
  target_type: 'all',
  target_user_ids: '',
  target_segment: '',
  is_active: true,
  start_date: new Date().toISOString().split('T')[0],
  end_date: '',
  priority: 0,
  show_once_per_session: true,
  dismissible: true,
}

export default function AdminBannersPage() {
  const [editBanner, setEditBanner] = useState<PopupBanner | null>(null)
  const [form, setForm] = useState(defaultForm)
  const [preview, setPreview] = useState<PopupBanner | null>(null)
  const [saving, setSaving] = useState(false)
  const [deleteConfirm, setDeleteConfirm] = useState<PopupBanner | null>(null)

  const { data, error, isLoading, mutate } = useSWR<BannersResponse>(
    '/api/admin/popup-banners',
    adminFetcher
  )
  const banners = data?.data || []

  const openEdit = (b: PopupBanner) => {
    setForm({
      title: b.title,
      content: b.content,
      image_url: b.image_url || '',
      link_url: b.link_url || '',
      link_text: b.link_text || '',
      target_type: b.target_type,
      target_user_ids: (b.target_user_ids || []).join(','),
      target_segment: b.target_segment || '',
      is_active: b.is_active,
      start_date: b.start_date.split('T')[0],
      end_date: b.end_date?.split('T')[0] || '',
      priority: b.priority,
      show_once_per_session: b.show_once_per_session,
      dismissible: b.dismissible,
    })
    setEditBanner(b)
  }

  const openNew = () => {
    setForm(defaultForm)
    setEditBanner({} as PopupBanner)
  }

  const handleSave = async () => {
    if (!form.title || !form.content) {
      toast.error('Title and content are required')
      return
    }

    setSaving(true)
    try {
      const payload = {
        title: form.title,
        content: form.content,
        image_url: form.image_url || null,
        link_url: form.link_url || null,
        link_text: form.link_text || null,
        target_type: form.target_type,
        target_user_ids: form.target_user_ids
          ? form.target_user_ids.split(',').map((id) => id.trim())
          : [],
        target_segment: form.target_segment || null,
        is_active: form.is_active,
        start_date: form.start_date,
        end_date: form.end_date || null,
        priority: Number(form.priority),
        show_once_per_session: form.show_once_per_session,
        dismissible: form.dismissible,
      }

      if (editBanner?.id) {
        // Update
        const res = await adminMutate(
          `/api/admin/popup-banners`,
          'PUT',
          { id: editBanner.id, updates: payload }
        )
        if (res.success) {
          toast.success('Banner updated')
          setEditBanner(null)
          mutate()
        } else {
          toast.error(res.error || 'Failed to update')
        }
      } else {
        // Create
        const res = await adminMutate(
          '/api/admin/popup-banners',
          'POST',
          payload
        )
        if (res.success) {
          toast.success('Banner created')
          setEditBanner(null)
          mutate()
        } else {
          toast.error(res.error || 'Failed to create')
        }
      }
    } catch (e: any) {
      toast.error(e.message || 'Something went wrong')
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (b: PopupBanner) => {
    try {
      const res = await adminMutate(
        `/api/admin/popup-banners?id=${b.id}`,
        'DELETE',
        {}
      )
      if (res.success) {
        toast.success('Banner deleted')
        mutate()
      } else {
        toast.error(res.error || 'Failed to delete')
      }
      setDeleteConfirm(null)
    } catch (e: any) {
      toast.error(e.message || 'Failed to delete')
    }
  }

  const activeCount = banners.filter((b) => b.is_active).length

  return (
    <AdminPageShell
      title="Popup Banners"
      description="Create and manage popup banners for users or all visitors"
      icon={Image}
      actions={
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => mutate()}>
            <RefreshCw className="w-4 h-4 mr-1.5" />
            Refresh
          </Button>
          <Button size="sm" onClick={openNew}>
            <Plus className="w-4 h-4 mr-1.5" />
            New Banner
          </Button>
        </div>
      }
    >
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <StatCard label="Total Banners" value={banners.length} icon={Image} />
        <StatCard label="Active" value={activeCount} icon={Eye} accent />
        <StatCard
          label="Average Priority"
          value={
            banners.length > 0
              ? Math.round(banners.reduce((s, b) => s + b.priority, 0) / banners.length)
              : 0
          }
        />
        <StatCard
          label="Total Dismissals"
          value={banners.reduce((s, b) => s + (b.dismissals || 0), 0)}
        />
      </div>

      <AdminTableShell>
        <AdminTableHeader>
          <p className="text-sm font-semibold">
            {banners.length} banner{banners.length !== 1 ? 's' : ''}
          </p>
        </AdminTableHeader>

        {isLoading ? (
          <div className="p-4 space-y-3">
            {[...Array(5)].map((_, i) => (
              <Skeleton key={i} className="h-10 w-full" />
            ))}
          </div>
        ) : error ? (
          <EmptyState
            icon={Image}
            title="Failed to load banners"
            description={error.message}
          />
        ) : banners.length === 0 ? (
          <EmptyState
            icon={Image}
            title="No banners yet"
            description="Create your first popup banner to get started"
          />
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Title</TableHead>
                  <TableHead>Target Type</TableHead>
                  <TableHead>Priority</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Dates</TableHead>
                  <TableHead>Dismissals</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {banners.map((b) => (
                  <TableRow key={b.id}>
                    <TableCell>
                      <div>
                        <p className="font-medium max-w-[200px] truncate">
                          {b.title}
                        </p>
                        <p className="text-xs text-muted-foreground max-w-[200px] truncate">
                          {b.content.substring(0, 50)}...
                        </p>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline" className="capitalize">
                        {b.target_type}
                      </Badge>
                    </TableCell>
                    <TableCell className="font-mono">{b.priority}</TableCell>
                    <TableCell>
                      <Badge
                        variant={b.is_active ? 'default' : 'secondary'}
                        className="text-xs"
                      >
                        {b.is_active ? 'Active' : 'Inactive'}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground whitespace-nowrap">
                      {new Date(b.start_date).toLocaleDateString()} to{' '}
                      {b.end_date
                        ? new Date(b.end_date).toLocaleDateString()
                        : '∞'}
                    </TableCell>
                    <TableCell className="text-sm font-medium">
                      {b.dismissals || 0}
                    </TableCell>
                    <TableCell className="text-right space-x-1">
                      <Button aria-label="View details"
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7"
                        onClick={() => setPreview(b)}
                      >
                        <Eye className="w-3.5 h-3.5" />
                      </Button>
                      <Button aria-label="Edit record"
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7"
                        onClick={() => openEdit(b)}
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </Button>
                      <Button aria-label="Delete record"
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 text-destructive hover:text-destructive"
                        onClick={() => setDeleteConfirm(b)}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </AdminTableShell>

      {/* Edit/Create Dialog */}
      <Dialog
        open={!!editBanner}
        onOpenChange={(o) => !o && setEditBanner(null)}
      >
        <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {editBanner?.id ? 'Edit Banner' : 'Create Banner'}
            </DialogTitle>
            <DialogDescription>
              Configure when and where this banner will be displayed
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            {/* Basic Info */}
            <div className="space-y-1.5">
              <Label>Title *</Label>
              <Input
                value={form.title}
                onChange={(e) =>
                  setForm((f) => ({ ...f, title: e.target.value }))
                }
                placeholder="Banner title"
              />
            </div>

            <div className="space-y-1.5">
              <Label>Content *</Label>
              <Textarea
                value={form.content}
                onChange={(e) =>
                  setForm((f) => ({ ...f, content: e.target.value }))
                }
                placeholder="Banner message"
                rows={3}
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label>Image URL</Label>
                <Input
                  value={form.image_url}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, image_url: e.target.value }))
                  }
                  placeholder="https://..."
                />
              </div>
              <div className="space-y-1.5">
                <Label>Link URL</Label>
                <Input
                  value={form.link_url}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, link_url: e.target.value }))
                  }
                  placeholder="/dashboard"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>Link Text / CTA Button</Label>
              <Input
                value={form.link_text}
                onChange={(e) =>
                  setForm((f) => ({ ...f, link_text: e.target.value }))
                }
                placeholder="Learn More"
              />
            </div>

            {/* Targeting */}
            <div className="pt-4 border-t">
              <h3 className="font-semibold mb-3">Targeting</h3>

              <div className="grid grid-cols-2 gap-4 mb-4">
                <div className="space-y-1.5">
                  <Label>Target Type</Label>
                  <Select
                    value={form.target_type}
                    onValueChange={(v) =>
                      setForm((f) => ({ ...f, target_type: v }))
                    }
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Users</SelectItem>
                      <SelectItem value="specific">Specific Users</SelectItem>
                      <SelectItem value="segment">User Segment</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label>Priority</Label>
                  <Input
                    type="number"
                    value={form.priority}
                    onChange={(e) =>
                      setForm((f) => ({
                        ...f,
                        priority: Number(e.target.value),
                      }))
                    }
                    min="0"
                  />
                </div>
              </div>

              {form.target_type === 'specific' && (
                <div className="space-y-1.5">
                  <Label>Target Users</Label>
                  <UserTargetPicker
                    value={form.target_user_ids}
                    onChange={(v) => setForm((f) => ({ ...f, target_user_ids: v }))}
                  />
                </div>
              )}

              {form.target_type === 'segment' && (
                <div className="space-y-1.5">
                  <Label>Segment</Label>
                  <Input
                    value={form.target_segment}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, target_segment: e.target.value }))
                    }
                    placeholder="e.g. premium, new_users"
                  />
                </div>
              )}
            </div>

            {/* Schedule */}
            <div className="pt-4 border-t">
              <h3 className="font-semibold mb-3">Schedule</h3>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label>Start Date</Label>
                  <Input
                    type="date"
                    value={form.start_date}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, start_date: e.target.value }))
                    }
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>End Date (optional)</Label>
                  <Input
                    type="date"
                    value={form.end_date}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, end_date: e.target.value }))
                    }
                  />
                </div>
              </div>
            </div>

            {/* Settings */}
            <div className="pt-4 border-t space-y-3">
              <h3 className="font-semibold">Settings</h3>

              <div className="flex items-center justify-between rounded-lg border p-3">
                <div>
                  <p className="text-sm font-medium">Active</p>
                  <p className="text-xs text-muted-foreground">
                    Display this banner
                  </p>
                </div>
                <Switch
                  checked={form.is_active}
                  onCheckedChange={(c) =>
                    setForm((f) => ({ ...f, is_active: c }))
                  }
                />
              </div>

              <div className="flex items-center justify-between rounded-lg border p-3">
                <div>
                  <p className="text-sm font-medium">Show Once Per Session</p>
                  <p className="text-xs text-muted-foreground">
                    Only display once per user session
                  </p>
                </div>
                <Switch
                  checked={form.show_once_per_session}
                  onCheckedChange={(c) =>
                    setForm((f) => ({
                      ...f,
                      show_once_per_session: c,
                    }))
                  }
                />
              </div>

              <div className="flex items-center justify-between rounded-lg border p-3">
                <div>
                  <p className="text-sm font-medium">Dismissible</p>
                  <p className="text-xs text-muted-foreground">
                    Allow users to close this banner
                  </p>
                </div>
                <Switch
                  checked={form.dismissible}
                  onCheckedChange={(c) =>
                    setForm((f) => ({ ...f, dismissible: c }))
                  }
                />
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setEditBanner(null)}>
              Cancel
            </Button>
            <Button onClick={handleSave} disabled={saving}>
              {saving ? 'Saving...' : editBanner?.id ? 'Update' : 'Create'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Preview Dialog */}
      <Dialog open={!!preview} onOpenChange={(o) => !o && setPreview(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Preview</DialogTitle>
          </DialogHeader>
          {preview && (
            <div className="rounded-lg border bg-muted/30 p-6 space-y-3">
              {preview.image_url && (
                <img
                  src={preview.image_url}
                  alt={preview.title}
                  className="w-full rounded"
                />
              )}
              <h3 className="text-xl font-bold">{preview.title}</h3>
              <p className="text-sm text-muted-foreground">
                {preview.content}
              </p>
              {preview.link_text && (
                <a
                  href={preview.link_url || '#'}
                  className="inline-block rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:opacity-90"
                >
                  {preview.link_text}
                </a>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation */}
      <AlertDialog
        open={!!deleteConfirm}
        onOpenChange={(o) => !o && setDeleteConfirm(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Banner?</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete "{deleteConfirm?.title}"? This
              action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => deleteConfirm && handleDelete(deleteConfirm)}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </AdminPageShell>
  )
}
