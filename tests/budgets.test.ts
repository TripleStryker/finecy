import assert from 'node:assert/strict';
import { test } from 'node:test';
import { budgetsIn, canHaveBudget, spentOn } from '../src/lib/budgets.ts';
import { incomeIn, summarizeMonth } from '../src/lib/monthSummary.ts';
import { savePayload, simpleDraft } from '../src/lib/receiptDraft.ts';

const entry = (
  parts: [string, number][],
  { date = '2026-12-10', currency = 'EUR', kind = 'expense' } = {},
) => ({
  kind,
  currency,
  purchase_date: date,
  amount_minor: parts.reduce((sum, [, amount]) => sum + amount, 0),
  transaction_allocations: parts.map(([category_id, amount_minor]) => ({
    category_id,
    amount_minor,
  })),
});

test('a budget holds until it is changed, and earlier months keep theirs', () => {
  const row = (id: string | null, month: string, amount: number | null) => ({
    category_id: id,
    from_month: `${month}-01`,
    amount_minor: amount,
  });
  const rows = [
    row('sweets', '2027-02', null),
    row(null, '2027-01', 60000),
    row('sweets', '2026-11', 2000),
    row(null, '2026-11', 50000),
  ];

  assert.equal(budgetsIn(rows, '2026-10').size, 0);
  assert.equal(budgetsIn(rows, '2026-12').get(null), 50000);
  assert.equal(budgetsIn(rows, '2027-01').get(null), 60000);
  assert.equal(budgetsIn(rows, '2027-01').get('sweets'), 2000);
  assert.equal(budgetsIn(rows, '2027-02').has('sweets'), false);
  assert.equal(canHaveBudget('deposits'), false);
});

test('a category budget counts its subcategories and refunds, and nothing else', () => {
  const entries = [
    entry([
      ['sweets', -1000],
      ['food', -200],
      ['shopping', -900],
    ]),
    entry([['meat', 300]], { kind: 'refund' }),
    entry([['sweets', -5000]], { date: '2026-11-30' }),
    entry([['sweets', -7000]], { currency: 'SEK' }),
  ];

  assert.equal(spentOn(entries, '2026-12', 'food'), 900);
  assert.equal(spentOn(entries, '2026-12', 'sweets'), 1000);
  assert.equal(spentOn(entries, '2026-12', 'transport'), 0);
});

test('income is added up apart from spending and refunds', () => {
  const income = { ...entry([]), kind: 'income', amount_minor: 150000 };
  const entries = [
    income,
    { ...income, purchase_date: '2026-11-30' },
    entry([['sweets', -1000]]),
    entry([['deposits', 50]], { kind: 'refund' }),
  ];

  assert.equal(incomeIn(entries, '2026-12').total, 150000);
  assert.equal(summarizeMonth(entries, '2026-12').spent, 950);
});

test('spending typed by hand is saved as a receipt with one item', () => {
  const payload = savePayload(
    simpleDraft('id', {
      name: ' Rent ',
      date: '2026-12-01',
      amount: 40050,
      categoryId: 'other',
    }),
  );

  assert.equal(payload?.total_minor, 40050);
  assert.equal(payload?.merchant, 'Rent');
  assert.equal(payload?.scan_id, null);
  assert.deepEqual(
    payload?.items.map((item) => [item.title, item.amount_minor]),
    [['Rent', 40050]],
  );
});
