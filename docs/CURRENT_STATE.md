# Current state

Date: 2026-12-23. Branch: `build/finecy-v1`.

## Confirmed on a phone

- Installing the app on a Pixel 11 Pro XL, email sign-up, log-in entering and
  scanning a receipt, the receipt list and the dashboard totals.

## Written and tested without a phone

Unit tests, scanner tests with stand-ins for Supabase and OpenAI, database checks on
a local copy, and a walk through the screens in a browser with made-up data.

- Scanning: camera, a chosen photo, or entry by hand. An unfinished receipt is kept on the phone.
- Correcting every field, item, amount and category. The items must add up to the total before saving.
- Saving is safe to repeat: the same receipt is never counted twice.
- Receipt list, reopening a receipt, and a monthly dashboard that refreshes after saving.
- Spending opens from a category to item groups, places, products and receipts. The category list
  is `supabase/functions/scan-receipt/categories.ts`.
- People can make their own categories. Corrections are remembered on the server and applied in the
  app after the scan (`src/lib/categoryMemory.ts`), so `scans.extraction` always holds the scanner's
  own choices.
- Monthly budgets for all spending or one category (`src/lib/budgets.ts`). A budget holds until it is
  changed; earlier months keep theirs. Only the current month's can be changed.
- Spending typed by hand is saved as a receipt with one item. Income is a ledger entry of its own,
  in euros, and can be changed or deleted.
- Saving a receipt with the same store, date and total as another one asks first. Choosing not to save
  erases the scan's contents and its photo (`discard_scan`); its row stays because the daily limits count it.
- The receipt list is grouped by date or by shop, and can show one shop (`src/lib/receiptList.ts`).
- The calendar shows each day's spending, shaded by rank within the month, and can show one category
  (`src/lib/calendar.ts`). A chosen day lists its entries and can get a new one by hand.
- Expected expenses come back every week, month or year (`src/lib/bills.ts`). Each due date waits in the
  calendar until it is added, changed or skipped; only then does it count. Three regular payments of
  about the same amount at one place are suggested. Declined suggestions are remembered on the phone only.
- Money counts once, on the day it was paid. A due date paid on another day shows a tick and links to the
  payment, and the payment links back. Undoing removes the spending (`undo_bill_payment`).
- Price changes compare a product only with itself at the same shop, before discounts and per kilo when
  weighed (`src/lib/prices.ts`). Doubtful prices and jumps of more than half are left out. A sale price that the receipt does not
  mark as a discount cannot be told from a new price.
- Investing and the weekly amount are options, off at first and stored in `profiles` (`useOptions()`).
- An investment is a ledger entry of its own kind, negative when money is put in. It is never spending: use
  `isSpending()`, not a check for income. A planned one is a bill without a category.
- Safe to spend this week (`src/lib/weekly.ts`) shares the monthly budget, less expected expenses, over the
  days left from Monday or the 1st. Money left over or overspent is spread over the coming weeks.
- Say that something worked with `sayDone()` from `src/helpers/notify.ts`; it appears above the tabs.
- Questions use the app's own dialog: `useDialog()` from `src/providers/DialogProvider.tsx`, not `Alert`.
- The look follows the phone's light or dark setting. All colours are in `src/constants/theme.ts`;
  screens use `useTheme()` or `themed()` and never name a colour themselves.
- A three-step guide opens once per person and phone, and again from Profile.
- Home suggests the largest amount that is easy to cut (`src/lib/savingHint.ts`).
- The scanner identifies the user from their sign-in, and limits scans per user and per day.

## Not checked yet

- The new look on a phone. It needs a new build, because fonts and the light or dark setting changed.
- Long receipts with discounts, deposits or weighed goods.
- Reopening a receipt and its photo on a phone.

## Online

- All migrations are applied, and the deployed scanner matches this branch. `supabase/tests/categories.sql`
  passed online. `supabase/tests/receipts.sql` passed there before subcategories were added,
  and passes on a local copy with them.
- `scan-receipt` is deployed. Before subcategories were added, it read a first real, one-item receipt correctly.

## Missing

- Password reset, and Google and Apple sign-in.
- Search and offline use.
- Deleting receipts and hand-typed spending, trash, receipt expiry, account deletion and removal of abandoned photos.
- The dashboard totals euros only. Receipts in other currencies are counted and mentioned.

## Checks

- `npm test`, `npm run lint`, `npx tsc --noEmit`
- `deno test --allow-env --no-lock supabase/tests/scan-receipt.test.ts`
- `supabase/tests/receipts.sql`, `categories.sql`, `budgets.sql`, `bills.sql` and `investing.sql` in a database with the migrations applied (they roll back).
  `discard.sql` runs only on a local copy
