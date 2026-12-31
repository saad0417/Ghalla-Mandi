import { isValidObjectId } from "mongoose";
import { Customer } from "../models/customer.model.js";
import { Product } from "../models/product.model.js";
import { ApiError } from "./ApiError.js";
import { canConvert, kilosIn } from "./units.js";

export const roundMoney = (amount) =>
    Math.round((amount + Number.EPSILON) * 100) / 100;

const validUnits = Object.keys(kilosIn);

const validCharges = [
    "LABOUR", "BARDANA", "TOLAI",
    "MARKET_FEE", "TRANSPORT", "OTHER"
];

const validCommissions = [
    "PERCENTAGE", "FIXED_PER_UNIT",
    "FIXED_PER_RECEIPT"
];

export const prepareMovement = async (data) => {
   
    const {customer, movementType, items, commissionType, commissionValue, charges = []} = data;

    const result = {
        items: [],
        charges: []
    };

    // Customer validation
    if (!customer || !isValidObjectId(customer)) {
        throw new ApiError(400, "Invalid or Missing Customer ID!");
    }

    const existingCustomer = await Customer.findById(customer);

    if (!existingCustomer || !existingCustomer.isActive) {
        throw new ApiError(400, "Customer does not exist or is inactive!");
    }

    result.customer = existingCustomer._id;

    // Movement type
    if (!["INWARD", "OUTWARD"].includes(movementType)) {
        throw new ApiError(400, "Invalid Movement Type!");
    }

    result.movementType = movementType;

    // Optional fields
    for (const field of ["vehicleNumber", "notes"]) {
        if (data[field] !== undefined) 
        {
            if (typeof data[field] !== "string") {
                throw new ApiError(400, `Invalid ${field}!`);
            }

            result[field] = data[field].trim();
        }
    }

    if (data.date !== undefined) {
        const date = new Date(data.date);

        if (data.date === null || typeof data.date === "boolean" || typeof data.date === "object" && !(data.date instanceof Date) || Number.isNaN(date.getTime())) 
        {
            throw new ApiError(400, "Invalid Movement Date!");
        }

        result.date = date;
    }

    // Items
    if (!Array.isArray(items) || items.length === 0) {
        throw new ApiError(400, "At least one movement item is required!");
    }

    // All products together, not one by one
    const products = await Product.find({
        _id: { $in: items.map(item => item?.product).filter(id => isValidObjectId(id)) }
    });

    let itemsSubtotal = 0;
    let totalQuantity = 0;

    for (const item of items) {
        if (!item || typeof item !== "object" || Array.isArray(item)) {
            throw new ApiError(400, "Invalid Movement Item!");
        }

        if (!item.product || !isValidObjectId(item.product)) {
            throw new ApiError(400, "Invalid or Missing Product ID!");
        }

        const product = products.find(({ _id }) => _id.equals(item.product));

        if (!product || !product.isActive) {
            throw new ApiError(400, "Product does not exist or is inactive!");
        }

        if (typeof product.productName !== "string" || !product.productName.trim()) 
        {
            throw new ApiError(500, "Invalid Stored Product Name!");
        }

        if (!validUnits.includes(product.unitOfMeasurement)) {
            throw new ApiError(500, "Invalid Stored Unit of Measurement!");
        }

        // The quantity and the rate are both for this unit
        const unitOfMeasurement = item.unitOfMeasurement ?? product.unitOfMeasurement;

        if (!validUnits.includes(unitOfMeasurement) || !canConvert(unitOfMeasurement, product.unitOfMeasurement)) {
            throw new ApiError(400, "This product cannot be counted in this unit!");
        }

        if (!Number.isFinite(item.quantity) || item.quantity <= 0) {
            throw new ApiError(400, "Item Quantity must be greater than zero!");
        }

        if (!Number.isFinite(item.ratePerUnit) || item.ratePerUnit <= 0) {
            throw new ApiError(400, "Rate Per Unit must be greater than zero!");
        }

        if (item.qualityNote !== undefined && typeof item.qualityNote !== "string") 
        {
            throw new ApiError(400, "Invalid Quality Note!");
        }

        const lineTotal = roundMoney(item.quantity * item.ratePerUnit);

        if (!Number.isFinite(lineTotal) || lineTotal <= 0) {
            throw new ApiError(400, "Invalid Line Total!");
        }

        itemsSubtotal = roundMoney(itemsSubtotal + lineTotal);
        totalQuantity += item.quantity;

        result.items.push({
            product: product._id,
            productName: product.productName,
            unitOfMeasurement,
            quantity: item.quantity,
            ratePerUnit: item.ratePerUnit,
            lineTotal,
            qualityNote: item.qualityNote?.trim()
        });
    }

    if (!Number.isFinite(itemsSubtotal) ||!Number.isFinite(totalQuantity)) 
    {
        throw new ApiError(400, "Invalid Item Totals!");
    }

    result.itemsSubtotal = itemsSubtotal;

    // Commission validation
    if (!validCommissions.includes(commissionType)) {
        throw new ApiError(400, "Invalid Commission Type!");
    }

    if (!Number.isFinite(commissionValue) || commissionValue < 0) {
        throw new ApiError(400, "Invalid Commission Value!");
    }

    if (commissionType === "PERCENTAGE" && commissionValue > 100) {
        throw new ApiError(400, "Commission percentage cannot exceed 100!");
    }

    if (commissionType === "FIXED_PER_UNIT") {
        const units = new Set(
            result.items.map(item => item.unitOfMeasurement)
        );

        if (units.size > 1) {
            throw new ApiError(
                400,
                "Fixed per unit commission requires the same unit of measurement!"
            );
        }
    }

    // Commission calculation
    let commissionAmount = 0;

    switch (commissionType) {
        case "PERCENTAGE":
            commissionAmount = itemsSubtotal * commissionValue / 100;
            break;

        case "FIXED_PER_UNIT":
            commissionAmount = totalQuantity * commissionValue;
            break;

        case "FIXED_PER_RECEIPT":
            commissionAmount = commissionValue;
            break;
    }

    commissionAmount = roundMoney(commissionAmount);

    if (!Number.isFinite(commissionAmount)) {
        throw new ApiError(400, "Invalid Commission Amount!");
    }

    result.commissionType = commissionType;
    result.commissionValue = commissionValue;
    result.commissionAmount = commissionAmount;

    // Charges
    if (!Array.isArray(charges)) {
        throw new ApiError(400, "Charges must be an array!");
    }

    let chargesTotal = 0;

    for (const charge of charges) {
        if (!charge || typeof charge !== "object" || Array.isArray(charge)) {
            throw new ApiError(400, "Invalid Charge!");
        }

        if (!validCharges.includes(charge.chargeType)) {
            throw new ApiError(400, "Invalid Charge Type!");
        }

        const { quantity, ratePerUnit } = charge;
        const isCounted = quantity !== undefined || ratePerUnit !== undefined;

        if (isCounted && ![quantity, ratePerUnit].every((value) => Number.isFinite(value) && value > 0)) {
            throw new ApiError(400, "Charge Quantity and Rate must be greater than zero!");
        }

        const chargeAmount = isCounted ? quantity * ratePerUnit : charge.amount;

        if (!Number.isFinite(chargeAmount) || chargeAmount <= 0) {
            throw new ApiError(400, "Charge Amount must be greater than zero!");
        }

        if (!["CUSTOMER", "AARTI"].includes(charge.borneBy)) {
            throw new ApiError(400, "Invalid borneBy!");
        }

        if (charge.label !== undefined && typeof charge.label !== "string") 
        {
            throw new ApiError(400, "Invalid Charge Label!");
        }

        const amount = roundMoney(chargeAmount);

        if (!Number.isFinite(amount) || amount <= 0) {
            throw new ApiError(400, "Invalid Charge Amount!");
        }

        result.charges.push({
            chargeType: charge.chargeType,
            label: charge.label?.trim(),
            ...(isCounted && { quantity, ratePerUnit }),
            amount,
            borneBy: charge.borneBy
        });

        if (charge.borneBy === "CUSTOMER") {
            chargesTotal = roundMoney(chargesTotal + amount);
        }
    }

    if (!Number.isFinite(chargesTotal)) {
        throw new ApiError(400, "Invalid Charges Total!");
    }

    result.chargesTotal = chargesTotal;

    // Net amount
    let netAmount;

    if (movementType === "INWARD") 
    {
        netAmount = itemsSubtotal - commissionAmount - chargesTotal;
        result.direction = "PAYABLE";
    } 
    else 
    {
        netAmount = itemsSubtotal + commissionAmount + chargesTotal;
        result.direction = "RECEIVABLE";
    }

    netAmount = roundMoney(netAmount);

    if (!Number.isFinite(netAmount) || netAmount < 0) {
        throw new ApiError(400, "Invalid Net Amount!");
    }

    result.netAmount = netAmount;

    return result;
};