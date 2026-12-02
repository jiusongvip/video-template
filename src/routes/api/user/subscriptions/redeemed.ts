import { createFileRoute } from '@tanstack/react-router';

import { getAuth } from '@/core/auth';
import { getActiveRedeemSubscription } from '@/modules/subscriptions/service';
import { respData, respErr } from '@/lib/resp';

// GET /api/user/subscriptions/redeemed — the redeemed plan still running, if
// any. It runs alongside a paid subscription, so pages can mention it.
async function GET({ request }: { request: Request }) {
  try {
    const session = await getAuth().api.getSession({
      headers: request.headers,
    });
    if (!session?.user) return respErr('Unauthorized', { status: 401 });
    const sub = await getActiveRedeemSubscription(session.user.id);
    return respData(
      sub
        ? {
            planName: sub.planName || sub.productName || '',
            currentPeriodEnd: sub.currentPeriodEnd,
          }
        : null
    );
  } catch (error: any) {
    return respErr(error.message || 'Internal error');
  }
}

export const Route = createFileRoute('/api/user/subscriptions/redeemed')({
  server: { handlers: { GET } },
});
