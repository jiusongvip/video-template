import { useQuery } from '@tanstack/react-query';

import { apiGet } from '@/lib/api-client';

/**
 * The signed-in user's redeemed plan while it lasts, or null. A redeemed plan
 * runs alongside a paid subscription, so pricing and billing mention it.
 */
export function useRedeemedPlan(enabled = true) {
  const query = useQuery({
    queryKey: ['billing', 'redeemed'],
    queryFn: () =>
      apiGet<{ planName: string; currentPeriodEnd: string } | null>(
        '/api/user/subscriptions/redeemed'
      ),
    enabled,
    staleTime: 60_000,
  });
  // No plan comes back as `[]` (respData's null fallback).
  return query.data && 'planName' in query.data ? query.data : null;
}
