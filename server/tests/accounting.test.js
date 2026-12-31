import assert from "node:assert/strict";
import { after, before, beforeEach, test } from "node:test";
import { createBank, createCustomer, createProduct, createReceipt, createUser, expectBalance, expectStatus, images, postReceipt, send, start, stop } from "./helpers.js";
import { Product } from "../src/models/product.model.js";
import { Customer } from "../src/models/customer.model.js";
import { InventoryMovement } from "../src/models/inventoryMovement.model.js";
import { LedgerEntry } from "../src/models/LedgerEntry.model.js";
import { Loan } from "../src/models/loan.model.js";

let admin, call, bank;

before(async () => {
    await start();
    bank = await createBank();
});
// A new user each time, because one user may only save 120 things in a minute
beforeEach(async () => {
    admin = await createUser();
    call = admin.call;
});
after(stop);

const cash = (amount) => ({ method: "CASH", amount });
const cheque = (amount) => ({ method: "CHEQUE", amount, bank: bank._id, chequeNumber: "1", chequeDate: "2026-12-30", accountHolderName: "A" });
const receiptPart = (receipt, amount) => ({ targetType: "INVENTORY_MOVEMENT", inventoryMovement: receipt._id, amount });
const loanPart = (loan, amount) => ({ targetType: "LOAN", loan: loan._id, amount });

const pay = (customer, totalAmount, details = {}) => call("POST", "/payment/create-payment", {
    customer: customer._id, direction: "RECEIVED", purpose: "RECEIPT_SETTLEMENT", totalAmount, breakdowns: [cash(totalAmount)], ...details
});
const cancelPayment = (id) => call("PATCH", `/payment/cancel-payment/${id}`);
const setCheque = (payment, status) =>
    call("PATCH", `/payment/update-cheque-status/${payment._id}/${payment.breakdowns.find(({ method }) => method === "CHEQUE")._id}`, { status });

const expectReceipt = async (receipt, amountRemaining, paymentStatus) => {
    const saved = await InventoryMovement.findById(receipt._id);
    assert.deepEqual([saved.amountRemaining, saved.paymentStatus], [amountRemaining, paymentStatus]);
};

test("receipts move the balance and cancelling puts it back", async () => {
    const [customer, product] = [await createCustomer(admin, { openingBalance: 1000 }), await createProduct()];

    // 10 x 100 = 1000, minus 5% commission and 20 charges = 930
    const purchase = await postReceipt(call, "INWARD", customer, product, 10, 100, {
        commissionValue: 5, charges: [{ chargeType: "LABOUR", amount: 20, borneBy: "CUSTOMER" }]
    });
    await expectBalance(call, customer, 70);

    // 4 x 150 = 600, plus 2% commission = 612
    const sale = await postReceipt(call, "OUTWARD", customer, product, 4, 150, { commissionValue: 2 });
    await expectBalance(call, customer, 682);

    await expectStatus(call("PATCH", `/inv/post-movement/${sale._id}`), 400);
    await expectStatus(call("PATCH", `/inv/cancel-movement/${sale._id}`), 200);
    await expectBalance(call, customer, 70);
    await expectStatus(call("PATCH", `/inv/cancel-movement/${purchase._id}`), 200);
    await expectBalance(call, customer, 1000);
});

test("a sale needs enough stock", async () => {
    const [customer, product] = [await createCustomer(admin), await createProduct()];
    const sell = async (quantity) => {
        const receipt = await createReceipt(call, "OUTWARD", customer, product, quantity, 10);
        return call("PATCH", `/inv/post-movement/${receipt._id}`);
    };

    await expectStatus(sell(1), 400);
    const purchase = await postReceipt(call, "INWARD", customer, product, 10.5, 10);
    await expectStatus(sell(10.6), 400);
    const sale = await expectStatus(sell(10.5), 200);
    await expectBalance(call, customer, 0);

    // The purchase cannot be cancelled while its crop is sold
    await expectStatus(call("PATCH", `/inv/cancel-movement/${purchase._id}`), 400);
    await expectStatus(call("PATCH", `/inv/cancel-movement/${sale._id}`), 200);

    // Two lines of the same product count together
    const twice = await createReceipt(call, "OUTWARD", customer, product, 1, 10, {
        items: [{ product: product._id, quantity: 6, ratePerUnit: 10 }, { product: product._id, quantity: 6, ratePerUnit: 10 }]
    });
    await expectStatus(call("PATCH", `/inv/post-movement/${twice._id}`), 400);

    // Two sales at the same moment cannot take the same stock
    const statuses = (await Promise.all([sell(6), sell(6)])).map(({ status }) => status).sort();
    assert.deepEqual(statuses, [200, 400]);

    await expectStatus(call("PATCH", `/inv/cancel-movement/${purchase._id}`), 400);
});

test("grain can be bought and sold in any unit", async () => {
    const { call } = admin;
    const [customer, product] = await Promise.all([createCustomer(admin), createProduct("Unit crop")]);
    const pieces = await Product.create({ productName: "Empty sacks", unitOfMeasurement: "PIECE" });
    const item = (unitOfMeasurement, quantity, ratePerUnit, of = product) => ({ product: of._id, unitOfMeasurement, quantity, ratePerUnit });
    const inStock = async () => (await expectStatus(call("GET", "/report/get-stock-summary"), 200)).filter(({ productName }) => productName === "Unit crop");

    // 1 ton is 25 maund. The rate is for the unit of the receipt.
    const bought = await postReceipt(call, "INWARD", customer, product, 1, 1, { items: [item("TON", 1, 100000)] });
    assert.equal(bought.netAmount, 100000);
    assert.equal(bought.items[0].unitOfMeasurement, "TON");

    const sold = await postReceipt(call, "OUTWARD", customer, product, 1, 1, { items: [item("BAG_50KG", 10, 5500), item("KG", 100, 98.875)] });
    assert.equal(sold.netAmount, 55000 + 9887.5);

    // 1000 - 500 - 100 = 400 kg, shown in the grain's own unit
    const stock = await inStock();
    assert.equal(stock.length, 1);
    assert.deepEqual([stock[0].unitOfMeasurement, stock[0].quantityPurchased, stock[0].quantitySold, stock[0].quantityInStock], ["MAUND", 25, 15, 10]);
    // 100,000 for 25 maund is 4,000 for one, and 10 are left
    assert.deepEqual([stock[0].averageRate, stock[0].stockValue], [4000, 40000]);

    // The two lines together need 401 kg
    const tooMuch = await createReceipt(call, "OUTWARD", customer, product, 1, 1, { items: [item("MAUND", 5, 4000), item("KG", 201, 100)] });
    const refused = await call("PATCH", `/inv/post-movement/${tooMuch._id}`);
    assert.equal(refused.status, 400);
    assert.match(refused.message, /Available: 10 MAUND, needed: 10.025/);

    await postReceipt(call, "OUTWARD", customer, product, 1, 1, { items: [item("MAUND", 5, 4000), item("KG", 200, 100)] });
    assert.equal((await inStock())[0].quantityInStock, 0);

    // Without a unit the grain's own unit is used
    assert.equal((await createReceipt(call, "INWARD", customer, product, 2, 4000)).items[0].unitOfMeasurement, "MAUND");

    // Pieces have no weight
    const base = { customer: customer._id, movementType: "INWARD", commissionType: "PERCENTAGE", commissionValue: 0 };
    for (const wrong of [item("PIECE", 1, 1), item("KG", 1, 1, pieces), item("SACK", 1, 1)]) {
        await expectStatus(call("POST", "/inv/create-movement", { ...base, items: [wrong] }), 400);
    }

    // Commission for each unit needs one unit
    await expectStatus(call("POST", "/inv/create-movement", { ...base, commissionType: "FIXED_PER_UNIT", commissionValue: 5, items: [item("KG", 1, 1), item("MAUND", 1, 1)] }), 400);
});

test("a posted receipt cannot be edited or deleted", async () => {
    const [customer, product] = [await createCustomer(admin), await createProduct()];
    const receipt = await postReceipt(call, "INWARD", customer, product, 1, 10);

    await expectStatus(call("PATCH", `/inv/update-movement/${receipt._id}`, { notes: "x" }), 400);
    await expectStatus(call("DELETE", `/inv/delete-draft-movement/${receipt._id}`), 400);
});

test("a payment settles receipts, and a bounced cheque or cancelling reverses it", async () => {
    const [customer, product] = [await createCustomer(admin), await createProduct()];
    await postReceipt(call, "INWARD", await createCustomer(admin), product, 100, 1);
    const [first, second] = [await postReceipt(call, "OUTWARD", customer, product, 1, 600.1), await postReceipt(call, "OUTWARD", customer, product, 1, 400.2)];

    const payment = await expectStatus(pay(customer, 900.5, {
        breakdowns: [cash(400.5), cheque(500)], allocations: [receiptPart(first, 600.1), receiptPart(second, 200.2)]
    }), 201);

    assert.equal(payment.unallocatedAmount, 100.2);
    await expectReceipt(first, 0, "SETTLED");
    await expectReceipt(second, 200, "PARTIAL");
    await expectBalance(call, customer, 99.8);
    await expectStatus(call("PATCH", `/inv/cancel-movement/${first._id}`), 400);

    // The lost 500 comes from the extra 100.2 first, then from the last receipts
    await expectStatus(setCheque(payment, "BOUNCED"), 200);
    await expectReceipt(first, 199.6, "PARTIAL");
    await expectReceipt(second, 400.2, "UNPAID");
    await expectBalance(call, customer, 599.8);

    await expectStatus(cancelPayment(payment._id), 200);
    await expectReceipt(first, 600.1, "UNPAID");
    await expectBalance(call, customer, 1000.3);
    await expectStatus(cancelPayment(payment._id), 400);
});

test("the same request sent twice saves the money only once", async () => {
    const customer = await createCustomer(admin);
    const save = async (key, path, body) => (await send(admin.token, "POST", path, body, { "Idempotency-Key": key })).status;
    const payment = { customer: customer._id, direction: "RECEIVED", purpose: "ADVANCE", totalAmount: 100, breakdowns: [cash(100)] };
    const loan = { customer: customer._id, principalAmount: 500, breakdowns: [cash(500)] };

    // At the same moment, and again later
    const together = await Promise.all([1, 2, 3].map(() => save("payment-form-000001", "/payment/create-payment", payment)));
    assert.deepEqual(together.sort(), [201, 409, 409]);
    assert.equal(await save("payment-form-000001", "/payment/create-payment", payment), 409);
    await expectBalance(call, customer, -100);

    assert.equal(await save("loan-form-00000001", "/loan/create-loan", loan), 201);
    assert.equal(await save("loan-form-00000001", "/loan/create-loan", loan), 409);
    await expectBalance(call, customer, 400);

    assert.equal(await save("payment-form-000002", "/payment/create-payment", payment), 201);
    assert.equal(await save("short", "/payment/create-payment", payment), 400);
    await expectBalance(call, customer, 300);
});

test("wrong payments are refused", async () => {
    const [customer, product] = [await createCustomer(admin), await createProduct()];
    const purchase = await postReceipt(call, "INWARD", customer, product, 1, 100);
    const advance = { purpose: "ADVANCE" };

    await expectStatus(pay(customer, 100, { ...advance, breakdowns: [cash(99)] }), 400);
    await expectStatus(pay(customer, 100, { allocations: [receiptPart(purchase, 100)] }), 400); // money received cannot settle a purchase
    await expectStatus(pay(customer, 101, { direction: "PAID", allocations: [receiptPart(purchase, 101)] }), 400);
    await expectStatus(pay(customer, 100, { ...advance, breakdowns: [{ method: "ADJUSTMENT", amount: 100 }] }), 400);
    await expectBalance(call, customer, -100);
});

test("an advance settles a later receipt without changing the balance", async () => {
    const [customer, product] = [await createCustomer(admin), await createProduct()];
    const advance = await expectStatus(pay(customer, 500, { purpose: "ADVANCE" }), 201);

    await postReceipt(call, "INWARD", await createCustomer(admin), product, 10, 1);
    const sale = await postReceipt(call, "OUTWARD", customer, product, 1, 300);
    await expectBalance(call, customer, -200);

    const allocate = (amount) => call("PATCH", `/payment/allocate-payment/${advance._id}`, { allocations: [receiptPart(sale, amount)] });
    assert.equal((await expectStatus(allocate(300), 200)).unallocatedAmount, 200);
    await expectReceipt(sale, 0, "SETTLED");
    await expectBalance(call, customer, -200);
    await expectStatus(allocate(1), 400);
});

test("a cheque photo is private", async () => {
    const customer = await createCustomer(admin);
    const payment = await expectStatus(pay(customer, 10, { purpose: "ADVANCE", breakdowns: [cash(5), cheque(5)] }), 201);
    const send = (index) => {
        const form = new FormData();
        form.append("image", new Blob(["x"], { type: "image/png" }), "a.png");
        return call("PATCH", `/payment/update-breakdown-image/${payment._id}/${payment.breakdowns[index]._id}`, form);
    };

    await expectStatus(send(0), 404);
    const updated = await expectStatus(send(1), 200);
    assert.match(updated.breakdowns[1].image, /^https:\/\/api\.cloudinary\.com\/.+expires_at=/);

    images.deleted.length = 0;
    await expectStatus(send(1), 200);
    assert.equal(images.deleted.length, 1);
});

test("a loan is given, repaid and settled from crop", async () => {
    const [customer, product] = [await createCustomer(admin), await createProduct()];
    const give = (principalAmount) => call("POST", "/loan/create-loan", { customer: customer._id, principalAmount, breakdowns: [cash(principalAmount)] });
    const expectLoan = async (loan, remainingAmount, status) => {
        const saved = await Loan.findById(loan._id);
        assert.deepEqual([saved.remainingAmount, saved.status], [remainingAmount, status]);
    };

    const loan = await expectStatus(give(50000), 201);
    await expectBalance(call, customer, 50000);

    const repayment = await expectStatus(pay(customer, 10000, { purpose: "LOAN_REPAYMENT", allocations: [loanPart(loan, 10000)] }), 201);
    await expectLoan(loan, 40000, "PARTIALLY_REPAID");
    await expectStatus(cancelPayment(loan.disbursementPayment), 400); // the repayment must be cancelled first
    await expectStatus(cancelPayment(repayment._id), 200);
    await expectLoan(loan, 50000, "ACTIVE");

    // Crop of 200,000: the loan takes 50,000 and he gets 150,000 cash
    const crop = await postReceipt(call, "INWARD", customer, product, 100, 2000);
    const settled = await expectStatus(call("POST", `/loan/settle-loan-from-crop/${loan._id}`, {
        inventoryMovement: crop._id, loanAmount: 50000, breakdowns: [cash(150000)]
    }), 201);
    await expectLoan(loan, 0, "CLOSED");
    await expectReceipt(crop, 0, "SETTLED");
    await expectBalance(call, customer, 0);

    // Cancelling one of the two payments cancels both
    await expectStatus(cancelPayment(settled.loanPayment._id), 200);
    await expectLoan(loan, 50000, "ACTIVE");
    await expectReceipt(crop, 200000, "UNPAID");
    await expectBalance(call, customer, -150000);

    await expectStatus(cancelPayment(loan.disbursementPayment), 200);
    await expectLoan(loan, 50000, "CANCELLED");
    await expectBalance(call, customer, -200000);
    await expectStatus(give(2000000), 400); // over the credit limit
});

test("grain we buy pays what the customer has to pay us", async () => {
    const [customer, product] = [await createCustomer(admin, { openingBalance: 3000 }), await createProduct()];
    const settle = (receipt, body, headers) => call("POST", `/inv/settle-from-grain/${receipt._id}`, body, headers);
    const outstanding = async (receipt) => expectStatus(call("GET", `/inv/get-outstanding/${receipt._id}`), 200);
    const words = ({ total, owed }) => [total, ...owed.map(({ type, amount }) => `${type} ${amount}`)];

    const first = await postReceipt(call, "INWARD", customer, product, 10, 100);
    const sale = await postReceipt(call, "OUTWARD", customer, product, 5, 400);
    const loan = await expectStatus(call("POST", "/loan/create-loan", { customer: customer._id, principalAmount: 5000, breakdowns: [cash(5000)] }), 201);
    const grain = await postReceipt(call, "INWARD", customer, product, 100, 90);
    await expectBalance(call, customer, 0); // 3000 - 1000 + 2000 + 5000 - 9000

    assert.deepEqual(words(await outstanding(grain)), [10000, "LOAN 5000", "INVENTORY_MOVEMENT 2000", "BALANCE 3000"]);
    await expectStatus(call("GET", `/inv/get-outstanding/${sale._id}`), 400);
    await expectStatus(settle(sale, { amount: 100 }), 400);
    for (const amount of [0, -5, 1.001, "100", undefined, 10000.01]) await expectStatus(settle(grain, { amount }), 400);
    await expectStatus(settle(grain, { amount: 9500 }), 400); // more than this grain is worth
    await expectBalance(call, customer, 0);
    assert.equal((await Loan.findById(loan._id)).remainingAmount, 5000);

    // 8,000 for the loan, the sale and a part of the old balance, and 1,000 in cash. The same form sent twice counts once.
    const key = { "Idempotency-Key": "grain-key-1234567890" };
    const { payments } = await expectStatus(settle(grain, { amount: 8000, breakdowns: [cash(1000)] }, key), 201);
    await expectStatus(settle(grain, { amount: 1000 }, key), 409);
    assert.equal(payments.length, 3);
    assert.equal((await Loan.findById(loan._id)).status, "CLOSED");
    await expectReceipt(sale, 0, "SETTLED");
    await expectReceipt(grain, 0, "SETTLED");
    await expectBalance(call, customer, 1000); // only the cash moves the balance
    assert.deepEqual(words(await outstanding(first)), [2000, "BALANCE 2000"]);

    // Cancelling one part takes back only that part
    await expectStatus(cancelPayment(payments[1].receivedPayment._id), 200);
    await expectReceipt(sale, 2000, "UNPAID");
    await expectReceipt(grain, 2000, "PARTIAL");
    await expectBalance(call, customer, 1000);
    assert.deepEqual(words(await outstanding(grain)), [4000, "INVENTORY_MOVEMENT 2000", "BALANCE 2000"]);

    // Money he gave in advance is counted, so nobody pays twice
    await expectStatus(pay(customer, 3500, { purpose: "ADVANCE" }), 201);
    assert.deepEqual(words(await outstanding(grain)), [500, "INVENTORY_MOVEMENT 500"]);

    const reader = await createUser("ACCOUNTANT", ["MOVEMENT_VIEW", "PAYMENT_VIEW"]);
    await expectStatus(reader.call("POST", `/inv/settle-from-grain/${grain._id}`, { amount: 100 }), 403);
});

test("a loan can have interest, and it goes away with the loan", async () => {
    const customer = await createCustomer(admin, { creditLimit: 60000 });
    const date = "2025-06-15T10:00:00Z";
    const give = (details) => call("POST", "/loan/create-loan", { customer: customer._id, loanDate: date, principalAmount: 50000, breakdowns: [cash(50000)], ...details });
    const interestOf = async (query) => (await expectStatus(call("GET", `/report/get-profit-report?${query}`), 200)).summary.totalInterest;
    const june = "from=2025-06-01&to=2025-06-30";

    for (const interestAmount of [-1, 0.001, "5000", null]) await expectStatus(give({ interestAmount }), 400);
    await expectStatus(give({ interestAmount: 10000.01 }), 400); // money and interest together are over the limit
    await expectBalance(call, customer, 0);

    const loan = await expectStatus(give({ interestAmount: 5000 }), 201);
    assert.deepEqual([loan.principalAmount, loan.interestAmount, loan.remainingAmount], [50000, 5000, 55000]);
    await expectBalance(call, customer, 55000);
    assert.equal(await interestOf(june), 5000);

    // It is closed only when the interest is paid back too
    const repay = (amount) => pay(customer, amount, { purpose: "LOAN_REPAYMENT", allocations: [loanPart(loan, amount)] });
    const first = await expectStatus(repay(50000), 201);
    assert.equal((await Loan.findById(loan._id)).status, "PARTIALLY_REPAID");
    await expectStatus(repay(5000.01), 400);
    const second = await expectStatus(repay(5000), 201);
    assert.equal((await Loan.findById(loan._id)).status, "CLOSED");
    await expectBalance(call, customer, 0);

    for (const { _id } of [first, second]) await expectStatus(cancelPayment(_id), 200);
    await expectStatus(cancelPayment(loan.disbursementPayment), 200);
    await expectBalance(call, customer, 0);
    assert.equal(await interestOf(june), 0);

    // Half of the money was a cheque that bounced, so half of the interest goes too
    const mixed = await expectStatus(give({ interestAmount: 5000, breakdowns: [cash(25000), cheque(25000)] }), 201);
    const payment = await expectStatus(call("GET", `/payment/get-payment-by-id/${mixed.disbursementPayment}`), 200);
    await expectStatus(setCheque(payment, "BOUNCED"), 200);
    const saved = await Loan.findById(mixed._id);
    assert.deepEqual([saved.principalAmount, saved.interestAmount, saved.remainingAmount], [25000, 2500, 27500]);
    await expectBalance(call, customer, 27500);

    await expectStatus(cancelPayment(mixed.disbursementPayment), 200);
    await expectBalance(call, customer, 0);
});

test("reports count only what is real", async () => {
    const [customer, product] = [await createCustomer(admin), await createProduct("Report crop")];
    const date = "2025-03-31T20:00:00Z"; // 1 April in Pakistan
    const own = { chargeType: "TOLAI", amount: 7.25, borneBy: "AARTI" };

    await postReceipt(call, "INWARD", customer, product, 10, 100, { date, commissionValue: 5, charges: [own, own] });
    const sale = await postReceipt(call, "OUTWARD", customer, product, 4, 150, { date, commissionValue: 2 });
    await createReceipt(call, "OUTWARD", customer, product, 1, 999, { date, commissionValue: 9 }); // a draft

    const profit = await expectStatus(call("GET", "/report/get-profit-report?from=2025-04-01&to=2025-04-30"), 200);
    assert.deepEqual(profit.months, [{ month: "2025-04", commission: 62, interest: 0, expenses: 14.5, netProfit: 47.5 }]);

    const payment = await expectStatus(pay(customer, 300, { date, breakdowns: [cash(100), cheque(200)], allocations: [receiptPart(sale, 300)] }), 201);
    await expectStatus(setCheque(payment, "BOUNCED"), 200);

    const day = await expectStatus(call("GET", "/report/get-daily-summary?date=2025-04-01"), 200);
    assert.deepEqual(day.moneyIn, { total: 100, cash: 100, cheque: 0, bankTransfer: 0 });
    assert.equal(day.totalCommission, 62);

    const stock = await expectStatus(call("GET", "/report/get-stock-summary"), 200);
    assert.equal(stock.find(({ productName }) => productName === "Report crop").quantityInStock, 6);

    const outstanding = await expectStatus(call("GET", `/report/get-outstanding-receipts?customer=${customer._id}`), 200);
    assert.deepEqual(outstanding.summary, { totalReceivable: 512, totalPayable: 950 });
});

test("a balance that does not match the ledger is found", async () => {
    const mismatches = () => expectStatus(call("GET", "/report/get-balance-mismatches"), 200);

    // Every customer of the tests above must match
    assert.deepEqual(await mismatches(), []);

    const customer = await createCustomer(admin, { openingBalance: 100 });
    await Customer.updateOne({ _id: customer._id }, { currentBalance: 150.5 });

    const [found, ...others] = await mismatches();
    assert.deepEqual([found.customerCode, found.currentBalance, found.ledgerBalance, found.difference], [customer.customerCode, 150.5, 100, 50.5]);
    assert.equal(others.length, 0);
    assert.ok(await LedgerEntry.exists({}));
});

test("lists can be filtered by receipt number, waiting cheques and what a payment settled", async () => {
    const [customer, product] = [await createCustomer(admin), await createProduct()];
    const first = await postReceipt(call, "INWARD", customer, product, 10, 100);
    const second = await postReceipt(call, "INWARD", customer, product, 10, 100);
    const third = await postReceipt(call, "INWARD", customer, product, 10, 100);

    const payOut = (receipt, amount, breakdown) =>
        expectStatus(pay(customer, amount, { direction: "PAID", breakdowns: [breakdown], allocations: [receiptPart(receipt, amount)] }), 201);

    const inCash = await payOut(first, 1000, cash(1000));
    const waiting = await payOut(second, 400, cheque(400));
    await expectStatus(cancelPayment((await payOut(second, 100, cheque(100)))._id), 200);

    const loan = await expectStatus(call("POST", "/loan/create-loan", { customer: customer._id, principalAmount: 500, breakdowns: [cash(500)] }), 201);
    const repaid = await expectStatus(pay(customer, 200, { purpose: "LOAN_REPAYMENT", allocations: [loanPart(loan, 200)] }), 201);

    const expectFound = async (list, query, rows) => {
        const data = await expectStatus(call("GET", `/${list}customer=${customer._id}&${query}`), 200);
        const [found] = Object.values(data);
        assert.deepEqual(found.map(({ _id }) => _id), rows.map(({ _id }) => _id), query);
    };
    const [movements, payments, loans] = ["inv/get-all-movements?", "payment/get-all-payments?", "loan/get-all-loans?"];

    const digits = Number(first.receiptNumber.slice(4));
    for (const typed of [digits, first.receiptNumber, first.receiptNumber.toLowerCase()]) await expectFound(movements, `receiptNumber=${typed}`, [first]);
    await expectFound(movements, "receiptNumber=abc", []);
    await expectFound(movements, "paymentStatus=UNPAID,PARTIAL", [third, second]);
    await expectFound(payments, "chequeStatus=PENDING", [waiting]); // not the cancelled one
    await expectFound(payments, `receipt=${first._id}`, [inCash]);
    await expectFound(payments, `loan=${loan._id}`, [repaid]);
    await expectFound(loans, "status=ACTIVE,PARTIALLY_REPAID", [loan]);

    for (const wrong of [`${movements}paymentStatus=UNPAID,WRONG`, `${payments}chequeStatus=WRONG`, `${payments}loan=wrong`, `${loans}status=ACTIVE,WRONG`]) {
        await expectStatus(call("GET", `/${wrong}`), 400);
    }
});

test("the overview adds up days, weeks and months in Pakistan time", async () => {
    const owner = await createUser();
    const read = async (by) => (await expectStatus(owner.call("GET", `/report/get-overview?by=${by}`), 200)).periods;
    const [customer, product] = [await createCustomer(admin), await createProduct("Overview crop")];

    for (const [by, count] of [["day", 14], ["week", 12], ["month", 12]]) assert.equal((await read(by)).length, count);
    await expectStatus(owner.call("GET", "/report/get-overview?by=year"), 400);
    await expectStatus(owner.call("GET", "/report/get-overview?by=constructor"), 400);
    await expectStatus(owner.call("GET", "/report/get-overview?by=day&by=week"), 400);

    // Just after midnight in Pakistan at the start of last month, which the weeks reach too
    const before = Object.fromEntries(await Promise.all(["week", "month"].map(async (by) => [by, await read(by)])));
    const start = before.month.at(-2).start;
    const date = new Date(`${start}T00:30:00+05:00`).toISOString();
    const own = { chargeType: "TOLAI", amount: 50, borneBy: "AARTI" };

    await postReceipt(call, "INWARD", customer, product, 10, 100, { date, commissionValue: 5, charges: [own] });
    const sale = await postReceipt(call, "OUTWARD", customer, product, 4, 150, { date, commissionValue: 2 });
    await createReceipt(call, "OUTWARD", customer, product, 1, 999, { date }); // a draft
    const payment = await expectStatus(pay(customer, 300, { date, breakdowns: [cash(100), cheque(200)], allocations: [receiptPart(sale, 300)] }), 201);

    const lent = (interestAmount) => expectStatus(call("POST", "/loan/create-loan", { customer: customer._id, loanDate: date, principalAmount: 500, interestAmount, breakdowns: [cash(500)] }), 201);
    await lent(30);
    await expectStatus(cancelPayment((await lent(70)).disbursementPayment), 200);

    const added = async (by, matches) => {
        const now = (await read(by)).find(matches);
        const old = before[by].find(matches);
        return Object.fromEntries(Object.entries(now).filter(([key]) => key !== "start").map(([key, value]) => [key, Math.round((value - old[key]) * 100) / 100]));
    };
    const isMonth = (period) => period.start === start;
    // The Monday on or before that day
    const monday = new Date(Date.parse(start) - (new Date(start).getUTCDay() + 6) % 7 * 86400000).toISOString().slice(0, 10);
    const expected = { bought: 950, sold: 612, commission: 62, interest: 30, expenses: 50, netProfit: 42, moneyIn: 300, moneyOut: 500 };

    assert.deepEqual(await added("month", isMonth), expected);
    assert.deepEqual(await added("week", (period) => period.start === monday), expected);

    await expectStatus(setCheque(payment, "BOUNCED"), 200);
    assert.equal((await added("month", isMonth)).moneyIn, 100);
});

test("bags are counted, and each has a price", async () => {
    const [customer, product] = [await createCustomer(admin), await createProduct()];
    const bags = (details) => ({ charges: [{ chargeType: "BARDANA", borneBy: "CUSTOMER", ...details }] });

    // 10 x 100 = 1000, minus 20 bags of 45.50. The backend counts it itself.
    const receipt = await postReceipt(call, "INWARD", customer, product, 10, 100, bags({ quantity: 20, ratePerUnit: 45.5, amount: 1 }));
    assert.deepEqual([receipt.charges[0].quantity, receipt.charges[0].ratePerUnit, receipt.charges[0].amount, receipt.netAmount], [20, 45.5, 910, 90]);
    await expectBalance(call, customer, -90);

    const body = { customer: customer._id, movementType: "INWARD", items: [{ product: product._id, quantity: 1, ratePerUnit: 100 }], commissionType: "PERCENTAGE", commissionValue: 0 };
    for (const wrong of [{ quantity: 20 }, { quantity: 0, ratePerUnit: 5 }, { quantity: 2, ratePerUnit: -5 }, { quantity: "2", ratePerUnit: 5 }]) {
        await expectStatus(call("POST", "/inv/create-movement", { ...body, ...bags({ ...wrong, amount: 10 }) }), 400);
    }
});

test("only the owner sets the stock, and receipts are counted on top of it", async () => {
    const [customer, product] = [await createCustomer(admin), await createProduct()];
    const setStock = (quantity, by = call) => by("PATCH", `/product/update-product/${product._id}`, { quantity });
    const inStock = async () => (await expectStatus(call("GET", "/report/get-stock-summary"), 200)).find((row) => row.product === String(product._id));
    const sell = async (quantity) => call("PATCH", `/inv/post-movement/${(await createReceipt(call, "OUTWARD", customer, product, 1, 10, { items: [{ product: product._id, unitOfMeasurement: "KG", quantity, ratePerUnit: 1 }] }))._id}`);

    const manager = await createUser("MANAGER", ["PRODUCT_MANAGE", "MOVEMENT_MANAGE", "REPORT_VIEW"]);
    await expectStatus(setStock(5, manager.call), 403);
    // Not through the other requests either
    await expectStatus(manager.call("PATCH", `/product/update-product/${product._id}`, { stockAdjustment: 500 }), 200);
    assert.equal(await inStock(), undefined);
    for (const wrong of [-1, "5", null]) await expectStatus(setStock(wrong), 400);

    // 5 maund are 200 kg
    await expectStatus(setStock(5), 200);
    assert.equal((await inStock()).quantityInStock, 5);
    await expectStatus(manager.call("PATCH", `/product/update-product/${product._id}`, { unitOfMeasurement: "PIECE" }), 409);
    await expectStatus(manager.call("DELETE", `/product/delete-product/${product._id}`), 409);
    await expectStatus(sell(201), 400);
    await expectStatus(sell(80), 200);
    assert.equal((await inStock()).quantityInStock, 3);

    // Set again: it is what there is now, not added to it
    await postReceipt(call, "INWARD", customer, product, 10, 100);
    await expectStatus(setStock(4), 200);
    const { quantityInStock, quantityPurchased, quantitySold, quantityByHand, stockValue } = await inStock();
    assert.deepEqual([quantityInStock, quantityPurchased, quantitySold, quantityByHand, stockValue], [4, 10, 2, -4, 400]);

    // The owner and a sale at the same moment: never below zero
    await Promise.all([setStock(1), sell(160)]);
    assert.ok((await inStock()).quantityInStock >= 0);
});

test("a grain in another unit keeps its quantity and price", async () => {
    const [customer, manager] = [await createCustomer(admin), await createUser("MANAGER", ["PRODUCT_MANAGE"])];
    const add = (body, by = call) => by("POST", "/product/create-product", { productName: `Grain ${Math.random()}`, unitOfMeasurement: "MAUND", ...body });

    // Quantity and price are the owner's, the grain itself is not
    await expectStatus(add({ quantity: 5 }, manager.call), 403);
    await expectStatus(add({ price: 5 }, manager.call), 403);
    await expectStatus(add({}, manager.call), 201);
    for (const wrong of [{ quantity: -1 }, { price: "5" }, { price: null }]) await expectStatus(add(wrong), 400);

    const product = await expectStatus(add({ quantity: 10, price: 4000 }), 201);
    const change = (body, by = call) => by("PATCH", `/product/update-product/${product._id}`, body);
    const stock = async () => {
        const rows = (await expectStatus(call("GET", "/report/get-stock-summary"), 200)).filter((row) => row.product === product._id);
        assert.equal(rows.length, 1);
        return [rows[0].unitOfMeasurement, rows[0].quantityInStock, rows[0].priceByHand, rows[0].stockValue];
    };
    assert.deepEqual(await stock(), ["MAUND", 10, 4000, 40000]);

    // Also by someone who may change grains, because there is still as much of it
    await expectStatus(change({ unitOfMeasurement: "KG" }, manager.call), 200);
    assert.deepEqual(await stock(), ["KG", 400, 100, 40000]);

    // The new quantity is in the new unit, also with receipts in another one
    await postReceipt(call, "INWARD", customer, product, 40, 90);
    await expectStatus(change({ unitOfMeasurement: "TON", quantity: 2, price: 120000 }), 200);
    assert.deepEqual(await stock(), ["TON", 2, 120000, 240000]);
    await expectStatus(change({ unitOfMeasurement: "KG" }), 200);
    assert.deepEqual(await stock(), ["KG", 2000, 120, 240000]);

    // Without a price it is worth the average that was paid
    await expectStatus(change({ price: 0 }), 200);
    assert.deepEqual(await stock(), ["KG", 2000, 0, 180000]);
    await expectStatus(change({ quantity: 0 }), 200);
    await expectStatus(change({ unitOfMeasurement: "PIECE" }), 409);
});

test("everything that is saved is in the log, and nothing that was refused", async () => {
    const owner = await createUser();
    const customer = await createCustomer(admin);
    const log = async (by = owner) => (await expectStatus(call("GET", `/activity/get-all-activities?limit=50&user=${by.user._id}`), 200)).activities;
    // The log is written just after the answer
    const logged = async (count) => {
        for (let tries = 0; tries < 50 && (await log()).length < count; tries++) await new Promise((resolve) => setTimeout(resolve, 20));
        return (await log()).map(({ action, recordName, customerName, amount }) => [action, recordName, customerName, amount]);
    };

    const product = await expectStatus(owner.call("POST", "/product/create-product", { productName: "Log wheat", unitOfMeasurement: "KG" }), 201);
    await logged(1);
    await expectStatus(owner.call("POST", "/product/create-product", { productName: "Log wheat", unitOfMeasurement: "KG" }), 409);
    await expectStatus(owner.call("PATCH", `/product/update-product/${product._id}`, { isActive: false }), 200);
    await logged(2);
    await expectStatus(owner.call("DELETE", `/product/delete-product/${product._id}`), 200);
    await logged(3);
    const receipt = await createReceipt(owner.call, "INWARD", customer, await createProduct(), 2, 50);

    assert.deepEqual(await logged(4), [
        ["create-movement", receipt.receiptNumber, customer.name, 100],
        ["delete-product", "Log wheat", undefined, undefined],
        ["deactivate-product", "Log wheat", undefined, undefined],
        ["create-product", "Log wheat", undefined, undefined]
    ]);

    const staff = await createUser("MANAGER", ["REPORT_VIEW", "USER_MANAGE"]);
    await expectStatus(staff.call("GET", "/activity/get-all-activities"), 403);
    await expectStatus(call("GET", "/activity/get-all-activities?user=wrong"), 400);
});
