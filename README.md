# Ghalla Mandi Inventory Management System

Digital records for a grain market (ghalla mandi) that works on paper today. It keeps crops, customers, charges and accounts in one place.

**Status:** in active development. The backend API is being built first, and the React frontend comes after it.

## What works now

- **Stock movements:** record crops coming in and going out, with a receipt number for each one. A movement starts as a draft, is then posted, and can be cancelled with a reason.
- **Charges and commission:** labour, bags (bardana), weighing (tolai), market fee and transport. Commission can be a percentage, per unit or per receipt.
- **Customers:** buyer and seller profiles with CNIC and security cheque images, a credit limit, a running balance and search.
- **Accounts:** chart of accounts, opening balances and journal entries.
- **Products and banks:** crops in local units such as maund, 40 kg bag and quintal, and a list of banks. A receipt can use any of these units; stock is counted in the crop's own unit.
- **Users:** sign-in with access and refresh tokens, four staff roles and separate permissions. A log shows who did what and when.

## Still to come

- Automatic journal entries for posted movements
- Dashboard
- React frontend

The full plan is in [server/ROADMAP.md](server/ROADMAP.md).

## Built with

Node.js, Express 5, MongoDB, Mongoose, JWT, bcrypt, Multer and Cloudinary

## Folders

```text
Ghalla-Mandi/
├── client/            # React frontend (planned)
└── server/
    ├── ROADMAP.md
    └── src/
        ├── controllers/
        ├── middlewares/
        ├── models/
        ├── routes/
        ├── seed/      # creates the first admin
        └── utils/
```

## Run it

You need Node.js, npm and MongoDB. Posting and cancelling a movement use database transactions, so MongoDB must run as a replica set. MongoDB Atlas already does.

1. Get the code and install the packages:

```bash
git clone https://github.com/saad0417/Ghalla-Mandi.git
cd Ghalla-Mandi/server
npm install
```

2. Create a file named `.env` in the `server` folder with these settings:

| Setting | What it is |
|---|---|
| `PORT` | Port for the API, for example `4000` |
| `MONGODB_URI` | MongoDB address, without a database name at the end |
| `CORS_ORIGIN` | Address of the frontend |
| `ACCESS_TOKEN_SECRET`, `REFRESH_TOKEN_SECRET` | Two long random texts |
| `ACCESS_TOKEN_EXPIRES_IN`, `REFRESH_TOKEN_EXPIRES_IN` | For example `1d` and `10d` |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | Cloudinary account, used for images |
| `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` | The first admin account |
| `MAIL_USER`, `MAIL_PASSWORD` | Optional: a Gmail address and an app password of it, that sends the "Forgot your password?" link. Only an owner gets a link, at the owner's own address. The owner gives everyone else a new password in Settings |
| `NODE_ENV` | `production` on the live server, so only `CORS_ORIGIN` is allowed and internal errors are hidden |
| `TRUST_PROXY` | Live server only: number of proxies in front of the API, `2` or `3` behind Vercel and Render. The request limits need it, or all users are counted as one. It is right when `ip=` in the server log is your own internet address |
| `DB_NAME` | Optional, `ghallaMandi` if not set |

Never commit this file.

3. Create the first admin, once:

```bash
node src/seed/createSuperAdmin.js
```

4. Start the API:

```bash
npm run dev
```

## Put it online

The backend runs on Render and the frontend on Vercel. The browser only talks to Vercel, which passes `/api` on to Render, so the sign-in cookies work.

1. **MongoDB Atlas:** in Network Access allow `0.0.0.0/0`, because Render's address can change.
2. **Render:** New, Web Service, this repository. Root directory `server`, build command `npm ci`, start command `npm start`, health check path `/api/v1/healthcheck`. Add the settings of the table above without `PORT`, with `NODE_ENV=production` and `TRUST_PROXY=2`.
3. Put the address of the Render service in `client/vercel.json`, and push.
4. **Vercel:** Add New, Project, this repository. Root directory `client`, framework Vite. No settings are needed. Press Enable under Analytics to count visitors. Only the kind of page is sent, never a name, number or search.
5. **Render:** set `CORS_ORIGIN` to the Vercel address, without `/` at the end.

On Render's free plan the backend sleeps after 15 minutes without visitors, and the "Forgot your password?" email cannot be sent, because the email ports are closed. A paid plan has neither limit.

## Other commands

Run these in the `server` folder.

| Command | What it does |
|---|---|
| `npm test` | Runs the tests on a temporary database. Needs MongoDB installed on your computer |
| `DB_NAME=ghallaMandiSample npm run seed:sample` | Fills an empty database with sample data |
| `npm run ledger:backfill` | Lists posted receipts without a ledger row. Add `-- --apply` to add the rows |
| `npm run images:private` | Lists old public CNIC and cheque images. Add `-- --apply` to make them private |

## API

Every address starts with `/api/v1`. All of them need a sign-in, except login and refresh token.

- **Limits:** for each user 300 requests a minute, of which 120 can save something and 100 can be reports, and 10 wrong logins in 15 minutes. After that the answer is `429`.
- **No double payments:** send a new random `Idempotency-Key` header for each payment or loan form. If the same form is sent twice, the second answer is `409` and nothing is saved again.
- **Devices:** a user can be signed in on up to 5 devices. A new password signs out the others.

| Path | What it does |
|---|---|
| `/auth` | Login, logout, refresh token, change password |
| `/user` | Add, edit and deactivate staff |
| `/cust` | Customers, their images and search |
| `/product` | Crops and their units. The owner also sets the quantity and price of the stock here |
| `/bank` | Banks |
| `/inv` | Stock movements: create, edit, post and cancel, and pay what a customer has to pay with the grain we bought |
| `/account` | Accounts and opening balances |
| `/journal` | Journal entries |
| `/ledger` | One customer's ledger with running balance |
| `/payment` | Payments: create, view, use an advance, cancel, and clear or bounce cheques |
| `/loan` | Loans: give with or without fixed interest, view, and settle from crop |
| `/report` | Balances, outstanding receipts and loans, profit, daily summary and stock |
| `/activity` | Who did what, and when |

## License

All rights reserved. Please ask before you use or copy this code.
