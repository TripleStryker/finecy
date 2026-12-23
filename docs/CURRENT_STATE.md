# Current state

Date: 2026-12-23. Branch: `build/finecy-v1`.

## Confirmed on a phone

- Installing the app on a Pixel 11 Pro XL, email sign-up, log-in and the empty dashboard.

## Written and tested without a phone

Unit tests, scanner tests with stand-ins for Supabase and OpenAI, database checks on
a local copy, and a walk through the screens in a browser with made-up data.

- Scanning: camera, a chosen photo, or entry by hand. An unfinished receipt is kept on the phone.
- Correcting every field, item, amount and category. The items must add up to the total before saving.
- Saving is safe to repeat: the same receipt is never counted twice.
- Receipt list, reopening a receipt, and a monthly dashboard that refreshes after saving.
- The scanner identifies the user from their sign-in, and limits scans per user and per day.

## Not checked yet

- A real receipt read by OpenAI, and the photo upload and photo link against the online project.
- The new screens and the camera on a phone.
- Scanning needs an `OPENAI_API_KEY` secret in the Supabase project.

## Online

- Both migrations are applied, and `supabase/tests/receipts.sql` passed there.
- `scan-receipt` version 1 is deployed. It has not handled a real request yet.

## Missing

- Password reset, and Google and Apple sign-in.
- Calendar content, monthly limits, search and offline use.
- Deleting receipts, trash, receipt expiry, account deletion and removal of abandoned photos.
- The dashboard totals euros only. Receipts in other currencies are counted and mentioned.

## Checks

- `npm test`, `npm run lint`, `npx tsc --noEmit`
- `deno test --allow-env --no-lock supabase/tests/scan-receipt.test.ts`
- `supabase/tests/receipts.sql` in a database with the migrations applied (it rolls back)
