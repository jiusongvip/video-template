import { createFileRoute } from '@tanstack/react-router';
import {
  and,
  count,
  desc,
  eq,
  gt,
  like,
  lte,
  ne,
  or,
  type SQL,
} from 'drizzle-orm';

import { getAuth } from '@/core/auth';
import { db } from '@/core/db';
import { subscription } from '@/config/db/schema';
import {
  effectiveSubscriptionStatus,
  REDEEM_PROVIDER,
} from '@/lib/redeem-code';
import { respErr, respPage } from '@/lib/resp';

async function GET({ request }: { request: Request }) {
  try {
    const auth = getAuth();
    const session = await auth.api.getSession({ headers: request.headers });
    if (!session?.user) return respErr('Unauthorized');

    const { searchParams } = new URL(request.url);
    const page = Math.max(1, parseInt(searchParams.get('page') || '1'));
    const pageSize = Math.min(
      100,
      Math.max(1, parseInt(searchParams.get('pageSize') || '20'))
    );
    const offset = (page - 1) * pageSize;

    const status = searchParams.get('status');
    const search = searchParams.get('search');

    const conditions: SQL[] = [eq(subscription.userId, session.user.id)];
    if (status && status !== 'all') {
      // A redeemed subscription past its end is expired, whatever the row says.
      const now = new Date();
      const ended = and(
        eq(subscription.paymentProvider, REDEEM_PROVIDER),
        eq(subscription.status, 'active'),
        lte(subscription.currentPeriodEnd, now)
      )!;
      if (status === 'active')
        conditions.push(
          eq(subscription.status, 'active'),
          or(
            ne(subscription.paymentProvider, REDEEM_PROVIDER),
            gt(subscription.currentPeriodEnd, now)
          )!
        );
      else if (status === 'expired')
        conditions.push(or(eq(subscription.status, 'expired'), ended)!);
      else conditions.push(eq(subscription.status, status));
    }
    if (search) {
      conditions.push(
        or(
          like(subscription.subscriptionNo, `%${search}%`),
          like(subscription.planName, `%${search}%`),
          like(subscription.productName, `%${search}%`)
        )!
      );
    }

    const where = and(...conditions);

    const [totalResult] = await db()
      .select({ count: count() })
      .from(subscription)
      .where(where);

    const rows = await db()
      .select()
      .from(subscription)
      .where(where)
      .orderBy(desc(subscription.createdAt))
      .limit(pageSize)
      .offset(offset);

    // A redeemed subscription past its end reads as expired.
    const now = new Date();
    return respPage(
      rows.map((r: typeof subscription.$inferSelect) => ({
        ...r,
        status: effectiveSubscriptionStatus(r, now),
      })),
      totalResult.count
    );
  } catch (error: any) {
    return respErr(error.message || 'Internal error');
  }
}

export const Route = createFileRoute('/api/user/subscriptions/')({
  server: {
    handlers: { GET },
  },
});
