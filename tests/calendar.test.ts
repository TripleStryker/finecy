import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  daysIn,
  daysWithoutSpending,
  shadesOf,
  shortAmount,
  weeksOf,
} from '../src/lib/calendar.ts';

const entry = (
  purchase_date: string,
  parts: [string, number][],
  { currency = 'EUR', kind = 'expense', amount = 0 } = {},
) => ({
  kind,
  currency,
  purchase_date,
  amount_minor: parts.reduce((sum, [, part]) => sum + part, amount),
  transaction_allocations: parts.map(([category_id, amount_minor]) => ({
    category_id,
    amount_minor,
  })),
});
const entries = [
  entry('2026-12-10', [
    ['sweets', -300],
    ['meat', -700],
  ]),
  entry('2026-12-10', [['food_delivery', -2000]]),
  entry('2026-12-12', [['deposits', 50]], { kind: 'refund' }),
  entry('2026-12-15', [], { kind: 'income', amount: 150000 }),
  entry('2026-12-20', [['other', -40000]]),
  entry('2026-12-21', [['sweets', -900]], { currency: 'SEK' }),
  entry('2026-11-30', [['sweets', -100]]),
];

test('a month starts on the right weekday and has all its days', () => {
  const december = weeksOf('2026-12');

  assert.deepEqual(december[0].slice(0, 2), [null, '2026-12-01']);
  assert.equal(december.flat().filter(Boolean).length, 31);
  assert.ok(december.every((week) => week.length === 7));
  assert.equal(weeksOf('2027-02').length, 4);
  assert.equal(weeksOf('2028-02').flat().filter(Boolean).length, 29);
});

test('each day adds up its euro spending, apart from income', () => {
  const days = daysIn(entries, '2026-12');

  assert.equal(days.get('2026-12-10')?.spent, 3000);
  assert.equal(days.get('2026-12-10')?.entries.length, 2);
  assert.equal(days.get('2026-12-12')?.spent, -50);
  assert.equal(days.get('2026-12-15')?.income, 150000);
  assert.equal(days.get('2026-12-15')?.spent, 0);
  assert.equal(days.has('2026-12-21'), false);
  assert.equal(days.has('2026-11-30'), false);
});

test('one category shows only its own part of a receipt', () => {
  const sweets = daysIn(entries, '2026-12', 'sweets');

  assert.deepEqual([...sweets.keys()], ['2026-12-10']);
  assert.equal(sweets.get('2026-12-10')?.spent, 300);
  assert.equal(
    daysIn(entries, '2026-12', 'food').get('2026-12-10')?.spent,
    1000,
  );
});

test('expensive days are darker, and one huge payment does not hide the rest', () => {
  const spending = [100, 200, 300, 400, 500, 90000].map(
    (spent, index) => [`d${index}`, { spent }] as const,
  );
  const shades = shadesOf(new Map([...spending, ['back', { spent: -50 }]]));

  assert.deepEqual([...shades.values()], [1, 1, 2, 2, 3, 3]);
  assert.equal(shades.has('back'), false);
});

test('days that have not come yet are not counted as days without spending', () => {
  const days = daysIn(entries, '2026-12');

  assert.equal(daysWithoutSpending(days, '2026-12', '2026-12-12'), 11);
  assert.equal(daysWithoutSpending(days, '2026-12', '2027-01-05'), 29);
  assert.equal(daysWithoutSpending(days, '2026-12', '2026-11-30'), 0);
});

test('amounts in the squares are short', () => {
  assert.deepEqual([40, 100, 1156, -40, -870].map(shortAmount), [
    '<€1',
    '€1',
    '€12',
    '€0',
    '-€9',
  ]);
});
