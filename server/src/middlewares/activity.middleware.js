import { isValidObjectId } from "mongoose";
import { Account } from "../models/account.model.js";
import { Bank } from "../models/bank.model.js";
import { Customer } from "../models/customer.model.js";
import { InventoryMovement } from "../models/inventoryMovement.model.js";
import { Loan } from "../models/loan.model.js";
import { Payment } from "../models/payment.model.js";
import { Product } from "../models/product.model.js";
import { User } from "../models/user.model.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { saveActivity } from "../utils/saveActivity.js";

// The records of each address: the field with their name, and with their amount
const kinds = {
    account: [Account, "name"],
    bank: [Bank, "bankName"],
    cust: [Customer, "name"],
    inv: [InventoryMovement, "receiptNumber", "netAmount"],
    loan: [Loan, "loanNumber", "principalAmount"],
    payment: [Payment, "voucherNumber", "totalAmount"],
    product: [Product, "productName"],
    user: [User, "name"]
};

const read = async ([Model, name, amount], id) => {
    if (!isValidObjectId(id)) return null;

    const record = await Model.findById(id).select([name, amount, "isActive", amount && "customer"].filter(Boolean).join(" ")).lean();
    if (!record) return null;

    const customer = amount && await Customer.findById(record.customer).select("name").lean();

    return { record: record._id, recordName: record[name], amount: amount && record[amount], customerName: customer?.name, isActive: record.isActive };
};

// Writes one line in the log for everything that was saved, changed or deleted. Refused requests are left out.
export const recordActivity = asyncHandler(async (req, res, next) => {

    const [, , , area, action, id] = req.originalUrl.split("?")[0].split("/");
    const kind = kinds[area];

    if (req.method === "GET" || !kind) return next();

    // Afterwards it is gone
    const deleted = req.method === "DELETE" && await read(kind, id);

    let made;
    const json = res.json;
    res.json = (body) => {
        made = body?.data?._id;
        return json.call(res, body);
    };

    res.on("finish", async () => {
        if (res.statusCode >= 400) return;

        try {
            const { isActive, ...details } = deleted || await read(kind, id ?? made) || {};
            const isSwitch = action === "toggle-customer-activation" || typeof req.body?.isActive === "boolean";

            await saveActivity(req.user, isSwitch ? `${isActive ? "reactivate" : "deactivate"}-${area}` : action, details);
        } catch (error) {
            console.error("Activity was not saved:", error.message);
        }
    });

    next();
});
