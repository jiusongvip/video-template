import { useEffect, useState } from 'react';
import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { createFileRoute, useNavigate } from '@tanstack/react-router';
import {
  Ban,
  Copy,
  Download,
  List,
  Plus,
  RotateCcw,
  Undo2,
} from 'lucide-react';
import { toast } from 'sonner';

import { matchPermission } from '@/core/auth/rbac';
import { tDynamic } from '@/core/i18n/dynamic';
import {
  apiGet,
  apiPatch,
  apiPost,
  pageQuery,
  type PageResult,
} from '@/lib/api-client';
import { formatRedeemCode } from '@/lib/redeem-code';
import { formatDateTime } from '@/lib/time';
import { cn } from '@/lib/utils';
import { m } from '@/paraglide/messages.js';
import { useConfirm } from '@/hooks/use-confirm';
import { useUserPermissions } from '@/hooks/use-user-permissions';
import { DataTable, type Column } from '@/components/data-table';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { UserCell } from '@/components/user-cell';

import { redemptionGrantText } from '../-redeem-grant';

type Tab = 'batches' | 'codes' | 'records';
const TABS: Tab[] = ['batches', 'codes', 'records'];
const STATES = ['all', 'active', 'disabled', 'used_up', 'expired'] as const;
type StateFilter = (typeof STATES)[number];
const PAGE_SIZE = 20;
const ALL_BATCHES = '__all__';

/** A batch's note, or the tail of its number when it has none. */
function batchLabel(b: { batchNo: string; note: string }) {
  return b.note || `#${b.batchNo.slice(-6)}`;
}

interface CodeRow {
  id: string;
  code: string;
  batchNo: string;
  kind: 'product' | 'credits';
  productId: string;
  periods: number;
  credits: number;
  creditsValidDays: number;
  maxUses: number;
  usedCount: number;
  note: string | null;
  expiresAt: string | null;
  createdAt: string;
  productName?: string;
  interval?: string | null;
  intervalCount?: number | null;
  productCredits?: number;
  state: 'active' | 'disabled' | 'used_up' | 'expired';
}

interface RecordRow {
  id: string;
  code: string;
  userId: string;
  userEmail: string;
  userName: string | null;
  userImage: string | null;
  userAccountEmail: string | null;
  kind: string;
  planName: string;
  credits: number;
  durationCount: number | null;
  durationUnit: string | null;
  creditsValidDays: number | null;
  subscriptionNo: string;
  status: 'active' | 'revoked';
  revokedAt: string | null;
  createdAt: string;
}

interface BatchRow {
  batchNo: string;
  note: string;
  kind: 'product' | 'credits';
  productId: string;
  periods: number;
  credits: number;
  creditsValidDays: number;
  productName?: string;
  interval?: string | null;
  intervalCount?: number | null;
  productCredits?: number;
  expiresAt: string | null;
  createdAt: string;
  codes: number;
  maxUses: number;
  usedCount: number;
  disabled: number;
}

interface ProductOption {
  productId: string;
  name: string;
  type: string;
  interval: string | null;
  intervalCount: number | null;
  credits: number;
}

const num = (n: number) => n.toLocaleString();

/** "Pro × 2 months" / "1,000 credits · valid 30 days" */
function grantText(r: {
  kind: string;
  productName?: string;
  interval?: string | null;
  intervalCount?: number | null;
  periods: number;
  credits: number;
  creditsValidDays: number;
  productCredits?: number;
}) {
  if (r.kind === 'credits')
    return r.creditsValidDays
      ? m['admin.redeem_codes.grant_credits_days']({
          credits: num(r.credits),
          days: r.creditsValidDays,
        })
      : m['admin.redeem_codes.grant_credits']({ credits: num(r.credits) });
  if (r.interval)
    return m['admin.redeem_codes.grant_plan']({
      plan: r.productName || '',
      count: r.periods * (r.intervalCount || 1),
      unit: tDynamic(`admin.redeem_codes.unit_${r.interval}`),
    });
  return m['admin.redeem_codes.grant_product']({
    plan: r.productName || '',
    credits: num(r.productCredits || 0),
  });
}

const stateVariant = (s: string) =>
  s === 'active'
    ? 'default'
    : s === 'disabled' || s === 'revoked'
      ? 'destructive'
      : 'secondary';

function copy(text: string) {
  navigator.clipboard.writeText(text).then(
    () => toast.success(m['admin.redeem_codes.copied']()),
    () => toast.error(m['admin.redeem_codes.copy_failed']())
  );
}

function redeemLink(code: string) {
  return `${window.location.origin}/redeem?code=${formatRedeemCode(code)}`;
}

/** CSV of codes with ready-to-share redeem links. */
function downloadCodesCsv(codes: string[], name = 'redeem-codes') {
  const rows = [
    'code,link',
    ...codes.map((c) => `${formatRedeemCode(c)},${redeemLink(c)}`),
  ];
  const blob = new Blob([rows.join('\n') + '\n'], {
    type: 'text/csv;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${name}-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

/** Every code of a batch (admin lists cap pageSize at 100). */
async function fetchBatchCodes(batchNo: string) {
  const codes: string[] = [];
  for (let page = 1; ; page++) {
    const res = await apiGet<PageResult<CodeRow>>(
      `${pageQuery('/api/admin/redeem-codes', { page, pageSize: 100 })}&batchNo=${encodeURIComponent(batchNo)}`
    );
    codes.push(...res.items.map((r) => r.code));
    if (res.items.length < 100 || codes.length >= res.total) return codes;
  }
}

function RedeemCodesPage() {
  const search = Route.useSearch();
  const navigate = useNavigate({ from: '/admin/redeem-codes' });
  const tab: Tab = search.tab ?? 'batches';
  const go = (next: { tab?: Tab; batch?: string }) =>
    navigate({
      search: {
        tab: next.tab === 'batches' ? undefined : next.tab,
        search: undefined,
        batch: next.batch,
      },
    });

  const { data: perms } = useUserPermissions();
  const can = (code: string) =>
    perms?.permissions ? matchPermission(code, perms.permissions) : true;

  const [createOpen, setCreateOpen] = useState(false);
  const [created, setCreated] = useState<string[] | null>(null);

  return (
    <div className="space-y-6 p-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">
            {m['admin.redeem_codes.title']()}
          </h1>
          <p className="text-muted-foreground">
            {m['admin.redeem_codes.description']()}
          </p>
        </div>
        {can('admin.redeem_codes.create') && (
          <Button onClick={() => setCreateOpen(true)} className="gap-2">
            <Plus className="size-4" />
            {m['admin.redeem_codes.create_button']()}
          </Button>
        )}
      </div>

      <div className="border-border flex gap-1 overflow-x-auto overflow-y-hidden border-b">
        {TABS.map((t) => (
          <button
            key={t}
            onClick={() => go({ tab: t })}
            className={cn(
              '-mb-px border-b-2 px-4 py-2 text-sm font-medium whitespace-nowrap transition-colors',
              tab === t
                ? 'border-primary text-foreground'
                : 'text-muted-foreground hover:text-foreground border-transparent'
            )}
          >
            {tDynamic(`admin.redeem_codes.tab_${t}`)}
          </button>
        ))}
      </div>

      {tab === 'batches' ? (
        <BatchesTab
          canWrite={can('admin.redeem_codes.write')}
          onView={(batchNo) => go({ tab: 'codes', batch: batchNo })}
        />
      ) : tab === 'codes' ? (
        <CodesTab
          key={`codes-${search.batch ?? ''}`}
          initialSearch={search.search || ''}
          batchNo={search.batch}
          onBatchChange={(batch) => go({ tab: 'codes', batch })}
          canWrite={can('admin.redeem_codes.write')}
        />
      ) : (
        <RecordsTab
          key="records"
          initialSearch={search.search || ''}
          canRevoke={can('admin.redeem_codes.revoke')}
        />
      )}

      <CreateDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        onCreated={(codes) => {
          setCreateOpen(false);
          setCreated(codes);
        }}
      />
      <CreatedDialog codes={created} onClose={() => setCreated(null)} />
    </div>
  );
}

function useDebounced(value: string) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), 300);
    return () => clearTimeout(timer);
  }, [value]);
  return debounced;
}

function CodesTab({
  initialSearch,
  batchNo,
  onBatchChange,
  canWrite,
}: {
  initialSearch: string;
  batchNo?: string;
  onBatchChange: (batchNo: string | undefined) => void;
  canWrite: boolean;
}) {
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [state, setState] = useState<StateFilter>('all');
  const [search, setSearch] = useState(initialSearch);
  const debouncedSearch = useDebounced(search);
  useEffect(() => setPage(1), [debouncedSearch, state]);

  const listQuery = useQuery({
    queryKey: ['admin-redeem-codes', page, state, debouncedSearch, batchNo],
    queryFn: () => {
      let url = pageQuery('/api/admin/redeem-codes', {
        page,
        pageSize: PAGE_SIZE,
        search: debouncedSearch,
      });
      if (state !== 'all') url += `&status=${state}`;
      if (batchNo) url += `&batchNo=${encodeURIComponent(batchNo)}`;
      return apiGet<PageResult<CodeRow>>(url);
    },
    placeholderData: keepPreviousData,
  });

  // The newest 100 batches for the filter (older ones: open from Batches).
  const batchesQuery = useQuery({
    queryKey: ['admin-redeem-batches', 'options'],
    queryFn: () =>
      apiGet<PageResult<BatchRow>>(
        pageQuery('/api/admin/redeem-codes/batches', { page: 1, pageSize: 100 })
      ),
    staleTime: 60_000,
  });
  const batches = batchesQuery.data?.items ?? [];

  const statusMutation = useMutation({
    mutationFn: (vars: { ids: string[]; status: 'active' | 'disabled' }) =>
      apiPatch('/api/admin/redeem-codes', vars),
    onSuccess: (_, vars) => {
      toast.success(
        vars.status === 'disabled'
          ? m['admin.redeem_codes.disabled_success']()
          : m['admin.redeem_codes.enabled_success']()
      );
      queryClient.invalidateQueries({ queryKey: ['admin-redeem-codes'] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const columns: Column<CodeRow>[] = [
    {
      header: m['admin.redeem_codes.code_col'](),
      cell: (r) => (
        <div className="flex items-center gap-1">
          <code className="font-mono text-sm whitespace-nowrap">
            {formatRedeemCode(r.code)}
          </code>
          <Button
            variant="ghost"
            size="icon"
            className="size-6"
            aria-label={m['admin.redeem_codes.copy']()}
            onClick={() => copy(formatRedeemCode(r.code))}
          >
            <Copy className="size-3" />
          </Button>
        </div>
      ),
    },
    {
      header: m['admin.redeem_codes.grant_col'](),
      cell: (r) => <span className="text-sm">{grantText(r)}</span>,
    },
    {
      header: m['admin.redeem_codes.usage_col'](),
      className: 'w-[90px]',
      cell: (r) => (
        <span className="tabular-nums">
          {r.usedCount} / {r.maxUses}
        </span>
      ),
    },
    {
      header: m['admin.redeem_codes.status_col'](),
      cell: (r) => (
        <Badge variant={stateVariant(r.state)}>
          {tDynamic(`admin.redeem_codes.state_${r.state}`)}
        </Badge>
      ),
    },
    {
      header: m['admin.redeem_codes.note_col'](),
      cell: (r) => (
        <span className="text-muted-foreground text-sm">{r.note || '—'}</span>
      ),
    },
    {
      header: m['admin.redeem_codes.expires_col'](),
      cell: (r) => (
        <span className="text-muted-foreground text-sm">
          {r.expiresAt ? formatDateTime(r.expiresAt) : '—'}
        </span>
      ),
    },
    {
      header: m['admin.redeem_codes.created_col'](),
      cell: (r) => (
        <span className="text-muted-foreground text-sm">
          {formatDateTime(r.createdAt)}
        </span>
      ),
    },
    ...(canWrite
      ? [
          {
            header: m['admin.redeem_codes.actions_col'](),
            className: 'w-[80px]',
            cell: (r: CodeRow) =>
              r.state === 'disabled' ? (
                <Button
                  variant="ghost"
                  size="icon"
                  className="size-7"
                  title={m['admin.redeem_codes.enable']()}
                  onClick={() =>
                    statusMutation.mutate({ ids: [r.id], status: 'active' })
                  }
                >
                  <RotateCcw className="size-4" />
                </Button>
              ) : r.state === 'active' ? (
                <Button
                  variant="ghost"
                  size="icon"
                  className="size-7"
                  title={m['admin.redeem_codes.disable']()}
                  onClick={() =>
                    statusMutation.mutate({ ids: [r.id], status: 'disabled' })
                  }
                >
                  <Ban className="text-destructive size-4" />
                </Button>
              ) : null,
          },
        ]
      : []),
  ];

  return (
    <Card>
      <CardContent>
        <DataTable
          columns={columns}
          data={listQuery.data?.items ?? []}
          total={listQuery.data?.total ?? 0}
          page={page}
          pageSize={PAGE_SIZE}
          onPageChange={setPage}
          rowKey={(r) => r.id}
          emptyText={m['admin.redeem_codes.empty']()}
          search={search}
          onSearchChange={setSearch}
          searchPlaceholder={m['admin.redeem_codes.search_placeholder']()}
          onRefresh={() => listQuery.refetch()}
          loading={listQuery.isFetching || listQuery.isPending}
          toolbar={
            <>
              <Select
                value={batchNo ?? ALL_BATCHES}
                onValueChange={(v) =>
                  onBatchChange(v && v !== ALL_BATCHES ? v : undefined)
                }
              >
                <SelectTrigger className="h-8 w-[180px]">
                  <SelectValue>
                    {(v: string) =>
                      v === ALL_BATCHES
                        ? m['admin.redeem_codes.all_batches']()
                        : batchLabel(
                            batches.find((b) => b.batchNo === v) ?? {
                              batchNo: v,
                              note: listQuery.data?.items[0]?.note || '',
                            }
                          )
                    }
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={ALL_BATCHES}>
                    {m['admin.redeem_codes.all_batches']()}
                  </SelectItem>
                  {batches.map((b) => (
                    <SelectItem key={b.batchNo} value={b.batchNo}>
                      {batchLabel(b)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select
                value={state}
                onValueChange={(v) => setState((v as StateFilter) || 'all')}
              >
                <SelectTrigger className="h-8 w-[130px]">
                  <SelectValue>
                    {(v: string) => tDynamic(`admin.redeem_codes.state_${v}`)}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {STATES.map((s) => (
                    <SelectItem key={s} value={s}>
                      {tDynamic(`admin.redeem_codes.state_${s}`)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </>
          }
        />
      </CardContent>
    </Card>
  );
}

function BatchesTab({
  canWrite,
  onView,
}: {
  canWrite: boolean;
  onView: (batchNo: string) => void;
}) {
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounced(search);
  const [exporting, setExporting] = useState<string | null>(null);
  useEffect(() => setPage(1), [debouncedSearch]);

  const listQuery = useQuery({
    queryKey: ['admin-redeem-batches', page, debouncedSearch],
    queryFn: () =>
      apiGet<PageResult<BatchRow>>(
        pageQuery('/api/admin/redeem-codes/batches', {
          page,
          pageSize: PAGE_SIZE,
          search: debouncedSearch,
        })
      ),
    placeholderData: keepPreviousData,
  });

  const statusMutation = useMutation({
    mutationFn: (vars: { batchNo: string; status: 'active' | 'disabled' }) =>
      apiPatch('/api/admin/redeem-codes', vars),
    onSuccess: (_, vars) => {
      toast.success(
        vars.status === 'disabled'
          ? m['admin.redeem_codes.batch_disabled_success']()
          : m['admin.redeem_codes.batch_enabled_success']()
      );
      queryClient.invalidateQueries({ queryKey: ['admin-redeem-batches'] });
      queryClient.invalidateQueries({ queryKey: ['admin-redeem-codes'] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  async function exportBatch(r: BatchRow) {
    setExporting(r.batchNo);
    try {
      downloadCodesCsv(
        await fetchBatchCodes(r.batchNo),
        `redeem-codes-${r.batchNo}`
      );
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setExporting(null);
    }
  }

  const columns: Column<BatchRow>[] = [
    {
      header: m['admin.redeem_codes.batch_col'](),
      cell: (r) => (
        <div className="min-w-0">
          <div className="text-sm font-medium">
            {r.note || m['admin.redeem_codes.batch_untitled']()}
          </div>
          <div className="text-muted-foreground font-mono text-xs">
            {r.batchNo}
          </div>
        </div>
      ),
    },
    {
      header: m['admin.redeem_codes.grant_col'](),
      cell: (r) => <span className="text-sm">{grantText(r)}</span>,
    },
    {
      header: m['admin.redeem_codes.codes_col'](),
      className: 'w-[90px]',
      cell: (r) => <span className="tabular-nums">{num(r.codes)}</span>,
    },
    {
      header: m['admin.redeem_codes.usage_col'](),
      className: 'w-[110px]',
      cell: (r) => (
        <span className="tabular-nums">
          {num(r.usedCount)} / {num(r.maxUses)}
        </span>
      ),
    },
    {
      header: m['admin.redeem_codes.status_col'](),
      cell: (r) =>
        r.disabled >= r.codes ? (
          <Badge variant="destructive">
            {m['admin.redeem_codes.state_disabled']()}
          </Badge>
        ) : r.disabled > 0 ? (
          <Badge variant="secondary">
            {m['admin.redeem_codes.batch_partly_disabled']({
              count: r.disabled,
            })}
          </Badge>
        ) : r.expiresAt && new Date(r.expiresAt) <= new Date() ? (
          <Badge variant="secondary">
            {m['admin.redeem_codes.state_expired']()}
          </Badge>
        ) : r.usedCount >= r.maxUses ? (
          <Badge variant="secondary">
            {m['admin.redeem_codes.state_used_up']()}
          </Badge>
        ) : (
          <Badge>{m['admin.redeem_codes.state_active']()}</Badge>
        ),
    },
    {
      header: m['admin.redeem_codes.expires_col'](),
      cell: (r) => (
        <span className="text-muted-foreground text-sm">
          {r.expiresAt ? formatDateTime(r.expiresAt) : '—'}
        </span>
      ),
    },
    {
      header: m['admin.redeem_codes.created_col'](),
      cell: (r) => (
        <span className="text-muted-foreground text-sm">
          {formatDateTime(r.createdAt)}
        </span>
      ),
    },
    {
      header: m['admin.redeem_codes.actions_col'](),
      className: 'w-[120px]',
      cell: (r) => (
        <div className="flex items-center">
          <Button
            variant="ghost"
            size="icon"
            className="size-7"
            title={m['admin.redeem_codes.view_codes']()}
            onClick={() => onView(r.batchNo)}
          >
            <List className="size-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="size-7"
            title={m['admin.redeem_codes.download_csv']()}
            disabled={exporting === r.batchNo}
            onClick={() => exportBatch(r)}
          >
            <Download className="size-4" />
          </Button>
          {canWrite &&
            (r.disabled >= r.codes ? (
              <Button
                variant="ghost"
                size="icon"
                className="size-7"
                title={m['admin.redeem_codes.enable_batch']()}
                onClick={() =>
                  statusMutation.mutate({
                    batchNo: r.batchNo,
                    status: 'active',
                  })
                }
              >
                <RotateCcw className="size-4" />
              </Button>
            ) : (
              <Button
                variant="ghost"
                size="icon"
                className="size-7"
                title={m['admin.redeem_codes.disable_batch']()}
                onClick={() =>
                  statusMutation.mutate({
                    batchNo: r.batchNo,
                    status: 'disabled',
                  })
                }
              >
                <Ban className="text-destructive size-4" />
              </Button>
            ))}
        </div>
      ),
    },
  ];

  return (
    <Card>
      <CardContent>
        <DataTable
          columns={columns}
          data={listQuery.data?.items ?? []}
          total={listQuery.data?.total ?? 0}
          page={page}
          pageSize={PAGE_SIZE}
          onPageChange={setPage}
          rowKey={(r) => r.batchNo}
          emptyText={m['admin.redeem_codes.batches_empty']()}
          search={search}
          onSearchChange={setSearch}
          searchPlaceholder={m[
            'admin.redeem_codes.batches_search_placeholder'
          ]()}
          onRefresh={() => listQuery.refetch()}
          loading={listQuery.isFetching || listQuery.isPending}
        />
      </CardContent>
    </Card>
  );
}

function RecordsTab({
  initialSearch,
  canRevoke,
}: {
  initialSearch: string;
  canRevoke: boolean;
}) {
  const queryClient = useQueryClient();
  const { confirm, dialog: confirmDialog } = useConfirm();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState(initialSearch);
  const debouncedSearch = useDebounced(search);
  useEffect(() => setPage(1), [debouncedSearch]);

  const listQuery = useQuery({
    queryKey: ['admin-redeem-records', page, debouncedSearch],
    queryFn: () =>
      apiGet<PageResult<RecordRow>>(
        pageQuery('/api/admin/redeem-codes/records', {
          page,
          pageSize: PAGE_SIZE,
          search: debouncedSearch,
        })
      ),
    placeholderData: keepPreviousData,
  });

  const revokeMutation = useMutation({
    mutationFn: (id: string) =>
      apiPost<{ creditsRevoked: number }>('/api/admin/redeem-codes/records', {
        id,
      }),
    onSuccess: (data) => {
      toast.success(
        m['admin.redeem_codes.revoke_success']({
          credits: num(data?.creditsRevoked ?? 0),
        })
      );
      queryClient.invalidateQueries({ queryKey: ['admin-redeem-records'] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  async function revoke(r: RecordRow) {
    const ok = await confirm({
      title: m['admin.redeem_codes.revoke_title'](),
      description: m['admin.redeem_codes.revoke_description']({
        email: r.userEmail || r.userId,
      }),
      confirmLabel: m['admin.redeem_codes.revoke'](),
      destructive: true,
    });
    if (ok) revokeMutation.mutate(r.id);
  }

  const columns: Column<RecordRow>[] = [
    {
      header: m['admin.redeem_codes.redeemed_at_col'](),
      cell: (r) => (
        <span className="text-muted-foreground text-sm whitespace-nowrap">
          {formatDateTime(r.createdAt)}
        </span>
      ),
    },
    {
      header: m['admin.redeem_codes.user_col'](),
      cell: (r) => (
        <UserCell
          userId={r.userId}
          name={r.userName}
          email={r.userAccountEmail || r.userEmail}
          image={r.userImage}
        />
      ),
    },
    {
      header: m['admin.redeem_codes.code_col'](),
      cell: (r) => (
        <code className="font-mono text-sm whitespace-nowrap">
          {formatRedeemCode(r.code)}
        </code>
      ),
    },
    {
      header: m['admin.redeem_codes.granted_col'](),
      cell: (r) => <span className="text-sm">{redemptionGrantText(r)}</span>,
    },
    {
      header: m['admin.redeem_codes.status_col'](),
      cell: (r) => (
        <Badge variant={stateVariant(r.status)}>
          {tDynamic(`admin.redeem_codes.record_${r.status}`)}
        </Badge>
      ),
    },
    ...(canRevoke
      ? [
          {
            header: m['admin.redeem_codes.actions_col'](),
            className: 'w-[80px]',
            cell: (r: RecordRow) =>
              r.status === 'active' ? (
                <Button
                  variant="ghost"
                  size="icon"
                  className="size-7"
                  title={m['admin.redeem_codes.revoke']()}
                  disabled={revokeMutation.isPending}
                  onClick={() => revoke(r)}
                >
                  <Undo2 className="text-destructive size-4" />
                </Button>
              ) : null,
          },
        ]
      : []),
  ];

  return (
    <Card>
      <CardContent>
        <DataTable
          columns={columns}
          data={listQuery.data?.items ?? []}
          total={listQuery.data?.total ?? 0}
          page={page}
          pageSize={PAGE_SIZE}
          onPageChange={setPage}
          rowKey={(r) => r.id}
          emptyText={m['admin.redeem_codes.records_empty']()}
          search={search}
          onSearchChange={setSearch}
          searchPlaceholder={m[
            'admin.redeem_codes.records_search_placeholder'
          ]()}
          onRefresh={() => listQuery.refetch()}
          loading={listQuery.isFetching || listQuery.isPending}
        />
        {confirmDialog}
      </CardContent>
    </Card>
  );
}

interface CreateState {
  kind: 'product' | 'credits';
  productId: string;
  periods: string;
  credits: string;
  creditsValidDays: string;
  count: string;
  maxUses: string;
  expiresAt: string;
  note: string;
}
const emptyCreate: CreateState = {
  kind: 'product',
  productId: '',
  periods: '1',
  credits: '1000',
  creditsValidDays: '0',
  count: '10',
  maxUses: '1',
  expiresAt: '',
  note: '',
};

function CreateDialog({
  open,
  onOpenChange,
  onCreated,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated: (codes: string[]) => void;
}) {
  const queryClient = useQueryClient();
  const [form, setForm] = useState<CreateState>(emptyCreate);
  const set = (patch: Partial<CreateState>) =>
    setForm((f) => ({ ...f, ...patch }));

  const optionsQuery = useQuery({
    queryKey: ['admin-redeem-options'],
    queryFn: () =>
      apiGet<{ products: ProductOption[] }>('/api/admin/redeem-codes/options'),
    enabled: open,
    staleTime: 5 * 60_000,
  });
  const products = optionsQuery.data?.products ?? [];
  const product = products.find((p) => p.productId === form.productId);

  useEffect(() => {
    if (!open) setForm(emptyCreate);
  }, [open]);
  useEffect(() => {
    if (open && !form.productId && products[0])
      set({ productId: products[0].productId });
  }, [open, products, form.productId]);

  const mutation = useMutation({
    mutationFn: () => {
      const int = (v: string) => Math.trunc(Number(v));
      return apiPost<{ batchNo: string; codes: string[] }>(
        '/api/admin/redeem-codes',
        {
          kind: form.kind,
          ...(form.kind === 'product'
            ? {
                productId: form.productId,
                ...(product?.interval ? { periods: int(form.periods) } : {}),
              }
            : {
                credits: int(form.credits),
                creditsValidDays: int(form.creditsValidDays),
              }),
          count: int(form.count),
          maxUses: int(form.maxUses),
          // The whole chosen day, in the admin's time zone.
          expiresAt: form.expiresAt
            ? new Date(`${form.expiresAt}T23:59:59`).toISOString()
            : null,
          ...(form.note.trim() ? { note: form.note.trim() } : {}),
        }
      );
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['admin-redeem-codes'] });
      queryClient.invalidateQueries({ queryKey: ['admin-redeem-batches'] });
      onCreated(data.codes);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const numberField = (
    key: keyof CreateState,
    label: string,
    props: { min: number; max: number; hint?: string }
  ) => (
    <div className="space-y-1.5">
      <Label htmlFor={`redeem-${key}`}>{label}</Label>
      <Input
        id={`redeem-${key}`}
        type="number"
        min={props.min}
        max={props.max}
        value={form[key]}
        onChange={(e) => set({ [key]: e.target.value })}
        required
      />
      {props.hint && (
        <p className="text-muted-foreground text-xs">{props.hint}</p>
      )}
    </div>
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{m['admin.redeem_codes.create_title']()}</DialogTitle>
          <DialogDescription>
            {m['admin.redeem_codes.create_description']()}
          </DialogDescription>
        </DialogHeader>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            mutation.mutate();
          }}
          className="space-y-4"
        >
          <div className="space-y-1.5">
            <Label>{m['admin.redeem_codes.kind_label']()}</Label>
            <Select
              value={form.kind}
              onValueChange={(v) =>
                set({ kind: (v as CreateState['kind']) || 'product' })
              }
            >
              <SelectTrigger className="w-full">
                <SelectValue>
                  {(v: string) => tDynamic(`admin.redeem_codes.kind_${v}`)}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                {(['product', 'credits'] as const).map((k) => (
                  <SelectItem key={k} value={k}>
                    {tDynamic(`admin.redeem_codes.kind_${k}`)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {form.kind === 'product' ? (
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5 sm:col-span-2">
                <Label>{m['admin.redeem_codes.product_label']()}</Label>
                <Select
                  value={form.productId}
                  onValueChange={(v) => set({ productId: v || '' })}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue>
                      {(v: string) => {
                        const p = products.find((x) => x.productId === v);
                        return p ? productLabel(p) : '—';
                      }}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {products.map((p) => (
                      <SelectItem key={p.productId} value={p.productId}>
                        {productLabel(p)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              {product?.interval &&
                numberField(
                  'periods',
                  m['admin.redeem_codes.periods_label'](),
                  {
                    min: 1,
                    max: 120,
                    hint: m['admin.redeem_codes.periods_hint']({
                      unit: tDynamic(
                        `admin.redeem_codes.unit_${product.interval}`
                      ),
                    }),
                  }
                )}
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              {numberField('credits', m['admin.redeem_codes.credits_label'](), {
                min: 1,
                max: 100_000_000,
              })}
              {numberField(
                'creditsValidDays',
                m['admin.redeem_codes.valid_days_label'](),
                {
                  min: 0,
                  max: 36_500,
                  hint: m['admin.redeem_codes.valid_days_hint'](),
                }
              )}
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            {numberField('count', m['admin.redeem_codes.count_label'](), {
              min: 1,
              max: 500,
            })}
            {numberField('maxUses', m['admin.redeem_codes.max_uses_label'](), {
              min: 1,
              max: 1_000_000,
              hint: m['admin.redeem_codes.max_uses_hint'](),
            })}
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="redeem-expires">
                {m['admin.redeem_codes.expires_label']()}
              </Label>
              <Input
                id="redeem-expires"
                type="date"
                value={form.expiresAt}
                onChange={(e) => set({ expiresAt: e.target.value })}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="redeem-note">
                {m['admin.redeem_codes.note_label']()}
              </Label>
              <Input
                id="redeem-note"
                value={form.note}
                maxLength={500}
                onChange={(e) => set({ note: e.target.value })}
                placeholder={m['admin.redeem_codes.note_placeholder']()}
              />
            </div>
          </div>
          <p className="text-muted-foreground text-xs">
            {m['admin.redeem_codes.batch_hint']()}
          </p>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              {m['admin.redeem_codes.cancel']()}
            </Button>
            <Button
              type="submit"
              disabled={
                mutation.isPending ||
                (form.kind === 'product' && !form.productId)
              }
            >
              {mutation.isPending
                ? m['admin.redeem_codes.creating']()
                : m['admin.redeem_codes.create_submit']()}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function productLabel(p: ProductOption) {
  const per = p.interval
    ? ` · ${p.intervalCount && p.intervalCount > 1 ? `${p.intervalCount} ` : ''}${tDynamic(`admin.redeem_codes.unit_${p.interval}`)}`
    : '';
  return `${p.name}${per} (${p.productId})`;
}

function CreatedDialog({
  codes,
  onClose,
}: {
  codes: string[] | null;
  onClose: () => void;
}) {
  const formatted = (codes ?? []).map(formatRedeemCode);

  const download = () => downloadCodesCsv(codes ?? []);

  return (
    <Dialog open={!!codes} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {m['admin.redeem_codes.created_title']({ count: formatted.length })}
          </DialogTitle>
          <DialogDescription>
            {m['admin.redeem_codes.created_description']()}
          </DialogDescription>
        </DialogHeader>
        <Textarea
          readOnly
          value={formatted.join('\n')}
          className="h-56 font-mono text-sm"
          onFocus={(e) => e.currentTarget.select()}
        />
        <DialogFooter>
          <Button variant="outline" className="gap-2" onClick={download}>
            <Download className="size-4" />
            {m['admin.redeem_codes.download_csv']()}
          </Button>
          <Button className="gap-2" onClick={() => copy(formatted.join('\n'))}>
            <Copy className="size-4" />
            {m['admin.redeem_codes.copy_all']()}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export const Route = createFileRoute('/admin/redeem-codes')({
  validateSearch: (search: Record<string, unknown>) => ({
    tab:
      search.tab === 'codes' || search.tab === 'records'
        ? (search.tab as Tab)
        : undefined,
    search: typeof search.search === 'string' ? search.search : undefined,
    batch: typeof search.batch === 'string' ? search.batch : undefined,
  }),
  component: RedeemCodesPage,
});
