import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import mongoose from "mongoose";
import { v2 as cloudinary } from "cloudinary";

if (!process.env.TEST_MONGODB_URI) throw new Error("Run the tests with: npm test");

process.env.ACCESS_TOKEN_SECRET = "test-access";
process.env.REFRESH_TOKEN_SECRET = "test-refresh";
process.env.ACCESS_TOKEN_EXPIRES_IN = "1h";
process.env.REFRESH_TOKEN_EXPIRES_IN = "1d";

const { app } = await import("../src/app.js");
const { User } = await import("../src/models/user.model.js");
const { Customer } = await import("../src/models/customer.model.js");
const { Product } = await import("../src/models/product.model.js");
const { Bank } = await import("../src/models/bank.model.js");
const { createSession } = await import("../src/utils/session.js");
const { mail } = await import("../src/utils/mail.js");

// Images are never really uploaded in tests
export const images = { uploaded: [], deleted: [] };
cloudinary.config({ cloud_name: "test", api_key: "key", api_secret: "secret" });
cloudinary.uploader.upload = async (path, options) => {
    if (images.fail) throw new Error("not a real image");
    const public_id = `${options.folder}/${randomUUID()}`;
    images.uploaded.push({ public_id, ...options });
    return { public_id, resource_type: "image", secure_url: `https://res.cloudinary.com/test/image/${options.type}/s--SIGNED--/v1/${encodeURI(public_id)}.jpg` };
};
cloudinary.uploader.destroy = async (public_id, options) => images.deleted.push({ public_id, ...options });

// Emails are never really sent in tests
export const mails = [];
mail.isReady = () => true;
mail.send = async (message) => mails.push(message);

let server;
let count = 0;

export const start = async () => {
    await mongoose.connect(process.env.TEST_MONGODB_URI, { dbName: `ghalla_test_${randomUUID().slice(0, 8)}` });
    await Promise.all(Object.values(mongoose.models).map((model) => model.init()));

    server = app.listen(0, "127.0.0.1");
    await new Promise((resolve) => server.once("listening", resolve));
};

export const stop = async () => {
    server.close();
    server.closeAllConnections();
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
};

export const send = (token, method, path, body, headers) => {
    const isForm = body instanceof FormData;

    return fetch(`http://127.0.0.1:${server.address().port}/api/v1${path}`, {
        method,
        headers: { ...(token && { Authorization: `Bearer ${token}` }), ...(!isForm && { "Content-Type": "application/json" }), ...headers },
        body: isForm ? body : body && JSON.stringify(body)
    });
};

export const api = (token) => async (...request) => {
    const response = await send(token, ...request);
    return { status: response.status, ...await response.json() };
};

// Fails with the API's own message when the status is different
export const expectStatus = async (request, status) => {
    const response = await request;
    assert.equal(response.status, status, response.message);
    return response.data;
};

export const createUser = async (role = "SUPER_ADMIN", permissions = []) => {
    const email = `user${++count}@test.pk`;
    const user = await User.create({ name: role, email, password: "password123", role, permissions });
    const { accessToken } = await createSession(user._id);
    return { user, email, token: accessToken, call: api(accessToken) };
};

export const createCustomer = (admin, details = {}) => {
    const balance = details.openingBalance ?? 0;
    const code = `C${++count}`;

    return Customer.create({
        customerCode: code,
        name: code,
        guarantor: { customer: new mongoose.Types.ObjectId() },
        cnicNumber: code,
        cnicFrontImage: "pending",
        cnicBackImage: "pending",
        phoneNumbers: ["0300"],
        address: "Lahore",
        customerType: "BOTH",
        openingBalance: balance,
        openingBalanceDate: new Date("2026-01-01"),
        currentBalance: balance,
        creditLimit: 1000000,
        createdBy: admin.user._id,
        ...details
    });
};

export const createProduct = (productName = `Crop ${++count}`) => Product.create({ productName, unitOfMeasurement: "MAUND" });
export const createBank = () => Bank.create({ bankName: `Bank ${++count}`, branchCode: "0101" });

export const createReceipt = (call, movementType, customer, product, quantity, ratePerUnit, details = {}) =>
    expectStatus(call("POST", "/inv/create-movement", {
        customer: customer._id,
        movementType,
        items: [{ product: product._id, quantity, ratePerUnit }],
        commissionType: "PERCENTAGE",
        commissionValue: 0,
        ...details
    }), 201);

export const postReceipt = async (call, ...details) => {
    const receipt = await createReceipt(call, ...details);
    return expectStatus(call("PATCH", `/inv/post-movement/${receipt._id}`), 200);
};

// The saved balance and the ledger must always agree
export const expectBalance = async (call, customer, balance) => {
    const { currentBalance } = await Customer.findById(customer._id);
    const { summary } = await expectStatus(call("GET", `/ledger/get-customer-ledger/${customer._id}`), 200);

    assert.equal(currentBalance, balance);
    assert.equal(summary.closingBalance, balance);
};
