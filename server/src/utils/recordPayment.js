import { Payment } from "../models/payment.model.js";
import { InventoryMovement } from "../models/inventoryMovement.model.js";
import { Loan } from "../models/loan.model.js";
import { ApiError } from "./ApiError.js";
import generateCode from "./generateCode.js";
import { toPaisa } from "./preparePayment.js";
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

const updateLoanAmounts = async (loan, principal, repaid, userId, session) => {

    const remaining = principal - repaid;

    if (repaid < 0 || remaining < 0) {
        throw new ApiError(409, `Loan ${loan.loanNumber} repayment does not add up!`);
    }

    loan.principalAmount = principal / 100;
    loan.repaidAmount = repaid / 100;
    loan.remainingAmount = remaining / 100;
    loan.status = remaining === 0 ? "CLOSED" : repaid === 0 ? "ACTIVE" : "PARTIALLY_REPAID";
    loan.updatedBy = userId;

    await loan.save({ session });
};

// A negative amount takes the repayment back
const repayLoan = (loan, amount, userId, session) =>
    updateLoanAmounts(loan, toPaisa(loan.principalAmount), toPaisa(loan.repaidAmount) + toPaisa(amount), userId, session);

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
export const undoDisbursement = async (payment, amount, userId, session) => {

    const loan = await Loan.findOne({ disbursementPayment: payment._id }).session(session);

    if (!loan) throw new ApiError(404, "Loan not found!");

    const principal = toPaisa(loan.principalAmount) - toPaisa(amount);
    const repaid = toPaisa(loan.repaidAmount);

    if (repaid > 0 && repaid > principal) {
        throw new ApiError(400, `Cancel the repayments of loan ${loan.loanNumber} first!`);
    }

    if (principal > 0) return updateLoanAmounts(loan, principal, repaid, userId, session);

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
