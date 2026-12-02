import { createFileRoute } from '@tanstack/react-router';
import { isSameOriginRequest } from '@/server/same-origin';
import { userFeatureEnabled } from '@/server/user-features';
import { and, count, desc, eq } from 'drizzle-orm';

import { getAuth } from '@/core/auth';
import { db } from '@/core/db';
import { redeemCode, redeemRecord } from '@/config/db/schema';
import { describeRedemption, redeem } from '@/modules/redeem-codes/service';
import { enforceMinIntervalRateLimit } from '@/lib/rate-limit';
import { respData, respErr, respPage } from '@/lib/resp';

// POST /api/redeem { code } — redeem a code for the signed-in user.
async function POST({ request }: { request: Request }) {
  // Guessing codes is the abuse to stop: by IP first, then by account.
  const limited = enforceMinIntervalRateLimit(request, {
    intervalMs: 1000,
    keyPrefix: 'redeem',
  });
  if (limited) return limited;

  if (!isSameOriginRequest(request))
    return respErr('Same-origin request required', { status: 403 });

  try {
    if (!(await userFeatureEnabled('redeem_enabled')))
      return respErr('Redeem codes are not available', { status: 404 });

    const session = await getAuth().api.getSession({
      headers: request.headers,
    });
    if (!session?.user) return respErr('Unauthorized', { status: 401 });

    const userLimited = enforceMinIntervalRateLimit(request, {
      intervalMs: 3000,
      keyPrefix: 'redeem',
      extraKey: session.user.id,
    });
    if (userLimited) return userLimited;

    const body = (await request.json().catch(() => null)) as {
      code?: unknown;
    } | null;
    const result = await redeem({
      userId: session.user.id,
      userEmail: session.user.email,
      code: body?.code,
    });
    // Refusals are an ordinary answer (code 0) so the page can explain them.
    return respData(result);
  } catch (error) {
    console.error('[redeem]', error);
    return respErr('Redeem failed');
  }
}

// GET /api/redeem?page=&pageSize= — the signed-in user's own redemptions.
async function GET({ request }: { request: Request }) {
  try {
    if (!(await userFeatureEnabled('redeem_enabled')))
      return respErr('Redeem codes are not available', { status: 404 });
    const session = await getAuth().api.getSession({
      headers: request.headers,
    });
    if (!session?.user) return respErr('Unauthorized', { status: 401 });

    const { searchParams } = new URL(request.url);
    const page = Math.max(1, parseInt(searchParams.get('page') || '1') || 1);
    const pageSize = Math.min(
      50,
      Math.max(1, parseInt(searchParams.get('pageSize') || '10') || 10)
    );
    const where = and(eq(redeemRecord.userId, session.user.id));
    const [{ total }] = await db()
      .select({ total: count() })
      .from(redeemRecord)
      .where(where);
    const rows = await db()
      .select({
        id: redeemRecord.id,
        code: redeemRecord.code,
        kind: redeemRecord.kind,
        planName: redeemRecord.planName,
        credits: redeemRecord.credits,
        status: redeemRecord.status,
        createdAt: redeemRecord.createdAt,
        productId: redeemRecord.productId,
        periods: redeemCode.periods,
        creditsValidDays: redeemCode.creditsValidDays,
      })
      .from(redeemRecord)
      .leftJoin(redeemCode, eq(redeemCode.id, redeemRecord.codeId))
      .where(where)
      .orderBy(desc(redeemRecord.createdAt))
      .limit(pageSize)
      .offset((page - 1) * pageSize);
    return respPage(
      rows.map(
        ({
          productId,
          periods,
          creditsValidDays,
          ...row
        }: {
          productId: string;
          periods: number | null;
          creditsValidDays: number | null;
          kind: string;
          [key: string]: unknown;
        }) => ({
          ...row,
          ...describeRedemption({
            kind: row.kind,
            productId,
            periods,
            creditsValidDays,
          }),
        })
      ),
      Number(total)
    );
  } catch (error) {
    console.error('[redeem] history', error);
    return respErr('Unable to load redemptions');
  }
}

export const Route = createFileRoute('/api/redeem')({
  server: { handlers: { GET, POST } },
});
