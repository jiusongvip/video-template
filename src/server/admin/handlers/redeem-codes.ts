import {
  and,
  count,
  countDistinct,
  desc,
  eq,
  getTableColumns,
  gt,
  isNull,
  lte,
  max,
  min,
  or,
  sql,
  sum,
  type SQL,
} from 'drizzle-orm';

import { db } from '@/core/db';
import {
  redeemCode,
  redeemRecord,
  user,
  type RedeemCode,
} from '@/config/db/schema';
import { listPricingProducts } from '@/config/pricing';
import {
  describeRedemption,
  generateRedeemCodes,
  getRedeemableProduct,
  revokeRedemption,
  setRedeemBatchStatus,
  setRedeemCodesStatus,
} from '@/modules/redeem-codes/service';
import { normalizeRedeemCode } from '@/lib/redeem-code';
import { respData, respErr, respOk, respPage } from '@/lib/resp';
import { keywordMatch } from '@/lib/sql-search';

import type { AdminHandlerContext } from '../types';

function paging(searchParams: URLSearchParams) {
  const page = Math.max(1, parseInt(searchParams.get('page') || '1') || 1);
  const pageSize = Math.min(
    100,
    Math.max(1, parseInt(searchParams.get('pageSize') || '20') || 20)
  );
  return { page, pageSize, offset: (page - 1) * pageSize };
}

/** What a code grants, for display (the catalog may have changed since). */
function grantOf(row: { kind: string; productId: string }) {
  if (row.kind !== 'product') return {};
  const product = getRedeemableProduct(row.productId);
  return {
    productName: product?.planName || product?.productName || row.productId,
    interval: product?.plan?.interval ?? null,
    intervalCount: product?.plan?.intervalCount ?? null,
    productCredits: product?.credits ?? 0,
  };
}

/** 'active' | 'disabled' | 'used_up' | 'expired', as of now. */
function stateOf(
  row: {
    status: string;
    usedCount: number;
    maxUses: number;
    expiresAt: Date | null;
  },
  now: Date
) {
  if (row.status === 'disabled') return 'disabled';
  if (row.usedCount >= row.maxUses) return 'used_up';
  if (row.expiresAt && row.expiresAt.getTime() <= now.getTime())
    return 'expired';
  return 'active';
}

// GET /api/admin/redeem-codes
export async function LIST({ request }: AdminHandlerContext) {
  try {
    const { searchParams } = new URL(request.url);
    const { page, pageSize, offset } = paging(searchParams);
    const now = new Date();
    const conditions: (SQL | undefined)[] = [];

    const search = searchParams.get('search');
    if (search?.trim()) {
      // Codes are shown with dashes; match the stored form too.
      const asCode = normalizeRedeemCode(search);
      conditions.push(
        or(
          keywordMatch(search, {
            contains: [redeemCode.note],
            exact: [redeemCode.batchNo],
          }),
          asCode
            ? keywordMatch(asCode, { contains: [redeemCode.code] })
            : undefined
        )
      );
    }
    const batchNo = searchParams.get('batchNo');
    if (batchNo) conditions.push(eq(redeemCode.batchNo, batchNo));

    const notExpired = or(
      isNull(redeemCode.expiresAt),
      gt(redeemCode.expiresAt, now)
    );
    const left = sql`${redeemCode.usedCount} < ${redeemCode.maxUses}`;
    switch (searchParams.get('status')) {
      case 'active':
        conditions.push(eq(redeemCode.status, 'active'), left, notExpired);
        break;
      case 'disabled':
        conditions.push(eq(redeemCode.status, 'disabled'));
        break;
      case 'used_up':
        conditions.push(sql`${redeemCode.usedCount} >= ${redeemCode.maxUses}`);
        break;
      case 'expired':
        conditions.push(lte(redeemCode.expiresAt, now), left);
        break;
    }
    const where = and(...conditions);

    const [{ total }] = await db()
      .select({ total: count() })
      .from(redeemCode)
      .where(where);
    const rows = await db()
      .select()
      .from(redeemCode)
      .where(where)
      .orderBy(desc(redeemCode.createdAt), redeemCode.code)
      .limit(pageSize)
      .offset(offset);

    return respPage(
      rows.map((row: RedeemCode) => ({
        ...row,
        ...grantOf(row),
        state: stateOf(row, now),
      })),
      Number(total)
    );
  } catch (error: any) {
    return respErr(error.message || 'Internal error');
  }
}

// GET /api/admin/redeem-codes/batches — one row per generation.
export async function BATCHES({ request }: AdminHandlerContext) {
  try {
    const { searchParams } = new URL(request.url);
    const { page, pageSize, offset } = paging(searchParams);
    const where = keywordMatch(searchParams.get('search'), {
      contains: [redeemCode.note],
      exact: [redeemCode.batchNo],
    });

    const [{ total }] = await db()
      .select({ total: countDistinct(redeemCode.batchNo) })
      .from(redeemCode)
      .where(where);
    // Every code of a batch shares its grant, note and expiry, so min()
    // reads them.
    const createdAt = min(redeemCode.createdAt);
    const rows = await db()
      .select({
        batchNo: redeemCode.batchNo,
        note: min(redeemCode.note),
        kind: min(redeemCode.kind),
        productId: min(redeemCode.productId),
        periods: min(redeemCode.periods),
        credits: min(redeemCode.credits),
        creditsValidDays: min(redeemCode.creditsValidDays),
        expiresAt: max(redeemCode.expiresAt),
        createdAt,
        codes: count(),
        maxUses: sum(redeemCode.maxUses),
        usedCount: sum(redeemCode.usedCount),
        disabled: sum(
          sql<number>`case when ${redeemCode.status} = 'disabled' then 1 else 0 end`
        ),
      })
      .from(redeemCode)
      .where(where)
      .groupBy(redeemCode.batchNo)
      .orderBy(desc(createdAt))
      .limit(pageSize)
      .offset(offset);

    return respPage(
      rows.map((r: Record<string, any>) => {
        const grant = {
          kind: String(r.kind),
          productId: String(r.productId || ''),
          periods: Number(r.periods) || 1,
          credits: Number(r.credits) || 0,
          creditsValidDays: Number(r.creditsValidDays) || 0,
        };
        return {
          batchNo: r.batchNo,
          note: r.note || '',
          ...grant,
          ...grantOf(grant),
          expiresAt: r.expiresAt,
          createdAt: r.createdAt,
          codes: Number(r.codes),
          maxUses: Number(r.maxUses),
          usedCount: Number(r.usedCount),
          disabled: Number(r.disabled),
        };
      }),
      Number(total)
    );
  } catch (error: any) {
    return respErr(error.message || 'Internal error');
  }
}

// GET /api/admin/redeem-codes/options
export async function OPTIONS() {
  const products = listPricingProducts()
    .filter((p) => getRedeemableProduct(p.productId))
    .map((p) => ({
      productId: p.productId,
      name: p.planName || p.productName,
      type: p.type,
      interval: p.plan?.interval ?? null,
      intervalCount: p.plan?.intervalCount ?? null,
      credits: p.credits,
      priceInCents: p.priceInCents,
      currency: p.currency,
    }));
  return respData({ products });
}

// POST /api/admin/redeem-codes
export async function CREATE({ request, actor }: AdminHandlerContext) {
  try {
    const body = (await request.json()) as {
      kind: 'product' | 'credits';
      productId?: string;
      periods?: number;
      credits?: number;
      creditsValidDays?: number;
      count: number;
      maxUses?: number;
      expiresAt?: string | null;
      note?: string;
    };
    const codes = await generateRedeemCodes({
      ...body,
      expiresAt: body.expiresAt ? new Date(body.expiresAt) : null,
      createdBy: actor.userId,
    });
    return respData({
      batchNo: codes[0]?.batchNo,
      codes: codes.map((c) => c.code),
    });
  } catch (error: any) {
    return respErr(error.message || 'Internal error');
  }
}

// PATCH /api/admin/redeem-codes
export async function UPDATE({ request }: AdminHandlerContext) {
  try {
    const body = (await request.json()) as {
      ids?: string[];
      batchNo?: string;
      status: 'active' | 'disabled';
    };
    if (body.batchNo) await setRedeemBatchStatus(body.batchNo, body.status);
    else await setRedeemCodesStatus(body.ids!, body.status);
    return respOk();
  } catch (error: any) {
    return respErr(error.message || 'Internal error');
  }
}

// GET /api/admin/redeem-codes/records
export async function RECORDS({ request }: AdminHandlerContext) {
  try {
    const { searchParams } = new URL(request.url);
    const { page, pageSize, offset } = paging(searchParams);
    const conditions: (SQL | undefined)[] = [];
    const search = searchParams.get('search');
    if (search?.trim()) {
      const asCode = normalizeRedeemCode(search);
      conditions.push(
        or(
          keywordMatch(search, {
            contains: [redeemRecord.userEmail, user.email, user.name],
            exact: [redeemRecord.userId, redeemRecord.batchNo],
          }),
          asCode
            ? keywordMatch(asCode, { contains: [redeemRecord.code] })
            : undefined
        )
      );
    }
    const codeId = searchParams.get('codeId');
    if (codeId) conditions.push(eq(redeemRecord.codeId, codeId));
    const where = and(...conditions);

    const [{ total }] = await db()
      .select({ total: count() })
      .from(redeemRecord)
      .leftJoin(user, eq(user.id, redeemRecord.userId))
      .where(where);
    // The account's current name, avatar and email, like other admin lists.
    const rows = await db()
      .select({
        ...getTableColumns(redeemRecord),
        userName: user.name,
        userImage: user.image,
        userAccountEmail: user.email,
        periods: redeemCode.periods,
        creditsValidDays: redeemCode.creditsValidDays,
      })
      .from(redeemRecord)
      .leftJoin(user, eq(user.id, redeemRecord.userId))
      .leftJoin(redeemCode, eq(redeemCode.id, redeemRecord.codeId))
      .where(where)
      .orderBy(desc(redeemRecord.createdAt))
      .limit(pageSize)
      .offset(offset);
    // Described the same way as the user's own history.
    return respPage(
      rows.map(
        ({
          periods,
          creditsValidDays,
          ...row
        }: {
          periods: number | null;
          creditsValidDays: number | null;
          kind: string;
          productId: string;
          [key: string]: unknown;
        }) => ({
          ...row,
          ...describeRedemption({
            kind: row.kind,
            productId: row.productId,
            periods,
            creditsValidDays,
          }),
        })
      ),
      Number(total)
    );
  } catch (error: any) {
    return respErr(error.message || 'Internal error');
  }
}

// POST /api/admin/redeem-codes/records — revoke one redemption
export async function REVOKE({ request, actor }: AdminHandlerContext) {
  try {
    const { id } = (await request.json()) as { id: string };
    const result = await revokeRedemption({
      recordId: id,
      operatorId: actor.userId,
    });
    if (!result.ok) return respErr(result.error || 'revoke_failed');
    return respData({ creditsRevoked: result.creditsRevoked });
  } catch (error: any) {
    return respErr(error.message || 'Internal error');
  }
}
