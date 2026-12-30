// Fills an EMPTY database with sample data for building the frontend:
//   DB_NAME=ghallaMandiSample npm run seed:sample
// It never deletes anything and stops if the database already has customers.
import mongoose from "mongoose";
import connectDB from "../db/index.js";
import { app } from "../app.js";
import { Bank } from "../models/bank.model.js";
import { Customer } from "../models/customer.model.js";
import { Product } from "../models/product.model.js";
import { User } from "../models/user.model.js";
import generateCode from "../utils/generateCode.js";
import { createSession } from "../utils/session.js";

const DAY = 24 * 60 * 60 * 1000;
const daysAgo = (days) => new Date(Date.now() - days * DAY).toISOString();

const names = [
    "Ashraf Ali", "Bilal Ahmed", "Chaudhry Nazir", "Dilawar Hussain", "Ehsan Ullah",
    "Farooq Traders", "Ghulam Rasool", "Hamid Flour Mills", "Imran Commission Shop", "Javed Iqbal"
];

const run = async () => {

    if (process.env.NODE_ENV === "production") throw new Error("Sample data cannot be added in production!");

    await connectDB();

    if (await Customer.exists({})) {
        throw new Error("This database already has customers! Use an empty one, for example DB_NAME=ghallaMandiSample");
    }

    const admin = await User.findOne({ role: "SUPER_ADMIN" }) || await User.create({
        name: process.env.ADMIN_NAME,
        email: process.env.ADMIN_EMAIL,
        password: process.env.ADMIN_PASSWORD,
        role: "SUPER_ADMIN"
    });

    const banks = await Bank.create([
        { bankName: "HBL", branchName: "Gulberg", branchCode: "0101" },
        { bankName: "UBL", branchName: "Ghalla Mandi", branchCode: "0202" },
        { bankName: "MCB", branchName: "Model Town", branchCode: "0303" }
    ]);

    const products = await Product.create([
        { productName: "Wheat", unitOfMeasurement: "MAUND", kgPerUnit: 40 },
        { productName: "Rice", unitOfMeasurement: "BAG_50KG", kgPerUnit: 50 },
        { productName: "Maize", unitOfMeasurement: "MAUND", kgPerUnit: 40 },
        { productName: "Cotton", unitOfMeasurement: "MAUND", kgPerUnit: 40 },
        { productName: "Gram", unitOfMeasurement: "BAG_100KG", kgPerUnit: 100 }
    ]);

    // Customers 1-5 sell crops, 6-10 buy them. Each one's guarantor is the next customer.
    const ids = names.map(() => new mongoose.Types.ObjectId());

    for (const [i, name] of names.entries()) {
        const openingBalance = [0, 5000, -12000][i % 3];

        await Customer.create({
            _id: ids[i],
            customerCode: await generateCode("customer", "CUST"),
            name,
            guarantor: { customer: ids[(i + 1) % ids.length], relation: "FRIEND" },
            cnicNumber: `35202-${1000000 + i}-1`,
            cnicFrontImage: "pending",
            cnicBackImage: "pending",
            phoneNumbers: [`0300-${1000000 + i}`],
            address: "Ghalla Mandi, Lahore",
            customerType: i < 5 ? "SELLER" : "BUYER",
            openingBalance,
            openingBalanceDate: daysAgo(90),
            currentBalance: openingBalance,
            creditLimit: 5000000,
            createdBy: admin._id
        });
    }

    // The rest goes through the real API, so stock, ledger and balances are always right
    const server = app.listen(0, "127.0.0.1");
    await new Promise((resolve) => server.once("listening", resolve));

    const { accessToken: token } = await createSession(admin._id);

    const call = async (method, path, body) => {
        const response = await fetch(`http://127.0.0.1:${server.address().port}/api/v1${path}`, {
            method,
            headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
            body: JSON.stringify(body)
        });
        const { data, message } = await response.json();

        if (!response.ok) throw new Error(`${path}: ${message}`);

        return data;
    };

    const addReceipt = async (movementType, customer, product, quantity, ratePerUnit, days) => {
        const receipt = await call("POST", "/inv/create-movement", {
            customer,
            movementType,
            date: daysAgo(days),
            vehicleNumber: `LHR-${1000 + days}`,
            items: [{ product: product._id, quantity, ratePerUnit }],
            commissionType: "PERCENTAGE",
            commissionValue: 2,
            charges: [
                { chargeType: "LABOUR", amount: 500, borneBy: "CUSTOMER" },
                { chargeType: "TOLAI", amount: 200, borneBy: "AARTI" }
            ]
        });

        return call("PATCH", `/inv/post-movement/${receipt._id}`, {});
    };

    const pay = (direction, receipt, amount, breakdown, days) => call("POST", "/payment/create-payment", {
        customer: receipt.customer,
        direction,
        purpose: "RECEIPT_SETTLEMENT",
        date: daysAgo(days),
        totalAmount: amount,
        breakdowns: [{ amount, ...breakdown }],
        allocations: [{ targetType: "INVENTORY_MOVEMENT", inventoryMovement: receipt._id, amount }]
    });

    const purchases = [];
    const sales = [];

    try {
        for (let i = 0; i < 10; i++) {
            purchases.push(await addReceipt("INWARD", ids[i % 5], products[i % 5], 100, 3000 + i * 50, 60 - i * 3));
        }

        for (let i = 0; i < 10; i++) {
            sales.push(await addReceipt("OUTWARD", ids[5 + i % 5], products[i % 5], 60, 3300 + i * 50, 30 - i * 3));
        }

        const cash = { method: "CASH" };
        const transfer = { method: "BANK_TRANSFER", bank: banks[0]._id, transactionId: "TRX-1001" };
        const cheque = { method: "CHEQUE", bank: banks[1]._id, chequeNumber: "000123", chequeDate: daysAgo(5), accountHolderName: names[7] };

        // Fully paid, partly paid, by transfer and by cheque
        await pay("PAID", purchases[0], purchases[0].netAmount, cash, 28);
        await pay("PAID", purchases[1], 100000, cash, 25);
        await pay("PAID", purchases[2], 150000, transfer, 20);
        await pay("RECEIVED", sales[0], sales[0].netAmount, cash, 15);
        await pay("RECEIVED", sales[1], 80000, transfer, 10);
        await pay("RECEIVED", sales[2], 50000, cheque, 5);

        await call("POST", "/payment/create-payment", {
            customer: ids[8], direction: "RECEIVED", purpose: "ADVANCE", date: daysAgo(2), totalAmount: 25000, breakdowns: [{ ...cash, amount: 25000 }]
        });

        for (const [i, principalAmount] of [50000, 80000].entries()) {
            const loan = await call("POST", "/loan/create-loan", {
                customer: ids[3 + i], loanDate: daysAgo(40), principalAmount, breakdowns: [{ ...cash, amount: principalAmount }], dueDate: daysAgo(-90)
            });

            // The second loan is partly repaid from crop
            if (i === 1) await call("POST", `/loan/settle-loan-from-crop/${loan._id}`, { inventoryMovement: purchases[4]._id, loanAmount: 30000 });
        }
    } finally {
        server.close();
        server.closeAllConnections();
    }

    console.log("Sample data added: 3 banks, 5 products, 10 customers, 20 receipts, 11 payments and 2 loans.");
};

run()
    .catch((error) => {
        console.error(error.message);
        process.exitCode = 1;
    })
    .finally(() => mongoose.disconnect());
