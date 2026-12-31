import mongoose, {isValidObjectId} from 'mongoose';
import {JournalEntry} from '../models/journalEntry.model.js';
import {Customer} from '../models/customer.model.js';
import {Product} from '../models/product.model.js'
import {asyncHandler} from '../utils/asyncHandler.js';
import {ApiError} from '../utils/ApiError.js';
import { InventoryMovement } from '../models/inventoryMovement.model.js';
import {ApiResponse} from '../utils/ApiResponse.js';
import generateCode from '../utils/generateCode.js';
import { LedgerEntry } from '../models/LedgerEntry.model.js';
import { prepareMovement, roundMoney } from '../utils/prepareMovement.js';
import { isAmount, parseDate, prepareBreakdowns, sumPaisa, toPaisa } from '../utils/preparePayment.js';
import { recordLedgerEntry } from '../utils/recordLedgerEntry.js';
import { checkCreditLimit, findOutstanding, payWithGrain } from '../utils/recordPayment.js';
import { requireStock } from '../utils/requireStock.js';


const createMovement = asyncHandler(async (req, res) => {

    const movementDetails = await prepareMovement(req.body);

    // Initialize payment settlement
    movementDetails.amountSettled = 0;
    movementDetails.amountRemaining = movementDetails.netAmount;

    movementDetails.paymentStatus = movementDetails.amountRemaining === 0 ? "SETTLED" : "UNPAID";

    // Generate receipt number
    movementDetails.receiptNumber = await generateCode("receipt", "RCP");

    // Movement status
    movementDetails.status = "DRAFT";

    // Audit fields
    movementDetails.createdBy = req.user._id;
    movementDetails.updatedBy = req.user._id;

    const movement = await InventoryMovement.create(movementDetails);

    return res.status(201).json(
        new ApiResponse(
            201,
            movement,
            "Inventory Movement Created Successfully!"
        )
    );
});

const getAllMovements = asyncHandler(async (req, res) => {

    const { status = "ALL", customer, movementType, paymentStatus, receiptNumber, from, to } = req.query;
    const page = Number(req.query.page ?? 1);
    const limit = Number(req.query.limit ?? 10);

    if (!Number.isSafeInteger(page) || page < 1 || !Number.isInteger(limit) || limit < 1 || limit > 100) {
        throw new ApiError(400, "Invalid page or limit!");
    }

    const skip = (page - 1) * limit;

    const filter = {};

    if (status !== "ALL") {
        if (!["DRAFT", "POSTED", "CANCELLED"].includes(status)) {
            throw new ApiError(400, "Invalid Inventory Movement Status!");
        }

        filter.status = status;
    }

    if (customer !== undefined) {
        if (!isValidObjectId(customer)) {
            throw new ApiError(400, "Invalid Customer ID!");
        }

        filter.customer = customer;
    }

    if (movementType !== undefined) {
        if (!["INWARD", "OUTWARD"].includes(movementType)) {
            throw new ApiError(400, "Invalid Movement Type!");
        }

        filter.movementType = movementType;
    }

    // One or more, for example UNPAID,PARTIAL
    if (paymentStatus !== undefined) {
        const statuses = String(paymentStatus).split(",");

        if (statuses.some((value) => !["UNPAID", "PARTIAL", "SETTLED"].includes(value))) {
            throw new ApiError(400, "Invalid Payment Status!");
        }

        filter.paymentStatus = { $in: statuses };
    }

    // 12, 0012 and RCP-0012 are the same receipt
    if (receiptNumber !== undefined) {
        filter.receiptNumber = "RCP-" + String(receiptNumber).replace(/\D/g, "").replace(/^0+/, "").padStart(4, "0");
    }

    for (const date of [from, to]) {
        if (date === undefined) continue;

        if (typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date) || isNaN(Date.parse(date)) || new Date(date).toISOString().slice(0, 10) !== date) {
            throw new ApiError(400, "Invalid date! Use YYYY-MM-DD");
        }
    }

    if (from && to && from > to) {
        throw new ApiError(400, "Invalid date range!");
    }

    // Days start and end on Pakistan time
    if (from || to) filter.date = {};
    if (from) filter.date.$gte = new Date(from + "T00:00:00.000+05:00");
    if (to) filter.date.$lte = new Date(to + "T23:59:59.999+05:00");

    const [totalMovements, allMovements] = await Promise.all([
        InventoryMovement.countDocuments(filter),
        InventoryMovement.find(filter)
            .sort({ createdAt: -1, _id: -1 })
            .skip(skip)
            .limit(limit)
            .populate("customer", "name customerCode")
            .lean()
    ]);

    const totalPages = Math.ceil(totalMovements / limit);

    return res.status(200).json(
        new ApiResponse(
            200,
            {
                movements: allMovements,
                pagination: {
                    currentPage: page,
                    totalPages,
                    totalMovements,
                    limit
                }
            },
            `${status} related Inventory Movements Fetched Successfully!`
        )
    );
});

const getMovementById = asyncHandler(async(req, res) => {
    
    const {movementId} = req.params

    if(!movementId?.trim())
    {
        throw new ApiError(400, "Movement ID is missing!")
    }

    if(!isValidObjectId(movementId))
    {
        throw new ApiError(400, "Invalid Movemnet ID!")
    }

    const inventoryMovement = await InventoryMovement.findById(movementId)
        .populate("customer", "name customerCode");

    if(!inventoryMovement)
    {
        throw new ApiError(404, "No Inventory Movement Found!")
    }

    return res
    .status(200)
    .json(
        new ApiResponse(
            200,
            inventoryMovement,
            "Inventory Movement Fetched Sucessfully!"
        )
    )
})

const updateMovement = asyncHandler(async (req, res) => {

    // For now only draft movement can be updated!
    const { movementId } = req.params;

    if (!isValidObjectId(movementId)) 
    {
        throw new ApiError(400, "Invalid Movement ID!");
    }

    const movement = await InventoryMovement.findById(movementId);

    if (!movement) 
    {
        throw new ApiError(404, "Inventory Movement Not Found!");
    }

    // Only DRAFT movements can be updated
    if (movement.status !== "DRAFT") 
    {
        throw new ApiError(400, "Only DRAFT movements can be updated!");
    }

    // Prevent updating movements with payments
    if (movement.amountSettled !== 0) 
    {
        throw new ApiError(400, "Cannot update a movement with existing payments!");
    }

    // Allowed fields
    const allowedFields = [
        "customer",
        "movementType",
        "date",
        "vehicleNumber",
        "notes",
        "items",
        "commissionType",
        "commissionValue",
        "charges"
    ];

    const updates = req.body;

    // Validate update fields
    if (
        !updates ||
        typeof updates !== "object" ||
        Array.isArray(updates) ||
        Object.keys(updates).length === 0 ||
        Object.keys(updates).some(field => !allowedFields.includes(field))) 
    {
        throw new ApiError(400, "Invalid or missing update fields!");
    }

    // Merge existing data with updated fields
    const updatedData = {
        ...movement.toObject(),
        ...updates
    };

    // Validate and recalculate
    const calculatedData = await prepareMovement(updatedData);

    // Apply validated data
    Object.assign(movement, calculatedData);

    movement.amountRemaining = movement.netAmount;
    movement.paymentStatus = movement.netAmount === 0 ? "SETTLED" : "UNPAID";

    movement.updatedBy = req.user._id;

    // Do not save if someone posted this movement in the meantime
    movement.$where = {status: "DRAFT"};
    await movement.save();

    return res.status(200).json(
        new ApiResponse(
            200,
            movement,
            "Inventory Movement Updated Successfully!"
        )
    );
});

const postMovement = asyncHandler(async(req, res) => {
    const {movementId} = req.params
    
    if(!movementId?.trim())
    {
        throw new ApiError(400, "Movement ID is missing!")
    }
    if(!isValidObjectId(movementId))
    {
        throw new ApiError(400, "Invalid Movemnet ID!")
    }
    
    const inventoryMovement = await mongoose.connection.transaction(async (session) => {
        const inventoryMovement = await InventoryMovement.findById(movementId).session(session);

        if(!inventoryMovement)
        {
            throw new ApiError(404, "No Inventory Movement Found!")
        }

        if(inventoryMovement.status !== "DRAFT")
        {
            throw new ApiError(400, "Only DRAFT movements can be posted!")
        }

        const customer = await Customer.findById(inventoryMovement.customer).session(session)

        if(!customer)
        {
            throw new ApiError(404, "Customer not found!")
        }

        if(!customer.isActive)
        {
            throw new ApiError(400, "Customer is inactive!")
        }

        const {netAmount} = inventoryMovement
        const isOutward = inventoryMovement.movementType === "OUTWARD"

        if(isOutward && roundMoney(customer.currentBalance + netAmount) > customer.creditLimit)
        {
            throw new ApiError(400, "Customer credit limit exceeded!")
        }

        if(isOutward) await requireStock(inventoryMovement.items, session)

        inventoryMovement.status = "POSTED"
        inventoryMovement.updatedBy = req.user._id

        await inventoryMovement.save({session})

        await recordLedgerEntry(customer, {
            date: inventoryMovement.date,
            entryType: isOutward ? "CROP_SALE" : "CROP_PURCHASE",
            narration: "Receipt " + inventoryMovement.receiptNumber,
            debit: isOutward ? netAmount : 0,
            credit: isOutward ? 0 : netAmount,
            sourceType: "INVENTORY_MOVEMENT",
            sourceId: inventoryMovement._id,
            createdBy: req.user._id
        }, session)

        return inventoryMovement
    })

    return res.status(200).json(
        new ApiResponse(
            200,
            inventoryMovement,
            "Inventory Movement Posted Successfully!"
        )
    )
})

const cancelMovement = asyncHandler(async(req, res) => {
    const {movementId} = req.params
    
    if(!movementId?.trim())
    {
        throw new ApiError(400, "Movement ID is missing!")
    }
    if(!isValidObjectId(movementId))
    {
        throw new ApiError(400, "Invalid Movemnet ID!")
    }
    
    const inventoryMovement = await mongoose.connection.transaction(async (session) => {
        const inventoryMovement = await InventoryMovement.findById(movementId).session(session)

        if(!inventoryMovement) throw new ApiError(404, "No Inventory Movement Found!")

        const {status, amountSettled, amountRemaining, netAmount, paymentStatus} = inventoryMovement

        if(!["DRAFT", "POSTED"].includes(status))
        {
            throw new ApiError(400, "Only DRAFT or POSTED movements can be cancelled!")
        }

        const unpaid = paymentStatus === "UNPAID" || (netAmount === 0 && paymentStatus === "SETTLED")

        if(!unpaid || amountSettled !== 0 || amountRemaining !== netAmount)
        {
            throw new ApiError(400, "Reverse the payments before cancelling this movement!")
        }

        // The crop of a purchase may already be sold
        if(status === "POSTED" && inventoryMovement.movementType === "INWARD")
        {
            await requireStock(inventoryMovement.items, session)
        }

        const entries = await JournalEntry.find({
            sourceType: "INVENTORY_MOVEMENT",
            sourceId: movementId
        }).limit(2).session(session)

        if(entries.length > 1 || (status === "DRAFT" && entries.length))
        {
            throw new ApiError(409, "Review the linked journal entries before cancellation!")
        }

        inventoryMovement.status = "CANCELLED"
        inventoryMovement.cancelledReason = req.body?.cancelledReason || "No reason provided"
        inventoryMovement.updatedBy = req.user._id
        await inventoryMovement.save({session})

        if(status === "POSTED")
        {
            const customer = await Customer.findById(inventoryMovement.customer).session(session)

            if(!customer) throw new ApiError(404, "Customer not found!")

            const original = await LedgerEntry.findOne({
                sourceType: "INVENTORY_MOVEMENT",
                sourceId: inventoryMovement._id,
                reversalOf: null
            }).session(session)

            if(original)
            {
                original.isReversed = true
                await original.save({session})

                await recordLedgerEntry(customer, {
                    date: new Date(),
                    entryType: original.entryType,
                    narration: "Cancelled receipt " + inventoryMovement.receiptNumber,
                    debit: original.credit,
                    credit: original.debit,
                    sourceType: "INVENTORY_MOVEMENT",
                    sourceId: inventoryMovement._id,
                    reversalOf: original._id,
                    createdBy: req.user._id
                }, session)
            }
            else
            {
                // Posted before the ledger existed, so there is no row to reverse
                customer.currentBalance = roundMoney(
                    customer.currentBalance + (inventoryMovement.movementType === "OUTWARD" ? -netAmount : netAmount)
                )
                await customer.save({session})
            }
        }

        const [entry] = entries

        if(entry)
        {
            const reversal = {sourceType: "REVERSAL", sourceId: entry._id}

            if(await JournalEntry.exists(reversal).session(session))
            {
                throw new ApiError(409, "Journal entry already reversed!")
            }

            await JournalEntry.create([{
                ...reversal,
                lines: entry.lines.map(({account, customer, debit, credit}) => ({
                    account, customer, debit: credit, credit: debit
                })),
                narration: "Cancelled movement " + inventoryMovement.receiptNumber,
                createdBy: req.user._id
            }], {session})
        }

        return inventoryMovement
    })

    return res.status(200).json(
        new ApiResponse(
            200,
            inventoryMovement,
            "Inventory Movement Cancelled Successfully!"
        )
    )
})

const deleteDraftMovement = asyncHandler(async(req, res) => {
    const {movementId} = req.params

    if(!movementId?.trim())
    {
        throw new ApiError(400, "Movement ID is missing!")
    }
    if(!isValidObjectId(movementId))
    {
        throw new ApiError(400, "Invalid Movemnet ID!")
    }

    const inventoryMovement = await InventoryMovement.findById(movementId);

    if(!inventoryMovement)
    {
        throw new ApiError(404, "No Inventory Movement Found!")
    }

    if(inventoryMovement.status !== "DRAFT")
    {
        throw new ApiError(400, "Only DRAFT movements can be deleted!")
    }

    // The status is checked again, so a movement posted in the meantime is never deleted
    const {deletedCount} = await InventoryMovement.deleteOne({_id: movementId, status: "DRAFT"})

    if(deletedCount === 0) throw new ApiError(409, "This movement was changed by someone else! Reload and try again.")

    return res.status(200).json(
        new ApiResponse(
            200,
            null,
            "Inventory Movement Deleted Successfully!"
        ))
})

// The grain on this receipt, and its customer
const findBoughtGrain = async (movementId, session = null) => {

    if(!isValidObjectId(movementId)) throw new ApiError(400, "Invalid Movement ID!")

    const movement = await InventoryMovement.findById(movementId).session(session)

    if(!movement) throw new ApiError(404, "Inventory Movement Not Found!")
    if(movement.movementType !== "INWARD") throw new ApiError(400, "Only grain that was bought can pay for something!")

    const customer = await Customer.findById(movement.customer).session(session)

    if(!customer) throw new ApiError(404, "Customer not found!")

    return {movement, customer}
}

// What the customer has to pay us, which can be taken from this grain
const getOutstanding = asyncHandler(async (req, res) => {

    const {customer} = await findBoughtGrain(req.params.movementId)

    return res.status(200).json(
        new ApiResponse(
            200,
            await findOutstanding(customer),
            "Outstanding Amount Fetched Successfully!"
        )
    )
})

// The grain pays what the customer has to pay us, and any breakdowns are money paid to him now for the rest of it
const settleFromGrain = asyncHandler(async (req, res) => {

    const {movementId} = req.params
    const {amount, breakdowns = [], date: paymentDate} = req.body || {}

    if(!isAmount(amount))
    {
        throw new ApiError(400, "Amount must be greater than zero with at most two decimal places!")
    }

    const date = paymentDate === undefined ? new Date() : parseDate(paymentDate, "payment date")
    const paidNow = Array.isArray(breakdowns) && breakdowns.length === 0 ? [] : await prepareBreakdowns(breakdowns, date)

    const payments = await mongoose.connection.transaction(async (session) => {

        const {movement, customer} = await findBoughtGrain(movementId, session)
        const {total, owed} = await findOutstanding(customer, session)

        if(toPaisa(amount) > toPaisa(total)) throw new ApiError(400, `This customer has only ${total} remaining!`)

        checkCreditLimit(customer, sumPaisa(paidNow) / 100)

        // Loans, sales and the balance are different kinds of payments
        const groups = {LOAN: [], INVENTORY_MOVEMENT: [], BALANCE: []}
        let left = toPaisa(amount)

        for(const {type, _id, amount: open} of owed)
        {
            const part = Math.min(left, toPaisa(open))
            left -= part
            if(part > 0) groups[type].push({targetType: type, [type === "LOAN" ? "loan" : "inventoryMovement"]: _id, amount: part / 100})
        }

        const saved = []

        for(const [type, parts] of Object.entries(groups))
        {
            if(!parts.length) continue

            const part = sumPaisa(parts) / 100
            const isFirst = saved.length === 0

            saved.push(await payWithGrain(customer, {
                inventoryMovement: movement._id,
                amount: part,
                breakdowns: isFirst ? paidNow : [],
                date,
                requestId: isFirst ? req.requestId : undefined,
                notes: "Taken from this grain for what the customer had to pay",
                received: {
                    purpose: {LOAN: "LOAN_REPAYMENT", INVENTORY_MOVEMENT: "RECEIPT_SETTLEMENT", BALANCE: "ON_ACCOUNT"}[type],
                    allocations: type === "BALANCE" ? [] : parts,
                    unallocatedAmount: type === "BALANCE" ? part : 0,
                    notes: "Paid with grain, receipt " + movement.receiptNumber
                }
            }, req.user._id, session))
        }

        return saved
    })

    return res.status(201).json(
        new ApiResponse(
            201,
            {payments},
            "Paid With Grain Successfully!"
        )
    )
})


export {createMovement,
        getAllMovements,
        getMovementById,
        updateMovement,
        postMovement,
        cancelMovement,
        deleteDraftMovement,
        getOutstanding,
        settleFromGrain
    }