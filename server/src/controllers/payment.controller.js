import mongoose, {isValidObjectId} from 'mongoose';
import {Payment} from '../models/payment.model.js';
import {Customer} from '../models/customer.model.js';
import {LedgerEntry} from '../models/LedgerEntry.model.js';
import {asyncHandler} from '../utils/asyncHandler.js';
import {ApiError} from '../utils/ApiError.js';
import {ApiResponse} from '../utils/ApiResponse.js';
import {deleteAll, deleteImageByUrl, uploadAll} from '../utils/cloudinary.js';
import {prepareAllocations, preparePayment, sumPaisa, toPaisa} from '../utils/preparePayment.js';
import {recordLedgerEntry} from '../utils/recordLedgerEntry.js';
import {applyAllocation, checkCreditLimit, recordPayment, undoAllocation, undoDisbursement} from '../utils/recordPayment.js';


// Paisa still valid in this payment, bounced cheques are not counted
const validPaisa = (payment) =>
    payment.breakdowns
        .filter(({clearanceStatus}) => clearanceStatus !== "BOUNCED")
        .reduce((total, {amount}) => total + toPaisa(amount), 0)

const findPaymentAndCustomer = async (paymentId, session) => {

    const payment = await Payment.findById(paymentId).session(session)

    if(!payment) throw new ApiError(404, "Payment not found!")

    const customer = await Customer.findById(payment.customer).session(session)

    if(!customer) throw new ApiError(404, "Customer not found!")

    return {payment, customer}
}

const reversePayment = async (payment, customer, reason, userId, session) => {

    if(["CANCELLED", "BOUNCED"].includes(payment.status))
    {
        throw new ApiError(400, `A ${payment.status} payment cannot be cancelled!`)
    }

    // Bounced cheques were already reversed, so reverse only the rest
    const amount = validPaisa(payment) / 100

    if(payment.purpose === "LOAN_DISBURSEMENT") await undoDisbursement(payment, customer, amount, userId, session)

    for(const allocation of payment.allocations)
    {
        await undoAllocation(allocation, allocation.amount, userId, session)
    }

    const original = await LedgerEntry.findOne({
        sourceType: "PAYMENT",
        sourceId: payment._id,
        entryType: {$ne: "CHEQUE_BOUNCE"},
        reversalOf: null
    }).session(session)

    if(!original) throw new ApiError(409, "Ledger entry of this payment is missing!")

    original.isReversed = true
    await original.save({session})

    await recordLedgerEntry(customer, {
        date: new Date(),
        entryType: original.entryType,
        narration: "Cancelled payment " + payment.voucherNumber,
        debit: original.credit > 0 ? amount : 0,
        credit: original.debit > 0 ? amount : 0,
        sourceType: "PAYMENT",
        sourceId: payment._id,
        reversalOf: original._id,
        createdBy: userId
    }, session)

    payment.status = "CANCELLED"
    payment.cancelledReason = reason
    payment.updatedBy = userId

    await payment.save({session})
}

const createPayment = asyncHandler(async (req, res) => {

    const paymentDetails = await preparePayment(req.body)

    const payment = await mongoose.connection.transaction(async (session) => {

        const customer = await Customer.findById(paymentDetails.customer).session(session)

        if(!customer) throw new ApiError(404, "Customer not found!")

        if(paymentDetails.direction === "PAID") checkCreditLimit(customer, paymentDetails.totalAmount)

        return recordPayment(customer, {...paymentDetails, requestId: req.requestId}, req.user._id, session)
    })

    return res.status(201).json(
        new ApiResponse(
            201,
            payment,
            "Payment Created Successfully!"
        )
    )
})

const getAllPayments = asyncHandler(async (req, res) => {

    const {customer, direction, status, chequeStatus, receipt, loan, from, to} = req.query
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

    // Payments that settled this receipt or repaid this loan
    for(const [field, value] of Object.entries({"allocations.inventoryMovement": receipt, "allocations.loan": loan}))
    {
        if(value === undefined) continue
        if(!isValidObjectId(value)) throw new ApiError(400, "Invalid receipt or loan ID!")
        filter[field] = value
    }

    // Payments with a cheque that is still waiting, has cleared or has bounced
    if(chequeStatus !== undefined)
    {
        if(!["PENDING", "CLEARED", "BOUNCED"].includes(chequeStatus)) throw new ApiError(400, "Invalid cheque status!")
        filter["breakdowns.clearanceStatus"] = chequeStatus
        filter.status = {$ne: "CANCELLED"}
    }

    for(const [field, value] of Object.entries({direction, status}))
    {
        if(value === undefined) continue
        if(!Payment.schema.path(field).enumValues.includes(value)) throw new ApiError(400, `Invalid payment ${field}!`)
        filter[field] = value
    }

    for(const date of [from, to])
    {
        if(date === undefined) continue
        if(typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date) || isNaN(Date.parse(date)) || new Date(date).toISOString().slice(0, 10) !== date)
        {
            throw new ApiError(400, "Invalid date! Use YYYY-MM-DD")
        }
    }

    if(from && to && from > to) throw new ApiError(400, "Invalid date range!")

    // Days start and end on Pakistan time
    if(from || to) filter.date = {}
    if(from) filter.date.$gte = new Date(from + "T00:00:00.000+05:00")
    if(to) filter.date.$lte = new Date(to + "T23:59:59.999+05:00")

    const [totalPayments, payments] = await Promise.all([
        Payment.countDocuments(filter),
        Payment.find(filter)
            .sort({date: -1, _id: -1})
            .skip((page - 1) * limit)
            .limit(limit)
            .select("-breakdowns.image") // private, only the page of one payment gets a link to it
            .populate("customer", "name customerCode")
            .lean()
    ])

    return res.status(200).json(
        new ApiResponse(
            200,
            {
                payments,
                pagination: {
                    currentPage: page,
                    totalPages: Math.ceil(totalPayments / limit),
                    totalPayments,
                    limit
                }
            },
            "Payments Fetched Successfully!"
        )
    )
})

const getPaymentById = asyncHandler(async (req, res) => {

    const {paymentId} = req.params

    if(!isValidObjectId(paymentId)) throw new ApiError(400, "Invalid Payment ID!")

    const payment = await Payment.findById(paymentId)
        .populate("customer", "name customerCode")
        .populate("breakdowns.bank", "bankName branchName")
        .populate("allocations.inventoryMovement", "receiptNumber date netAmount")
        .populate("allocations.loan", "loanNumber loanDate principalAmount")

    if(!payment) throw new ApiError(404, "Payment not found!")

    return res.status(200).json(
        new ApiResponse(
            200,
            payment,
            "Payment Fetched Successfully!"
        )
    )
})

// Uses the unallocated money of an old payment (an advance) to settle receipts.
// The ledger and balance do not change, they were updated when the money moved.
const allocatePayment = asyncHandler(async (req, res) => {

    const {paymentId} = req.params

    if(!isValidObjectId(paymentId)) throw new ApiError(400, "Invalid Payment ID!")

    const allocations = prepareAllocations(req.body?.allocations, "INVENTORY_MOVEMENT")

    if(allocations.length === 0) throw new ApiError(400, "At least one allocation is required!")

    const payment = await mongoose.connection.transaction(async (session) => {

        const {payment, customer} = await findPaymentAndCustomer(paymentId, session)

        if(["CANCELLED", "BOUNCED"].includes(payment.status))
        {
            throw new ApiError(400, `A ${payment.status} payment cannot be allocated!`)
        }

        const unallocated = toPaisa(payment.unallocatedAmount) - sumPaisa(allocations)

        if(unallocated < 0)
        {
            throw new ApiError(400, `This payment has only ${payment.unallocatedAmount} unallocated!`)
        }

        for(const allocation of allocations)
        {
            await applyAllocation(allocation, customer, payment.direction, req.user._id, session)

            const existing = payment.allocations.find(({inventoryMovement}) => inventoryMovement?.equals(allocation.inventoryMovement))

            if(existing) existing.amount = sumPaisa([existing, allocation]) / 100
            else payment.allocations.push(allocation)
        }

        payment.unallocatedAmount = unallocated / 100
        payment.updatedBy = req.user._id

        return payment.save({session})
    })

    return res.status(200).json(
        new ApiResponse(
            200,
            payment,
            "Payment Allocated Successfully!"
        )
    )
})

const cancelPayment = asyncHandler(async (req, res) => {

    const {paymentId} = req.params
    const cancelledReason = req.body?.cancelledReason

    if(!isValidObjectId(paymentId)) throw new ApiError(400, "Invalid Payment ID!")

    if(cancelledReason !== undefined && typeof cancelledReason !== "string")
    {
        throw new ApiError(400, "Invalid cancelled reason!")
    }

    const payment = await mongoose.connection.transaction(async (session) => {

        const {payment, customer} = await findPaymentAndCustomer(paymentId, session)

        const reason = cancelledReason?.trim() || "No reason provided"

        await reversePayment(payment, customer, reason, req.user._id, session)

        // A loan settled from crop is two payments, so both are cancelled together
        if(payment.linkedPayment)
        {
            const linked = await Payment.findById(payment.linkedPayment).session(session)

            if(!linked) throw new ApiError(404, "Linked payment not found!")

            await reversePayment(linked, customer, reason, req.user._id, session)
        }

        return payment
    })

    return res.status(200).json(
        new ApiResponse(
            200,
            payment,
            "Payment Cancelled Successfully!"
        )
    )
})

const updateChequeStatus = asyncHandler(async (req, res) => {

    const {paymentId, breakdownId} = req.params
    const {status} = req.body || {}

    if(!isValidObjectId(paymentId)) throw new ApiError(400, "Invalid Payment ID!")
    if(!isValidObjectId(breakdownId)) throw new ApiError(400, "Invalid Breakdown ID!")

    if(!["CLEARED", "BOUNCED"].includes(status))
    {
        throw new ApiError(400, "Cheque status must be CLEARED or BOUNCED!")
    }

    const payment = await mongoose.connection.transaction(async (session) => {

        const {payment, customer} = await findPaymentAndCustomer(paymentId, session)

        if(payment.status === "CANCELLED") throw new ApiError(400, "This payment is cancelled!")

        const cheque = payment.breakdowns.id(breakdownId)

        if(!cheque || cheque.method !== "CHEQUE") throw new ApiError(404, "Cheque not found in this payment!")

        if(cheque.clearanceStatus !== "PENDING")
        {
            throw new ApiError(400, `This cheque is already ${cheque.clearanceStatus}!`)
        }

        cheque.clearanceStatus = status

        if(status === "CLEARED") cheque.clearedAt = new Date()

        if(status === "BOUNCED")
        {
            if(payment.purpose === "LOAN_DISBURSEMENT") await undoDisbursement(payment, customer, cheque.amount, req.user._id, session)

            // Take the lost money from the unallocated part first, then from the last allocations
            let lost = toPaisa(cheque.amount)
            const fromUnallocated = Math.min(lost, toPaisa(payment.unallocatedAmount))

            payment.unallocatedAmount = (toPaisa(payment.unallocatedAmount) - fromUnallocated) / 100
            lost -= fromUnallocated

            for(const allocation of [...payment.allocations].reverse())
            {
                if(lost === 0) break

                const taken = Math.min(lost, toPaisa(allocation.amount))
                await undoAllocation(allocation, taken / 100, req.user._id, session)

                lost -= taken

                if(taken === toPaisa(allocation.amount)) payment.allocations.pull(allocation._id)
                else allocation.amount = (toPaisa(allocation.amount) - taken) / 100
            }

            const isReceived = payment.direction === "RECEIVED"

            await recordLedgerEntry(customer, {
                date: new Date(),
                entryType: "CHEQUE_BOUNCE",
                narration: `Cheque ${cheque.chequeNumber} bounced, payment ${payment.voucherNumber}`,
                debit: isReceived ? cheque.amount : 0,
                credit: isReceived ? 0 : cheque.amount,
                sourceType: "PAYMENT",
                sourceId: payment._id,
                createdBy: req.user._id
            }, session)
        }

        const cheques = payment.breakdowns.filter(({method}) => method === "CHEQUE")
        const cleared = cheques.filter(({clearanceStatus}) => clearanceStatus === "CLEARED").length

        if(validPaisa(payment) === 0) payment.status = "BOUNCED"
        else if(cleared === 0) payment.status = "POSTED"
        else payment.status = cleared === cheques.length ? "CLEARED" : "PARTIALLY_CLEARED"

        payment.updatedBy = req.user._id

        return payment.save({session})
    })

    return res.status(200).json(
        new ApiResponse(
            200,
            payment,
            "Cheque Status Updated Successfully!"
        )
    )
})

// Photo of a cheque or bank transfer slip
const updateBreakdownImage = asyncHandler(async (req, res) => {

    const {paymentId, breakdownId} = req.params

    if(!isValidObjectId(paymentId)) throw new ApiError(400, "Invalid Payment ID!")
    if(!isValidObjectId(breakdownId)) throw new ApiError(400, "Invalid Breakdown ID!")

    const localPath = req.files?.image?.[0]?.path

    if(!localPath) throw new ApiError(400, "Image is missing!")

    const payment = await Payment.findById(paymentId)

    if(!payment) throw new ApiError(404, "Payment not found!")

    const breakdown = payment.breakdowns.id(breakdownId)

    if(!breakdown || !["CHEQUE", "BANK_TRANSFER"].includes(breakdown.method))
    {
        throw new ApiError(404, "Cheque or bank transfer not found in this payment!")
    }

    const oldImageUrl = breakdown.image
    const [newImage] = await uploadAll([{path: localPath, folder: "payment images"}])

    breakdown.image = newImage.secure_url
    payment.updatedBy = req.user._id

    try
    {
        await payment.save()
    }
    catch (error)
    {
        await deleteAll([newImage])
        throw error
    }

    await deleteImageByUrl(oldImageUrl)

    return res.status(200).json(
        new ApiResponse(
            200,
            payment,
            "Payment Image Updated Successfully!"
        )
    )
})


export {createPayment,
        getAllPayments,
        getPaymentById,
        allocatePayment,
        cancelPayment,
        updateChequeStatus,
        updateBreakdownImage
    }
