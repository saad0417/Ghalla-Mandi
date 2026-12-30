import mongoose, {isValidObjectId} from 'mongoose';
import {Customer} from '../models/customer.model.js';
import {asyncHandler} from '../utils/asyncHandler.js';
import {ApiError} from '../utils/ApiError.js';
import {ApiResponse} from '../utils/ApiResponse.js';
import { LedgerEntry } from '../models/LedgerEntry.model.js';

const getCustomerLedger = asyncHandler(async(req, res) => {
    
    const {customerId} = req.params
    const {to, from} = req.query

    if(!customerId?.trim())
    {
        throw new ApiError(400, "customer Id is missing!")
    }
    if(!isValidObjectId(customerId))
    {
        throw new ApiError(400, "Invalid Customer Id!")
    }

    for (const date of [from, to])
    {
        if (date === undefined) continue
        if (typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date) || isNaN(Date.parse(date)) || new Date(date).toISOString().slice(0, 10) !== date)
        {
            throw new ApiError(400, "Invalid date! Use YYYY-MM-DD")
        }
    }

    if(from && to && from > to)
    {
        throw new ApiError(400, "Invalid date range!")
    }

    const customer = await Customer.findById(customerId);

    if(!customer)
    {
        throw new ApiError(404, "Customer not found!")
    }

    // Days start and end on Pakistan time
    const startDate = from && new Date(from + "T00:00:00.000+05:00")
    const endDate = to && new Date(to + "T23:59:59.999+05:00")

    // Calculate in whole paisa to avoid decimal rounding errors
    const toPaisa = (amount) => Math.round(amount * 100)

    let balance = toPaisa(customer.openingBalance)

    // Everything before "from" becomes part of the opening balance
    if(startDate)
    {
        const [previous] = await LedgerEntry.aggregate([
            {$match: {customer: customer._id, date: {$lt: startDate}}},
            {$group: {_id: null, debit: {$sum: "$debit"}, credit: {$sum: "$credit"}}}
        ])

        if(previous) balance += toPaisa(previous.debit) - toPaisa(previous.credit)
    }

    const filter = {customer: customer._id}

    // this is creating a date filter for mongoDB
    if(startDate || endDate) filter.date = {}
    if(startDate) filter.date.$gte = startDate
    if(endDate) filter.date.$lte = endDate

    // Reversed entries are included, their reversal entry cancels them out
    const ledgerEntries = await LedgerEntry.find(filter)
        .sort({date: 1, _id: 1})
        .select("date entryType narration debit credit sourceType sourceId isReversed reversalOf")
        .lean()

    const openingBalance = balance
    let totalDebit = 0
    let totalCredit = 0

    // Positive balance means the customer owes the Aarti
    const entries = ledgerEntries.map((entry) => {
        const debit = toPaisa(entry.debit)
        const credit = toPaisa(entry.credit)

        totalDebit += debit
        totalCredit += credit
        balance += debit - credit

        return {...entry, runningBalance: balance / 100}
    })

    return res.status(200).json(
        new ApiResponse(
            200,
            {
                customer: {
                    _id: customer._id,
                    customerCode: customer.customerCode,
                    name: customer.name
                },
                summary: {
                    openingBalance: openingBalance / 100,
                    totalDebit: totalDebit / 100,
                    totalCredit: totalCredit / 100,
                    closingBalance: balance / 100
                },
                entries
            },
            "Customer Ledger Fetched Successfully!"
        )
    )
})

export {getCustomerLedger}