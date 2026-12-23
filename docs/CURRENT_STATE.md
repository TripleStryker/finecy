# Current state

Date: 2026-12-23. Starting commit: `b30d544`. Based on reading the code and running
local checks. The app has not yet been opened on a phone.

## Repaired

- Android bundling failed because `nanoid` was missing. It is now a direct dependency.
- TypeScript now checks only the app. The backend function runs on Deno and needs its own check.

## Written in the code, not yet tested on a phone

- Guest sign-in, camera capture with flashlight, AI receipt reading.
- Receipt form: name, date, time and note can be edited.
- Dashboard: category totals. Profile: sign out.

## Broken or unsafe

- The AI function uses an administrator key and does not check who is calling in its own code.
- The AI function does not record which user owns an uploaded receipt image.
- Dashboard totals add into shared data, so they can be counted twice when recalculated.
- The dashboard loads once and does not refresh after a receipt is saved.
- The dashboard shows every amount in euros, whatever the receipt's currency.
- Saving needs a `profiles` row, but the repository has nothing that creates one.

## Missing

- Sign-up, log-in and password reset (the first two buttons do nothing).
- Editing totals, items, prices and categories.
- Overview and Calendar content (headings only).
- Database tables, access rules and image storage in the new Supabase project.
- Manual entries, monthly limits, search, offline use, trash, receipt expiry and account deletion.
- Automated tests.
