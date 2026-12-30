# Every page: plan

**Goal:** Every page of [DESIGN.md](../../../DESIGN.md) works against the real backend, in English and Urdu.

**How:** Each page is its own file and loads by itself. Pages read with `useData(path, params)` and save with `useSave(fn)`, which refreshes everything already on the screen. The backend always decides the final numbers; the browser only previews them.

## Shared parts

| File | Gives |
|---|---|
| `lib/format.js` | `money`, `amount`, `quantity`, `today`, `dayOf`, `parseAmount`, `typeAmount` |
| `lib/receipt.js` | `calculateReceipt` with the same rounding as the backend; `shareAmount` spreads a payment over receipts, oldest first |
| `lib/problems.js` | `problemWords(t, error)`: the backend's reason in plain words, in both languages |
| `lib/data.js` | `useData`, `useSave`, `useGrains`, `useBanks` |
| `components/` | fields, customer picker, pictures, money rows, lists, dialogs |

## Backend additions

- Receipts: `receiptNumber`, several `paymentStatus` values.
- Payments: `chequeStatus`, `receipt`, `loan`.
- Loans: several `status` values.

## Most likely to go wrong, and how it is checked

1. Save pressed twice or slow internet: one form sends one `Idempotency-Key`.
2. Receipt saved but not posted (no stock, over the limit): it stays under "Not finished" with the reason.
3. Paisa: the preview equals the saved total for awkward rates and quantities.
4. Phone photos over 5 MB: they are made smaller before sending.
5. A person with few permissions: no button leads to a refusal.

## Order

Customers and stock, receipts, payments, loans, Today, reports, books, settings, front page. Each is tried on sample data before the next. At the end one full day is done by hand and compared with the backend.
