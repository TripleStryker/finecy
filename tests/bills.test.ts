import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  dueDates,
  nextDue,
  openIn,
  paymentsOf,
  skippedIn,
  suggestBills,
  waitingNow,
  type Bill,
} from '../src/lib/bills.ts';

const bill = (values: Partial<Bill>): Bill => ({
  id: 'rent',
  name: 'Rent',
  amount_minor: 50000,
  category_id: 'other',
  every: 'month',
  starts_on: '2026-12-01',
  bill_marks: [],
  ...values,
});
const paid = (merchant: string, amount: number, dates: string[]) =>
  dates.map((purchase_date) => ({
    kind: 'expense',
    currency: 'EUR',
    purchase_date,
    merchant,
    amount_minor: -amount,
    transaction_allocations: [
      { category_id: 'other', amount_minor: -1 },
      { category_id: 'leisure', amount_minor: 1 - amount },
    ],
  }));

test('it is due on the same day of the week, month or year', () => {
  const sport = { every: 'week', starts_on: '2026-12-21' } as const;

  assert.deepEqual(dueDates(sport, '2026-12'), ['2026-12-21', '2026-12-28']);
  assert.deepEqual(dueDates(sport, '2027-01'), [
    '2027-01-04',
    '2027-01-11',
    '2027-01-18',
    '2027-01-25',
  ]);
  assert.deepEqual(dueDates(sport, '2026-11'), []);

  const last = { every: 'month', starts_on: '2026-12-31' } as const;

  assert.deepEqual(dueDates(last, '2027-02'), ['2027-02-28']);
  assert.deepEqual(dueDates(last, '2027-03'), ['2027-03-31']);
  assert.deepEqual(
    dueDates({ every: 'year', starts_on: '2026-05-10' }, '2027-05'),
    ['2027-05-10'],
  );
  assert.deepEqual(
    dueDates({ every: 'year', starts_on: '2026-05-10' }, '2027-06'),
    [],
  );
});

test('a decision settles one due date and leaves the others', () => {
  const rent = bill({
    starts_on: '2026-10-05',
    bill_marks: [
      {
        due_on: '2026-11-05',
        payment: { entryId: 't', date: '2026-11-05', amount: 50000 },
      },
      { due_on: '2027-01-05', payment: null },
    ],
  });

  assert.deepEqual(openIn([rent], '2026-11'), []);
  assert.deepEqual(
    waitingNow([rent], '2026-12-23').map(({ date }) => date),
    ['2026-10-05', '2026-12-05'],
  );
  assert.deepEqual(
    waitingNow([bill({ starts_on: '2026-12-24' })], '2026-12-23'),
    [],
  );
  assert.equal(skippedIn([rent], '2027-01').length, 1);
  assert.equal(
    skippedIn([rent], '2026-11').length,
    0,
    'accepted is not skipped',
  );
  assert.equal(nextDue(rent, '2026-12-23'), '2027-02-05');
});

test('a payment made early keeps its own day and its due date', () => {
  const sport = bill({
    every: 'week',
    starts_on: '2026-12-30',
    bill_marks: [
      {
        due_on: '2026-12-30',
        payment: { entryId: 't', date: '2026-12-23', amount: 500 },
      },
      { due_on: '2027-01-06', payment: null },
    ],
  });
  const paid = paymentsOf([sport]);

  assert.equal(paid.size, 1, 'a skipped date is not a payment');
  assert.deepEqual(paid.get('t'), {
    bill: sport,
    date: '2026-12-30',
    entryId: 't',
    paidOn: '2026-12-23',
    amount: 500,
  });
  assert.deepEqual(openIn([sport], '2026-12'), []);
});

test('regular payments of about the same amount are suggested', () => {
  const entries = [
    ...paid('Sport OÜ', 1500, ['2026-12-07', '2026-12-14', '2026-12-21']),
    ...paid('Netflix', 1299, ['2026-10-03', '2026-11-03', '2026-12-03']),
  ];
  const found = suggestBills(entries, [], [], '2026-12-23');

  assert.deepEqual(
    found.map(({ name, every, next, categoryId }) => [
      name,
      every,
      next,
      categoryId,
    ]),
    [
      ['Sport OÜ', 'week', '2026-12-28', 'leisure'],
      ['Netflix', 'month', '2027-01-03', 'leisure'],
    ],
  );
  assert.deepEqual(
    suggestBills(entries, [bill({ name: 'SPORT' })], ['netflix'], '2026-12-23'),
    [],
    'not what is expected already, or was declined',
  );
});

test('ordinary shopping is not suggested', () => {
  const none = (entries: ReturnType<typeof paid>, today = '2026-12-23') =>
    assert.deepEqual(suggestBills(entries, [], [], today), []);

  none([
    ...paid('Maxima', 1156, ['2026-12-19']),
    ...paid('Maxima', 2790, ['2026-12-12']),
    ...paid('Maxima', 640, ['2026-12-05']),
  ]);
  none(paid('Coffee', 300, ['2026-12-19', '2026-12-20', '2026-12-21']));
  none(paid('Rent', 50000, ['2026-11-01', '2026-12-01']));
  none(paid('Gym', 1500, ['2026-09-07', '2026-09-14', '2026-09-21']));
});
