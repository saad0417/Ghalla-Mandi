// The same calculation as prepareMovement in the backend. It is only a preview, the backend saves its own.
const round = (value) => Math.round((value + Number.EPSILON) * 100) / 100;
const orZero = (value) => value || 0;

export const calculateReceipt = ({ movementType, items, commissionType, commissionValue, charges }) => {
    const lineTotals = items.map(({ quantity, ratePerUnit }) => round(orZero(quantity * ratePerUnit)));
    const itemsSubtotal = lineTotals.reduce((total, line) => round(total + line), 0);
    const totalQuantity = items.reduce((total, { quantity }) => total + orZero(quantity), 0);

    const commissionAmount = round(orZero({
        PERCENTAGE: itemsSubtotal * commissionValue / 100,
        FIXED_PER_UNIT: totalQuantity * commissionValue,
        FIXED_PER_RECEIPT: commissionValue
    }[commissionType]));

    const chargesTotal = charges
        .filter(({ borneBy }) => borneBy === "CUSTOMER")
        .reduce((total, charge) => round(total + orZero(charge.amount)), 0);

    const sign = movementType === "INWARD" ? -1 : 1;

    return { lineTotals, itemsSubtotal, commissionAmount, chargesTotal, netAmount: round(itemsSubtotal + sign * (commissionAmount + chargesTotal)) };
};

// Whole paisa, so nothing is lost in rounding
export const shareAmount = (total, receipts) => {
    let left = Math.round(orZero(total) * 100);
    const parts = [];

    for (const { _id, amountRemaining } of receipts) {
        const part = Math.min(left, Math.round(amountRemaining * 100));
        if (part > 0) parts.push({ id: _id, amount: part / 100 });
        left -= part;
    }

    return { parts, left: left / 100 };
};
