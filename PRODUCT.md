# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

React (the owner's choice), built with Vite, in `client/`. The backend in `server/` is Express 5 and MongoDB and is finished.

## Users

- **Munshi (accountant, data entry):** sits at a computer in the shop all day. Writes receipts, payments and loans while customers wait. Needs speed and no mistakes.
- **Aarti (owner, manager):** walks around the mandi with a phone. Checks who owes money, what came in today, and what a customer's balance is, often with that customer standing there.
- Both matter equally: every screen must be complete on a phone and on a computer.
- **Visitor:** someone who opens the public front page to see what Ghalla Mandi is. Not signed in.
- Customers of the shop do not sign in. They receive printed receipts and ledgers.

## Product Purpose

Ghalla Mandi replaces the paper register of a commission agent (Aarti) in a Pakistani grain market. It records grain bought and sold, commission, charges, payments, cheques and loans, and always shows what each customer owes or is owed. It succeeds when the owner trusts the balance enough to stop keeping the paper register.

## Positioning

Built around how an Aarti works: one receipt holds the grain, the commission and the charges, and it moves the customer's balance and the shop's books together. A loan can be settled from the crop the farmer brings.

## Operating Context

- Amounts are Pakistani rupees; dates are in Pakistan time.
- Grain is measured in maund, kg, bags of 40, 50 and 100 kg, quintal, ton and piece.
- Harvest weeks are very busy, with many receipts in a day.
- Receipts and ledgers are printed and handed to the customer.

## Capabilities and Constraints

- A receipt is a draft, then posted, then possibly cancelled. A posted receipt is never edited or deleted.
- INWARD is a purchase (the shop pays the customer). OUTWARD is a sale (the customer pays the shop).
- A positive balance means the customer owes the shop.
- The backend calculates every saved total. The browser shows a preview only.
- A payment can mix cash, cheque, bank transfer and adjustment, and can be split over several receipts or loans. The rest stays as an advance.
- Cheques wait, then clear or bounce.
- Four roles (super admin, manager, accountant, data entry) with separate permissions. People see only what they may use.
- CNIC and cheque pictures are private, and their links stop working after 10 minutes.
- Names, notes and product names are stored once, in the language they were typed in. The language switch changes the app's own words, not this data.
- Undecided: whether loans ever carry a markup. The backend has no interest.

## Brand Commitments

- Name: Ghalla Mandi.
- The whole app switches between English (left to right) and Urdu (right to left).
- Plain, short words. No accounting terms where a shop word exists.

## Evidence on Hand

- Sample data from `npm run seed:sample` in `server/`.
- A logo (the ear of wheat in `client/public/icon.svg`) and one wheat photo (CC0, credited in DESIGN.md) exist. No customer quotes or usage numbers exist. Do not invent them. Sample figures on the front page must be labelled as examples.

## Product Principles

1. The balance is the answer. Say in words who owes whom, never with a sign or a colour alone.
2. Show the effect before saving: what the receipt or payment will do to the balance.
3. A mistake can be cancelled openly, never hidden.
4. The same task works the same way on a phone, on a computer and in both languages.
5. Speed for people who do this a hundred times a day.

## Accessibility & Inclusion

WCAG 2.2 AA. Readable in bright shop light and by older eyes. Works by keyboard. Works with reduced motion. Urdu is written and laid out properly, not only translated.
