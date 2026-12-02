import { and, eq, type SQL } from 'drizzle-orm';

import { db } from '@/core/db';
import { redeemRecord } from '@/config/db/schema';
import { formatRedeemCode } from '@/lib/redeem-code';

/**
 * Plug your own tables into the admin user timeline. Use this when the event
 * is already a row somewhere (a gift log, a referral, a moderation action);
 * for things nothing records yet, register a kind in src/config/events.ts and
 * call recordEvent()/track() instead.
 *
 * Register the source's `kind` in src/config/events.ts too (no `client`
 * flag) for its dot colour, and add `admin.user_detail.timeline_<kind>` to
 * messages/{en,zh}.json for its label.
 *
 * Example:
 *
 *   {
 *     kind: 'gift_template',
 *     load: ({ userId, from, by, limit }) =>
 *       db()
 *         .select({ id: giftLog.id, at: giftLog.createdAt, template: giftLog.templateName })
 *         .from(giftLog)
 *         .where(and(eq(giftLog.userId, userId), from(giftLog.createdAt)))
 *         .orderBy(by(giftLog.createdAt))
 *         .limit(limit)
 *         .then((rows) => rows.map((r) => ({ id: r.id, at: r.at, detail: { template: r.template } }))),
 *   }
 *
 * `from`, `by` and `limit` must be applied as shown: they keep paging exact.
 */

export interface TimelineSourceContext {
  userId: string;
  /** Cursor bound for the row's time column (undefined on the first page). */
  from: (column: any) => SQL | undefined;
  /** Sort on the row's time column in the requested direction. */
  by: (column: any) => SQL;
  limit: number;
}

export interface TimelineSourceRow {
  id: string;
  at: Date | string | number;
  detail?: Record<string, string | number | boolean | null>;
  /** Internal admin path opened when the row is clicked, e.g. /admin/gifts?id=1 */
  href?: string;
}

export interface TimelineSource {
  kind: string;
  load: (ctx: TimelineSourceContext) => Promise<TimelineSourceRow[]>;
}

export const customTimelineSources: TimelineSource[] = [
  // Redeem codes (the credits and subscription they granted show up on
  // their own; this says which code did it).
  {
    kind: 'redeem_code',
    load: ({ userId, from, by, limit }) =>
      db()
        .select()
        .from(redeemRecord)
        .where(
          and(eq(redeemRecord.userId, userId), from(redeemRecord.createdAt))
        )
        .orderBy(by(redeemRecord.createdAt))
        .limit(limit)
        .then((rows: (typeof redeemRecord.$inferSelect)[]) =>
          rows.map((r) => ({
            id: r.id,
            at: r.createdAt,
            detail: {
              code: formatRedeemCode(r.code),
              ...(r.planName ? { plan: r.planName } : {}),
              ...(r.credits ? { credits: r.credits } : {}),
              ...(r.status === 'revoked' ? { revoked: true } : {}),
            },
            href: `/admin/redeem-codes?tab=records&search=${r.code}`,
          }))
        ),
  },
];
