import { Customer } from "../models/customer.model.js";

// Customers whose saved balance is different from opening balance + debits - credits
export const findBalanceMismatches = () => Customer.aggregate([
    {
        $lookup: {
            from: "ledgerentries",
            localField: "_id",
            foreignField: "customer",
            pipeline: [{ $group: { _id: null, total: { $sum: { $subtract: ["$debit", "$credit"] } } } }],
            as: "ledger"
        }
    },
    {
        $project: {
            customerCode: 1,
            name: 1,
            currentBalance: { $round: ["$currentBalance", 2] },
            ledgerBalance: { $round: [{ $add: ["$openingBalance", { $ifNull: [{ $first: "$ledger.total" }, 0] }] }, 2] }
        }
    },
    { $addFields: { difference: { $round: [{ $subtract: ["$currentBalance", "$ledgerBalance"] }, 2] } } },
    { $match: { difference: { $ne: 0 } } },
    { $sort: { customerCode: 1 } }
]);
