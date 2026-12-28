import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Bill } from '../src/lib/bills.ts';
import { daysIn } from '../src/lib/calendar.ts';
import { investedIn, summarizeMonth } from '../src/lib/monthSummary.ts';
import { weeklyAmount } from '../src/lib/weekly.ts';

const entry = (id: string, date: string, amount: number, kind = 'expense') => ({
  id,
  kind,
  currency: 'EUR',
  purchase_date: date,
  amount_minor: amount,
  transaction_allocations:
    kind === 'expense' ? [{ category_id: 'other', amount_minor: amount }] : [],
});
const rent = (marks: Bill['bill_marks'] = []): Bill => ({
  id: 'rent',
  name: 'Rent',
  amount_minor: 50000,
  category_id: 'other',
  every: 'month',
  starts_on: '2026-12-15',
  bill_marks: marks,
});

// December 2026 starts on a Tuesday, so its weeks have 6, 7, 7, 7 and 4 days.
test('the budget is shared over the days left, after expected expenses', () => {
  const week = weeklyAmount([], [rent()], 81000, '2026-12-03');

  assert.deepEqual(week, {
    share: 6000,
    spent: 0,
    left: 6000,
    setAside: 50000,
    until: '2026-12-06',
  });
  // Ten euros a day for the 25 days that are left, although nothing was spent before.
  assert.equal(weeklyAmount([], [rent()], 75000, '2026-12-07').share, 7000);
});

test('paying an expected expense does not change what is safe to spend', () => {
  const paid = rent([
    {
      due_on: '2026-12-15',
      payment: { entryId: 'p', date: '2026-12-02', amount: 50000 },
    },
  ]);

  assert.equal(
    weeklyAmount(
      [entry('p', '2026-12-02', -50000)],
      [paid],
      81000,
      '2026-12-03',
    ).left,
    weeklyAmount([], [rent()], 81000, '2026-12-03').left,
  );
  assert.equal(
    weeklyAmount(
      [],
      [rent([{ due_on: '2026-12-15', payment: null }])],
      81000,
      '2026-12-03',
    ).setAside,
    0,
    'a skipped one is free to spend',
  );
});

test('spending this week lowers this week, earlier spending lowers all that are left', () => {
  const entries = [
    entry('a', '2026-11-30', -99900),
    entry('b', '2026-12-04', -6000),
    entry('c', '2026-12-08', -8000),
  ];
  const week = weeklyAmount(entries, [], 31000, '2026-12-09');

  assert.deepEqual([week.share, week.spent, week.left], [7000, 8000, -1000]);
  // The ten euros too many are shared by the days after this week.
  assert.equal(
    weeklyAmount(entries, [], 31000, '2026-12-14').share,
    Math.floor((17000 * 7) / 18),
  );
  assert.equal(weeklyAmount(entries, [], 5000, '2026-12-14').share, 0);
  assert.equal(
    weeklyAmount(entries, [], 31000, '2026-12-31').until,
    '2026-12-31',
  );
});

test('an investment is neither spending nor income', () => {
  const entries = [
    entry('a', '2026-12-04', -1000),
    entry('i', '2026-12-04', -5000, 'investment'),
    entry('o', '2026-12-05', 2000, 'investment'),
    entry('s', '2026-12-05', 90000, 'income'),
  ];

  assert.equal(summarizeMonth(entries, '2026-12').spent, 1000);
  assert.deepEqual(investedIn(entries, '2026-12'), { count: 2, total: 3000 });
  assert.equal(weeklyAmount(entries, [], 31000, '2026-12-04').spent, 1000);

  const days = daysIn(entries, '2026-12');

  assert.equal(days.get('2026-12-04')?.spent, 1000);
  assert.equal(days.get('2026-12-04')?.invested, 5000);
  assert.equal(days.get('2026-12-05')?.income, 90000);
  assert.equal(days.get('2026-12-05')?.invested, -2000);
  assert.equal(daysIn(entries, '2026-12', 'other').size, 1);

  const plan = { ...rent(), category_id: null };

  assert.equal(weeklyAmount([], [plan], 31000, '2026-12-03').setAside, 0);
});
