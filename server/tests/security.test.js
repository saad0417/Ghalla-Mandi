import assert from "node:assert/strict";
import { readdir } from "node:fs/promises";
import { after, before, test } from "node:test";
import { api, createBank, createCustomer, createProduct, createReceipt, createUser, expectStatus, images, start, stop } from "./helpers.js";
import { Customer } from "../src/models/customer.model.js";
import { User } from "../src/models/user.model.js";

let admin;
const guest = api();
const login = (email, password = "password123") => guest("POST", "/auth/login", { email, password });

before(async () => {
    await start();
    admin = await createUser();
});
after(stop);

test("a deactivated user cannot log in or use an old token", async () => {
    const staff = await createUser("MANAGER");

    await expectStatus(login(staff.email), 200);
    await expectStatus(staff.call("GET", "/auth/get-current-user"), 200);
    const { refreshToken } = await User.findById(staff.user._id);

    await expectStatus(admin.call("PATCH", `/user/deactivate-user/${staff.user._id}`), 200);
    await expectStatus(login(staff.email), 403);
    await expectStatus(staff.call("GET", "/auth/get-current-user"), 401);
    await expectStatus(guest("POST", "/auth/refresh-token", { refreshToken }), 401);

    await expectStatus(admin.call("PATCH", `/user/reactivate-user/${staff.user._id}`), 200);
    await expectStatus(login(staff.email), 200);
});

test("staff cannot give themselves or others more access", async () => {
    const manager = await createUser("MANAGER", ["USER_MANAGE", "CUSTOMER_VIEW"]);
    const staff = await createUser("DATA_ENTRY", ["LOAN_VIEW"]);
    const update = (user, body) => manager.call("PATCH", `/user/update-details/${user._id}`, body);
    const register = (body) => manager.call("POST", "/user/register", { name: "x", email: `new${Math.random()}@test.pk`, password: "password123", role: "DATA_ENTRY", ...body });

    await expectStatus(update(manager.user, { role: "SUPER_ADMIN" }), 400);
    await expectStatus(update(staff.user, { role: "SUPER_ADMIN" }), 403);
    await expectStatus(update(manager.user, { permissions: ["USER_MANAGE", "PAYMENT_MANAGE"] }), 403);
    await expectStatus(update(admin.user, { name: "x" }), 403);
    await expectStatus(manager.call("PATCH", `/user/deactivate-user/${admin.user._id}`), 403);
    await expectStatus(manager.call("PATCH", `/user/reset-password/${staff.user._id}`, { newPassword: "password456" }), 403);
    await expectStatus(register({ role: "SUPER_ADMIN" }), 403);
    await expectStatus(register({ permissions: ["LOAN_MANAGE"] }), 403);
    await expectStatus(register({ password: "short" }), 400);

    // Permissions the staff already had can stay
    await expectStatus(update(staff.user, { permissions: ["LOAN_VIEW", "CUSTOMER_VIEW"] }), 200);
    await expectStatus(register({ permissions: ["CUSTOMER_VIEW"] }), 201);
    await expectStatus(update(staff.user, { role: "WRONG" }), 400);
});

test("nobody can lock himself out", async () => {
    await expectStatus(admin.call("PATCH", `/user/deactivate-user/${admin.user._id}`), 400);
    await expectStatus(admin.call("PATCH", `/user/update-details/${admin.user._id}`, { isActive: false }), 400);
    await expectStatus(admin.call("DELETE", `/user/delete-user/${admin.user._id}`), 400);
});

test("the admin can list users and reset a password", async () => {
    const staff = await createUser("ACCOUNTANT");
    const { users } = await expectStatus(admin.call("GET", "/user/get-all-users?limit=100"), 200);

    assert.ok(users.some(({ email }) => email === staff.email));
    assert.ok(users.every((user) => !user.password && !user.refreshToken));

    await expectStatus(admin.call("PATCH", `/user/reset-password/${staff.user._id}`, { newPassword: "new-password" }), 200);
    await expectStatus(login(staff.email), 401);
    await expectStatus(login(staff.email, "new-password"), 200);
});

test("banks, products and cancelling need their permission", async () => {
    const staff = await createUser("DATA_ENTRY", ["MOVEMENT_MANAGE"]);
    const [bank, product] = [await createBank(), await createProduct()];
    const receipt = await createReceipt(staff.call, "INWARD", await createCustomer(admin), product, 1, 10);

    await expectStatus(staff.call("GET", "/bank/get-all-banks"), 200);
    await expectStatus(staff.call("GET", "/product"), 200);
    await expectStatus(staff.call("POST", "/bank/create-bank", {}), 403);
    await expectStatus(staff.call("DELETE", `/bank/delete-bank/${bank._id}`), 403);
    await expectStatus(staff.call("PATCH", `/product/update-product/${product._id}`, {}), 403);
    await expectStatus(staff.call("DELETE", `/product/delete-product/${product._id}`), 403);
    await expectStatus(staff.call("PATCH", `/inv/cancel-movement/${receipt._id}`), 403);
});

test("records in use cannot be deleted", async () => {
    const staff = await createUser("MANAGER", ["MOVEMENT_MANAGE"]);
    const [product, unused, bank] = [await createProduct(), await createProduct(), await createBank()];
    const customer = await createCustomer(admin);

    await createReceipt(staff.call, "INWARD", customer, product, 1, 10);
    await expectStatus(admin.call("POST", "/payment/create-payment", {
        customer: customer._id, direction: "RECEIVED", purpose: "ADVANCE", totalAmount: 5,
        breakdowns: [{ method: "BANK_TRANSFER", amount: 5, bank: bank._id, transactionId: "T" }]
    }), 201);

    await expectStatus(admin.call("DELETE", `/user/delete-user/${staff.user._id}`), 409);
    await expectStatus(admin.call("DELETE", `/product/delete-product/${product._id}`), 409);
    await expectStatus(admin.call("DELETE", `/bank/delete-bank/${bank._id}`), 409);
    await expectStatus(admin.call("DELETE", `/product/delete-product/${unused._id}`), 200);
});

const customerForm = (guarantor, image = new Blob(["x"], { type: "image/png" })) => {
    const form = new FormData();
    const fields = {
        name: "Aslam", cnicNumber: `${Math.random()}`, address: "Lahore", customerType: "BOTH", openingBalance: "100.5",
        openingBalanceDate: "2026-01-01", creditLimit: "1000", phoneNumbers: '["0300"]', guarantor: JSON.stringify({ customer: guarantor._id }),
        securityChecks: JSON.stringify([{ chequeNumber: "1", bank: guarantor._id, accountHolderName: "A", amount: 5, chequeDate: "2026-01-01", status: "HELD" }])
    };

    for (const [key, value] of Object.entries(fields)) form.append(key, value);
    for (const key of ["cnicFrontImage", "cnicBackImage", "securityChequeImage"]) form.append(key, image, "a.png");

    return form;
};

const isPrivateLink = (link) => {
    const url = new URL(link);
    const minutes = (url.searchParams.get("expires_at") - Date.now() / 1000) / 60;

    return url.host === "api.cloudinary.com" && url.searchParams.get("type") === "authenticated" && minutes > 9 && minutes <= 10;
};

test("customer images are private and their links expire", async () => {
    const guarantor = await createCustomer(admin);
    const created = await expectStatus(admin.call("POST", "/cust/create-customer", customerForm(guarantor)), 201);

    assert.ok(images.uploaded.every(({ type }) => type === "authenticated"));

    const saved = await Customer.findById(created._id);
    assert.match(saved.cnicFrontImage, /\/image\/authenticated\/v1\//); // no signature in the database

    const customer = await expectStatus(admin.call("GET", `/cust/getCustomerById/${created._id}`), 200);
    for (const link of [created.cnicFrontImage, customer.cnicFrontImage, customer.cnicBackImage, customer.securityChecks[0].securityChequeImage]) {
        assert.ok(isPrivateLink(link), link);
    }

    for (const path of ["/cust/getAllCustomers", "/cust/search-customers?search=aslam"]) {
        const { customers } = await expectStatus(admin.call("GET", path), 200);
        assert.ok(customers.every((row) => !("cnicFrontImage" in row) && !("securityChecks" in row)));
    }

    // Replacing an image deletes the old one
    images.deleted.length = 0;
    const form = new FormData();
    for (const key of ["cnicFrontImage", "cnicBackImage"]) form.append(key, new Blob(["y"], { type: "image/jpeg" }), "b.jpg");
    await expectStatus(admin.call("PATCH", `/cust/update-cnic-images/${created._id}`, form), 200);

    const publicId = (url) => decodeURIComponent(url.split("/v1/")[1].replace(".jpg", ""));
    assert.deepEqual(images.deleted.map(({ public_id }) => public_id), [publicId(saved.cnicFrontImage), publicId(saved.cnicBackImage)]);
});

test("uploads need permission, must be images, and leave no files behind", async () => {
    const guarantor = await createCustomer(admin);
    const staff = await createUser("DATA_ENTRY");

    await expectStatus(staff.call("POST", "/cust/create-customer", customerForm(guarantor)), 403);
    await expectStatus(admin.call("POST", "/cust/create-customer", customerForm(guarantor, new Blob(["x"], { type: "text/html" }))), 400);
    await expectStatus(admin.call("POST", "/cust/create-customer", customerForm(guarantor, new Blob([Buffer.alloc(6 * 1024 * 1024)], { type: "image/png" }))), 400);

    await new Promise((resolve) => setTimeout(resolve, 200));
    assert.deepEqual(await readdir("public/temp"), [".gitkeep"]);
});

test("search treats special characters as text", async () => {
    await createCustomer(admin, { name: "A+B (Traders)" });

    const { customers } = await expectStatus(admin.call("GET", `/cust/search-customers?search=${encodeURIComponent("+b (")}`), 200);
    assert.equal(customers.length, 1);
    await expectStatus(admin.call("GET", `/cust/search-customers?search=${encodeURIComponent(".*")}`), 404);
});

test("wrong urls and wrong data give a clear error", async () => {
    await expectStatus(admin.call("GET", "/nothing-here"), 404);
    await expectStatus(guest("GET", "/healthcheck"), 200);
    await expectStatus(guest("POST", "/auth/login"), 400);
    await expectStatus(guest("GET", "/report/get-stock-summary"), 401);
    await expectStatus(admin.call("PATCH", `/product/update-product/${(await createProduct())._id}`, { unitOfMeasurement: "X" }), 400);
});

test("login is blocked after too many wrong passwords", async () => {
    const statuses = [];
    for (let i = 0; i < 12; i++) statuses.push((await login(admin.email, "wrong-password")).status);

    assert.equal(statuses[0], 401);
    assert.equal(statuses.at(-1), 429);
    await expectStatus(login(admin.email), 429);
});
