import { isValidObjectId } from "mongoose";
import { Bank } from "../models/bank.model.js";
import { ApiError } from "./ApiError.js";

// Compare and add money in whole paisa to avoid decimal rounding errors
export const toPaisa = (amount) => Math.round(amount * 100);

export const isId = (value) => typeof value === "string" && isValidObjectId(value);

export const isAmount = (value) =>
    Number.isFinite(value) && value > 0 && toPaisa(value) / 100 === value;

export const parseDate = (value, field) => {
    const date = new Date(value);

    if (typeof value !== "string" || !value.trim() || Number.isNaN(date.getTime())) {
        throw new ApiError(400, `Invalid or missing ${field}!`);
    }

    return date;
};

export const sumPaisa = (rows) => rows.reduce((total, row) => total + toPaisa(row.amount), 0);

const parseText = (value, field) => {
    if (typeof value !== "string" || !value.trim()) {
        throw new ApiError(400, `Invalid or missing ${field}!`);
    }

    return value.trim();
};

const prepareBreakdown = async (breakdown, paymentDate) => {

    if (!breakdown || typeof breakdown !== "object" || Array.isArray(breakdown)) {
        throw new ApiError(400, "Invalid payment breakdown!");
    }

    const { method, amount, date, bank, accountHolderName, chequeNumber, chequeDate, transactionId } = breakdown;

    // ADJUSTMENT is only added by the backend, when a loan is settled from crop
    if (!["CASH", "CHEQUE", "BANK_TRANSFER"].includes(method)) {
        throw new ApiError(400, "Payment method must be CASH, CHEQUE or BANK_TRANSFER!");
    }

    if (!isAmount(amount)) {
        throw new ApiError(400, "Breakdown amount must be greater than zero with at most two decimal places!");
    }

    const result = {
        method,
        amount,
        date: date === undefined ? paymentDate : parseDate(date, "breakdown date")
    };

    if (method === "CASH") return result;

    if (!isId(bank) || !await Bank.exists({ _id: bank, isActive: true })) {
        throw new ApiError(400, "Invalid or inactive bank!");
    }

    result.bank = bank;

    if (method === "CHEQUE") {
        result.chequeNumber = parseText(chequeNumber, "cheque number");
        result.chequeDate = parseDate(chequeDate, "cheque date");
        result.accountHolderName = parseText(accountHolderName, "account holder name");
        result.clearanceStatus = "PENDING";
    }
    else {
        result.transactionId = parseText(transactionId, "transaction id");
        if (accountHolderName !== undefined) {
            result.accountHolderName = parseText(accountHolderName, "account holder name");
        }
    }

    return result;
};

export const prepareBreakdowns = async (breakdowns, paymentDate) => {

    if (!Array.isArray(breakdowns) || breakdowns.length === 0) {
        throw new ApiError(400, "At least one payment breakdown is required!");
    }

    const result = [];

    for (const breakdown of breakdowns) {
        result.push(await prepareBreakdown(breakdown, paymentDate));
    }

    return result;
};

const prepareAllocation = (allocation, expectedType) => {

    if (!allocation || typeof allocation !== "object" || Array.isArray(allocation)) {
        throw new ApiError(400, "Invalid payment allocation!");
    }

    const { targetType, amount } = allocation;

    if (targetType !== expectedType) {
        throw new ApiError(400, `This payment can only be allocated to ${expectedType}!`);
    }

    const field = targetType === "LOAN" ? "loan" : "inventoryMovement";

    if (!isId(allocation[field])) {
        throw new ApiError(400, `Invalid or missing ${field} ID!`);
    }

    if (!isAmount(amount)) {
        throw new ApiError(400, "Allocation amount must be greater than zero with at most two decimal places!");
    }

    return { targetType, [field]: allocation[field].toLowerCase(), amount };
};

export const prepareAllocations = (allocations, expectedType) => {

    if (!Array.isArray(allocations)) {
        throw new ApiError(400, "Allocations must be an array!");
    }

    const result = allocations.map((allocation) => prepareAllocation(allocation, expectedType));
    const targets = new Set(result.map(({ inventoryMovement, loan }) => inventoryMovement || loan));

    if (targets.size !== result.length) {
        throw new ApiError(400, "The same receipt or loan cannot be allocated twice!");
    }

    return result;
};

// Validates the request and returns only the fields a payment is allowed to have
export const preparePayment = async (data) => {

    const { customer, direction, purpose, date, totalAmount, breakdowns, allocations = [], notes } = data || {};

    if (!isId(customer)) {
        throw new ApiError(400, "Invalid or missing customer ID!");
    }

    if (!["RECEIVED", "PAID"].includes(direction)) {
        throw new ApiError(400, "Direction must be RECEIVED or PAID!");
    }

    // LOAN_DISBURSEMENT is only created together with its loan
    if (!["RECEIPT_SETTLEMENT", "LOAN_REPAYMENT", "ON_ACCOUNT", "ADVANCE"].includes(purpose)) {
        throw new ApiError(400, "Purpose must be RECEIPT_SETTLEMENT, LOAN_REPAYMENT, ON_ACCOUNT or ADVANCE!");
    }

    if (purpose === "LOAN_REPAYMENT" && direction !== "RECEIVED") {
        throw new ApiError(400, "A loan repayment must be RECEIVED!");
    }

    if (!isAmount(totalAmount)) {
        throw new ApiError(400, "Total amount must be greater than zero with at most two decimal places!");
    }

    if (notes !== undefined && typeof notes !== "string") {
        throw new ApiError(400, "Invalid notes!");
    }

    if (!Array.isArray(allocations)) {
        throw new ApiError(400, "Allocations must be an array!");
    }

    const settles = { RECEIPT_SETTLEMENT: "INVENTORY_MOVEMENT", LOAN_REPAYMENT: "LOAN" }[purpose];

    if (Boolean(settles) !== (allocations.length > 0)) {
        throw new ApiError(400, "Only RECEIPT_SETTLEMENT and LOAN_REPAYMENT need allocations!");
    }

    const result = {
        customer,
        direction,
        purpose,
        date: date === undefined ? new Date() : parseDate(date, "payment date"),
        totalAmount,
        notes,
        allocations: prepareAllocations(allocations, settles)
    };

    result.breakdowns = await prepareBreakdowns(breakdowns, result.date);

    if (sumPaisa(result.breakdowns) !== toPaisa(totalAmount)) {
        throw new ApiError(400, "Breakdowns must add up to the total amount!");
    }

    const unallocated = toPaisa(totalAmount) - sumPaisa(result.allocations);

    if (unallocated < 0) {
        throw new ApiError(400, "Allocations cannot be more than the total amount!");
    }

    result.unallocatedAmount = unallocated / 100;

    return result;
};
