import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { and, eq } from 'drizzle-orm';

import type { GenerateParams } from '../src/modules/redeem-codes/service';

// Isolated SQLite database (the D1 batch path); no application modules load
// before the env is set.
const directory = await mkdtemp(join(tmpdir(), 'shipany-redeem-test-'));
Object.assign(process.env, {
  DATABASE_PROVIDER: 'sqlite',
  DATABASE_URL: `file:${directory}/test.db`,
  AUTH_SECRET: 'isolated-redeem-test-secret-not-a-real-credential',
  NODE_ENV: 'test',
  VITE_APP_URL: 'http://localhost:3000',
});
execFileSync(
  process.execPath,
  [
    'node_modules/drizzle-kit/bin.cjs',
    'push',
    '--dialect=sqlite',
    '--schema=./src/config/db/schema.sqlite.ts',
    `--url=${process.env.DATABASE_URL}`,
    '--force',
  ],
  { stdio: 'pipe', env: process.env }
);
const { db } = await import('../src/core/db');
const { credit, redeemCode, redeemRecord, subscription, user } =
  await import('@/config/db/schema');
const rc = await import('../src/modules/redeem-codes/service');
const { getActiveRedeemSubscription, getCurrentSubscription } =
  await import('../src/modules/subscriptions/service');
const { getBalance } = await import('../src/modules/credits/service');
const { formatRedeemCode } = await import('../src/lib/redeem-code');

after(async () => {
  await rm(directory, { recursive: true, force: true });
});

let seq = 0;
async function newUser() {
  const id = `user-${++seq}`;
  await db()
    .insert(user)
    .values({ id, name: id, email: `${id}@example.test` });
  return id;
}

const redeem = (userId: string, code: string) =>
  rc.redeem({ userId, userEmail: `${userId}@example.test`, code });

async function oneCode(params: Partial<GenerateParams> = {}) {
  const [row] = await rc.generateRedeemCodes({
    kind: 'credits',
    credits: 100,
    count: 1,
    ...params,
  } as GenerateParams);
  return row;
}

const redeemSub = (userId: string) =>
  db()
    .select()
    .from(subscription)
    .where(eq(subscription.subscriptionNo, rc.redeemSubscriptionNo(userId)))
    .then((rows: (typeof subscription.$inferSelect)[]) => rows[0]);

const DAY = 24 * 60 * 60 * 1000;

test('a credits code grants credits once per user', async () => {
  const u = await newUser();
  const code = await oneCode({ credits: 250, maxUses: 5 });
  // Case and dashes don't matter.
  const r = await redeem(u, formatRedeemCode(code.code).toLowerCase());
  assert.deepEqual(r, { ok: true, kind: 'credits', credits: 250 });
  assert.equal(await getBalance(u), 250);
  assert.deepEqual(await redeem(u, code.code), {
    ok: false,
    error: 'already_redeemed',
  });
  const [grant] = await db()
    .select()
    .from(credit)
    .where(and(eq(credit.userId, u), eq(credit.transactionScene, 'redeem')));
  assert.equal(grant.expiresAt, null); // creditsValidDays 0 = never
});

test('credits validity sets the expiry', async () => {
  const u = await newUser();
  const code = await oneCode({ credits: 10, creditsValidDays: 30 });
  await redeem(u, code.code);
  const [grant] = await db().select().from(credit).where(eq(credit.userId, u));
  const days = (grant.expiresAt!.getTime() - Date.now()) / DAY;
  assert.ok(days > 29.9 && days <= 30, `expires in ${days} days`);
});

test('unknown, disabled, expired and used-up codes are refused', async () => {
  const u = await newUser();
  assert.equal((await redeem(u, 'NOPE-NOPE-NOPE')).ok, false);
  assert.deepEqual(await redeem(u, 'x'), { ok: false, error: 'invalid_code' });

  const disabled = await oneCode();
  await rc.setRedeemCodesStatus([disabled.id], 'disabled');
  assert.deepEqual(await redeem(u, disabled.code), {
    ok: false,
    error: 'disabled',
  });

  const expired = await oneCode({ expiresAt: new Date(Date.now() - 1000) });
  assert.deepEqual(await redeem(u, expired.code), {
    ok: false,
    error: 'expired',
  });

  const single = await oneCode({ maxUses: 1 });
  assert.equal((await redeem(await newUser(), single.code)).ok, true);
  assert.deepEqual(await redeem(u, single.code), {
    ok: false,
    error: 'used_up',
  });
});

test('one code per batch per user', async () => {
  const u = await newUser();
  const [a, b] = await rc.generateRedeemCodes({
    kind: 'credits',
    credits: 5,
    count: 2,
  });
  assert.equal(a.batchNo, b.batchNo);
  assert.equal((await redeem(u, a.code)).ok, true);
  assert.deepEqual(await redeem(u, b.code), {
    ok: false,
    error: 'already_redeemed',
  });
  // Someone else can still use the other code.
  assert.equal((await redeem(await newUser(), b.code)).ok, true);
});

test('concurrent redemptions never exceed max uses', async () => {
  const code = await oneCode({ credits: 1, maxUses: 3 });
  const users = await Promise.all(Array.from({ length: 8 }, newUser));
  const results = await Promise.all(users.map((u) => redeem(u, code.code)));
  assert.equal(results.filter((r) => r.ok).length, 3);
  assert.ok(
    results.filter((r) => !r.ok).every((r) => !r.ok && r.error === 'used_up')
  );
  const [row] = await db()
    .select()
    .from(redeemCode)
    .where(eq(redeemCode.id, code.id));
  assert.equal(row.usedCount, 3);
});

test('the same user redeeming at once gets it once', async () => {
  const u = await newUser();
  const code = await oneCode({ credits: 7, maxUses: 10 });
  const results = await Promise.all(
    Array.from({ length: 5 }, () => redeem(u, code.code))
  );
  assert.equal(results.filter((r) => r.ok).length, 1);
  assert.equal(await getBalance(u), 7);
});

test('a subscription code grants the plan, extends it, and ends on time', async () => {
  const u = await newUser();
  const code = await oneCode({
    kind: 'product',
    productId: 'pro_monthly',
    periods: 2,
  });
  const r = await redeem(u, code.code);
  assert.ok(r.ok);
  assert.equal(r.planName, 'Pro');
  assert.equal(r.credits, 100000); // 50000 × 2 periods

  let sub = await redeemSub(u);
  assert.equal(sub.paymentProvider, 'redeem');
  assert.equal(sub.productId, 'pro_monthly');
  const firstEnd = sub.currentPeriodEnd!;
  const months = (firstEnd.getTime() - Date.now()) / DAY;
  assert.ok(months > 58 && months < 63, `ends in ${months} days`);
  assert.equal((await getCurrentSubscription(u))?.id, sub.id);

  // Same plan again: the end moves out by one month, still one row.
  const more = await oneCode({ kind: 'product', productId: 'pro_monthly' });
  assert.ok((await redeem(u, more.code)).ok);
  sub = await redeemSub(u);
  const expected = new Date(firstEnd);
  expected.setUTCMonth(expected.getUTCMonth() + 1);
  assert.equal(sub.currentPeriodEnd!.getTime(), expected.getTime());
  const rows = await db()
    .select()
    .from(subscription)
    .where(eq(subscription.userId, u));
  assert.equal(rows.length, 1);

  // Another plan while this one runs: refused.
  const starter = await oneCode({
    kind: 'product',
    productId: 'starter_monthly',
  });
  assert.deepEqual(await redeem(u, starter.code), {
    ok: false,
    error: 'different_plan',
    planName: 'Pro',
  });

  // Once the period is over it no longer counts, even though the row still
  // says active, and a new plan reactivates the same row from now.
  await db()
    .update(subscription)
    .set({ currentPeriodEnd: new Date(Date.now() - DAY) })
    .where(eq(subscription.id, sub.id));
  assert.equal(await getCurrentSubscription(u), undefined);
  assert.ok((await redeem(u, starter.code)).ok);
  sub = await redeemSub(u);
  assert.equal(sub.productId, 'starter_monthly');
  assert.ok(Math.abs(sub.currentPeriodStart!.getTime() - Date.now()) < 5000);
  assert.equal((await getCurrentSubscription(u))?.id, sub.id);
});

test('subscription codes are refused while a paid subscription runs', async () => {
  const u = await newUser();
  await db()
    .insert(subscription)
    .values({
      id: `paid-${u}`,
      subscriptionNo: `paid-${u}`,
      userId: u,
      status: 'active',
      paymentProvider: 'stripe',
      subscriptionId: `sub_${u}`,
      productId: 'starter_monthly',
    });
  const code = await oneCode({ kind: 'product', productId: 'pro_monthly' });
  assert.deepEqual(await redeem(u, code.code), {
    ok: false,
    error: 'has_paid_subscription',
  });
  // Credits codes still work.
  assert.equal((await redeem(u, (await oneCode()).code)).ok, true);
});

test('a one-time product grants its credits only', async () => {
  const u = await newUser();
  const code = await oneCode({ kind: 'product', productId: 'pro_lifetime' });
  const r = await redeem(u, code.code);
  assert.deepEqual(r, {
    ok: true,
    kind: 'product',
    credits: 1000000,
    planName: 'Pro Lifetime',
  });
  assert.equal(await redeemSub(u), undefined);
});

test('guest post packages and bad grants cannot be generated', async () => {
  await assert.rejects(
    rc.generateRedeemCodes({
      kind: 'product',
      productId: 'guest_post_standard',
      count: 1,
    })
  );
  await assert.rejects(
    rc.generateRedeemCodes({ kind: 'credits', credits: 0, count: 1 })
  );
  await assert.rejects(
    rc.generateRedeemCodes({ kind: 'credits', credits: 5, count: 501 })
  );
});

test('revoking takes back unspent credits once', async () => {
  const u = await newUser();
  const code = await oneCode({ credits: 100 });
  await redeem(u, code.code);
  // Spend 30 of them.
  await db()
    .update(credit)
    .set({ remainingCredits: 70 })
    .where(and(eq(credit.userId, u), eq(credit.transactionType, 'grant')));
  const [record] = await db()
    .select()
    .from(redeemRecord)
    .where(eq(redeemRecord.userId, u));

  const results = await Promise.all([
    rc.revokeRedemption({ recordId: record.id, operatorId: 'admin' }),
    rc.revokeRedemption({ recordId: record.id, operatorId: 'admin' }),
  ]);
  assert.deepEqual(
    results.map((r: { creditsRevoked: number }) => r.creditsRevoked).sort(),
    [0, 70]
  );
  assert.equal(await getBalance(u), 0);
  const deductions = await db()
    .select()
    .from(credit)
    .where(and(eq(credit.userId, u), eq(credit.transactionType, 'consume')));
  assert.equal(deductions.length, 1);
  assert.equal(deductions[0].credits, -70);
});

test('revoking a subscription code removes the time it added', async () => {
  const u = await newUser();
  const first = await oneCode({ kind: 'product', productId: 'pro_monthly' });
  const second = await oneCode({ kind: 'product', productId: 'pro_monthly' });
  await redeem(u, first.code);
  const afterFirst = (await redeemSub(u)).currentPeriodEnd!;
  await redeem(u, second.code);

  const records = await db()
    .select()
    .from(redeemRecord)
    .where(eq(redeemRecord.userId, u));
  const secondRecord = records.find(
    (r: { codeId: string }) => r.codeId === second.id
  )!;
  await rc.revokeRedemption({ recordId: secondRecord.id, operatorId: 'a' });
  assert.equal(
    (await redeemSub(u)).currentPeriodEnd!.getTime(),
    afterFirst.getTime()
  );

  // Revoking the rest leaves nothing: the subscription ends now.
  const firstRecord = records.find(
    (r: { codeId: string }) => r.codeId === first.id
  )!;
  await rc.revokeRedemption({ recordId: firstRecord.id, operatorId: 'a' });
  const sub = await redeemSub(u);
  assert.equal(sub.status, 'expired');
  assert.equal(await getCurrentSubscription(u), undefined);
});

test('paying during a redeemed plan: both run, the paid one is current', async () => {
  const u = await newUser();
  const code = await oneCode({ kind: 'product', productId: 'starter_monthly' });
  assert.ok((await redeem(u, code.code)).ok);
  const redeemed = await redeemSub(u);

  // A paid subscription settles a moment later (newer row).
  await db()
    .insert(subscription)
    .values({
      id: `paid-${u}`,
      subscriptionNo: `paid-${u}`,
      userId: u,
      status: 'active',
      paymentProvider: 'stripe',
      subscriptionId: `sub_${u}`,
      productId: 'pro_monthly',
      createdAt: new Date(Date.now() + 1000),
    });
  assert.equal((await getCurrentSubscription(u))?.id, `paid-${u}`);
  assert.equal((await getActiveRedeemSubscription(u))?.id, redeemed.id);

  // Canceling the paid one falls back to the redeemed time still left.
  await db()
    .update(subscription)
    .set({ status: 'canceled' })
    .where(eq(subscription.id, `paid-${u}`));
  assert.equal((await getCurrentSubscription(u))?.id, redeemed.id);
});

test('batches list one row per generation, and a batch disables at once', async () => {
  const { BATCHES } = await import('../src/server/admin/handlers/redeem-codes');
  const codes = await rc.generateRedeemCodes({
    kind: 'product',
    productId: 'pro_monthly',
    periods: 3,
    count: 4,
    maxUses: 2,
    note: 'batch-list-test',
  });
  await redeem(await newUser(), codes[0].code);

  const res = await BATCHES({
    request: new Request(
      'http://test/api/admin/redeem-codes/batches?search=batch-list-test'
    ),
    params: {},
    actor: { userId: 'admin', permissions: ['*'] },
  });
  const body = await res.json();
  assert.equal(body.code, 0);
  assert.equal(body.data.total, 1);
  const [row] = body.data.items;
  assert.equal(row.batchNo, codes[0].batchNo);
  assert.equal(row.codes, 4);
  assert.equal(row.maxUses, 8);
  assert.equal(row.usedCount, 1);
  assert.equal(row.periods, 3);
  assert.equal(row.interval, 'month');
  assert.equal(row.disabled, 0);

  await rc.setRedeemBatchStatus(codes[0].batchNo, 'disabled');
  assert.deepEqual(await redeem(await newUser(), codes[1].code), {
    ok: false,
    error: 'disabled',
  });
});

test('admin redemption list carries the account name and email', async () => {
  const { RECORDS } = await import('../src/server/admin/handlers/redeem-codes');
  const u = await newUser();
  await redeem(u, (await oneCode()).code);
  const res = await RECORDS({
    request: new Request(
      `http://test/api/admin/redeem-codes/records?search=${u}`
    ),
    params: {},
    actor: { userId: 'admin', permissions: ['*'] },
  });
  const body = await res.json();
  assert.equal(body.code, 0);
  assert.equal(body.data.items[0].userName, u);
  assert.equal(body.data.items[0].userAccountEmail, `${u}@example.test`);
});
