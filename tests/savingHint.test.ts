import assert from 'node:assert/strict';
import { test } from 'node:test';
import { savingHint } from '../src/lib/savingHint.ts';

const entry = (
  parts: [string, number][],
  { date = '2026-12-10', currency = 'EUR', kind = 'expense' } = {},
) => ({
  kind,
  currency,
  purchase_date: date,
  transaction_allocations: parts.map(([category_id, amount_minor]) => ({
    category_id,
    amount_minor,
  })),
});

test('the largest easy-to-cut group is suggested, not the largest group', () => {
  const entries = [
    entry([
      ['meat', -4410],
      ['sweets', -2000],
      ['snacks', -1780],
    ]),
    entry([['sweets', -1860]]),
  ];

  assert.deepEqual(savingHint(entries, '2026-12'), {
    categoryId: 'sweets',
    spent: 3860,
  });
});

test('other months, other currencies and income are left out', () => {
  const entries = [
    entry([['sweets', -500]], { date: '2026-11-30' }),
    entry([['sweets', -500]], { currency: 'USD' }),
    entry([['sweets', -500]], { kind: 'income' }),
  ];

  assert.equal(savingHint(entries, '2026-12'), null);
});

test('money back counts against the group, and nothing is suggested at zero', () => {
  const entries = [entry([['sweets', -500]]), entry([['sweets', 500]])];

  assert.equal(savingHint(entries, '2026-12'), null);
});
