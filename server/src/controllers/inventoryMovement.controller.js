import mongoose, {isValidObjectId} from 'mongoose';
import {Customer} from '../models/customer.model.js';
import {Product} from '../models/product.model.js'
import {asyncHandler} from '../utils/asyncHandler.js';
import {ApiError} from '../utils/ApiError.js';
import { InventoryMovement } from '../models/inventoryMovement.model.js';
import {ApiResponse} from '../utils/ApiResponse.js';
import generateCode from '../utils/generateCode.js';


const createMovement = asyncHandler(async(req, res) => {

    const {customer, movementType, vehicleNumber, notes, items, commissionType, commissionValue, charges = []} = req.body

    const movementDetails = {
        items: [],
        charges: []
    }

    const roundMoney = (amount) => {
        return Math.round((amount + Number.EPSILON) * 100) / 100
    }

    // Validate customer
    if(!customer || !isValidObjectId(customer))
    {
        throw new ApiError(400, "Invalid or Missing Customer Id!")
    }

    const existingCustomer = await Customer.findById(customer)

    if(!existingCustomer || !existingCustomer.isActive)
    {
        throw new ApiError(400, "Customer does not exist or is inactive!")
    }

    movementDetails.customer = customer

    // Validate movement type
    if(!["INWARD", "OUTWARD"].includes(movementType))
    {
        throw new ApiError(400, "Invalid Movement Type!")
    }

    movementDetails.movementType = movementType

    // Optional fields
    if(vehicleNumber !== undefined)
    {
        if(typeof vehicleNumber !== "string")
        {
            throw new ApiError(400, "Invalid Vehicle Number!")
        }

        movementDetails.vehicleNumber = vehicleNumber.trim()
    }

    if(notes !== undefined)
    {
        if(typeof notes !== "string")
        {
            throw new ApiError(400, "Invalid Notes!")
        }

        movementDetails.notes = notes.trim()
    }

    // Validate items
    if(!Array.isArray(items) || items.length === 0)
    {
        throw new ApiError(400, "At least one movement item is required!")
    }

    let itemsSubtotal = 0
    let totalQuantity = 0

    for(const item of items)
    {
        // This condition ensures that every element inside the items array is a valid object.
        if(!item || typeof item !== "object" || Array.isArray(item))
        {
            throw new ApiError(400, "Invalid Movement Item!")
        }

        if(!item.product || !isValidObjectId(item.product))
        {
            throw new ApiError(400, "Invalid or Missing Product Id!")
        }

        const existingProduct = await Product.findById(item.product)

        if(!existingProduct || !existingProduct.isActive)
        {
            throw new ApiError(400, "Product does not exist or is inactive!")
        }

        if(typeof existingProduct.productName !== "string" || !existingProduct.productName.trim())
        {
            throw new ApiError(500, "Invalid Stored Product Name!")
        }

        if(!["MAUND", "KG", "BAG_40KG", "BAG_50KG", "BAG_100KG", "QUINTAL", "TON", "PIECE"].includes(existingProduct.unitOfMeasurement))
        {
            throw new ApiError(500, "Invalid Stored Unit of Measurement!")
        }

        if(!Number.isFinite(item.quantity) || item.quantity <= 0)
        {
            throw new ApiError(400, "Item Quantity must be greater than zero!")
        }

        if(!Number.isFinite(item.ratePerUnit) || item.ratePerUnit <= 0)
        {
            throw new ApiError(400, "Rate Per Unit must be greater than zero!")
        }

        if(item.qualityNote !== undefined && typeof item.qualityNote !== "string")
        {
            throw new ApiError(400, "Invalid Quality Note!")
        }

        const lineTotal = roundMoney(item.quantity * item.ratePerUnit)

        if(!Number.isFinite(lineTotal) || lineTotal <= 0)
        {
            throw new ApiError(400, "Invalid Line Total!")
        }

        itemsSubtotal = roundMoney(itemsSubtotal + lineTotal)
        totalQuantity += item.quantity

        movementDetails.items.push({
            product: existingProduct._id,
            productName: existingProduct.productName,
            unitOfMeasurement: existingProduct.unitOfMeasurement,
            quantity: item.quantity,
            ratePerUnit: item.ratePerUnit,
            lineTotal,
            qualityNote: item.qualityNote?.trim()
        })
    }

    movementDetails.itemsSubtotal = itemsSubtotal

    // Validate commission
    if(!["PERCENTAGE", "FIXED_PER_UNIT", "FIXED_PER_RECEIPT"].includes(commissionType))
    {
        throw new ApiError(400, "Invalid Commission Type!")
    }

    if(!Number.isFinite(commissionValue) || commissionValue < 0)
    {
        throw new ApiError(400, "Invalid Commission Value!")
    }

    if(commissionType === "PERCENTAGE" && commissionValue > 100)
    {
        throw new ApiError(400, "Commission percentage cannot exceed 100!")
    }

    // Prevent commission calculation across different units
    if(commissionType === "FIXED_PER_UNIT")
    {
        const units = new Set(
            movementDetails.items.map(item => item.unitOfMeasurement)
        )

        if(units.size > 1)
        {
            throw new ApiError(400, "Fixed per unit commission requires the same unit of measurement!")
        }
    }

    // Calculate commission
    let commissionAmount = 0

    switch(commissionType)
    {
        case "PERCENTAGE":
            commissionAmount = itemsSubtotal * commissionValue / 100
            break

        case "FIXED_PER_UNIT":
            commissionAmount = totalQuantity * commissionValue
            break

        case "FIXED_PER_RECEIPT":
            commissionAmount = commissionValue
            break
    }

    commissionAmount = roundMoney(commissionAmount)

    if(!Number.isFinite(commissionAmount))
    {
        throw new ApiError(400, "Invalid Commission Amount!")
    }

    movementDetails.commissionType = commissionType
    movementDetails.commissionValue = commissionValue
    movementDetails.commissionAmount = commissionAmount

    // Validate charges
    if(!Array.isArray(charges))
    {
        throw new ApiError(400, "Charges must be an array!")
    }

    let chargesTotal = 0

    for(const charge of charges)
    {
        if(!charge || typeof charge !== "object" || Array.isArray(charge))
        {
            throw new ApiError(400, "Invalid Charge!")
        }

        if(!["LABOUR", "BARDANA", "TOLAI", "MARKET_FEE", "TRANSPORT", "OTHER"].includes(charge.chargeType))
        {
            throw new ApiError(400, "Invalid Charge Type!")
        }

        if(!Number.isFinite(charge.amount) || charge.amount <= 0)
        {
            throw new ApiError(400, "Charge Amount must be greater than zero!")
        }

        if(!["CUSTOMER", "AARTI"].includes(charge.borneBy))
        {
            throw new ApiError(400, "Invalid borneBy!")
        }

        if(charge.label !== undefined && typeof charge.label !== "string")
        {
            throw new ApiError(400, "Invalid Charge Label!")
        }

        const chargeAmount = roundMoney(charge.amount)

        if(chargeAmount <= 0)
        {
            throw new ApiError(400, "Invalid Charge Amount!")
        }

        movementDetails.charges.push({
            chargeType: charge.chargeType,
            label: charge.label?.trim(),
            amount: chargeAmount,
            borneBy: charge.borneBy
        })

        if(charge.borneBy === "CUSTOMER")
        {
            chargesTotal = roundMoney(chargesTotal + chargeAmount)
        }
    }

    movementDetails.chargesTotal = chargesTotal

    // Calculate net amount and direction
    let netAmount = 0
    let direction = ""

    if(movementType === "INWARD")
    {
        netAmount = itemsSubtotal - commissionAmount - chargesTotal
        direction = "PAYABLE"
    }
    else
    {
        netAmount = itemsSubtotal + commissionAmount + chargesTotal
        direction = "RECEIVABLE"
    }

    netAmount = roundMoney(netAmount)

    if(!Number.isFinite(netAmount) || netAmount < 0)
    {
        throw new ApiError(400, "Invalid Net Amount!")
    }

    movementDetails.netAmount = netAmount
    movementDetails.direction = direction

    // Initialize payment settlement
    movementDetails.amountSettled = 0
    movementDetails.amountRemaining = netAmount

    if(movementDetails.amountRemaining === 0)
    {
        movementDetails.paymentStatus = "SETTLED"
    }
    else if(movementDetails.amountSettled === 0)
    {
        movementDetails.paymentStatus = "UNPAID"
    }
    else
    {
        movementDetails.paymentStatus = "PARTIAL"
    }

    // Generate receipt number
    movementDetails.receiptNumber = await generateCode("receipt", "RCP")

    // Initialize movement status
    movementDetails.status = "DRAFT"

    // Audit fields
    movementDetails.createdBy = req.user._id
    movementDetails.updatedBy = req.user._id

    // Create inventory movement
    const createInventoryMovement = await InventoryMovement.create(movementDetails)

    if(!createInventoryMovement)
    {
        throw new ApiError(500, "Internal Server Error while creating Inventory Movement!")
    }

    return res
    .status(201)
    .json(
        new ApiResponse(
            201,
            createInventoryMovement,
            "Inventory Movement Created Successfully!"
        )
    )
})

const getAllMovement = asyncHandler(async(req, res) => {
    
})
const getMovementById = asyncHandler(async(req, res) => {
    
})
const updateMovement = asyncHandler(async(req, res) => {
    
})
const postMovement = asyncHandler(async(req, res) => {
    
})
const cancelMovement = asyncHandler(async(req, res) => {
    
})
const deleteDraftMovemen = asyncHandler(async(req, res) => {
    
})
const calculateMovement = asyncHandler(async(req, res) => {
    
})


export {createMovement,
        getAllMovement,
        getMovementById,
        updateMovement,
        postMovement,
        cancelMovement,
        deleteDraftMovemen,
        calculateMovement
    }