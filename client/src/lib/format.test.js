import assert from "node:assert/strict";
import { test } from "node:test";
import { amount, dayOf, money, parseAmount, quantity, typeAmount, typeCnic, typePhone } from "./format.js";

test("amounts have commas, and paisa only when there are any", () => {
    assert.equal(amount(4812300), "4,812,300");
    assert.equal(amount(1254500.5), "1,254,500.50");
    assert.equal(amount(0), "0");
    assert.equal(amount(-1200), "1,200"); // words say who owes whom, not a minus
    assert.equal(money(500).replace(/[\u2066\u2069]/g, "").replace("\u00a0", " "), "Rs 500");
    assert.equal(quantity(12.125), "12.125");
});

test("commas are added while typing", () => {
    assert.equal(typeAmount("462000"), "462,000");
    assert.equal(typeAmount("1,2345"), "12,345");
    assert.equal(typeAmount("12.345"), "12.34");
    assert.equal(typeAmount("12.3456", 3), "12.345");
    assert.equal(typeAmount("12."), "12.");
    assert.equal(typeAmount(".5"), "0.5");
    assert.equal(typeAmount("007"), "7");
    assert.equal(typeAmount("Rs 5a0"), "50");
    assert.equal(typeAmount("۱۲۰"), "120");
    assert.equal(typeAmount("٣٤"), "34");
    assert.equal(typeAmount(""), "");
});

test("typed text becomes a number", () => {
    assert.equal(parseAmount("1,254,500.5"), 1254500.5);
    assert.equal(parseAmount("12."), 12);
    for (const text of ["", undefined, "."]) assert.ok(Number.isNaN(parseAmount(text)), text);
});

test("a day is a day in Pakistan", () => {
    assert.equal(dayOf("2026-12-30T20:00:00.000Z"), "2026-12-31");
    assert.equal(dayOf("2026-12-30T18:59:00.000Z"), "2026-12-30");
});

test("a CNIC gets its lines while typing", () => {
    assert.equal(typeCnic("35202"), "35202");
    assert.equal(typeCnic("352021"), "35202-1");
    assert.equal(typeCnic("3520212345671"), "35202-1234567-1");
    assert.equal(typeCnic("35202-1234567-19"), "35202-1234567-1");
    assert.equal(typePhone("۰۳۰۰ 123-4567x"), "0300 123-4567");
});
