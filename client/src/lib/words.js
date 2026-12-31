import { money, name, quantity, rateMoney } from "./format.js";

// Positive balance means the customer owes the Aarti
export const balanceWords = (t, balance) =>
    balance > 0 ? t.balance.theyOwe(money(balance)) : balance < 0 ? t.balance.youOwe(money(balance)) : t.balance.clear;

export const itemWords = (t, { productName, quantity: count, unitOfMeasurement }) =>
    t.grainOf({ amount: t.amountOf({ quantity: quantity(count), unit: unitOfMeasurement }), grain: name(productName) });

// "Bags (bardana), 20 at Rs 50"
export const chargeWords = (t, { label, chargeType, quantity: count, ratePerUnit }) => {
    const charge = label || t.charge[chargeType];
    return count > 0 && ratePerUnit > 0 ? t.receipt.bags({ charge, count: quantity(count), rate: rateMoney(ratePerUnit) }) : charge;
};

// "Bought 120 maund of Wheat and 2 more"
export const receiptWords = (t, { movementType, items }) => {
    const first = itemWords(t, items[0]);
    const what = items.length > 1 ? t.andMore({ first, more: items.length - 1 }) : first;

    return movementType === "INWARD" ? t.receipt.bought(what) : t.receipt.sold(what);
};

// What the row says under the amount. Only what still needs doing is marked.
export const receiptState = (t, { status, paymentStatus, amountRemaining }) => {
    if (status === "DRAFT") return { state: t.receipt.notFinished };
    if (status === "CANCELLED") return { state: t.receipt.cancelled, isOff: true };
    if (paymentStatus === "SETTLED") return { state: t.receipt.paid };
    return { state: paymentStatus === "UNPAID" ? t.receipt.notPaid : t.receipt.left(money(amountRemaining)), isMarked: true };
};

export const paymentState = (t, { status, breakdowns }) => {
    if (status === "CANCELLED") return { state: t.receipt.cancelled, isOff: true };
    if (breakdowns.some(({ clearanceStatus }) => clearanceStatus === "PENDING")) return { state: t.payment.waiting, isMarked: true };
    if (breakdowns.some(({ clearanceStatus }) => clearanceStatus === "BOUNCED")) return { state: t.payment.bounced };
    return { state: [...new Set(breakdowns.map(({ method }) => t.method[method]))].join(t.comma) };
};

export const loanState = (t, { status, remainingAmount }) => {
    if (status === "CANCELLED") return { state: t.receipt.cancelled, isOff: true };
    if (status === "WRITTEN_OFF") return { state: t.loan.writtenOff };
    return remainingAmount > 0 ? { state: t.receipt.left(money(remainingAmount)), isMarked: true } : { state: t.loan.repaid };
};

// Only the side, for lists that show the amount themselves
export const sideWords = (t, balance) => (balance > 0 ? t.balance.owesYou : balance < 0 ? t.balance.youOweThem : t.balance.clear);

const paths = { INVENTORY_MOVEMENT: "/receipts/", PAYMENT: "/payments/", LOAN: "/loans/" };

// One line of a customer's ledger: what happened, its number and the page that explains it
export const ledgerWords = (t, { entryType, narration = "", reversalOf, sourceType, sourceId }) => ({
    what: reversalOf ? t.entry.cancelled(t.entry[entryType]) : t.entry[entryType],
    number: narration.match(/(RCP|PAY|LOAN)-\d+/)?.[0],
    to: sourceId && paths[sourceType] && paths[sourceType] + sourceId
});

export const afterWords = (t, customerName, balance) => {
    const words = { name: name(customerName), amount: money(balance) };
    return balance > 0 ? t.after.theyOwe(words) : balance < 0 ? t.after.youOwe(words) : t.after.clear(words);
};
