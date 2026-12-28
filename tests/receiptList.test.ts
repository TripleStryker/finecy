import assert from 'node:assert/strict';
import { test } from 'node:test';
import { formatDay } from '../src/helpers/dates.ts';
import { groupReceipts, shopsIn } from '../src/lib/receiptList.ts';

const receipts = [
  ['1', 'Rimi', '2026-12-20'],
  ['2', 'MAXIMA OÜ', '2026-12-19'],
  ['3', 'Kebaboom', '2026-12-19'],
  ['4', 'Maxima', '2026-11-02'],
].map(([id, merchant, purchase_date]) => ({
  id,
  transactions: { merchant, purchase_date },
}));
const shown = (sections: ReturnType<typeof groupReceipts>) =>
  sections.map(({ title, data }) => [title, data.map(({ id }) => id).join('')]);

test('receipts are listed under their dates, newest or oldest first', () => {
  assert.deepEqual(shown(groupReceipts(receipts, 'newest')), [
    ['2026-12-20', '1'],
    ['2026-12-19', '23'],
    ['2026-11-02', '4'],
  ]);
  assert.deepEqual(shown(groupReceipts(receipts, 'oldest')), [
    ['2026-11-02', '4'],
    ['2026-12-19', '32'],
    ['2026-12-20', '1'],
  ]);
});

test('one shop counts as one, however its name is printed', () => {
  assert.deepEqual(
    shopsIn(receipts).map(({ key, count }) => [key, count]),
    [
      ['kebaboom', 1],
      ['maxima', 2],
      ['rimi', 1],
    ],
  );
  assert.deepEqual(shown(groupReceipts(receipts, 'shop')), [
    ['Kebaboom', '3'],
    ['MAXIMA OÜ', '24'],
    ['Rimi', '1'],
  ]);
  assert.deepEqual(shown(groupReceipts(receipts, 'newest', 'maxima')), [
    ['2026-12-19', '2'],
    ['2026-11-02', '4'],
  ]);
});

test('days are named so they are easy to tell apart', () => {
  assert.equal(formatDay('2026-12-23', '2026-12-23'), 'Today');
  assert.equal(formatDay('2026-12-31', '2027-01-01'), 'Yesterday');
  assert.equal(
    formatDay('2026-12-19', '2026-12-23'),
    'Saturday, 19 December 2026',
  );
});
