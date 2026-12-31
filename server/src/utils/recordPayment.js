import { Payment } from "../models/payment.model.js";
import { InventoryMovement } from "../models/inventoryMovement.model.js";
import { LedgerEntry } from "../models/LedgerEntry.model.js";
import { Loan } from "../models/loan.model.js";
import { ApiError } from "./ApiError.js";
import generateCode from "./generateCode.js";
import { sumPaisa, toPaisa } from "./preparePayment.js";
import { recordLedgerEntry } from "./recordLedgerEntry.js";

// Everything here must run inside a transaction

// A negative amount un-settles the receipt
const settleMovement = async (movement, amount, userId, session) => {

    const settled = toPaisa(movement.amountSettled) + toPaisa(amount);
    const remaining = toPaisa(movement.netAmount) - settled;

    if (settled < 0 || remaining < 0) {
        throw new ApiError(409, `Receipt ${movement.receiptNumber} settlement does not add up!`);
    }

    movement.amountSettled = settled / 100;
    movement.amountRemaining = remaining / 100;
    movement.paymentStatus = remaining === 0 ? "SETTLED" : settled === 0 ? "UNPAID" : "PARTIAL";
    movement.updatedBy = userId;

    await movement.save({ session });
};

const updateLoanAmounts = async (loan, principal, interest, repaid, userId, session) => {

    const remaining = principal + interest - repaid;

    if (repaid < 0 || remaining < 0) {
        throw new ApiError(409, `Loan ${loan.loanNumber} repayment does not add up!`);
    }

    loan.principalAmount = principal / 100;
    loan.interestAmount = interest / 100;
    loan.repaidAmount = repaid / 100;
    loan.remainingAmount = remaining / 100;
    loan.status = remaining === 0 ? "CLOSED" : repaid === 0 ? "ACTIVE" : "PARTIALLY_REPAID";
    loan.updatedBy = userId;

    await loan.save({ session });
};

// A negative amount takes the repayment back
const repayLoan = (loan, amount, userId, session) =>
    updateLoanAmounts(loan, toPaisa(loan.principalAmount), toPaisa(loan.interestAmount), toPaisa(loan.repaidAmount) + toPaisa(amount), userId, session);

export const applyAllocation = async (allocation, customer, direction, userId, session) => {

    const { targetType, inventoryMovement, loan: loanId, amount } = allocation;

    if (targetType === "LOAN") {
        const loan = await Loan.findById(loanId).session(session);

        if (!loan || !loan.customer.equals(customer._id)) {
            throw new ApiError(404, "Loan not found for this customer!");
        }

        if (!["ACTIVE", "PARTIALLY_REPAID"].includes(loan.status)) {
            throw new ApiError(400, `Loan ${loan.loanNumber} is ${loan.status}!`);
        }

        if (toPaisa(amount) > toPaisa(loan.remainingAmount)) {
            throw new ApiError(400, `Loan ${loan.loanNumber} has only ${loan.remainingAmount} remaining!`);
        }

        return repayLoan(loan, amount, userId, session);
    }

    const movement = await InventoryMovement.findById(inventoryMovement).session(session);

    if (!movement || !movement.customer.equals(customer._id)) {
        throw new ApiError(404, "Receipt not found for this customer!");
    }

    if (movement.status !== "POSTED") {
        throw new ApiError(400, `Receipt ${movement.receiptNumber} is not posted!`);
    }

    // Money received settles sales, money paid settles purchases
    if (movement.direction !== (direction === "RECEIVED" ? "RECEIVABLE" : "PAYABLE")) {
        throw new ApiError(400, `Receipt ${movement.receiptNumber} does not match the payment direction!`);
    }

    if (toPaisa(amount) > toPaisa(movement.amountRemaining)) {
        throw new ApiError(400, `Receipt ${movement.receiptNumber} has only ${movement.amountRemaining} remaining!`);
    }

    return settleMovement(movement, amount, userId, session);
};

export const undoAllocation = async (allocation, amount, userId, session) => {

    if (allocation.targetType === "LOAN") {
        const loan = await Loan.findById(allocation.loan).session(session);

        if (!loan) throw new ApiError(404, "Loan not found!");

        return repayLoan(loan, -amount, userId, session);
    }

    const movement = await InventoryMovement.findById(allocation.inventoryMovement).session(session);

    if (!movement) throw new ApiError(404, "Inventory Movement Not Found!");

    return settleMovement(movement, -amount, userId, session);
};

// The money given for a loan came back, fully or partly (cancelled payment or bounced cheque)
export const undoDisbursement = async (payment, customer, amount, userId, session) => {

    const loan = await Loan.findOne({ disbursementPayment: payment._id }).session(session);

    if (!loan) throw new ApiError(404, "Loan not found!");

    const principal = toPaisa(loan.principalAmount) - toPaisa(amount);
    // The interest gets smaller by the same share
    const interest = Math.round(toPaisa(loan.interestAmount) * principal / toPaisa(loan.principalAmount));
    const repaid = toPaisa(loan.repaidAmount);

    if (repaid > 0 && repaid > principal + interest) {
        throw new ApiError(400, `Cancel the repayments of loan ${loan.loanNumber} first!`);
    }

    const lostInterest = toPaisa(loan.interestAmount) - interest;

    if (lostInterest > 0) {
        const original = await LedgerEntry.findOne({ sourceType: "LOAN", sourceId: loan._id, reversalOf: null, debit: { $gt: 0 } }).session(session);

        if (!original) throw new ApiError(409, "Ledger entry of this loan's interest is missing!");

        // A smaller loan keeps its entry, only a loan that is gone reverses it
        if (principal === 0) {
            original.isReversed = true;
            await original.save({ session });
        }

        await recordLedgerEntry(customer, {
            date: new Date(),
            entryType: "LOAN_INTEREST",
            narration: "Interest taken back, loan " + loan.loanNumber,
            credit: lostInterest / 100,
            sourceType: "LOAN",
            sourceId: loan._id,
            reversalOf: principal === 0 ? original._id : null,
            createdBy: userId
        }, session);
    }

    if (principal > 0) return updateLoanAmounts(loan, principal, interest, repaid, userId, session);

    loan.status = "CANCELLED";
    loan.updatedBy = userId;

    await loan.save({ session });
};

// Money given out increases what the customer owes
export const checkCreditLimit = (customer, amount) => {
    if (amount > 0 && toPaisa(customer.currentBalance + amount) > toPaisa(customer.creditLimit)) {
        throw new ApiError(400, "Customer credit limit exceeded!");
    }
};

const ledgerEntryType = ({ purpose, direction }) => {
    if (purpose === "LOAN_DISBURSEMENT") return "LOAN_DISBURSED";
    if (purpose === "LOAN_REPAYMENT") return "LOAN_REPAYMENT";
    return direction === "RECEIVED" ? "PAYMENT_RECEIVED" : "PAYMENT_MADE";
};

// Settles the receipts or loans, saves the payment, its ledger row and the balance
export const recordPayment = async (customer, details, userId, session) => {

    for (const allocation of details.allocations) {
        await applyAllocation(allocation, customer, details.direction, userId, session);
    }

    const voucherNumber = await generateCode("payment", "PAY", session);

    const [payment] = await Payment.create([{
        ...details,
        voucherNumber,
        status: "POSTED",
        createdBy: userId,
        updatedBy: userId
    }], { session });

    const isReceived = payment.direction === "RECEIVED";

    await recordLedgerEntry(customer, {
        date: payment.date,
        entryType: ledgerEntryType(payment),
        narration: "Payment " + voucherNumber,
        debit: isReceived ? 0 : payment.totalAmount,
        credit: isReceived ? payment.totalAmount : 0,
        sourceType: "PAYMENT",
        sourceId: payment._id,
        createdBy: userId
    }, session);

    return payment;
};

// What the customer still has to pay, in the order it is paid: loans, then grain he bought from us, the oldest first.
// Then the rest of his balance, for example an old balance. Money he already gave in advance makes it smaller.
export const findOutstanding = async (customer, session = null) => {

    const loans = await Loan.find({ customer: customer._id, status: { $in: ["ACTIVE", "PARTIALLY_REPAID"] } }).sort({ loanDate: 1, _id: 1 }).session(session);
    const receipts = await InventoryMovement.find({ customer: customer._id, status: "POSTED", amountRemaining: { $gt: 0 } }).sort({ date: 1, _id: 1 }).session(session);

    // The balance is already smaller by the grain that we did not pay for yet
    const unpaidGrain = receipts.filter(({ direction }) => direction === "PAYABLE").reduce((total, { amountRemaining }) => total + toPaisa(amountRemaining), 0);
    const total = Math.max(0, toPaisa(customer.currentBalance) + unpaidGrain);

    let left = total;
    const take = (type, amount, details) => {
        const part = Math.min(left, amount);
        left -= part;
        return { type, amount: part / 100, ...details };
    };

    const owed = [
        ...loans.map((loan) => take("LOAN", toPaisa(loan.remainingAmount), { _id: loan._id, number: loan.loanNumber })),
        ...receipts.filter(({ direction }) => direction === "RECEIVABLE").map((receipt) => take("INVENTORY_MOVEMENT", toPaisa(receipt.amountRemaining), { _id: receipt._id, number: receipt.receiptNumber })),
        take("BALANCE", left)
    ].filter(({ amount }) => amount > 0);

    return { total: total / 100, owed };
};

// Grain we bought pays what the customer has to pay us. No money moves for this part, so it is two linked payments:
// one settles the receipt of the grain, the other is received for the loan, sale or balance. "breakdowns" is money he gets now as well.
export const payWithGrain = async (customer, { inventoryMovement, amount, breakdowns, date, requestId, notes, received }, userId, session) => {

    const adjustment = { method: "ADJUSTMENT", amount, date };
    const grainAmount = sumPaisa([...breakdowns, adjustment]) / 100;

    const grainPayment = await recordPayment(customer, {
        customer: customer._id,
        direction: "PAID",
        purpose: "RECEIPT_SETTLEMENT",
        date,
        totalAmount: grainAmount,
        breakdowns: [...breakdowns, adjustment],
        allocations: [{ targetType: "INVENTORY_MOVEMENT", inventoryMovement, amount: grainAmount }],
        notes,
        requestId
    }, userId, session);

    const receivedPayment = await recordPayment(customer, {
        customer: customer._id,
        direction: "RECEIVED",
        date,
        totalAmount: amount,
        breakdowns: [adjustment],
        linkedPayment: grainPayment._id,
        ...received
    }, userId, session);

    grainPayment.linkedPayment = receivedPayment._id;
    await grainPayment.save({ session });

    return { grainPayment, receivedPayment };
};
