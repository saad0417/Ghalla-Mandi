import mongoose, {isValidObjectId} from 'mongoose';
import {JournalEntry} from '../models/journalEntry.model.js';
import {Customer} from '../models/customer.model.js';
import {Product} from '../models/product.model.js'
import {asyncHandler} from '../utils/asyncHandler.js';
import {ApiError} from '../utils/ApiError.js';
import { InventoryMovement } from '../models/inventoryMovement.model.js';
import {ApiResponse} from '../utils/ApiResponse.js';
import generateCode from '../utils/generateCode.js';
import { prepareMovement } from '../utils/prepareMovement.js';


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

    const { status = "ALL" } = req.query;
    const page = Number(req.query.page) || 1;
    const limit = Number(req.query.limit) || 10;

    const skip = (page - 1) * limit;

    const filter = {};

    if (status !== "ALL") {
        if (!["DRAFT", "POSTED", "CANCELLED"].includes(status)) {
            throw new ApiError(400, "Invalid Inventory Movement Status!");
        }

        filter.status = status;
    }

    const totalMovements = await InventoryMovement.countDocuments(filter);
    const totalPages = Math.ceil(totalMovements / limit);

    const allMovements = await InventoryMovement.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit);

    if (allMovements.length === 0) 
    {
        throw new ApiError(404, "No Inventory Movements Found!");
    }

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

    const inventoryMovement = await InventoryMovement.findById(movementId);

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

        if(inventoryMovement.movementType === "OUTWARD" && inventoryMovement.items.some(item => item.quantity > item.product.stock))
        {
            throw new ApiError(400, "Insufficient stock for one or more items!")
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

        if(inventoryMovement.movementType === "OUTWARD")
        {
            customer.currentBalance += inventoryMovement.netAmount

            if(customer.currentBalance > customer.creditLimit)
            {
                throw new ApiError(400, "Customer credit limit exceeded!")
            }
        }
        else
        {
            customer.currentBalance -= inventoryMovement.netAmount
        }

        inventoryMovement.status = "POSTED"
        inventoryMovement.updatedBy = req.user._id

        await inventoryMovement.save({session})

        await customer.save({session})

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

            customer.currentBalance += inventoryMovement.movementType === "OUTWARD" ? -netAmount : netAmount
            await customer.save({session})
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

    await InventoryMovement.findByIdAndDelete(movementId)

    return res.status(200).json(
        new ApiResponse(
            200,
            null,
            "Inventory Movement Deleted Successfully!"
        ))
})


export {createMovement,
        getAllMovements,
        getMovementById,
        updateMovement,
        postMovement,
        cancelMovement,
        deleteDraftMovement
    }