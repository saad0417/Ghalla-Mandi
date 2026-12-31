import mongoose, {Schema} from 'mongoose'

const movementItemSchema = new Schema({
    product:{
        type: Schema.Types.ObjectId,
        ref: "Product",
        required: true
    },
    productName:{
        type: String,
        required: [true, "Product name is required!"]
    },
    unitOfMeasurement:{
        type: String,
        enum: ["MAUND", "KG", "BAG_40KG", "BAG_50KG", "BAG_100KG", "QUINTAL", "TON", "PIECE"],
        required: true
    },
    quantity:{
        type: Number,
        required: true
    },
    ratePerUnit:{
        type:Number,
        required: true
    },
    lineTotal:{ // Total price of an individual movement item
        type: Number,
        required: true
    },
    qualityNote:{
        type: String
    }
}, { _id: false })

const movementChargeSchema = new Schema({
    chargeType:{
        type: String,
        enum: ["LABOUR", "BARDANA", "TOLAI", "MARKET_FEE", "TRANSPORT", "OTHER"],
        required: true
    },
    label:{
        type: String
    },
    quantity:{ // For bags: how many, and the price of one
        type: Number
    },
    ratePerUnit:{
        type: Number
    },
    amount:{
        type: Number,
        required: true
    },
    borneBy:{
        type: String,
        enum: ["CUSTOMER", "AARTI"]
    }
}, {_id: false})

const inventoryMovementSchema = new Schema({
    receiptNumber:{
        type: String,
        unique: true,
        required: true
    },
    customer:{
        type: Schema.Types.ObjectId,
        ref: "Customer",
        required: true
    },
    movementType:{
        type: String,
        enum: ["INWARD", "OUTWARD"],
        required: true
    },
    date:{
        type: Date,
        default: Date.now
    },
    vehicleNumber:{
        type: String,
        trim: true
    },
    notes:{
        type: String,
        trim: true
    },
    items:{
        type: [movementItemSchema],
        required: true,
        validate: {
            validator: (items) => items.length > 0,
            message: "At least one movement item is required!"
        }
    },
    itemsSubtotal:{
        type: Number,
        required: true,
        min: 0
    },
    commissionType:{
        type: String,
        enum: [
            "PERCENTAGE",
            "FIXED_PER_UNIT",
            "FIXED_PER_RECEIPT"
        ],
        required: true
    },
    commissionValue:{
        type: Number,
        required: true,
        min: 0
    },
    commissionAmount:{
        type: Number,
        default: 0,
        min: 0
    },
    charges:{
        type: [movementChargeSchema],
        default: []
    },
    chargesTotal:{
        type: Number,
        default: 0,
        min: 0
    },
    netAmount:{
        type: Number,
        required: true,
        min: 0
    },
    direction:{
        type: String,
        enum: ["PAYABLE", "RECEIVABLE"],
        required: true
    },
    amountSettled:{
        type: Number,
        default: 0,
        min: 0
    },
    amountRemaining:{
        type: Number,
        required: true,
        min: 0
    },
    paymentStatus:{
        type: String,
        enum: ["UNPAID", "PARTIAL", "SETTLED"],
        default: "UNPAID"
    },
    status:{
        type: String,
        enum: ["DRAFT", "POSTED", "CANCELLED"],
        default: "DRAFT"
    },
    cancelledReason:{
        type: String,
        trim: true
    },
    createdBy:{
        type: Schema.Types.ObjectId,
        ref: "User",
        required: true
    },
    updatedBy:{
        type: Schema.Types.ObjectId,
        ref: "User"
    }
}, { timestamps: true })

inventoryMovementSchema.index({ customer: 1, date: -1 })
inventoryMovementSchema.index({ status: 1, paymentStatus: 1, date: 1 })
inventoryMovementSchema.index({ date: 1 })
inventoryMovementSchema.index({ "items.product": 1 })
inventoryMovementSchema.index({ createdAt: -1, _id: -1 })
inventoryMovementSchema.index({ status: 1, date: 1 })


export const InventoryMovement = mongoose.model("InventoryMovement", inventoryMovementSchema)
