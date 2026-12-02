/**
 * Redeem code helpers shared by the server and the browser (no db access).
 */

// 32 symbols without look-alikes (no I, O, 0, 1).
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const CODE_LENGTH = 12; // 12 × 5 bits = 60 bits of entropy

/** Payment provider of a subscription granted by a redeem code. */
export const REDEEM_PROVIDER = 'redeem';

/** A new code from the CSPRNG (Web Crypto, so it also runs on Workers). */
export function generateRedeemCode(): string {
  const out: string[] = [];
  while (out.length < CODE_LENGTH) {
    // 256 is a multiple of 32, so `byte % 32` has no modulo bias.
    for (const byte of crypto.getRandomValues(new Uint8Array(16))) {
      if (out.length === CODE_LENGTH) break;
      out.push(ALPHABET[byte % ALPHABET.length]);
    }
  }
  return out.join('');
}

/**
 * What users type → the stored form: case-insensitive, dashes and spaces
 * ignored. Null when it can't be a code (keeps junk out of the lookup).
 */
export function normalizeRedeemCode(input: unknown): string | null {
  if (typeof input !== 'string') return null;
  const value = input.toUpperCase().replace(/[\s-]/g, '');
  return /^[A-Z0-9]{6,32}$/.test(value) ? value : null;
}

/** `ABCD-EFGH-JKLM` for display; the dashes are optional when redeeming. */
export function formatRedeemCode(code: string): string {
  return code.match(/.{1,4}/g)?.join('-') ?? code;
}

/** `start` plus `count` billing intervals (calendar months and years). */
export function addInterval(
  start: Date,
  interval: string,
  count: number
): Date {
  const end = new Date(start.getTime());
  switch (interval) {
    case 'day':
      end.setUTCDate(end.getUTCDate() + count);
      break;
    case 'week':
      end.setUTCDate(end.getUTCDate() + 7 * count);
      break;
    case 'month':
      end.setUTCMonth(end.getUTCMonth() + count);
      break;
    case 'year':
      end.setUTCFullYear(end.getUTCFullYear() + count);
      break;
    default:
      throw new Error(`Unsupported interval: ${interval}`);
  }
  return end;
}

/**
 * A subscription's status as users and admins should see it. A redeemed
 * subscription has no provider to report its end, so once its period is
 * over it reads as expired even while the row still says active.
 */
export function effectiveSubscriptionStatus(
  sub: {
    status: string;
    paymentProvider?: string | null;
    currentPeriodEnd?: Date | string | null;
  },
  now = new Date()
): string {
  if (
    sub.paymentProvider === REDEEM_PROVIDER &&
    sub.status === 'active' &&
    (!sub.currentPeriodEnd ||
      new Date(sub.currentPeriodEnd).getTime() <= now.getTime())
  )
    return 'expired';
  return sub.status;
}
