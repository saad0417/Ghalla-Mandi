import {isValidObjectId} from 'mongoose'
import {JournalEntry} from '../models/journalEntry.model.js'
import {asyncHandler} from '../utils/asyncHandler.js'
import {ApiError} from '../utils/ApiError.js'
import {ApiResponse} from '../utils/ApiResponse.js'


const getAllJournalEntries = asyncHandler(async (req, res) => {

    const {account, customer, from, to} = req.query
    const page = Number(req.query.page ?? 1)
    const limit = Number(req.query.limit ?? 10)
    const filter = {}
    const line = {}

    if (!Number.isSafeInteger(page) || page < 1 || !Number.isInteger(limit) || limit < 1 || limit > 100)
    {
        throw new ApiError(400, "Invalid page or limit!")
    }

    for (const [field, value] of Object.entries({account, customer}))
    {
        if (value === undefined) continue
        if (!isValidObjectId(value)) throw new ApiError(400, "Invalid " + field + " id!")
        line[field] = value
    }

    if (account || customer) filter.lines = {$elemMatch: line}

    for (const date of [from, to])
    {
        if (date === undefined) continue
        if (typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date) || isNaN(Date.parse(date)) || new Date(date).toISOString().slice(0, 10) !== date)
        {
            throw new ApiError(400, "Invalid date! Use YYYY-MM-DD")
        }
    }

    if (from && to && from > to) throw new ApiError(400, "Invalid date range!")

    if (from || to) filter.date = {}
    if (from) filter.date.$gte = new Date(from)
    if (to) filter.date.$lte = new Date(to + "T23:59:59.999Z")

    const entries = await JournalEntry.find(filter)
        .sort({date: -1, _id: -1})
        .skip((page - 1) * limit)
        .limit(limit)

    return res.status(200).json(new ApiResponse(200, entries, "Journal entries fetched successfully!"))
})

const getJournalEntryById = asyncHandler(async (req, res) => {

    const {entryId} = req.params

    if (!isValidObjectId(entryId)) throw new ApiError(400, "Invalid journal entry id!")

    const entry = await JournalEntry.findById(entryId)

    if (!entry) throw new ApiError(404, "Journal entry not found!")

    return res.status(200).json(new ApiResponse(200, entry, "Journal entry fetched successfully!"))
})

export {getAllJournalEntries, getJournalEntryById}
