import assert from "node:assert/strict";
import { test } from "node:test";
import { can, canOpen, visibleMenu } from "./menu.js";

const paths = (user) => visibleMenu(user).map(({ path }) => path);

const admin = { role: "SUPER_ADMIN", permissions: [] };
const munshi = { role: "DATA_ENTRY", permissions: ["MOVEMENT_VIEW", "CUSTOMER_VIEW"] };

test("the owner sees every page", () => {
    assert.deepEqual(paths(admin), ["/today", "/receipts", "/payments", "/customers", "/loans", "/stock", "/reports", "/books", "/settings"]);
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
    assert.equal(canOpen(munshi, "/nowhere"), true);
});

test("whoever sees all reports also sees the stock and the ledgers", () => {
    const reader = { role: "ACCOUNTANT", permissions: ["REPORT_VIEW"] };
    assert.ok(can(reader, "STOCK_VIEW") && can(reader, "LEDGER_VIEW"));
    assert.ok(paths({ role: "DATA_ENTRY", permissions: ["STOCK_VIEW"] }).includes("/stock"));
    assert.equal(can({ role: "DATA_ENTRY", permissions: ["STOCK_VIEW"] }, "REPORT_VIEW"), false);
});
