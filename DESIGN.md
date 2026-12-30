# Ghalla Mandi: design

Status: approved by the owner on 30 December 2026.
Facts about the product are in [PRODUCT.md](PRODUCT.md). If this file and a skill disagree, this file wins.

## 1. The idea: plain words

The app talks the way people in the mandi talk. "Customers owe you Rs 4,812,300." "Bought 120 maund of wheat." The words are the design, so there is almost nothing else on the page: white, dark text, one blue, and a yellow marker.

- **Big text, few things.** Each screen has one main thing to do.
- **Yellow means "still to do".** Unpaid money and waiting cheques are marked as if with a highlighter. Nothing else is yellow.
- **Ordinary boxes to write, a sentence to check.** You fill in simple boxes, and the app writes back what you did: "You bought 120 maund of wheat from Haji Akram at Rs 3,900."

**Test for every screen:** someone who has never used it can say in five seconds who owes whom and what to press.

## 2. Colour

Light is the normal theme, because the shop is bright. A sun or moon button beside the language switch changes to the dark one and remembers it. Everywhere it can be changed, in the top bar and in Settings, the new theme spreads from the pressed button with a wide, soft edge (0.7 s) while everything else holds still, and changes at once for people who turned movement off. Prints are always white. River blue was chosen by the owner on 31 December 2026 from 16 themes (pictures in `.impeccable/mocks/colours`).

| Name | Value | Used for | Contrast |
|---|---|---|---|
| Ink | `#1B1D24` | Text | 16.8 on white |
| Second ink | `#3A3E49` | Second line of a row, hints | 10.7 on white |
| In | `#1273A0` | Graphs only: sold, money in, profit | 5.3 on white |
| Out | `#B86F0C` | Graphs only: bought, money out | 3.9 on white |
| River blue | `#0C5A78` | Main buttons, links, focus, the name | 7.6 on white |
| Light blue | `#E0EFF4` | Second button | 6.5 with blue text |
| Marker yellow | `#FFDF66` | Still to do | 12.8 with ink |
| Panel | `#EFF6F8` | The one panel that shows the result | |
| Line | `#AEBEC5` | Between rows, always easy to see. Parts of a page are divided with the box edge colour | |
| Box edge | `#6B7F87` | Edge of boxes | 4.2 on white |
| Problem | `#A8201A` | Mistakes, bounced cheques, delete | 7.3 on white |

**In the dark** the same names get other values, a neutral charcoal: page `#131416`, glass `#1D1F22`, ink `#F1F2F3`, second ink `#D2D5DA`, graphs `#3B9AC6` and `#C98A2E`, main blue for words `#7CC4E0`, filled buttons `#1A7396` with white words, top bar `#232528`, light blue `#26343B`, panel `#1C1E21`, line `#53575F`, box edge `#868B93`, problem `#FFA198`. The yellow marker stays, with dark words on it. Second buttons have light words on `#30343A`. Glass is 95% solid in the dark. The values live in one block in `index.css`.

- All text is at least 7:1 on white (AAA), except cancelled rows at 6:1.
- Colour never works alone. "Not paid", "Rs 488,000 left", "Paid", "Not finished" and "Cancelled" are always written.

## 3. Type

| Font | For |
|---|---|
| **Figtree** 500 to 700 | English and all numbers |
| **Noto Nastaliq Urdu** (in the app, free licence) | Urdu |

Figtree was picked from sixteen fonts on the real pages: clean, friendly letters that stay clear when small, strong numbers, and digits of equal width, so amounts line up. A new font must have such digits. It is drawn 2% larger. Normal text has the weight 500. It is free (OFL) and served from our own site.

Noto Nastaliq was chosen by the owner from six fonts. It is the hanging style of Urdu books and newspapers, and it looks the same on every device. Its file (239 KB) is fetched only when Urdu is shown. The words hang down from above and need about 2.5 times their size in height, so Urdu has its own line heights and boxes have less inner space.

| Size | Phone | Computer |
|---|---|---|
| Who owes whom | 21 | 38 |
| Page title | 22 | 34 |
| Sentence to check | 19 | 27 |
| Names and amounts in rows | 19 | 20 |
| Body, second line | 17 | 18 |
| Smallest text anywhere | 16 | 16 |

- Everything is drawn smaller than these sizes, because the owner found them too big: 80% on a computer (Urdu 88%), 94% on a phone (Urdu 97%). The smallest text is then 13.6 px on a computer and 15 px on a phone. Never go lower: be clear through colour, weight and place.
- Sizes follow the text size set in the browser or phone.
- Digits are always 0 to 9. Amounts look like `Rs 462,000`; paisa show only when there are any.
- Sentence case. Line height 1.5 in English and 2.3 in Urdu; headings 1.25 and 2.05.

**Logo.** One upright, bold ear of wheat beside the name, both in the main colour (`Logo.jsx`), chosen by the owner from six drawings. Browser tabs show the ear alone. Phone icons show it in white on River blue. Nothing is ever added to it. It is a link to the start: Today in the app, the front page for people who are not signed in.

**Top bar.** One solid River blue bar on every page (`Frame.jsx`), from edge to edge with no gap: logo, menu in the middle, then theme, language and the person or "Sign in". The open page is a white index tab that stands on the page below, and the tab slides to the next one (`Tabs.jsx`, 380 ms). In the app on a phone the bar scrolls away, and the menu at the bottom has a line that slides the same way.

**Ticket.** Receipts, payments and loans print as a ticket (`Ticket` in `Print.jsx`): round holes along the top and bottom, a large amount, the facts, how it is made up, and two lines to sign. The browser saves the same page as a PDF. It is for the customer, so the shop's notes and own costs are not on it.

**Print and Download PDF** stand together on every receipt, payment, loan, report, stock and ledger. The PDF is made in the browser from the printed look of the page (`lib/pdf.js`), so Urdu is right. Where a browser cannot do it, the print window opens.

**Graphs.** For people who do not read charts. Each question is one circle cut in two (`Ring.jsx`): the answer stands in the middle in words ("You bought more", "Profit"), and the two amounts stand beside or under it with their colour. No axes, no scales, never more than two parts. A loss is in the problem colour. The last six months, weeks or days are rows with a name, one flat bar and the amount (`ProfitRows.jsx`). All the numbers are in a table that opens with "See all the numbers".

## 4. Easy for everyone

- Buttons and boxes are at least 52 px high; every link has a 44 px touch area.
- Labels are questions and always stay visible: "Who from?", "Which grain?", "How much?".
- The number keyboard opens for amounts. Commas are added while typing.
- Words, not icons. An icon is used only with a word beside it, except the sun and moon.
- No abbreviations and no bookkeeping words outside Books: "Finish later" instead of "Draft", "Customers owe you" instead of "Receivable".
- Everything works by keyboard. Focus is a clear blue ring.
- Screen readers hear the row as one sentence.
- A mistake is written in red under its box, in words that say how to fix it. Everything typed stays.
- Nothing disappears by itself if it needs an answer.

## 5. Layout

- One column, 900 px wide on a computer, so the eye never travels far from a name to its amount. Forms are two parts: boxes, and the result in the one light panel.
- No cards. Rows are separated by one thin line and space. The paper receipt and the open account book on the front page are the only drawn objects.
- Corners: 10 for boxes and buttons, 16 for the panel. No shadows except on things that float.
- **Glass** is only for things that float. Sheets and menus are clear glass (white 86%, blur 20), so what is on them stays easy to read. Short messages are dark River blue glass (blur 14) with a tick, a bold line and "who, how much". With "reduce transparency" on they are solid.
- **Drifting grain:** a few grains and leaves fall slowly in the two empty strips beside the page, never behind or next to words. A screen without empty strips, like a phone, has none.
- **Computer menu:** Today, Receipts, Payments, Customers, Loans, Reports. The person's name at the end opens Stock, Books, Settings and Sign out. The bar goes from edge to edge.
- **Phone menu:** Today, Receipts, Payments, More, as words at the bottom. The main buttons sit above it, near the thumb.
- **Long lists on a computer** (Receipts, a customer's ledger) use one line per row at 56 px, so a busy munshi sees more at once.
- **Urdu:** the whole page turns right to left. Numbers and phone numbers stay left to right. Customer names show as they were typed.
- People see only the pages and buttons their permissions allow.

## 6. Pages

| Page | What it answers or does |
|---|---|
| **Front page** (public) | What Ghalla Mandi is. Section 9 |
| **Sign in** | Email and password in a glass box over the wheat photo |
| **Forgot your password?** | Sends a link by email that works once, for 30 minutes. Without an email account in the settings it says to ask the owner |
| **Today** | One blue band with the day, who owes whom and "We bought grain" and "We sold grain"; the wheat field comes out of its colour on a computer. Under it what is waiting, today's receipts and who owes the most |
| **Receipts** | List with filters; new and edit, in any unit (a written rate follows the unit); one receipt with cancel and print |
| **Payments** | List; "We received" and "We paid" with cash, cheque and bank; which receipts it pays; cheques waiting |
| **Customers** | List with balance; add and edit with pictures; one customer with ledger, receipts, payments, loans, print |
| **Loans** | List; give a loan; one loan with repay and settle from crop |
| **Stock** | What is in stock; the list of grains |
| **Reports** | Overview with circles by month, week or day; balances, unpaid receipts, open loans, commission and profit, one day |
| **Books** | Accounts, opening balance, journal, balance check |
| **Settings** | My account and password, language and theme, team and permissions, banks. The heading and one line at the start, the content beside it |

**Not included until asked:** Excel export, notifications.

**Added to the backend for this:** filters for waiting cheques, for the payments of one receipt or loan, for unpaid receipts and open loans, and search by receipt number.

## 7. How a receipt is written

1. Press "We bought grain" or "We sold grain".
2. Who, which grain, how much, rate. The cursor moves on with Enter.
3. The commission from this customer's last receipt is already filled in (the backend stores no usual rate). For a new customer it is asked. "Change" opens it in place. Other charges, the truck number and notes stay closed until needed.
4. The sentence, the total and "After this you owe Haji Akram Rs 462,000" change while typing. This is a preview; the saved total comes from the backend.
5. "Save receipt" saves and posts it. "Finish later" keeps it as a draft. If saving works but posting fails, the receipt stays under "Not finished" and the app says so.

More than one grain: "Add another grain" repeats step 2. Pressing save twice never makes two payments or loans.

## 8. Movement

Movement shows what changed. It never makes anyone wait.

| What | How |
|---|---|
| Button press | Scale to 0.97, 120 ms |
| Menus, pickers | Fade and grow from 0.97 at their button, 150 ms |
| Sheet | From the bottom on a phone, 250 ms in, 200 ms out |
| A receipt just saved | The yellow marker is drawn across it once, 400 ms, then stays only if unpaid |
| Paid in full | The marker wipes away, 300 ms |
| Waiting for data | Grey shapes in the size of the real rows, with a light that passes over them; shown only after 150 ms |
| Waiting for a page | A thin bar at the top |
| New page, other filter, other language | The new content fades in, 260 ms |
| Choosing between answers | The blue fill slides to the new answer |
| Text of the front page | Words come up one after the other, once, when they are scrolled to |
| Saving | A small turning ring inside the button, which keeps its place |
| Drifting grain | 33 to 48 s from top to bottom; stops while a sheet or list is open |
| Typing, keyboard actions | No animation |

- Curve `cubic-bezier(0.23, 1, 0.32, 1)`; sheets `cubic-bezier(0.32, 0.72, 0, 1)`.
- Only `transform`, `opacity` and `clip-path` move, which keeps it smooth. The theme change is the one exception: it moves a mask.
- With "reduce motion" on, things change without travelling.

## 9. Front page

Five simple parts, in both languages:

1. **Opening:** "Every grain accounted for" at the left edge of the screen, "Sign in" lower down, and a real photograph of ripe wheat that fades in beside the words. Two messages of the app and one waiting cheque float over it as dark glass. The photo is "Wheat Background" by Travel Photographer, stocksnap.io, CC0.
2. **Say it, and it is counted:** as you scroll, "Bought 120 maund of wheat from Haji Akram" is written out beside a paper receipt with torn edges, which shows the sum and the balance. "We sold" shows the other one. The receipt stays light in the dark theme, because it is paper.
3. **The account book:** an open book. The words are on one page, and who owes whom is in columns on the other, marked "Sample". On a computer that page is turned open once.
4. **In Urdu, on your phone:** the language switch works right there on the page.
5. **Sign in again, and a footer** with the logo, one sentence, links to the parts of the page and of the app, the language and the year. The sign-in page has one line with the year and links.

Photographs need a free licence, and the owner sees each one first. No invented customers, quotes or numbers.

## 10. No lag

| Rule | Limit |
|---|---|
| First load of the app, JavaScript (gzip) | 170 KB |
| Front page shows its main part on a normal phone | 2.0 s |
| Page moving by itself (CLS) | under 0.05 |
| Answer to a tap or key (INP) | under 150 ms |
| Longest work in one go while typing a receipt | 50 ms |

- Each page loads its own code. The next page is fetched when the pointer or finger touches its link.
- Lists come in pages of 25. Loading shapes are the same size as the real rows.
- Data already seen shows at once and is refreshed quietly behind.
- Figtree holds only the Latin letters, loads early, and has a matching fallback so text does not jump.

## 11. Tools

React with Vite, in JavaScript like the backend.

| Need | Choice | Why |
|---|---|---|
| Pages | React Router | Standard, loads pages separately |
| Server data | TanStack Query | Caching and quiet refresh |
| Forms | React Hook Form | Typing does not redraw the whole receipt |
| Menus, sheets, pickers | Base UI | Keyboard and screen readers handled |
| Notices | Sonner | Small, handles many at once |
| Styling | Tailwind CSS with the values above | One place for every colour and size |

No animation, chart or translation library: CSS, a few bars and one small dictionary are enough.

## 12. Finished means

- Every page is looked at with Playwright at 360, 390, 768 and 1440 px, in English and in Urdu, and with text at 200%.
- Nothing overlaps or runs off the screen, with long names and very large amounts too.
- An automatic accessibility check (axe) finds no errors, and one full receipt is made by keyboard only.
- The limits in section 10 are measured on the built app, not guessed.
- One full day is done by hand on **sample data**: a purchase, a sale, a mixed payment, a cheque that bounces, a loan settled from crop, a cancelled receipt. The balances match the backend.
- Saad reads the Urdu words before they are final.

## 13. Order of building

1. Base: colours, fonts, parts, both languages, sign in, menu.
2. Customers and stock.
3. Receipts and printing.
4. Payments and cheques.
5. Loans.
6. Today, Reports, Books, Settings.
7. Front page.
8. Full check for speed, phones and Urdu.

Each step is shown working before the next one starts.
