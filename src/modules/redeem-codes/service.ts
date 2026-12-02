import { and, eq, inArray, isNull, ne, sql } from 'drizzle-orm';

import { db } from '@/core/db';
import { atomic, AtomicGuardError, guard } from '@/core/db/atomic';
import { PaymentType } from '@/core/payment/types';
import {
  credit,
  redeemCode,
  redeemRecord,
  subscription,
  type RedeemCode,
} from '@/config/db/schema';
import { getPricingProduct, type PricingProduct } from '@/config/pricing';
import { getSnowId, getUuid } from '@/lib/hash';
import {
  addInterval,
  effectiveSubscriptionStatus,
  generateRedeemCode,
  normalizeRedeemCode,
  REDEEM_PROVIDER,
} from '@/lib/redeem-code';

/**
 * Redeem codes: an admin generates a batch, and each code hands out what a
 * purchase would, without an order (no money moved):
 *
 * - kind 'product', subscription product: the plan for `periods` billing
 *   periods, on one subscription row per user (`redeem_<userId>`,
 *   provider 'redeem') that later codes for the same plan extend. Plus the
 *   product's credits × periods.
 * - kind 'product', one-time product: its credits.
 * - kind 'credits': a fixed amount, valid `creditsValidDays` (0 = forever).
 *
 * Credits expire exactly as the purchase's would (see
 * calculateCreditExpirationTime in modules/credits).
 *
 * Rules: one code per batch per user (unique key); subscription codes are
 * refused while the user has a paid subscription, or a redeemed one on a
 * different plan. Every redemption and revocation is one atomic write.
 *
 * This module writes the credit and subscription rows itself so it doesn't
 * import other modules.
 */

export type RedeemKind = 'product' | 'credits';

export type RedeemError =
  | 'invalid_code'
  | 'disabled'
  | 'expired'
  | 'used_up'
  | 'already_redeemed'
  | 'has_paid_subscription'
  | 'different_plan'
  | 'unavailable'
  | 'busy';

/** Subscription statuses a provider still bills (see subscriptions module). */
const LIVE_STATUSES = ['active', 'trialing', 'pending_cancel'];
const MAX_PERIODS = 120;
const MAX_CREDITS = 100_000_000;

export function redeemSubscriptionNo(userId: string) {
  return `redeem_${userId}`;
}

/** A catalog product a code may hand out: not guest post packages. */
export function getRedeemableProduct(productId: string): PricingProduct | null {
  const product = getPricingProduct(productId);
  if (!product || product.kind === 'guest_post') return null;
  return product;
}

/**
 * What a redemption granted, for display: a plan's length (periods × the
 * plan's billing interval) and how long credits-only grants last.
 */
export function describeRedemption(r: {
  kind: string;
  productId: string;
  periods: number | null;
  creditsValidDays: number | null;
}) {
  const plan = r.productId
    ? getRedeemableProduct(r.productId)?.plan
    : undefined;
  return {
    durationCount: plan ? (r.periods || 1) * plan.intervalCount : null,
    durationUnit: plan ? plan.interval : null,
    creditsValidDays: r.kind === 'credits' ? r.creditsValidDays || 0 : null,
  };
}

function isSubscriptionProduct(product: PricingProduct) {
  return product.type === PaymentType.SUBSCRIPTION && !!product.plan;
}

/** Same rule as a purchase: no validity → never expires. */
function creditsExpireAt(validDays: number, periodEnd?: Date): Date | null {
  if (!validDays || validDays <= 0) return null;
  if (periodEnd) return new Date(periodEnd.getTime());
  return new Date(Date.now() + validDays * 24 * 60 * 60 * 1000);
}

// ─── Admin: generate ────────────────────────────────────────────────────────

export interface GenerateParams {
  kind: RedeemKind;
  productId?: string;
  periods?: number;
  credits?: number;
  creditsValidDays?: number;
  count: number;
  maxUses?: number;
  expiresAt?: Date | null;
  note?: string;
  createdBy?: string | null;
}

/** Validated grant of a code, or a reason it can't be created. */
function checkGrant(params: GenerateParams): string | null {
  if (params.kind === 'product') {
    if (!getRedeemableProduct(params.productId || ''))
      return 'Unknown or unsupported product';
    const periods = params.periods ?? 1;
    if (!Number.isInteger(periods) || periods < 1 || periods > MAX_PERIODS)
      return `Periods must be 1–${MAX_PERIODS}`;
    return null;
  }
  if (params.kind === 'credits') {
    const credits = params.credits ?? 0;
    if (!Number.isInteger(credits) || credits < 1 || credits > MAX_CREDITS)
      return `Credits must be 1–${MAX_CREDITS}`;
    const days = params.creditsValidDays ?? 0;
    if (!Number.isInteger(days) || days < 0 || days > 36_500)
      return 'Invalid credits validity';
    return null;
  }
  return 'Invalid kind';
}

export async function generateRedeemCodes(
  params: GenerateParams
): Promise<RedeemCode[]> {
  const problem = checkGrant(params);
  if (problem) throw new Error(problem);
  if (!Number.isInteger(params.count) || params.count < 1 || params.count > 500)
    throw new Error('Count must be 1–500');
  const maxUses = params.maxUses ?? 1;
  if (!Number.isInteger(maxUses) || maxUses < 1 || maxUses > 1_000_000)
    throw new Error('Invalid max uses');

  const batchNo = getSnowId();
  const product = params.kind === 'product';
  const rows = Array.from({ length: params.count }, () => ({
    id: getUuid(),
    code: generateRedeemCode(),
    batchNo,
    kind: params.kind,
    productId: product ? params.productId! : '',
    periods: product ? (params.periods ?? 1) : 1,
    credits: product ? 0 : params.credits!,
    creditsValidDays: product ? 0 : (params.creditsValidDays ?? 0),
    maxUses,
    usedCount: 0,
    status: 'active',
    note: params.note?.trim() || '',
    createdBy: params.createdBy || null,
    expiresAt: params.expiresAt || null,
  }));
  // D1 caps a statement at 100 bound parameters: 15 columns × 5 rows.
  for (let i = 0; i < rows.length; i += 5)
    await db()
      .insert(redeemCode)
      .values(rows.slice(i, i + 5));
  return db()
    .select()
    .from(redeemCode)
    .where(eq(redeemCode.batchNo, batchNo))
    .orderBy(redeemCode.code);
}

/** Disable or re-enable codes; used codes keep what they granted. */
export async function setRedeemCodesStatus(
  ids: string[],
  status: 'active' | 'disabled'
) {
  for (let i = 0; i < ids.length; i += 90)
    await db()
      .update(redeemCode)
      .set({ status })
      .where(inArray(redeemCode.id, ids.slice(i, i + 90)));
}

/** Disable or re-enable every code of a batch. */
export async function setRedeemBatchStatus(
  batchNo: string,
  status: 'active' | 'disabled'
) {
  await db()
    .update(redeemCode)
    .set({ status })
    .where(eq(redeemCode.batchNo, batchNo));
}

// ─── Redeem ─────────────────────────────────────────────────────────────────

export interface RedeemSuccess {
  ok: true;
  kind: RedeemKind;
  credits: number;
  planName?: string;
  /** End of the redeemed subscription after this code. */
  periodEnd?: Date;
}
export type RedeemResult =
  RedeemSuccess | { ok: false; error: RedeemError; planName?: string };

async function findCode(code: string) {
  const [row] = await db()
    .select()
    .from(redeemCode)
    .where(eq(redeemCode.code, code))
    .limit(1);
  return row;
}

function codeProblem(row: RedeemCode | undefined, now: Date) {
  if (!row) return 'invalid_code' as const;
  if (row.status !== 'active') return 'disabled' as const;
  if (row.expiresAt && row.expiresAt.getTime() <= now.getTime())
    return 'expired' as const;
  if (row.usedCount >= row.maxUses) return 'used_up' as const;
  return null;
}

async function hasPaidSubscription(userId: string) {
  const [row] = await db()
    .select({ id: subscription.id })
    .from(subscription)
    .where(
      and(
        eq(subscription.userId, userId),
        ne(subscription.paymentProvider, REDEEM_PROVIDER),
        inArray(subscription.status, LIVE_STATUSES)
      )
    )
    .limit(1);
  return !!row;
}

async function findRedeemSubscription(userId: string) {
  const [row] = await db()
    .select()
    .from(subscription)
    .where(eq(subscription.subscriptionNo, redeemSubscriptionNo(userId)))
    .limit(1);
  return row;
}

/** Why a redemption can't go ahead right now, from fresh reads. */
async function diagnose(
  code: string,
  userId: string,
  now: Date
): Promise<{ error: RedeemError; planName?: string } | null> {
  const row = await findCode(code);
  const problem = codeProblem(row, now);
  if (problem) return { error: problem };
  const [mine] = await db()
    .select({ id: redeemRecord.id })
    .from(redeemRecord)
    .where(
      and(
        eq(redeemRecord.batchNo, row!.batchNo),
        eq(redeemRecord.userId, userId)
      )
    )
    .limit(1);
  if (mine) return { error: 'already_redeemed' };
  if (row!.kind !== 'product') return null;
  const product = getRedeemableProduct(row!.productId);
  if (!product) return { error: 'unavailable' };
  if (!isSubscriptionProduct(product)) return null;
  if (await hasPaidSubscription(userId))
    return { error: 'has_paid_subscription' };
  const sub = await findRedeemSubscription(userId);
  if (
    sub &&
    effectiveSubscriptionStatus(sub, now) === 'active' &&
    sub.productId !== product.productId
  )
    return { error: 'different_plan', planName: sub.planName || '' };
  return null;
}

/**
 * Redeem `input` for a user. Safe to call concurrently: the code's use count,
 * the one-per-batch key and the subscription row are all claimed inside one
 * atomic write, and a lost race answers from fresh state.
 */
export async function redeem(params: {
  userId: string;
  userEmail?: string;
  code: unknown;
}): Promise<RedeemResult> {
  const code = normalizeRedeemCode(params.code);
  if (!code) return { ok: false, error: 'invalid_code' };
  const { userId } = params;
  const userEmail = params.userEmail || '';

  for (let attempt = 0; attempt < 3; attempt++) {
    const now = new Date();
    const blocked = await diagnose(code, userId, now);
    if (blocked) return { ok: false, ...blocked };
    const row = (await findCode(code))!;

    const recordId = getUuid();
    const creditTransactionNo = `redeem_${recordId}`;
    let credits = 0;
    let validDays = 0;
    let planName = '';
    let periodStart: Date | null = null;
    let periodEnd: Date | null = null;
    let product: PricingProduct | null = null;
    let existingSub: Awaited<ReturnType<typeof findRedeemSubscription>>;
    let extending = false;

    if (row.kind === 'credits') {
      credits = row.credits;
      validDays = row.creditsValidDays;
    } else {
      product = getRedeemableProduct(row.productId)!;
      planName = product.planName || product.productName;
      if (isSubscriptionProduct(product)) {
        const plan = product.plan!;
        existingSub = await findRedeemSubscription(userId);
        extending =
          !!existingSub &&
          effectiveSubscriptionStatus(existingSub, now) === 'active';
        const start = extending ? existingSub!.currentPeriodEnd! : now;
        periodStart = start;
        periodEnd = addInterval(
          start,
          plan.interval,
          plan.intervalCount * row.periods
        );
        credits = product.credits * row.periods;
      } else {
        credits = product.credits;
      }
      validDays = product.creditsValidDays || 0;
    }

    const subscriptionNo = periodEnd ? redeemSubscriptionNo(userId) : '';
    const subFields = product &&
      periodEnd && {
        status: 'active',
        paymentProvider: REDEEM_PROVIDER,
        subscriptionId: recordId,
        productId: product.productId,
        description: 'Redeemed with a code',
        amount: 0,
        currency: product.currency,
        interval: product.plan!.interval,
        intervalCount: product.plan!.intervalCount,
        currentPeriodEnd: periodEnd,
        planName,
        productName: product.productName,
        creditsAmount: product.credits,
        creditsValidDays: product.creditsValidDays || 0,
        canceledAt: null,
        canceledEndAt: null,
        canceledReason: null,
        canceledReasonType: null,
      };

    try {
      await atomic((q) => [
        // 1. The code still has a use left and is still enabled.
        guard({
          table: redeemCode,
          column: 'code',
          where: eq(redeemCode.id, row.id),
          require: and(
            eq(redeemCode.status, 'active'),
            sql`${redeemCode.usedCount} < ${redeemCode.maxUses}`
          )!,
          message: 'used_up',
        }),
        // 2. Subscription codes: still no paid subscription.
        !!subFields &&
          guard({
            table: redeemCode,
            column: 'code',
            where: eq(redeemCode.id, row.id),
            require: sql`not exists (select 1 from ${subscription} where ${and(
              eq(subscription.userId, userId),
              ne(subscription.paymentProvider, REDEEM_PROVIDER),
              inArray(subscription.status, LIVE_STATUSES)
            )})`,
            message: 'has_paid_subscription',
          }),
        // 3. Claim one use; the record's unique (batch, user) key stops a
        //    second code from the same batch.
        q
          .update(redeemCode)
          .set({ usedCount: sql`${redeemCode.usedCount} + 1` })
          .where(eq(redeemCode.id, row.id)),
        q.insert(redeemRecord).values({
          id: recordId,
          codeId: row.id,
          code: row.code,
          batchNo: row.batchNo,
          userId,
          userEmail,
          kind: row.kind,
          productId: row.productId,
          planName,
          credits,
          creditTransactionNo: credits > 0 ? creditTransactionNo : '',
          subscriptionNo,
          periodStart,
          periodEnd,
          status: 'active',
        }),
        // 4. The subscription: create it, or move the end of the row read
        //    above (unchanged since, or the guard aborts).
        ...(subFields
          ? existingSub
            ? [
                guard({
                  table: subscription,
                  column: 'subscriptionNo',
                  where: eq(subscription.id, existingSub.id),
                  require: and(
                    eq(subscription.status, existingSub.status),
                    existingSub.productId
                      ? eq(subscription.productId, existingSub.productId)
                      : isNull(subscription.productId),
                    existingSub.currentPeriodEnd
                      ? eq(
                          subscription.currentPeriodEnd,
                          existingSub.currentPeriodEnd
                        )
                      : isNull(subscription.currentPeriodEnd)
                  )!,
                  message: 'busy',
                }),
                q
                  .update(subscription)
                  .set(
                    extending
                      ? {
                          currentPeriodEnd: periodEnd,
                          subscriptionId: recordId,
                        }
                      : { ...subFields, currentPeriodStart: periodStart }
                  )
                  .where(eq(subscription.id, existingSub.id)),
              ]
            : [
                q.insert(subscription).values({
                  id: getUuid(),
                  subscriptionNo,
                  userId,
                  userEmail,
                  currentPeriodStart: periodStart,
                  ...subFields,
                }),
              ]
          : []),
        // 5. Credits, expiring the way the purchase's would.
        credits > 0 &&
          q.insert(credit).values({
            id: getUuid(),
            userId,
            userEmail,
            orderNo: '',
            subscriptionNo,
            transactionNo: creditTransactionNo,
            transactionType: 'grant',
            transactionScene: 'redeem',
            credits,
            remainingCredits: credits,
            description: `Redeem code ${row.code}`,
            expiresAt: creditsExpireAt(validDays, periodEnd ?? undefined),
            status: 'active',
          }),
      ]);
      return {
        ok: true,
        kind: row.kind as RedeemKind,
        credits,
        ...(planName ? { planName } : {}),
        ...(periodEnd ? { periodEnd } : {}),
      };
    } catch (error) {
      // Lost a race (guard) or hit a unique key: answer from fresh state,
      // or try again when nothing explains it (the subscription moved).
      const reason = await diagnose(code, userId, new Date());
      if (reason) return { ok: false, ...reason };
      if (!(error instanceof AtomicGuardError) && !isUniqueViolation(error))
        throw error;
    }
  }
  return { ok: false, error: 'busy' };
}

function isUniqueViolation(error: unknown) {
  const parts: string[] = [];
  let e: any = error;
  for (let i = 0; e && i < 5; i++, e = e.cause)
    parts.push(String(e?.message ?? e), String(e?.code ?? ''));
  const text = parts.join(' ');
  return /unique|duplicate|23505|ER_DUP_ENTRY/i.test(text);
}

// ─── Admin: revoke ──────────────────────────────────────────────────────────

/**
 * Take back a redemption: the unspent part of its credits, and the time it
 * added to the redeemed subscription (which expires now if nothing is left).
 * Credits already spent stay spent. Revoking twice is a no-op.
 */
export async function revokeRedemption(params: {
  recordId: string;
  operatorId: string;
}): Promise<{ ok: boolean; creditsRevoked: number; error?: string }> {
  for (let attempt = 0; attempt < 3; attempt++) {
    const [record] = await db()
      .select()
      .from(redeemRecord)
      .where(eq(redeemRecord.id, params.recordId))
      .limit(1);
    if (!record) return { ok: false, creditsRevoked: 0, error: 'not_found' };
    if (record.status !== 'active') return { ok: true, creditsRevoked: 0 };

    const now = new Date();
    const [grant] = record.creditTransactionNo
      ? await db()
          .select()
          .from(credit)
          .where(eq(credit.transactionNo, record.creditTransactionNo))
          .limit(1)
      : [];
    const unspent =
      grant &&
      grant.status === 'active' &&
      (!grant.expiresAt || grant.expiresAt.getTime() > now.getTime())
        ? grant.remainingCredits
        : 0;

    const sub = record.subscriptionNo
      ? await findRedeemSubscription(record.userId)
      : undefined;
    let subUpdate: Record<string, unknown> | null = null;
    if (
      sub &&
      sub.currentPeriodEnd &&
      record.periodStart &&
      record.periodEnd &&
      sub.status === 'active'
    ) {
      const added = record.periodEnd.getTime() - record.periodStart.getTime();
      const end = new Date(sub.currentPeriodEnd.getTime() - added);
      subUpdate =
        end.getTime() > now.getTime()
          ? { currentPeriodEnd: end }
          : {
              status: 'expired',
              currentPeriodEnd: now,
              canceledAt: now,
              canceledReason: 'Redeem code revoked',
              canceledReasonType: 'revoked',
            };
    }

    try {
      await atomic((q) => [
        guard({
          table: redeemRecord,
          column: 'code',
          where: eq(redeemRecord.id, record.id),
          require: eq(redeemRecord.status, 'active'),
          message: 'Already revoked',
        }),
        q
          .update(redeemRecord)
          .set({
            status: 'revoked',
            revokedAt: now,
            revokedBy: params.operatorId,
          })
          .where(eq(redeemRecord.id, record.id)),
        // Credits: what's left of this grant, never below zero.
        unspent > 0 &&
          q
            .update(credit)
            .set({
              remainingCredits: sql`${credit.remainingCredits} - ${unspent}`,
            })
            .where(eq(credit.id, grant!.id)),
        unspent > 0 &&
          guard({
            table: credit,
            column: 'transactionNo',
            where: eq(credit.id, grant!.id),
            require: sql`${credit.remainingCredits} >= 0`,
            message: 'Credits changed',
          }),
        unspent > 0 &&
          q.insert(credit).values({
            id: getUuid(),
            userId: record.userId,
            userEmail: record.userEmail,
            orderNo: '',
            subscriptionNo: record.subscriptionNo,
            transactionNo: getSnowId(),
            transactionType: 'consume',
            transactionScene: 'redeem',
            credits: -unspent,
            remainingCredits: 0,
            description: `Redeem code ${record.code} revoked`,
            consumedDetail: JSON.stringify([
              {
                creditId: grant!.id,
                transactionNo: grant!.transactionNo,
                creditsConsumed: unspent,
                creditsBefore: grant!.remainingCredits,
                creditsAfter: grant!.remainingCredits - unspent,
              },
            ]),
            status: 'active',
          }),
        // Subscription: shorten by what this code added (row unchanged
        // since the read, or retry).
        !!subUpdate &&
          guard({
            table: subscription,
            column: 'subscriptionNo',
            where: eq(subscription.id, sub!.id),
            require: and(
              eq(subscription.status, 'active'),
              eq(subscription.currentPeriodEnd, sub!.currentPeriodEnd!)
            )!,
            message: 'Subscription changed',
          }),
        !!subUpdate &&
          q
            .update(subscription)
            .set(subUpdate)
            .where(eq(subscription.id, sub!.id)),
      ]);
      return { ok: true, creditsRevoked: unspent };
    } catch (error) {
      if (!(error instanceof AtomicGuardError)) throw error;
      // Revoked meanwhile, or credits/subscription moved: re-read.
    }
  }
  return { ok: false, creditsRevoked: 0, error: 'busy' };
}
