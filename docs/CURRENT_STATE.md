# Current state

Date: 2026-12-23. Starting commit: `b30d544`. Based on reading the code and running
local checks. The app has not yet been opened on a phone.

## Repaired

- Android bundling failed because `nanoid` was missing. It is now a direct dependency.
- TypeScript now checks only the app. The backend function runs on Deno and needs its own check.
- The new Supabase project has tables, private image storage and per-user access rules.
  Tested in the database: one user cannot read, change, delete or forge another's receipts.

## Written in the code, not yet tested on a phone

- Email sign-up and log-in (guest sign-in is removed, because accounts are required).
- Camera capture with flashlight, AI receipt reading.
- Receipt form: name, date, time and note can be edited.
- Dashboard: category totals. Profile: sign out.

## Broken or unsafe

- The AI function uses an administrator key and does not check who is calling in its own code.
- The AI function does not record which user owns an uploaded receipt image.
- Dashboard totals add into shared data, so they can be counted twice when recalculated.
- The dashboard loads once and does not refresh after a receipt is saved.
- The dashboard shows every amount in euros, whatever the receipt's currency.

## Missing

- Password reset, and Google and Apple sign-in.
- Editing totals, items, prices and categories.
- Overview and Calendar content (headings only).
- The AI function is not deployed yet, so scanning does not work.
- Manual entries, monthly limits, search, offline use, trash, receipt expiry and account deletion.
- Automated tests.
