# Ghalla Mandi Inventory Management System

Digital records for a grain market (ghalla mandi) that works on paper today. It keeps crops, customers, charges and accounts in one place.

**Status:** in active development. The backend API is being built first, and the React frontend comes after it.

## What works now

- **Stock movements:** record crops coming in and going out, with a receipt number for each one. A movement starts as a draft, is then posted, and can be cancelled with a reason.
- **Charges and commission:** labour, bags (bardana), weighing (tolai), market fee and transport. Commission can be a percentage, per unit or per receipt.
- **Customers:** buyer and seller profiles with CNIC and security cheque images, a credit limit, a running balance and search.
- **Accounts:** chart of accounts, opening balances and journal entries.
- **Products and banks:** crops in local units such as maund, 40 kg bag and quintal, and a list of banks.
- **Users:** sign-in with access and refresh tokens, four staff roles and separate permissions.

## Still to come

- Stock balance for each product
- Automatic journal entries for posted movements
- Payments and loans
- Reports and dashboard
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

Never commit this file.

3. Create the first admin, once:

```bash
node src/seed/createSuperAdmin.js
```

4. Start the API:

```bash
npm run dev
```

## API

Every address starts with `/api/v1`. All of them need a sign-in, except login and refresh token.

| Path | What it does |
|---|---|
| `/auth` | Login, logout, refresh token, change password |
| `/user` | Add, edit and deactivate staff |
| `/cust` | Customers, their images and search |
| `/product` | Crops and their units |
| `/bank` | Banks |
| `/inv` | Stock movements: create, edit, post and cancel |
| `/account` | Accounts and opening balances |
| `/journal` | Journal entries |

## License

All rights reserved. Please ask before you use or copy this code.
