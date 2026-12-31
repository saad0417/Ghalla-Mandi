import mongoose, {isValidObjectId} from 'mongoose';
import {Loan} from '../models/loan.model.js';
import {Customer} from '../models/customer.model.js';
import {Product} from '../models/product.model.js';
import {asyncHandler} from '../utils/asyncHandler.js';
import {ApiError} from '../utils/ApiError.js';
import {ApiResponse} from '../utils/ApiResponse.js';
import generateCode from '../utils/generateCode.js';
import {isAmount, isId, parseDate, prepareBreakdowns, sumPaisa, toPaisa} from '../utils/preparePayment.js';
import {recordLedgerEntry} from '../utils/recordLedgerEntry.js';
import {checkCreditLimit, recordPayment} from '../utils/recordPayment.js';


const createLoan = asyncHandler(async (req, res) => {

    const {customer: customerId, loanDate, principalAmount, interestAmount = 0, breakdowns, expectedSettlementProduct, dueDate, notes} = req.body || {}

    if(!isId(customerId)) throw new ApiError(400, "Invalid or missing customer ID!")

    if(!isAmount(principalAmount))
    {
        throw new ApiError(400, "Principal amount must be greater than zero with at most two decimal places!")
    }

    if(interestAmount !== 0 && !isAmount(interestAmount))
    {
        throw new ApiError(400, "Interest must be 0 or more with at most two decimal places!")
    }

    if(notes !== undefined && typeof notes !== "string") throw new ApiError(400, "Invalid notes!")

    const date = loanDate === undefined ? new Date() : parseDate(loanDate, "loan date")
    const due = dueDate === undefined ? null : parseDate(dueDate, "due date")

    if(due && due < date) throw new ApiError(400, "Due date cannot be before the loan date!")

    if(expectedSettlementProduct !== undefined && (!isId(expectedSettlementProduct) || !await Product.exists({_id: expectedSettlementProduct, isActive: true})))
    {
        throw new ApiError(400, "Invalid or inactive product!")
    }

    const preparedBreakdowns = await prepareBreakdowns(breakdowns, date)

    if(sumPaisa(preparedBreakdowns) !== toPaisa(principalAmount))
    {
        throw new ApiError(400, "Breakdowns must add up to the principal amount!")
    }

    const loan = await mongoose.connection.transaction(async (session) => {

        const customer = await Customer.findById(customerId).session(session)

        if(!customer) throw new ApiError(404, "Customer not found!")
        if(!customer.isActive) throw new ApiError(400, "Customer is inactive!")

        const totalAmount = (toPaisa(principalAmount) + toPaisa(interestAmount)) / 100

        checkCreditLimit(customer, totalAmount)

        const loanNumber = await generateCode("loan", "LOAN", session)

        const payment = await recordPayment(customer, {
            customer: customer._id,
            direction: "PAID",
            purpose: "LOAN_DISBURSEMENT",
            date,
            totalAmount: principalAmount,
            breakdowns: preparedBreakdowns,
            allocations: [],
            notes: "Loan " + loanNumber,
            requestId: req.requestId
        }, req.user._id, session)

        const [loan] = await Loan.create([{
            loanNumber,
            customer: customer._id,
            loanDate: date,
            principalAmount,
            repaidAmount: 0,
            interestAmount,
            remainingAmount: totalAmount,
            expectedSettlementProduct,
            dueDate: due,
            disbursementPayment: payment._id,
            notes,
            createdBy: req.user._id,
            updatedBy: req.user._id
        }], {session})

        if(interestAmount > 0)
        {
            await recordLedgerEntry(customer, {
                date,
                entryType: "LOAN_INTEREST",
                narration: "Interest on loan " + loanNumber,
                debit: interestAmount,
                sourceType: "LOAN",
                sourceId: loan._id,
                createdBy: req.user._id
            }, session)
        }

        return loan
    })

    return res.status(201).json(
        new ApiResponse(
            201,
            loan,
            "Loan Created Successfully!"
        )
    )
})

const getAllLoans = asyncHandler(async (req, res) => {

    const {customer, status} = req.query
    const page = Number(req.query.page ?? 1)
    const limit = Number(req.query.limit ?? 10)
    const filter = {}

    if(!Number.isSafeInteger(page) || page < 1 || !Number.isInteger(limit) || limit < 1 || limit > 100)
    {
        throw new ApiError(400, "Invalid page or limit!")
    }

    if(customer !== undefined)
    {
        if(!isValidObjectId(customer)) throw new ApiError(400, "Invalid Customer ID!")
        filter.customer = customer
    }

    // One or more, for example ACTIVE,PARTIALLY_REPAID
    if(status !== undefined)
    {
        const statuses = String(status).split(",")
        const allowed = Loan.schema.path("status").enumValues

        if(statuses.some((value) => !allowed.includes(value))) throw new ApiError(400, "Invalid loan status!")
        filter.status = {$in: statuses}
    }

    const [totalLoans, loans] = await Promise.all([
        Loan.countDocuments(filter),
        Loan.find(filter)
            .sort({loanDate: -1, _id: -1})
            .skip((page - 1) * limit)
            .limit(limit)
            .populate("customer", "name customerCode")
            .lean()
    ])

    return res.status(200).json(
        new ApiResponse(
            200,
            {
                loans,
                pagination: {
                    currentPage: page,
                    totalPages: Math.ceil(totalLoans / limit),
                    totalLoans,
                    limit
                }
            },
            "Loans Fetched Successfully!"
        )
    )
})

const getLoanById = asyncHandler(async (req, res) => {

    const {loanId} = req.params

    if(!isValidObjectId(loanId)) throw new ApiError(400, "Invalid Loan ID!")

    const loan = await Loan.findById(loanId)
        .populate("customer", "name customerCode")
        .populate("expectedSettlementProduct", "productName unitOfMeasurement")
        .populate("disbursementPayment", "voucherNumber date totalAmount status")

    if(!loan) throw new ApiError(404, "Loan not found!")

    return res.status(200).json(
        new ApiResponse(
            200,
            loan,
            "Loan Fetched Successfully!"
        )
    )
})

// The customer's crop pays his loan, and any breakdowns are the rest of the money paid to him now
const settleLoanFromCrop = asyncHandler(async (req, res) => {

    const {loanId} = req.params
    const {inventoryMovement, loanAmount, breakdowns = [], date: paymentDate} = req.body || {}

    if(!isValidObjectId(loanId)) throw new ApiError(400, "Invalid Loan ID!")
    if(!isId(inventoryMovement)) throw new ApiError(400, "Invalid or missing inventory movement ID!")

    if(!isAmount(loanAmount))
    {
        throw new ApiError(400, "Loan amount must be greater than zero with at most two decimal places!")
    }

    const date = paymentDate === undefined ? new Date() : parseDate(paymentDate, "payment date")
    const paidNow = Array.isArray(breakdowns) && breakdowns.length === 0 ? [] : await prepareBreakdowns(breakdowns, date)

    const adjustment = {method: "ADJUSTMENT", amount: loanAmount, date}
    const paidAmount = sumPaisa(paidNow) / 100
    const cropAmount = sumPaisa([...paidNow, adjustment]) / 100

    const result = await mongoose.connection.transaction(async (session) => {

        const loan = await Loan.findById(loanId).session(session)

        if(!loan) throw new ApiError(404, "Loan not found!")

        const customer = await Customer.findById(loan.customer).session(session)

        if(!customer) throw new ApiError(404, "Customer not found!")

        checkCreditLimit(customer, paidAmount)

        // Settles the receipt
        const cropPayment = await recordPayment(customer, {
            customer: customer._id,
            direction: "PAID",
            purpose: "RECEIPT_SETTLEMENT",
            date,
            totalAmount: cropAmount,
            breakdowns: [...paidNow, adjustment],
            allocations: [{targetType: "INVENTORY_MOVEMENT", inventoryMovement, amount: cropAmount}],
            notes: "Crop settled against loan " + loan.loanNumber,
            requestId: req.requestId
        }, req.user._id, session)

        // Repays the loan
        const loanPayment = await recordPayment(customer, {
            customer: customer._id,
            direction: "RECEIVED",
            purpose: "LOAN_REPAYMENT",
            date,
            totalAmount: loanAmount,
            breakdowns: [adjustment],
            allocations: [{targetType: "LOAN", loan: loan._id, amount: loanAmount}],
            linkedPayment: cropPayment._id,
            notes: `Loan ${loan.loanNumber} repaid from crop`
        }, req.user._id, session)

        cropPayment.linkedPayment = loanPayment._id
        await cropPayment.save({session})

        return {
            loan: await Loan.findById(loanId).session(session),
            cropPayment,
            loanPayment
        }
    })

    return res.status(201).json(
        new ApiResponse(
            201,
            result,
            "Loan Settled From Crop Successfully!"
        )
    )
})


export {createLoan,
        getAllLoans,
        getLoanById,
        settleLoanFromCrop
    }
