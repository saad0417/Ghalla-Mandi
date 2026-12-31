import assert from "node:assert/strict";
import { readdir } from "node:fs/promises";
import { after, before, test } from "node:test";
import { api, createBank, createCustomer, createProduct, createReceipt, createUser, expectStatus, images, mails, send, start, stop } from "./helpers.js";
import { Customer } from "../src/models/customer.model.js";
import { User } from "../src/models/user.model.js";
import { mail } from "../src/utils/mail.js";

let admin;
const guest = api();
const login = (email, password = "password123") => guest("POST", "/auth/login", { email, password });

// Logs in like a browser and returns the cookies
const readCookies = (response) => Object.fromEntries(response.headers.getSetCookie().map((cookie) => cookie.split(";")[0].split("=")));
const loginCookies = async (email, password = "password123") => readCookies(await send(null, "POST", "/auth/login", { email, password }));

before(async () => {
    await start();
    admin = await createUser();
    bank = await createBank();
});
after(stop);

test("a deactivated user cannot log in or use an old token", async () => {
    const staff = await createUser("MANAGER");

    await expectStatus(login(staff.email), 200);
    await expectStatus(staff.call("GET", "/auth/get-current-user"), 200);
    const { refreshToken } = await loginCookies(staff.email);

    await expectStatus(admin.call("PATCH", `/user/deactivate-user/${staff.user._id}`), 200);
    await expectStatus(login(staff.email), 403);
    await expectStatus(staff.call("GET", "/auth/get-current-user"), 401);
    await expectStatus(guest("POST", "/auth/refresh-token", { refreshToken }), 401);

    await expectStatus(admin.call("PATCH", `/user/reactivate-user/${staff.user._id}`), 200);
    await expectStatus(login(staff.email), 200);
});

test("only an owner gets a link for a forgotten password, and it works once", async () => {
    const owner = await createUser();
    const other = await createUser();
    const staff = await createUser("MANAGER", ["USER_MANAGE"]);
    const ask = (email) => guest("POST", "/auth/forgot-password", { email });
    const set = (token, newPassword = "password456") => guest("POST", "/auth/new-password", { token, newPassword });
    const lastToken = () => mails.at(-1).text.match(/new-password#(\w+)/)[1];

    // Only the owner gets an email, at the owner's own address. The answer does not show who else works here.
    await expectStatus(ask(` ${owner.email.toUpperCase()} `), 200);
    const refused = await ask("nobody@test.pk");
    assert.equal(refused.status, 400);
    assert.match(refused.message, /not the owner's email/);
    assert.deepEqual(await ask(staff.email), refused);
    assert.deepEqual(mails.map(({ to }) => to), [owner.email]);
    assert.ok(!(await User.findOne({ email: staff.email }).select("+resetTokenHash")).resetTokenHash);

    const token = lastToken();
    const whose = (token) => guest("POST", "/auth/link-email", { token });
    assert.deepEqual(await expectStatus(whose(token), 200), { email: "us•••@test.pk" });
    for (const wrong of ["wrong", { $ne: null }, undefined]) await expectStatus(whose(wrong), 400);
    await expectStatus(set("wrong"), 400);
    await expectStatus(set({ $ne: null }), 400);
    await expectStatus(set(undefined), 400);
    await expectStatus(set(token, "short"), 400);
    await expectStatus(login(owner.email), 200);

    await expectStatus(set(token), 200);
    await expectStatus(set(token, "password789"), 400);
    await expectStatus(whose(token), 400);
    await expectStatus(login(owner.email), 401);
    await expectStatus(login(owner.email, "password456"), 200);
    await expectStatus(owner.call("GET", "/auth/get-current-user"), 401);

    // Too old, no longer an owner, or the password was changed in another way
    await expectStatus(ask(other.email), 200);
    await User.updateOne({ email: other.email }, { resetTokenExpiresAt: new Date(Date.now() - 1000) });
    await expectStatus(set(lastToken()), 400);
    await expectStatus(ask(other.email), 200);
    await User.updateOne({ email: other.email }, { role: "MANAGER" });
    await expectStatus(set(lastToken()), 400);
    await User.updateOne({ email: other.email }, { role: "SUPER_ADMIN" });
    await expectStatus(admin.call("PATCH", `/user/reset-password/${other.user._id}`, { newPassword: "password000" }), 200);
    await expectStatus(set(lastToken()), 400);

    // The hash of the link never leaves the server
    const { users } = await expectStatus(admin.call("GET", "/user/get-all-users"), 200);
    assert.ok(users.every((user) => !("resetTokenHash" in user)));

    // When the email cannot be sent, it is said
    const { send } = mail;
    mail.send = async () => { throw new Error("no mail"); };
    await expectStatus(ask(admin.user.email), 502);
    mail.send = send;

    // Nobody can fill an inbox
    await expectStatus(ask(other.email), 200);
    await expectStatus(ask(other.email), 429);

    // The owner gives the others a new password in the app
    await expectStatus(staff.call("PATCH", `/user/reset-password/${other.user._id}`, { newPassword: "password111" }), 403);
    await expectStatus(admin.call("PATCH", `/user/reset-password/${staff.user._id}`, { newPassword: "password111" }), 200);
    await expectStatus(login(staff.email, "password111"), 200);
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

test("a new person can sign in, also with a space around the password or capitals in the email", async () => {
    const email = `New.Person${Date.now()}@Test.pk`;
    await expectStatus(admin.call("POST", "/user/register", { name: "New", email, password: "first word ", role: "DATA_ENTRY", permissions: [] }), 201);

    for (const [name, password] of [[email, "first word "], [email.toLowerCase(), "first word"], [email.toUpperCase(), " first word"]]) await expectStatus(login(name, password), 200);
    await expectStatus(login(email, "firstword"), 401);

    // Saved before spaces were left out
    const old = await User.create({ name: "Old", email: `old${Date.now()}@test.pk`, password: "with space ", role: "DATA_ENTRY" });
    await expectStatus(login(old.email, "with space "), 200);
});

test("each permission opens its own part", async () => {
    const customer = await createCustomer(admin);
    const [stock, ledger] = ["/report/get-stock-summary", `/ledger/get-customer-ledger/${customer._id}`];
    const statuses = async (permissions, paths) => {
        const { call } = await createUser("DATA_ENTRY", permissions);
        return Promise.all(paths.map(async (path) => (await call("GET", path)).status));
    };

    assert.deepEqual(await statuses(["STOCK_VIEW"], [stock, ledger, "/report/get-overview"]), [200, 403, 403]);
    assert.deepEqual(await statuses(["LEDGER_VIEW"], [stock, ledger, "/report/get-overview"]), [403, 200, 403]);
    // Reports show all of it
    assert.deepEqual(await statuses(["REPORT_VIEW"], [stock, ledger, "/report/get-overview"]), [200, 200, 200]);

    // Writing payments is not cancelling them
    const cancel = `/payment/cancel-payment/${customer._id}`;
    await expectStatus((await createUser("DATA_ENTRY", ["PAYMENT_MANAGE"])).call("PATCH", cancel, {}), 403);
    assert.notEqual((await (await createUser("DATA_ENTRY", ["PAYMENT_CANCEL"])).call("PATCH", cancel, {})).status, 403);

    // Who sees reports can give the parts of it
    const manager = await createUser("MANAGER", ["USER_MANAGE", "REPORT_VIEW"]);
    const give = (permissions) => manager.call("POST", "/user/register", { name: "x", email: `give${Math.random()}@test.pk`, password: "password123", role: "DATA_ENTRY", permissions });
    await expectStatus(give(["STOCK_VIEW", "LEDGER_VIEW"]), 201);
    await expectStatus(give(["ACTIVITY_VIEW"]), 403);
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
    assert.ok(users.every((user) => !user.password && !user.sessions));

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

let bank;
const customerForm = (guarantor, image = new Blob(["x"], { type: "image/png" })) => {
    const form = new FormData();
    const fields = {
        name: "Aslam", cnicNumber: `${Math.random()}`, address: "Lahore", customerType: "BOTH", openingBalance: "100.5",
        openingBalanceDate: "2026-01-01", creditLimit: "1000", phoneNumbers: '["0300"]', guarantor: JSON.stringify({ customer: guarantor._id }),
        securityChecks: JSON.stringify([{ chequeNumber: "1", bank: bank._id, accountHolderName: "A", amount: 5, chequeDate: "2026-01-01", status: "HELD" }])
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

test("login cookies are safe and tokens are not saved in the database", async () => {
    const staff = await createUser("MANAGER");
    const response = await send(null, "POST", "/auth/login", { email: staff.email, password: "password123" });
    const text = await response.text();
    const { refreshToken } = readCookies(response);

    for (const cookie of response.headers.getSetCookie()) assert.match(cookie, /Expires=.+HttpOnly; Secure; SameSite=Lax/);
    assert.ok(!/password|sessions|tokenHash/i.test(text));

    const saved = JSON.stringify(await User.findById(staff.user._id).select("+sessions").lean());
    assert.match(saved, /tokenHash/);
    assert.ok(!saved.includes(refreshToken));
});

test("logging out stops the token at once, but not the other device", async () => {
    const staff = await createUser("MANAGER");
    const [phone, laptop] = [await loginCookies(staff.email), await loginCookies(staff.email)];
    const [onPhone, onLaptop] = [api(phone.accessToken), api(laptop.accessToken)];

    await expectStatus(onPhone("POST", "/auth/logout"), 200);
    await expectStatus(onPhone("GET", "/auth/get-current-user"), 401);
    await expectStatus(guest("POST", "/auth/refresh-token", { refreshToken: phone.refreshToken }), 401);
    await expectStatus(onLaptop("GET", "/auth/get-current-user"), 200);

    // Changing the password logs out every other device
    const other = await loginCookies(staff.email);
    await expectStatus(onLaptop("PATCH", "/auth/change-password", { oldPassword: "password123", newPassword: " new password " }), 200);
    await expectStatus(onLaptop("GET", "/auth/get-current-user"), 200);
    await expectStatus(api(other.accessToken)("GET", "/auth/get-current-user"), 401);
    await expectStatus(login(staff.email, " new password "), 200);

    // A reset by the admin logs out all of them
    await expectStatus(admin.call("PATCH", `/user/reset-password/${staff.user._id}`, { newPassword: "password123" }), 200);
    await expectStatus(onLaptop("GET", "/auth/get-current-user"), 401);
});

test("a refresh token works once, and a stolen old one logs the device out", async () => {
    const staff = await createUser("MANAGER");
    const first = await loginCookies(staff.email);
    const refresh = (refreshToken) => send(null, "POST", "/auth/refresh-token", { refreshToken });

    const response = await refresh(first.refreshToken);
    assert.equal(response.status, 200);
    const second = readCookies(response);

    // Two tabs at the same moment: the second one fails, but nobody is logged out
    assert.equal((await refresh(first.refreshToken)).status, 401);
    await expectStatus(api(second.accessToken)("GET", "/auth/get-current-user"), 200);

    await User.updateOne({ _id: staff.user._id }, { $set: { "sessions.$[].renewedAt": new Date(Date.now() - 60000) } });
    assert.equal((await refresh(first.refreshToken)).status, 401);
    await expectStatus(api(second.accessToken)("GET", "/auth/get-current-user"), 401);
    assert.equal((await refresh(second.refreshToken)).status, 401);

    // An access token cannot be used as a refresh token
    assert.equal((await refresh(second.accessToken)).status, 401);
});

test("another website cannot send requests with the user's cookies", async () => {
    const bank = { bankName: "Evil", branchCode: "6666" };

    for (const Origin of ["https://evil.example", "null"]) {
        assert.equal((await send(admin.token, "POST", "/bank/create-bank", bank, { Origin })).status, 403);
    }

    const allowed = await send(admin.token, "GET", "/bank/get-all-banks", undefined, { Origin: "http://localhost:5173" });
    assert.equal(allowed.headers.get("access-control-allow-origin"), "http://localhost:5173");
    assert.ok(!(await allowed.json()).data?.some(({ bankName }) => bankName === "Evil"));

    assert.equal(allowed.headers.get("cache-control"), "no-store");
    assert.equal(allowed.headers.get("x-content-type-options"), "nosniff");
    assert.equal(allowed.headers.get("x-powered-by"), null);
});

test("wrong types and database commands in a request give 400, never a crash", async () => {
    const product = await createProduct();
    const staff = await createUser("MANAGER");

    for (const value of [{ $gt: "" }, { a: 1 }, ["x"], 5, true, null]) {
        await expectStatus(guest("POST", "/auth/login", { email: value, password: value }), 400);
        await expectStatus(admin.call("POST", "/user/register", { name: value, email: value, password: value, role: value }), 400);
        await expectStatus(admin.call("PATCH", "/auth/change-password", { oldPassword: value, newPassword: value }), 400);
        await expectStatus(admin.call("POST", "/bank/create-bank", { bankName: value, branchCode: value }), 400);
        await expectStatus(admin.call("POST", "/product/create-product", { productName: value, unitOfMeasurement: value }), 400);
        assert.notEqual((await admin.call("PATCH", `/user/update-details/${staff.user._id}`, { name: value, email: value, phone: value })).status, 500);
        assert.notEqual((await guest("POST", "/auth/refresh-token", { refreshToken: value })).status, 500);
    }

    // The text "false" must not lock the admin out
    await expectStatus(admin.call("PATCH", `/user/update-details/${admin.user._id}`, { isActive: "false" }), 400);
    await expectStatus(admin.call("PATCH", `/product/update-product/${product._id}`, { productName: { $set: 1 } }), 400);
    await expectStatus(admin.call("POST", "/auth/logout", [1]), 400);

    for (const query of ["page=-1", "page=x", "limit=100000", "limit=1.5", "page=1&page=2"]) {
        for (const path of ["/cust/getAllCustomers", "/cust/search-customers", "/product", "/user/get-all-users", "/report/get-customer-balances"]) {
            await expectStatus(admin.call("GET", `${path}?${query}`), 400);
        }
    }

    await expectStatus(admin.call("GET", "/ledger/get-customer-ledger/abcdefghijkl"), 400);
    await expectStatus(admin.call("PATCH", `/bank/deactivate-bank/${product._id}`), 404);
});

test("a new customer is checked before the images are uploaded", async () => {
    const guarantor = await createCustomer(admin);
    const uploaded = images.uploaded.length;
    const change = (field, value) => {
        const form = customerForm(guarantor);
        form.set(field, value);
        return admin.call("POST", "/cust/create-customer", form);
    };

    await expectStatus(change("guarantor", "{wrong json"), 400);
    await expectStatus(change("guarantor", JSON.stringify({ customer: admin.user._id })), 404);
    await expectStatus(change("cnicNumber", guarantor.cnicNumber), 409);
    await expectStatus(change("customerType", "WRONG"), 400);
    await expectStatus(change("phoneNumbers", "[5]"), 400);
    assert.equal(images.uploaded.length, uploaded);

    // An image that is not real is refused, and nothing is saved
    const count = await Customer.countDocuments();
    images.fail = true;
    await expectStatus(admin.call("POST", "/cust/create-customer", customerForm(guarantor)), 502);
    images.fail = false;
    assert.equal(await Customer.countDocuments(), count);
});

test("nobody can add an image link of another file", async () => {
    const guarantor = await createCustomer(admin);
    const form = customerForm(guarantor);
    const [check] = JSON.parse(form.get("securityChecks"));

    form.delete("securityChequeImage");
    form.set("securityChecks", JSON.stringify([{ ...check, securityChequeImage: "https://res.cloudinary.com/test/image/authenticated/v1/other.jpg" }]));

    const { securityChecks } = await expectStatus(admin.call("POST", "/cust/create-customer", form), 201);
    assert.equal(securityChecks[0].securityChequeImage, undefined);
});

test("one user cannot send too many requests, and others are not affected", async () => {
    const [busy, other] = [await createUser(), await createUser()];
    const statuses = await Promise.all(Array.from({ length: 301 }, () => busy.call("GET", "/product").then(({ status }) => status)));

    assert.deepEqual([statuses.filter((status) => status === 200).length, statuses.filter((status) => status === 429).length], [300, 1]);
    await expectStatus(other.call("GET", "/product"), 200);
});

test("saving and reports have their own smaller limits", async () => {
    const countBlocked = async (count, ...request) => {
        const { call } = await createUser();
        const statuses = await Promise.all(Array.from({ length: count }, () => call(...request).then(({ status }) => status)));
        return statuses.filter((status) => status === 429).length;
    };

    assert.equal(await countBlocked(122, "POST", "/product/create-product", {}), 2);
    assert.equal(await countBlocked(102, "GET", "/report/get-daily-summary"), 2);
});

test("changing a password is blocked after too many wrong tries", async () => {
    const staff = await createUser("MANAGER");
    const change = () => staff.call("PATCH", "/auth/change-password", { oldPassword: "wrong-one", newPassword: "password456" });

    for (let i = 0; i < 10; i++) await expectStatus(change(), 400);
    await expectStatus(change(), 429);
});

test("login is blocked after too many wrong passwords", async () => {
    const statuses = [];
    for (let i = 0; i < 12; i++) statuses.push((await login(admin.email, "wrong-password")).status);

    assert.equal(statuses[0], 401);
    assert.equal(statuses.at(-1), 429);
    await expectStatus(login(admin.email), 429);
    await expectStatus(login(` ${admin.email.toUpperCase()}`), 429);

    // Another person in the same office can still log in
    await expectStatus(login((await createUser("MANAGER")).email), 200);
});
