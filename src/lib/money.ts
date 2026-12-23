// Amounts are whole minor units (cents). No floating-point arithmetic on money anywhere.

const NO_CENTS = ['CLP', 'ISK', 'JPY', 'KRW', 'VND'];

export const minorDigits = (currency: string) =>
  NO_CENTS.includes(currency) ? 0 : 2;

/** Reads "12,34" or "12.34". Returns null for empty, invalid or too precise text. */
export function parseAmount(text: string, currency = 'EUR'): number | null {
  const match = /^([-−]?)(\d{1,8})(?:[.,](\d+))?$/.exec(
    text.replace(/\s/g, ''),
  );

  if (!match) return null;

  const digits = minorDigits(currency);
  const fraction = (match[3] ?? '').replace(/0+$/, '').padEnd(digits, '0');

  // Refuse extra decimals instead of rounding what someone typed.
  if (fraction.length > digits) return null;

  const minor = Number(match[2] + fraction);

  return match[1] && minor !== 0 ? -minor : minor;
}

export function formatAmount(minor: number, currency = 'EUR'): string {
  const digits = minorDigits(currency);
  const text = String(Math.abs(minor)).padStart(digits + 1, '0');
  const sign = minor < 0 ? '-' : '';

  return digits === 0
    ? sign + text
    : `${sign}${text.slice(0, -digits)}.${text.slice(-digits)}`;
}

export const formatMoney = (minor: number, currency: string) =>
  currency === 'EUR'
    ? formatAmount(minor).replace(/^(-?)/, '$1€')
    : `${formatAmount(minor, currency)} ${currency}`;

/**
 * Shares an amount by weight so the parts always add up exactly. Each part is rounded down,
 * then leftover cents go to the largest lost fraction, and to the first line on a tie.
 */
export function allocate(amount: number, weights: number[]): number[] {
  const whole = weights.reduce((sum, weight) => sum + BigInt(weight), 0n);

  if (whole <= 0n || weights.some((weight) => weight < 0)) {
    throw new Error('Weights must be positive');
  }

  const size = BigInt(Math.abs(amount));
  const shares = weights.map((weight, index) => ({
    index,
    part: Number((size * BigInt(weight)) / whole),
    lost: (size * BigInt(weight)) % whole,
  }));
  const left =
    Math.abs(amount) - shares.reduce((sum, share) => sum + share.part, 0);

  [...shares]
    .sort((a, b) =>
      a.lost === b.lost ? a.index - b.index : a.lost > b.lost ? -1 : 1,
    )
    .slice(0, left)
    .forEach((share) => (share.part += 1));

  return shares.map(({ part }) => (amount < 0 && part !== 0 ? -part : part));
}
