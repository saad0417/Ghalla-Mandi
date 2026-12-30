import assert from "node:assert/strict";
import { test } from "node:test";
import { canOpen, visibleMenu } from "./menu.js";

const paths = (user) => visibleMenu(user).map(({ path }) => path);

const admin = { role: "SUPER_ADMIN", permissions: [] };
const munshi = { role: "DATA_ENTRY", permissions: ["MOVEMENT_VIEW", "CUSTOMER_VIEW"] };

test("the owner sees every page", () => {
    assert.deepEqual(paths(admin), ["/today", "/receipts", "/payments", "/customers", "/loans", "/reports", "/stock", "/books", "/settings"]);
});

test("others see only what they are allowed to", () => {
    assert.deepEqual(paths(munshi), ["/today", "/receipts", "/customers", "/settings"]);
});

test("one of several permissions is enough", () => {
    assert.ok(paths({ role: "ACCOUNTANT", permissions: ["JOURNAL_VIEW"] }).includes("/books"));
});

test("a page inside a section follows the section", () => {
    assert.equal(canOpen(munshi, "/receipts/123"), true);
    assert.equal(canOpen(munshi, "/payments/123"), false);
    assert.equal(canOpen(munshi, "/more"), true);
});
