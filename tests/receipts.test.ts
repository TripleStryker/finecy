// Example numbers (M1, R7 and so on) refer to "Finecy money rules: worked examples".
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { allocate, formatAmount, parseAmount } from '../src/lib/money.ts';
import {
  placeKey,
  selectionName,
  spendingDetail,
} from '../src/lib/spending.ts';
import { shiftMonth, summarizeMonth } from '../src/lib/monthSummary.ts';
import {
  draftFromScan,
  emptyDraft,
  newItem,
  reviewDraft,
  savePayload,
} from '../src/lib/receiptDraft.ts';
import {
  ALL_CATEGORIES,
  mainCategory,
} from '../supabase/functions/scan-receipt/categories.ts';
import {
  checkExtraction,
  EXTRACTION_SCHEMA,
  imageType,
} from '../supabase/functions/scan-receipt/extraction.ts';

const scan = (
  values: Record<string, unknown>,
  lines: [string, string, string?][],
) => {
  const result = checkExtraction({
    is_receipt: true,
    merchant: 'Shop',
    purchase_date: '2026-12-20',
    currency: 'EUR',
    ...values,
    items: lines.map(([title, net_amount, category = 'food']) => ({
      title,
      net_amount,
      category,
    })),
  });

  assert.ok(result);

  return draftFromScan('id', result);
};
const amounts = (draft: ReturnType<typeof scan>) =>
  draft.items.map((item) => parseAmount(item.amount));

test('M1, M2, M15: reads exact amounts and refuses bad ones', () => {
  assert.deepEqual(
    ['12.34', '12,34', '19.99', '25', '1 234,50', '-0,50', '0'].map((text) =>
      parseAmount(text),
    ),
    [1234, 1234, 1999, 2500, 123450, -50, 0],
  );
  assert.deepEqual(
    ['12.345', '', '12.', 'abc', '1.2.3', '--1'].map((text) =>
      parseAmount(text),
    ),
    [null, null, null, null, null, null],
  );
  assert.equal(parseAmount('1500', 'JPY'), 1500);
  assert.equal(parseAmount('1500.5', 'JPY'), null);
  assert.deepEqual(
    [formatAmount(5), formatAmount(-1234), formatAmount(1500, 'JPY')],
    ['0.05', '-12.34', '1500'],
  );
});

test('M13, R7 to R10, R25, R26: shares add up exactly', () => {
  assert.deepEqual(allocate(100, [1000, 1000, 1000]), [34, 33, 33]);
  assert.deepEqual(allocate(233, [1250, 749, 333]), [125, 75, 33]);
  assert.deepEqual(allocate(200, [1000, 500, 0]), [133, 67, 0]);
  assert.deepEqual(allocate(100, [449, 551]), [45, 55]);
  assert.deepEqual(allocate(1999, [1, 1]), [1000, 999]);
  assert.deepEqual(allocate(1999, [1, 1, 1]), [667, 666, 666]);
  assert.deepEqual(allocate(1999, [60, 40]), [1199, 800]);
  assert.deepEqual(allocate(-2205, [9990, 7505, 7505]), [-881, -662, -662]);
});

test('M3, M8, M9, M11, R29: only a receipt that adds up can be saved', () => {
  const good = scan({ total: '25.00' }, [
    ['Food', '7.00'],
    ['Cleaning', '18.00', 'shopping'],
  ]);
  assert.equal(savePayload(good)?.total_minor, 2500);

  const short = scan({ total: '25.00' }, [
    ['Food', '7.00'],
    ['Cleaning', '17.90', 'shopping'],
  ]);
  assert.equal(reviewDraft(short).difference, 10);
  assert.equal(savePayload(short), null);

  const unknown = scan({ total: null }, [['Food', '7.00']]);
  assert.equal(unknown.total, '');
  assert.equal(reviewDraft(unknown).total, null);
  assert.equal(savePayload(unknown), null);

  const removed = {
    ...good,
    items: good.items.map((item, i) => ({ ...item, omitted: i === 0 })),
  };
  assert.equal(reviewDraft(removed).difference, 700);
});

test('R7 to R9, R30: a printed discount or rounding is used only if it explains the total', () => {
  assert.deepEqual(
    amounts(
      scan({ total: '29.00', receipt_discount: '1.00' }, [
        ['a', '10.00'],
        ['b', '10.00'],
        ['c', '10.00'],
      ]),
    ),
    [966, 967, 967],
  );
  assert.deepEqual(
    amounts(
      scan({ total: '13.10', receipt_discount: '2.00' }, [
        ['a', '10.00'],
        ['b', '5.00'],
        ['pant', '0.10', 'deposits'],
      ]),
    ),
    [867, 433, 10],
  );
  // Already included in the item prices: not subtracted twice.
  assert.deepEqual(
    amounts(
      scan({ total: '20.00', receipt_discount: '1.00' }, [
        ['a', '10.00'],
        ['b', '10.00'],
      ]),
    ),
    [1000, 1000],
  );
  // Does not explain the difference: left for the person.
  assert.equal(
    reviewDraft(
      scan({ total: '18.00', receipt_discount: '1.00' }, [
        ['a', '10.00'],
        ['b', '10.00'],
      ]),
    ).difference,
    -200,
  );

  const cash = scan({ total: '10.00', cash_rounding: '-0.02' }, [
    ['a', '10.02'],
  ]);
  assert.deepEqual(amounts(cash), [1002, -2]);
  assert.equal(cash.items[1].categoryId, 'adjustment');
  const both = scan(
    { total: '9.00', cash_rounding: '-0.02', receipt_discount: '1.00' },
    [['a', '10.02']],
  );
  assert.deepEqual(amounts(both), [902, -2]);
});

test('R14: returned bottles reduce the total', () => {
  const draft = scan({ total: '11.90' }, [
    ['Groceries', '12.40'],
    ['Taara', '-0.50', 'deposits'],
  ]);
  assert.equal(reviewDraft(draft).difference, 0);
});

test('R31, R32: a missing date or currency is asked for, never invented', () => {
  const draft = scan(
    { purchase_date: '2026-02-31', currency: null, total: '7.00' },
    [['Food', '7.00']],
  );
  assert.equal(draft.date, null);
  assert.equal(draft.currency, '');
  assert.equal(savePayload(draft), null);
});

test('the scanner refuses other photos and bad model output', () => {
  assert.equal(checkExtraction({ is_receipt: false, items: [] }), null);
  assert.equal(
    checkExtraction({ is_receipt: true, items: [], total: null }),
    null,
  );
  assert.equal(checkExtraction('nonsense'), null);
  const result = checkExtraction({
    is_receipt: true,
    total: 'NaN',
    items: [{ title: 'x', net_amount: 1.5, category: 'admin' }],
  });
  assert.equal(result?.total, null);
  assert.equal(result?.items[0].net_amount, null);
  assert.equal(result?.items[0].category, 'other');
  assert.equal(
    imageType(new Uint8Array([0xff, 0xd8, 0xff, 0xe0])),
    'image/jpeg',
  );
  assert.equal(imageType(new TextEncoder().encode('<svg/>')), null);
});

test('M5, M6, M12, D1, R35: month totals', () => {
  const entry = (
    purchase_date: string,
    category_id: string,
    amount_minor: number,
    kind = 'expense',
    currency = 'EUR',
  ) => ({
    purchase_date,
    kind,
    currency,
    transaction_allocations: [{ category_id, amount_minor }],
  });
  const entries = [
    entry('2026-12-31', 'food', -10000),
    entry('2026-12-02', 'transport', -5000),
    entry('2026-12-03', 'food', 1000, 'refund'),
    entry('2026-12-04', 'other', 120000, 'income'),
    entry('2026-12-05', 'food', -25000, 'expense', 'SEK'),
    entry('2027-01-05', 'shopping', 600, 'refund'),
  ];
  const before = structuredClone(entries);
  const december = summarizeMonth(entries, '2026-12');
  assert.equal(december.spent, 14000);
  assert.equal(december.categories[0].spent, 9000);
  assert.equal(december.otherCurrencies, 1);
  assert.deepEqual(summarizeMonth(entries, '2026-12'), december);
  assert.deepEqual(entries, before);
  const january = summarizeMonth(entries, '2027-01');
  assert.equal(january.spent, -600);
  assert.deepEqual(january.categories[0].refunds, [
    { amount: 600, date: '2027-01-05' },
  ]);
  assert.deepEqual(
    [shiftMonth('2026-12', 1), shiftMonth('2027-01', -1)],
    ['2027-01', '2026-12'],
  );
});

test('an item typed by hand needs a category before saving', () => {
  const draft = {
    ...emptyDraft('id'),
    merchant: 'Shop',
    date: '2026-12-22',
    total: '10',
    items: [newItem('0', { title: 'Kebab', amount: '10' })],
  };

  assert.deepEqual(reviewDraft(draft).problems, [
    'Choose a category for every item',
  ]);
  assert.equal(savePayload(draft), null);

  draft.items[0].categoryId = 'food';
  draft.items.push(newItem('1', { omitted: true }));
  assert.equal(savePayload(draft)?.items[0].category_id, 'food');
});

test('the app, scanner and database use the same categories', () => {
  const folder = 'supabase/migrations/';
  const sql = readdirSync(folder)
    .map((file) => readFileSync(folder + file, 'utf8'))
    .join('\n');

  for (const { id, name, parentId } of ALL_CATEGORIES) {
    if (parentId) assert.equal(mainCategory(parentId), parentId, id);
    assert.ok(
      sql.includes(
        `('${id}', ${parentId ? `'${parentId}'` : 'null'}, '${name}')`,
      ) ||
        sql.includes(`('${id}', '${name}')`) ||
        sql.includes(`set name = '${name}' where id = '${id}'`),
      id,
    );
  }

  const allowed =
    EXTRACTION_SCHEMA.properties.items.items.properties.category.enum;
  assert.ok(allowed.includes('sweets') && allowed.includes('food_delivery'));
  assert.ok(!allowed.includes('adjustment'));
});

test('spending opens from a category to groups, places and products', () => {
  const buy = (
    id: string,
    merchant: string,
    purchase_date: string,
    lines: [string, number, string, boolean?][],
    currency = 'EUR',
  ) => ({
    kind: 'expense',
    currency,
    purchase_date,
    merchant,
    receipts: {
      id,
      receipt_items: lines.map(
        ([title, amount_minor, category_id, omitted = false]) => ({
          title,
          amount_minor,
          category_id,
          omitted,
        }),
      ),
    },
  });
  const purchases = [
    buy('1', 'Rimi', '2026-12-01', [
      ['Kalev chocolate', 300, 'sweets'],
      ['Crisps', 250, 'snacks'],
      ['Carrots', 100, 'vegetables'],
      ['Washing powder', 900, 'household'],
      ['Mistake', 5000, 'sweets', true],
    ]),
    buy('2', 'RIMI OÜ', '2026-12-09', [
      ['kalev  Chocolate', 320, 'sweets'],
      ['Something', 80, 'food'],
      ['Chocolate returned', -100, 'sweets'],
    ]),
    buy('3', 'Kebaboom', '2026-12-22', [['Kebab', 2000, 'food_delivery']]),
    buy('4', 'Pizza', '2026-12-20', [['Pizza', 1200, 'food_delivery']]),
    buy('5', 'Rimi', '2026-11-30', [['Candy', 999, 'sweets']]),
    buy('6', 'ICA', '2026-12-05', [['Godis', 999, 'sweets']], 'SEK'),
  ];
  const total = (rows: { spent: number }[]) =>
    rows.reduce((sum, row) => sum + row.spent, 0);
  const brief = (rows: { label: string; spent: number }[]) =>
    rows.map(({ label, spent }) => [label, spent]);

  const groceries = spendingDetail(purchases, '2026-12', 'food');
  assert.equal(groceries.spent, 950);
  assert.deepEqual(brief(groceries.groups), [
    ['Sweets', 520],
    ['Snacks and crisps', 250],
    ['Vegetables', 100],
    ['Not sorted', 80],
  ]);
  for (const rows of [
    groceries.groups,
    groceries.places,
    groceries.products,
    groceries.receipts,
  ]) {
    assert.equal(total(rows), 950);
  }
  assert.equal(groceries.places.length, 1);

  const sweets = spendingDetail(purchases, '2026-12', 'sweets');
  assert.deepEqual(brief(sweets.products), [
    ['kalev  Chocolate', 620],
    ['Chocolate returned', -100],
  ]);
  assert.equal(sweets.products[0].count, 2);
  assert.deepEqual(sweets.products[1].refunds, [
    { amount: 100, date: '2026-12-09' },
  ]);

  const unsorted = groceries.groups[3].id;
  assert.equal(spendingDetail(purchases, '2026-12', unsorted).spent, 80);
  assert.equal(selectionName(unsorted), 'Groceries, not sorted');

  const delivery = spendingDetail(purchases, '2026-12', 'food_delivery');
  assert.deepEqual(brief(delivery.places), [
    ['Kebaboom', 2000],
    ['Pizza', 1200],
  ]);
  assert.deepEqual(delivery.groups, []);
  const kebab = spendingDetail(
    purchases,
    '2026-12',
    'food_delivery',
    'kebaboom',
  );
  assert.equal(kebab.spent, 2000);
  assert.deepEqual(
    kebab.receipts.map(({ id }) => id),
    ['3'],
  );
  assert.equal(placeKey('KEBABOOM OÜ'), placeKey(' Kebaboom '));
  assert.equal(placeKey('OÜ'), 'oü');

  // The dashboard line and the page it opens must agree.
  const month = summarizeMonth(
    purchases.map((purchase) => ({
      ...purchase,
      transaction_allocations: purchase.receipts.receipt_items
        .filter((item) => !item.omitted)
        .map((item) => ({ ...item, amount_minor: -item.amount_minor })),
    })),
    '2026-12',
  );
  for (const { categoryId, spent } of month.categories) {
    assert.equal(spendingDetail(purchases, '2026-12', categoryId).spent, spent);
  }
});
