# Frontend base: plan (step 1 of 8)

**Goal:** a person can sign in, switch between English and Urdu, and move through the menu on a phone and a computer. Later steps only add pages.

**Spec:** [DESIGN.md](../../../DESIGN.md). Steps 2 to 8 are in its section 13; each gets its own plan when it starts.

**Architecture:** plain logic lives in `.js` files tested with `node --test`, like the backend. Screens live in `.jsx` and are checked in a real browser. One `request()` talks to the backend and renews the sign-in by itself.

**Tools:** React 19, Vite, React Router, TanStack Query, React Hook Form, Base UI, Sonner, Tailwind CSS 4.

## Rules for every task

- Colours, sizes and movement come only from `src/index.css`, copied from DESIGN.md.
- Every visible word comes from `src/i18n/en.js` and `ur.js`. Both have the same keys.
- Left and right are never used in styles, only start and end.
- Buttons and boxes are at least 52 px high, links have a 44 px touch area.
- Never test on the real database. Use a temporary one with sample data.
- Commit only when Saad asks.

## Easy to miss

1. The internet drops while signing in: say so, keep what was typed.
2. The server answers with a web page instead of data (502): show a clear message.
3. Two tabs renew the sign-in together: neither is signed out.
4. Another person signs in on the same computer: nothing of the first person is shown.
5. A person opens a link to a page they are not allowed to see: say so, keep the menu.

## Task 1: Talk to the backend

Files: `client/src/lib/api.js`, test `api.test.js`

- Gives `request(path, {method, body})`, which returns `data` or throws `RequestError {status, message}`; status 0 means no connection. Also `onSignedOut(callback)`.
- [x] Tests: returns data; many 401s make one renewal and are repeated; a failed renewal still repeats once (other tab); a final 401 calls `onSignedOut`; a wrong password never renews; no connection is 0; a web page answer keeps its status.
- [x] Run `npm test` in `client/`: all pass.

## Task 2: Words and menu

Files: `client/src/i18n/{en,ur}.js`, `client/src/lib/menu.js`, test `menu.test.js`, `i18n.test.js`

- Gives `visibleMenu(user)` and `canOpen(user, path)`.
- [x] Tests: same keys in both languages and none empty; SUPER_ADMIN sees all; data entry sees only what is allowed; an address such as `/receipts/123` follows `/receipts`.

## Task 3: Look and parts

Files: `client/src/index.css`, `public/fonts/`, `components/{Button,Field,Notice}.jsx`

- [x] `npm run build` passes and the JavaScript is below 170 KB (gzip).

## Task 4: Sign in, menu, pages

Files: `main.jsx`, `lib/user.js`, `components/AppLayout.jsx`, `pages/{SignIn,More,NotBuilt}.jsx`

- [x] In a browser on sample data: wrong password, empty boxes, right password, open a link while signed out and come back to it, language switch, sign out, no connection.
- [x] Pictures at 360, 390, 768 and 1440 px in both languages; nothing runs off the screen; axe finds no errors; full keyboard use.
