import { useState } from 'react';
import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { createFileRoute, useNavigate } from '@tanstack/react-router';
import { toast } from 'sonner';

import { tDynamic } from '@/core/i18n/dynamic';
import { ApiError, apiGet, apiPost, type PageResult } from '@/lib/api-client';
import { formatRedeemCode } from '@/lib/redeem-code';
import { formatDateTime } from '@/lib/time';
import { m } from '@/paraglide/messages.js';
import { DataTable, type Column } from '@/components/data-table';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';

import { redemptionGrantText } from '../-redeem-grant';
import { FeatureGate } from './-feature-gate';

type RedeemResult =
  | { ok: true; credits: number; planName?: string; periodEnd?: string }
  | { ok: false; error: string; planName?: string };

interface RedemptionRow {
  id: string;
  code: string;
  planName: string;
  credits: number;
  durationCount: number | null;
  durationUnit: string | null;
  creditsValidDays: number | null;
  status: 'active' | 'revoked';
  createdAt: string;
}

const PAGE_SIZE = 10;

function RedeemPage() {
  const queryClient = useQueryClient();
  const { code: fromLink } = Route.useSearch();
  const navigate = useNavigate({ from: '/settings/redeem' });
  const [code, setCode] = useState(fromLink || '');
  const [page, setPage] = useState(1);

  const history = useQuery({
    queryKey: ['user-redemptions', page],
    queryFn: () =>
      apiGet<PageResult<RedemptionRow>>(
        `/api/redeem?page=${page}&pageSize=${PAGE_SIZE}`
      ),
    placeholderData: keepPreviousData,
  });

  const mutation = useMutation({
    mutationFn: (value: string) =>
      apiPost<RedeemResult>('/api/redeem', { code: value }),
    onSuccess: (result) => {
      if (!result.ok) {
        toast.error(
          result.error === 'different_plan'
            ? m['settings.redeem.error_different_plan']({
                plan: result.planName || '',
              })
            : tDynamic(`settings.redeem.error_${result.error}`)
        );
        return;
      }
      toast.success(
        result.planName && result.periodEnd
          ? m['settings.redeem.success_plan']({
              plan: result.planName,
              date: new Date(result.periodEnd).toLocaleDateString(),
            })
          : m['settings.redeem.success_credits']({
              credits: result.credits.toLocaleString(),
            })
      );
      setCode('');
      // Drop ?code= so a reload doesn't fill the used code back in.
      if (fromLink) navigate({ search: { code: undefined }, replace: true });
      setPage(1);
      queryClient.invalidateQueries({ queryKey: ['user-redemptions'] });
      queryClient.invalidateQueries({ queryKey: ['billing'] });
      queryClient.invalidateQueries({ queryKey: ['user-credits'] });
    },
    onError: (err) =>
      toast.error(
        err instanceof ApiError && err.message
          ? err.message
          : m['settings.redeem.error_unavailable']()
      ),
  });

  const columns: Column<RedemptionRow>[] = [
    {
      header: m['settings.redeem.redeemed_at'](),
      cell: (r) => (
        <span className="text-muted-foreground text-sm whitespace-nowrap">
          {formatDateTime(r.createdAt)}
        </span>
      ),
    },
    {
      header: m['settings.redeem.code'](),
      cell: (r) => (
        <code className="font-mono text-sm whitespace-nowrap">
          {formatRedeemCode(r.code)}
        </code>
      ),
    },
    {
      header: m['settings.redeem.granted'](),
      cell: (r) => <span className="text-sm">{redemptionGrantText(r)}</span>,
    },
    {
      header: m['settings.redeem.status'](),
      cell: (r) => (
        <Badge variant={r.status === 'active' ? 'default' : 'destructive'}>
          {tDynamic(`settings.redeem.status_${r.status}`)}
        </Badge>
      ),
    },
  ];

  return (
    <div className="space-y-6 p-6">
      <div>
        <h1 className="text-2xl font-bold">{m['settings.redeem.title']()}</h1>
        <p className="text-muted-foreground">
          {m['settings.redeem.description']()}
        </p>
      </div>

      <Card className="max-w-2xl">
        <CardHeader>
          <CardTitle>{m['settings.redeem.form_title']()}</CardTitle>
          <CardDescription>{m['settings.redeem.hint']()}</CardDescription>
        </CardHeader>
        <CardContent>
          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (code.trim()) mutation.mutate(code.trim());
            }}
          >
            <Input
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="XXXX-XXXX-XXXX"
              aria-label={m['settings.redeem.form_title']()}
              autoComplete="off"
              spellCheck={false}
              maxLength={64}
              className="font-mono uppercase"
            />
            <Button type="submit" disabled={mutation.isPending || !code.trim()}>
              {mutation.isPending
                ? m['settings.redeem.submitting']()
                : m['settings.redeem.submit']()}
            </Button>
          </form>
        </CardContent>
      </Card>

      <div className="space-y-3">
        <h2 className="text-lg font-semibold">
          {m['settings.redeem.history_title']()}
        </h2>
        <Card>
          <CardContent>
            <DataTable
              columns={columns}
              data={history.data?.items ?? []}
              total={history.data?.total ?? 0}
              page={page}
              pageSize={PAGE_SIZE}
              onPageChange={setPage}
              rowKey={(r) => r.id}
              emptyText={m['settings.redeem.history_empty']()}
              loading={history.isFetching || history.isPending}
            />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

export const Route = createFileRoute('/settings/redeem')({
  // ?code= comes from a /redeem link and fills in the form.
  validateSearch: (search: Record<string, unknown>) => ({
    code:
      typeof search.code === 'string' && search.code
        ? search.code.slice(0, 64)
        : undefined,
  }),
  component: () => (
    <FeatureGate feature="redeem">
      <RedeemPage />
    </FeatureGate>
  ),
});
