import {isValidObjectId} from 'mongoose'
import {Account} from '../models/account.model.js'
import {JournalEntry} from '../models/journalEntry.model.js'
import {Bank} from '../models/bank.model.js'
import {asyncHandler} from '../utils/asyncHandler.js'
import {ApiError} from '../utils/ApiError.js'
import {ApiResponse} from '../utils/ApiResponse.js'
import generateCode from '../utils/generateCode.js'


const createAccount = asyncHandler(async (req, res) => {

    const {name, accountType, bank} = req.body || {}

    if (typeof name !== "string" || !name.trim())
    {
        throw new ApiError(400, "Name is required!")
    }

    if (!Account.schema.path("accountType").enumValues.includes(accountType))
    {
        throw new ApiError(400, "Invalid account type!")
    }

    if (Object.keys(req.body).some(field => !["accountCode", "name", "accountType", "bank"].includes(field)))
    {
        throw new ApiError(400, "Invalid account fields!")
    }

    if (bank !== undefined && (!isValidObjectId(bank) || !await Bank.exists({_id: bank, isActive: true})))
    {
        throw new ApiError(400, "Invalid or inactive bank!")
    }

    try
    {
        const accountCode = await generateCode("account", "ACC")
        const account = await Account.create({
            accountCode,
            name, 
            accountType, 
            bank, 
            createdBy: req.user._id
        })

        return res
        .status(201)
        .json(
            new ApiResponse(
                201, 
                account, 
                "Account created successfully!"
            ))
    }
    catch (error)
    {
        if (error.code === 11000) throw new ApiError(409, "Account code already exists!")
        throw error
    }
})

const getAllAccounts = asyncHandler(async (req, res) => {

    const accounts = await Account.find().sort({createdAt: -1})

    return res.status(200).json(new ApiResponse(200, accounts, "Accounts fetched successfully!"))
})

const getAccountById = asyncHandler(async (req, res) => {

    const {accountId} = req.params

    if (!isValidObjectId(accountId)) throw new ApiError(400, "Invalid account id!")

    const account = await Account.findById(accountId).lean()

    if (!account) throw new ApiError(404, "Account not found!")

    const entries = JournalEntry.find({"lines.account": accountId}).select("lines").lean()
    let paisa = 0n

    for await (const entry of entries)
    {
        for (const line of entry.lines)
        {
            if (!line.account.equals(account._id)) continue

            paisa += BigInt(Math.round(line.debit * 100)) - BigInt(Math.round(line.credit * 100))
        }
    }

    const debitNormal = ["ASSET", "EXPENSE"].includes(account.accountType)
    const balance = Number(debitNormal ? paisa : -paisa)

    if (!Number.isSafeInteger(balance)) throw new ApiError(500, "Balance exceeds safe range!")

    account.balance = balance / 100

    return res.status(200).json(new ApiResponse(200, account, "Account fetched successfully!"))
})

const updateAccount = asyncHandler(async (req, res) => {

    const {accountId} = req.params
    const {name, isActive} = req.body || {}

    if (!isValidObjectId(accountId)) throw new ApiError(400, "Invalid account id!")

    if ((name === undefined && isActive === undefined) || Object.keys(req.body).some(field => !["name", "isActive"].includes(field)))
    {
        throw new ApiError(400, "Only name and isActive can be updated!")
    }

    if (name !== undefined && (typeof name !== "string" || !name.trim()))
    {
        throw new ApiError(400, "Invalid account name!")
    }

    if (isActive !== undefined && typeof isActive !== "boolean")
    {
        throw new ApiError(400, "Invalid account status!")
    }

    const account = await Account.findByIdAndUpdate(accountId, {name, isActive}, {new: true, runValidators: true})

    if (!account) throw new ApiError(404, "Account not found!")

    return res.status(200).json(new ApiResponse(200, account, "Account updated successfully!"))
})

const addOpeningBalance = asyncHandler(async (req, res) => {

    const {accountId} = req.params
    const {equityAccountId, amount, date} = req.body || {}

    if (!isValidObjectId(accountId) || !isValidObjectId(equityAccountId) || accountId.toLowerCase() === equityAccountId.toLowerCase())
    {
        throw new ApiError(400, "Two different valid account ids are required!")
    }

    if (Object.keys(req.body).some(field => !["equityAccountId", "amount", "date"].includes(field)))
    {
        throw new ApiError(400, "Invalid opening balance fields!")
    }

    const paisa = Number.isFinite(amount) ? Math.round(amount * 100) : NaN

    if (!Number.isSafeInteger(paisa) || paisa <= 0 || paisa / 100 !== amount)
    {
        throw new ApiError(400, "Enter a positive amount with at most two decimal places!")
    }

    if (date !== undefined)
    {
        if (typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date) || isNaN(Date.parse(date)) || new Date(date).toISOString().slice(0, 10) !== date)
        {
            throw new ApiError(400, "Invalid date! Use YYYY-MM-DD")
        }
    }

    const account = await Account.findById(accountId)
    const equity = await Account.findById(equityAccountId)

    if (!account || !equity) throw new ApiError(404, "Account not found!")

    if (!account.isActive || !equity.isActive || account.accountType !== "ASSET" || equity.accountType !== "EQUITY")
    {
        throw new ApiError(400, "An active asset and an active equity account are required!")
    }

    if (await JournalEntry.exists({"lines.account": accountId}))
    {
        throw new ApiError(409, "Opening balance must be the first entry for this account!")
    }

    try
    {
        const entry = await JournalEntry.create({
            date,
            sourceType: "OPENING_BALANCE",
            sourceId: accountId,
            narration: "Opening balance",
            lines: [
                {account: accountId, debit: amount},
                {account: equityAccountId, credit: amount}
            ],
            createdBy: req.user._id
        })

        return res.status(201).json(new ApiResponse(201, entry, "Opening balance added successfully!"))
    }
    catch (error)
    {
        if (error.code === 11000) throw new ApiError(409, "Opening balance already exists!")
        throw error
    }
})

export {createAccount, addOpeningBalance, getAllAccounts, getAccountById, updateAccount}
