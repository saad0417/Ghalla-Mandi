import assert from "node:assert/strict";
import { test } from "node:test";
import { calculateReceipt, shareAmount } from "./receipt.js";

const receipt = (details) => ({
    movementType: "INWARD",
    items: [{ quantity: 120, ratePerUnit: 3900 }],
    commissionType: "PERCENTAGE",
    commissionValue: 1,
    charges: [{ amount: 1320, borneBy: "CUSTOMER" }],
    ...details
});

test("a purchase takes the commission and charges away", () => {
    assert.deepEqual(calculateReceipt(receipt()), { lineTotals: [468000], itemsSubtotal: 468000, commissionAmount: 4680, chargesTotal: 1320, netAmount: 462000 });
});

test("a sale adds them", () => {
    assert.equal(calculateReceipt(receipt({ movementType: "OUTWARD" })).netAmount, 474000);
});

test("our own charges do not change the customer's amount", () => {
    assert.equal(calculateReceipt(receipt({ charges: [{ amount: 500, borneBy: "AARTI" }] })).netAmount, 463320);
});

test("commission for each unit and for the whole receipt", () => {
    assert.equal(calculateReceipt(receipt({ commissionType: "FIXED_PER_UNIT", commissionValue: 10, charges: [] })).commissionAmount, 1200);
    assert.equal(calculateReceipt(receipt({ commissionType: "FIXED_PER_RECEIPT", commissionValue: 750, charges: [] })).commissionAmount, 750);
});

test("paisa are rounded like the backend", () => {
    const { itemsSubtotal, commissionAmount, netAmount } = calculateReceipt(receipt({ items: [{ quantity: 1.005, ratePerUnit: 1000.1 }, { quantity: 33.333, ratePerUnit: 3.33 }], commissionValue: 1.25, charges: [] }));
    assert.deepEqual([itemsSubtotal, commissionAmount, netAmount], [1116.1, 13.95, 1102.15]);
});

test("boxes that are still empty count as zero", () => {
    assert.equal(calculateReceipt(receipt({ items: [{ quantity: NaN, ratePerUnit: 5 }], commissionValue: NaN, charges: [{ amount: NaN, borneBy: "CUSTOMER" }] })).netAmount, 0);
});

test("money pays the oldest receipts first and the rest is kept", () => {
    const receipts = [{ _id: "a", amountRemaining: 100.1 }, { _id: "b", amountRemaining: 200.2 }, { _id: "c", amountRemaining: 50 }];
    assert.deepEqual(shareAmount(150.3, receipts), { parts: [{ id: "a", amount: 100.1 }, { id: "b", amount: 50.2 }], left: 0 });
    assert.deepEqual(shareAmount(400, receipts).left, 49.7);
    assert.deepEqual(shareAmount(NaN, receipts), { parts: [], left: 0 });
});
