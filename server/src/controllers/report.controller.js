import mongoose from 'mongoose';
import {Customer} from '../models/customer.model.js';
import {InventoryMovement} from '../models/inventoryMovement.model.js';
import {Loan} from '../models/loan.model.js';
import {Payment} from '../models/payment.model.js';
import {Product} from '../models/product.model.js';
import {asyncHandler} from '../utils/asyncHandler.js';
import {ApiError} from '../utils/ApiError.js';
import {ApiResponse} from '../utils/ApiResponse.js';
import {findBalanceMismatches} from '../utils/findBalanceMismatches.js';
import {getPageAndLimit} from '../utils/validate.js';
import {canConvert, convertQuantity} from '../utils/units.js'


const getPagination = (page, limit, total) => ({
    currentPage: page,
    totalPages: Math.ceil(total / limit),
    total,
    limit
})

// Aggregation does not convert a string to an ObjectId by itself
const getCustomerFilter = (customer) => {

    if(customer === undefined) return {}

    if(typeof customer !== "string" || !/^[0-9a-f]{24}$/i.test(customer))
    {
        throw new ApiError(400, "Invalid Customer ID!")
    }

    return {customer: new mongoose.Types.ObjectId(customer)}
}

// Days start and end on Pakistan time
const getDateFilter = (from, to) => {

    for(const date of [from, to])
    {
        if(date === undefined) continue
        if(typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date) || isNaN(Date.parse(date)) || new Date(date).toISOString().slice(0, 10) !== date)
        {
            throw new ApiError(400, "Invalid date! Use YYYY-MM-DD")
        }
    }

    if(from && to && from > to) throw new ApiError(400, "Invalid date range!")

    const date = {}

    if(from) date.$gte = new Date(from + "T00:00:00.000+05:00")
    if(to) date.$lte = new Date(to + "T23:59:59.999+05:00")

    return from || to ? {date} : {}
}

// Adds a field only when the condition is true, and rounds the total to 2 decimals
const sumIf = (condition, field) => ({$sum: {$cond: [condition, field, 0]}})
const money = (field) => ({$round: [field, 2]})

// One row for each part of a payment. ADJUSTMENT is not real money, and a bounced cheque never arrived.
const realMoney = (dateFilter) => [
    {$match: {status: {$ne: "CANCELLED"}, ...dateFilter}},
    {$unwind: "$breakdowns"},
    {$match: {
        "breakdowns.method": {$ne: "ADJUSTMENT"},
        "breakdowns.clearanceStatus": {$ne: "BOUNCED"}
    }}
]

// The Aarti's own charges on one receipt
const aartiCharges = {
    $sum: {
        $map: {
            input: {$filter: {input: "$charges", as: "charge", cond: {$eq: ["$$charge.borneBy", "AARTI"]}}},
            as: "charge",
            in: "$$charge.amount"
        }
    }
}

// Adds the loans with interest to the receipts, so both are counted in the profit
const withInterest = (dateFilter) => ({$unionWith: {
    coll: Loan.collection.name,
    pipeline: [
        {$match: {status: {$ne: "CANCELLED"}, interestAmount: {$gt: 0}}},
        {$project: {date: "$loanDate", interestAmount: 1}},
        {$match: dateFilter}
    ]
}})

const netProfit = money({$subtract: [{$add: ["$commission", "$interest"]}, "$expenses"]})


const getCustomerBalances = asyncHandler(async (req, res) => {

    const {page, limit} = getPageAndLimit(req.query)

    const [customers, [totals]] = await Promise.all([
        Customer.find()
            .sort({currentBalance: -1, _id: 1})
            .skip((page - 1) * limit)
            .limit(limit)
            .select("customerCode name phoneNumbers currentBalance isActive")
            .lean(),

        // Positive balance means the customer owes the Aarti
        Customer.aggregate([
            {$group: {
                _id: null,
                totalCustomers: {$sum: 1},
                receivable: sumIf({$gt: ["$currentBalance", 0]}, "$currentBalance"),
                payable: sumIf({$lt: ["$currentBalance", 0]}, {$abs: "$currentBalance"})
            }},
            {$project: {_id: 0, totalCustomers: 1, totalReceivable: money("$receivable"), totalPayable: money("$payable")}}
        ])
    ])

    const {totalCustomers = 0, totalReceivable = 0, totalPayable = 0} = totals || {}

    return res.status(200).json(
        new ApiResponse(
            200,
            {
                summary: {totalReceivable, totalPayable},
                customers,
                pagination: getPagination(page, limit, totalCustomers)
            },
            "Customer Balances Fetched Successfully!"
        )
    )
})

const getOutstandingReceipts = asyncHandler(async (req, res) => {

    const {page, limit} = getPageAndLimit(req.query)

    const filter = {
        ...getCustomerFilter(req.query.customer),
        status: "POSTED",
        paymentStatus: {$in: ["UNPAID", "PARTIAL"]}
    }

    const [receipts, [totals]] = await Promise.all([
        InventoryMovement.find(filter)
            .sort({date: 1, _id: 1})
            .skip((page - 1) * limit)
            .limit(limit)
            .select("receiptNumber customer movementType date netAmount amountSettled amountRemaining direction paymentStatus")
            .populate("customer", "name customerCode")
            .lean(),

        InventoryMovement.aggregate([
            {$match: filter},
            {$group: {
                _id: null,
                totalReceipts: {$sum: 1},
                receivable: sumIf({$eq: ["$direction", "RECEIVABLE"]}, "$amountRemaining"),
                payable: sumIf({$eq: ["$direction", "PAYABLE"]}, "$amountRemaining")
            }},
            {$project: {_id: 0, totalReceipts: 1, totalReceivable: money("$receivable"), totalPayable: money("$payable")}}
        ])
    ])

    const {totalReceipts = 0, totalReceivable = 0, totalPayable = 0} = totals || {}

    return res.status(200).json(
        new ApiResponse(
            200,
            {
                summary: {totalReceivable, totalPayable},
                receipts,
                pagination: getPagination(page, limit, totalReceipts)
            },
            "Outstanding Receipts Fetched Successfully!"
        )
    )
})

const getOutstandingLoans = asyncHandler(async (req, res) => {

    const {page, limit} = getPageAndLimit(req.query)

    const filter = {
        ...getCustomerFilter(req.query.customer),
        status: {$in: ["ACTIVE", "PARTIALLY_REPAID"]}
    }

    const [loans, [totals]] = await Promise.all([
        Loan.find(filter)
            .sort({loanDate: 1, _id: 1})
            .skip((page - 1) * limit)
            .limit(limit)
            .select("loanNumber customer loanDate dueDate principalAmount interestAmount repaidAmount remainingAmount status")
            .populate("customer", "name customerCode")
            .lean(),

        Loan.aggregate([
            {$match: filter},
            {$group: {_id: null, totalLoans: {$sum: 1}, remaining: {$sum: "$remainingAmount"}}},
            {$project: {_id: 0, totalLoans: 1, totalRemaining: money("$remaining")}}
        ])
    ])

    const {totalLoans = 0, totalRemaining = 0} = totals || {}

    return res.status(200).json(
        new ApiResponse(
            200,
            {
                summary: {totalRemaining},
                loans,
                pagination: getPagination(page, limit, totalLoans)
            },
            "Outstanding Loans Fetched Successfully!"
        )
    )
})

// How many periods one overview shows
const PERIODS = {day: 14, week: 12, month: 12}

// The first day of the last periods, oldest first. Days are counted in Pakistan and weeks start on Monday.
const getPeriodStarts = (by) => {

    const today = new Date(Date.now() + 5 * 60 * 60 * 1000)
    const year = today.getUTCFullYear()
    const month = today.getUTCMonth()
    const day = today.getUTCDate()
    const monday = day - (today.getUTCDay() + 6) % 7

    const startOf = {
        day: (ago) => Date.UTC(year, month, day - ago),
        week: (ago) => Date.UTC(year, month, monday - 7 * ago),
        month: (ago) => Date.UTC(year, month - ago, 1)
    }[by]

    return Array.from({length: PERIODS[by]}, (_, index) => new Date(startOf(PERIODS[by] - 1 - index)).toISOString().slice(0, 10))
}

// Trade, money and profit of the last days, weeks or months, for the graphs of the owner
const getOverview = asyncHandler(async (req, res) => {

    const {by = "day"} = req.query

    if(typeof by !== "string" || !Object.hasOwn(PERIODS, by)) throw new ApiError(400, "Invalid period! Use day, week or month")

    const starts = getPeriodStarts(by)
    const dateFilter = getDateFilter(starts[0])
    const start = {$dateToString: {
        date: {$dateTrunc: {date: "$date", unit: by, timezone: "+05:00", startOfWeek: "monday"}},
        format: "%Y-%m-%d",
        timezone: "+05:00"
    }}

    const [movements, payments] = await Promise.all([
        InventoryMovement.aggregate([
            {$match: {status: "POSTED", ...dateFilter}},
            withInterest(dateFilter),
            {$group: {
                _id: start,
                bought: sumIf({$eq: ["$movementType", "INWARD"]}, "$netAmount"),
                sold: sumIf({$eq: ["$movementType", "OUTWARD"]}, "$netAmount"),
                commission: {$sum: "$commissionAmount"},
                interest: {$sum: "$interestAmount"},
                expenses: {$sum: aartiCharges}
            }},
            {$project: {
                bought: money("$bought"),
                sold: money("$sold"),
                commission: money("$commission"),
                interest: money("$interest"),
                expenses: money("$expenses"),
                netProfit
            }}
        ]),

        Payment.aggregate([
            ...realMoney(dateFilter),
            {$group: {
                _id: start,
                moneyIn: sumIf({$eq: ["$direction", "RECEIVED"]}, "$breakdowns.amount"),
                moneyOut: sumIf({$eq: ["$direction", "PAID"]}, "$breakdowns.amount")
            }},
            {$project: {moneyIn: money("$moneyIn"), moneyOut: money("$moneyOut")}}
        ])
    ])

    const periods = starts.map((start) => {

        const {bought = 0, sold = 0, commission = 0, interest = 0, expenses = 0, netProfit = 0} = movements.find(({_id}) => _id === start) || {}
        const {moneyIn = 0, moneyOut = 0} = payments.find(({_id}) => _id === start) || {}

        return {start, bought, sold, commission, interest, expenses, netProfit, moneyIn, moneyOut}
    })

    return res.status(200).json(
        new ApiResponse(
            200,
            {by, periods},
            "Overview Fetched Successfully!"
        )
    )
})

// Net profit = commission earned - charges paid by the Aarti
const getProfitReport = asyncHandler(async (req, res) => {

    const {from, to} = req.query
    const dateFilter = getDateFilter(from, to)

    const months = await InventoryMovement.aggregate([
        {$match: {status: "POSTED", ...dateFilter}},
        withInterest(dateFilter),
        {$group: {
            _id: {$dateToString: {date: "$date", format: "%Y-%m", timezone: "+05:00"}},
            commission: {$sum: "$commissionAmount"},
            interest: {$sum: "$interestAmount"},
            expenses: {$sum: aartiCharges}
        }},
        {$sort: {_id: 1}},
        {$project: {
            _id: 0,
            month: "$_id",
            commission: money("$commission"),
            interest: money("$interest"),
            expenses: money("$expenses"),
            netProfit
        }}
    ])

    const total = (field) => months.reduce((sum, month) => sum + Math.round(month[field] * 100), 0) / 100

    return res.status(200).json(
        new ApiResponse(
            200,
            {
                summary: {
                    totalCommission: total("commission"),
                    totalInterest: total("interest"),
                    totalExpenses: total("expenses"),
                    netProfit: total("netProfit")
                },
                months
            },
            "Profit Report Fetched Successfully!"
        )
    )
})

const getDailySummary = asyncHandler(async (req, res) => {

    // Today's date in Pakistan
    const today = new Date(Date.now() + 5 * 60 * 60 * 1000).toISOString().slice(0, 10)
    const {date = today} = req.query
    const dateFilter = getDateFilter(date, date)

    const [movements, payments] = await Promise.all([
        InventoryMovement.aggregate([
            {$match: {status: "POSTED", ...dateFilter}},
            {$group: {
                _id: "$movementType",
                count: {$sum: 1},
                amount: {$sum: "$netAmount"},
                commission: {$sum: "$commissionAmount"}
            }},
            {$project: {count: 1, amount: money("$amount"), commission: money("$commission")}}
        ]),

        Payment.aggregate([
            ...realMoney(dateFilter),
            {$group: {
                _id: "$direction",
                total: {$sum: "$breakdowns.amount"},
                cash: sumIf({$eq: ["$breakdowns.method", "CASH"]}, "$breakdowns.amount"),
                cheque: sumIf({$eq: ["$breakdowns.method", "CHEQUE"]}, "$breakdowns.amount"),
                bankTransfer: sumIf({$eq: ["$breakdowns.method", "BANK_TRANSFER"]}, "$breakdowns.amount")
            }},
            {$project: {total: money("$total"), cash: money("$cash"), cheque: money("$cheque"), bankTransfer: money("$bankTransfer")}}
        ])
    ])

    const receipts = (type) => {
        const {count = 0, amount = 0, commission = 0} = movements.find(({_id}) => _id === type) || {}
        return {count, amount, commission}
    }

    const moneyMoved = (direction) => {
        const {total = 0, cash = 0, cheque = 0, bankTransfer = 0} = payments.find(({_id}) => _id === direction) || {}
        return {total, cash, cheque, bankTransfer}
    }

    const inward = receipts("INWARD")
    const outward = receipts("OUTWARD")

    return res.status(200).json(
        new ApiResponse(
            200,
            {
                date,
                inward,
                outward,
                totalCommission: Math.round((inward.commission + outward.commission) * 100) / 100,
                moneyIn: moneyMoved("RECEIVED"),
                moneyOut: moneyMoved("PAID")
            },
            "Daily Summary Fetched Successfully!"
        )
    )
})

const getStockSummary = asyncHandler(async (req, res) => {

    const rows = await InventoryMovement.aggregate([
        {$match: {status: "POSTED"}},
        {$unwind: "$items"},
        {$group: {
            _id: {product: "$items.product", unit: "$items.unitOfMeasurement"},
            receiptName: {$last: "$items.productName"},
            purchased: sumIf({$eq: ["$movementType", "INWARD"]}, "$items.quantity"),
            cost: sumIf({$eq: ["$movementType", "INWARD"]}, "$items.lineTotal"),
            sold: sumIf({$eq: ["$movementType", "OUTWARD"]}, "$items.quantity")
        }},
        {$lookup: {from: "products", localField: "_id.product", foreignField: "_id", as: "product"}},
        {$project: {
            _id: 0,
            product: "$_id.product",
            // A deleted product still shows the name saved on its receipts
            productName: {$ifNull: [{$first: "$product.productName"}, "$receiptName"]},
            unit: "$_id.unit",
            productUnit: {$first: "$product.unitOfMeasurement"},
            purchased: 1,
            cost: 1,
            sold: 1
        }},
        {$sort: {productName: 1, unit: 1}}
    ])

    // Receipts can use any unit, the stock of a product is counted in its own unit
    const stock = new Map()

    for(const {product, productName, unit, productUnit, purchased, cost, sold} of rows)
    {
        const unitOfMeasurement = canConvert(unit, productUnit) ? productUnit : unit
        const key = `${product}-${unitOfMeasurement}`
        const total = stock.get(key) || {product, productName, unitOfMeasurement, purchased: 0, cost: 0, sold: 0}

        total.purchased += convertQuantity(purchased, unit, unitOfMeasurement)
        total.cost += cost
        total.sold += convertQuantity(sold, unit, unitOfMeasurement)
        stock.set(key, total)
    }

    // What the owner wrote, also for a product without receipts
    const written = {$nin: [0, null]}

    for(const {_id, productName, unitOfMeasurement, stockAdjustment = 0, stockPrice = 0} of await Product.find({$or: [{stockAdjustment: written}, {stockPrice: written}]}).lean())
    {
        const key = `${_id}-${unitOfMeasurement}`
        const total = stock.get(key) || {product: _id, productName, unitOfMeasurement, purchased: 0, cost: 0, sold: 0}

        stock.set(key, {...total, byHand: stockAdjustment, priceByHand: stockPrice})
    }

    const round = (quantity) => Math.round(quantity * 1000) / 1000

    // What is left is valued at the owner's price, or at the average price that was paid for it
    const products = [...stock.values()].map(({purchased, cost, sold, byHand = 0, priceByHand = 0, ...product}) => {

        const averageRate = purchased > 0 ? cost / purchased : 0
        const quantityInStock = round(purchased - sold + byHand)

        return {
            ...product,
            quantityPurchased: round(purchased),
            quantitySold: round(sold),
            quantityByHand: byHand,
            quantityInStock,
            averageRate: Math.round(averageRate * 100) / 100,
            priceByHand,
            stockValue: Math.round(quantityInStock * (priceByHand || averageRate) * 100) / 100
        }
    })

    return res.status(200).json(
        new ApiResponse(
            200,
            products,
            "Stock Summary Fetched Successfully!"
        )
    )
})

// An empty list means every customer's balance matches the ledger
const getBalanceMismatches = asyncHandler(async (req, res) => {

    return res.status(200).json(
        new ApiResponse(
            200,
            await findBalanceMismatches(),
            "Balance Mismatches Fetched Successfully!"
        )
    )
})


export {getCustomerBalances,
        getOutstandingReceipts,
        getOutstandingLoans,
        getProfitReport,
        getDailySummary,
        getOverview,
        getStockSummary,
        getBalanceMismatches
    }
