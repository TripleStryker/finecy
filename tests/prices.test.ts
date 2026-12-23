import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  normalPrice,
  priceChangesIn,
  priceHistory,
  pricesOn,
  productKey,
  type PricedItem,
  pricedItem,
} from '../src/lib/prices.ts';
import { draftFromScan } from '../src/lib/receiptDraft.ts';

const item = (values: Partial<PricedItem>): PricedItem => ({
  title: 'Piim 2,5% 1 l',
  original_title: 'PIIM 2,5% 1L',
  quantity: null,
  unit: null,
  unit_price: null,
  discount_minor: null,
  amount_minor: 119,
  category_id: 'dairy_eggs',
  omitted: false,
  ...values,
});
let id = 0;
const bought = (merchant: string, date: string, ...items: PricedItem[]) => ({
  kind: 'expense',
  currency: 'EUR',
  purchase_date: date,
  merchant,
  receipts: { id: `r${(id += 1)}`, receipt_items: items },
});
const changes = (...purchases: Parameters<typeof priceHistory>[0]) =>
  priceChangesIn(priceHistory(purchases), '2026-12').map(
    ({ before, now }) => [before.price, now.price] as const,
  );

test('the normal price ignores discounts and counts per piece or kilo', () => {
  const price = (values: Partial<PricedItem>) => normalPrice(item(values));

  assert.deepEqual(price({ amount_minor: 139, discount_minor: 86 }), {
    unit: '',
    price: 225,
  });
  assert.deepEqual(
    price({
      quantity: 1.116,
      unit: 'kg',
      unit_price: 3.99,
      amount_minor: 278,
      discount_minor: 167,
    }),
    { unit: 'kg', price: 399 },
  );
  assert.deepEqual(
    price({ quantity: 2, unit: 'tk', unit_price: 1.5, amount_minor: 300 }),
    { unit: '', price: 150 },
  );
  assert.deepEqual(price({ quantity: 3, amount_minor: 300 }), {
    unit: '',
    price: 100,
  });
  // The printed price per piece is already after the discount.
  assert.deepEqual(
    price({
      quantity: 2,
      unit_price: 1,
      amount_minor: 200,
      discount_minor: 60,
    }),
    { unit: '', price: 130 },
  );
});

test('a doubtful price is left out', () => {
  const none = (values: Partial<PricedItem>) =>
    assert.equal(normalPrice(item(values)), null);

  none({ quantity: 3, amount_minor: 400 });
  none({ quantity: 0.5, unit: 'kg', amount_minor: 200 });
  none({ quantity: 2, unit_price: 1.7, amount_minor: 300 });
  none({ unit: 'kg', amount_minor: 200 });
  none({ original_title: 'BANAAN', category_id: 'fruit' });
  none({ amount_minor: -119 });
  none({ omitted: true });
  none({ category_id: 'deposits' });
});

test('only the same product and size at the same shop are compared', () => {
  const milk = item({});
  const dearer = item({ original_title: 'Piim 2.5% 1 l.', amount_minor: 129 });

  assert.deepEqual(
    changes(
      bought('RIMI Eesti OÜ', '2026-11-20', milk),
      bought('Rimi Eesti', '2026-12-10', dearer),
    ),
    [[119, 129]],
  );
  assert.deepEqual(
    changes(
      bought('Rimi', '2026-11-20', milk),
      bought('Maxima', '2026-12-10', dearer),
    ),
    [],
  );
  assert.notEqual(productKey('Šokolaad 100g'), productKey('Šokolaad 200 g'));
  assert.notEqual(productKey('Piim 1,5 l'), productKey('Piim 15 l'));
});

test('a sale is not a price change, in either direction', () => {
  const sale = item({ amount_minor: 79, discount_minor: 40 });

  assert.deepEqual(
    changes(
      bought('Rimi', '2026-12-01', item({})),
      bought('Rimi', '2026-12-08', sale),
      bought('Rimi', '2026-12-15', item({})),
    ),
    [],
  );
});

test('each price is compared with the one before it', () => {
  const at = (date: string, amount_minor: number) =>
    bought('Rimi', date, item({ amount_minor }));

  assert.deepEqual(
    changes(
      at('2026-12-20', 125),
      at('2026-11-01', 119),
      at('2026-12-05', 129),
      at('2026-12-06', 129),
    ),
    [
      [129, 125],
      [119, 129],
    ],
  );
  assert.deepEqual(
    changes(at('2026-12-01', 119), at('2026-12-05', 238)),
    [],
    'probably two of them on one line',
  );
  assert.deepEqual(
    changes(
      at('2026-12-01', 119),
      at('2026-12-05', 125),
      at('2026-12-05', 129),
    ),
    [],
    'two prices on one day',
  );
});

test('spending typed by hand is not a product', () => {
  const rent = (amount_minor: number) =>
    item({ title: 'Rent', original_title: null, amount_minor });
  const on = (items: PricedItem[]) =>
    pricesOn(
      { currency: 'EUR', purchase_date: '2026-12-01', merchant: 'Rent' },
      'r',
      items,
    );

  assert.equal(on([rent(50000)]).length, 0);
  assert.equal(on([item({}), item({ amount_minor: 129 })]).length, 0);
  assert.equal(on([item({}), item({})]).length, 1);
});

test('a discount on the whole receipt does not lower the normal price', () => {
  const line = (
    title: string,
    net_amount: string,
    discount: string | null,
  ) => ({
    title,
    net_amount,
    discount,
    quantity: null,
    unit: null,
    unit_price: null,
    category: 'dairy_eggs',
  });
  const draft = draftFromScan('r', {
    merchant: 'Rimi',
    purchase_date: '2026-12-01',
    purchase_time: null,
    currency: 'EUR',
    total: '9.00',
    receipt_discount: '1.00',
    cash_rounding: null,
    items: [line('Juust', '6.00', '2.00'), line('Piim', '4.00', null)],
  });
  const price = (index: number) =>
    normalPrice(
      pricedItem(
        draft.items[index],
        Number(draft.items[index].amount) * 100,
        'EUR',
      ),
    )?.price;

  assert.deepEqual(
    draft.items.map(({ amount }) => amount),
    ['5.40', '3.60'],
  );
  assert.deepEqual([price(0), price(1)], [800, 400]);
});
