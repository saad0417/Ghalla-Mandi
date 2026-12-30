import { InventoryMovement } from "../models/inventoryMovement.model.js";
import { Product } from "../models/product.model.js";
import { ApiError } from "./ApiError.js";

// Quantities are compared up to 3 decimal places
const round = (quantity) => Math.round(quantity * 1000) / 1000;

// Fails if these items would take the stock below zero. Must run inside a transaction.
export const requireStock = async (items, session) => {

    // The same product can be on a receipt more than once
    const needed = new Map();

    for (const { product, productName, unitOfMeasurement, quantity } of items) {
        const key = `${product}-${unitOfMeasurement}`;
        const row = needed.get(key) || { product, productName, unitOfMeasurement, quantity: 0 };

        row.quantity += quantity;
        needed.set(key, row);
    }

    for (const { product, productName, unitOfMeasurement, quantity } of needed.values()) {

        // Changing the product makes a second sale of it wait, so both cannot take the same stock
        await Product.updateOne({ _id: product }, { $currentDate: { updatedAt: true } }, { session, timestamps: false });

        const [stock] = await InventoryMovement.aggregate([
            { $match: { status: "POSTED", "items.product": product } },
            { $unwind: "$items" },
            { $match: { "items.product": product, "items.unitOfMeasurement": unitOfMeasurement } },
            {
                $group: {
                    _id: null,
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

        const available = round(stock?.quantity || 0);

        if (round(quantity) > available) {
            throw new ApiError(400, `Not enough stock of ${productName}! Available: ${available} ${unitOfMeasurement}, needed: ${round(quantity)}`);
        }
    }
};
