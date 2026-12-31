import { InventoryMovement } from "../models/inventoryMovement.model.js";
import { Product } from "../models/product.model.js";
import { ApiError } from "./ApiError.js";
import { canConvert, convertQuantity } from "./units.js";

// Quantities are compared up to 3 decimal places
const round = (quantity) => Math.round(quantity * 1000) / 1000;

// What the posted receipts leave of a product, counted in this unit
export const countReceipts = async (product, unitOfMeasurement, session) => {

    const stock = await InventoryMovement.aggregate([
        { $match: { status: "POSTED", "items.product": product } },
        { $unwind: "$items" },
        { $match: { "items.product": product } },
        {
            $group: {
                _id: "$items.unitOfMeasurement",
                quantity: {
                    $sum: {
                        $cond: [
                            { $eq: ["$movementType", "INWARD"] },
                            "$items.quantity",
                            { $multiply: ["$items.quantity", -1] }
                        ]
                    }
                }
            }
        }
    ]).session(session);

    return stock
        .filter(({ _id }) => canConvert(_id, unitOfMeasurement))
        .reduce((total, { _id, quantity }) => total + convertQuantity(quantity, _id, unitOfMeasurement), 0);
};

// Fails if these items would take the stock below zero. Must run inside a transaction.
export const requireStock = async (items, session) => {

    // The same product can be on a receipt more than once, also in different units
    const needed = [];

    for (const { product, productName, unitOfMeasurement, quantity } of items) {
        const row = needed.find((other) => other.product.equals(product) && canConvert(unitOfMeasurement, other.unitOfMeasurement));

        if (row) row.quantity += convertQuantity(quantity, unitOfMeasurement, row.unitOfMeasurement);
        else needed.push({ product, productName, unitOfMeasurement, quantity });
    }

    for (const { product, productName, unitOfMeasurement, quantity } of needed) {

        // Changing the product makes a second sale of it wait, so both cannot take the same stock
        const saved = await Product.findOneAndUpdate({ _id: product }, { $currentDate: { updatedAt: true } }, { session, timestamps: false });

        // The owner may have set the stock by hand
        const byHand = saved?.stockAdjustment && canConvert(saved.unitOfMeasurement, unitOfMeasurement)
            ? convertQuantity(saved.stockAdjustment, saved.unitOfMeasurement, unitOfMeasurement)
            : 0;

        const available = round(await countReceipts(product, unitOfMeasurement, session) + byHand);

        if (round(quantity) > available) {
            throw new ApiError(400, `Not enough stock of ${productName}! Available: ${available} ${unitOfMeasurement}, needed: ${round(quantity)}`);
        }
    }
};
