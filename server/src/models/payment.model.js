import mongoose,{Schema} from 'mongoose';
import {getPrivateLink} from '../utils/cloudinary.js';

const isValidAmount = {
    validator: value => Number.isFinite(value) && value > 0 && Math.round(value * 100) / 100 === value,
    message: "Amount must be greater than zero with at most two decimal places!"
}

const paymentBreakdownSchema = new Schema({
    method: {
        type: String,
        enum: ["CASH", "CHEQUE", "BANK_TRANSFER", "ADJUSTMENT"],
        required: true
    },

    amount: {
        type: Number,
        required: true,
        validate: isValidAmount
    },

    date: {
        type: Date,
        required: true
    },

    bank: {
        type: Schema.Types.ObjectId,
        ref: "Bank",
        default: null
    },

    accountHolderName: {
        type: String,
        trim: true,
        default: null
    },

    chequeNumber: {
        type: String,
        trim: true,
        default: null
    },

    chequeDate: {
        type: Date,
        default: null
    },

    transactionId: {
        type: String,
        trim: true,
        default: null
    },

    image: {
        type: String,
        default: null
    },

    clearanceStatus: {
        type: String,
        enum: ["NOT_APPLICABLE", "PENDING", "CLEARED", "BOUNCED"],
        default: "NOT_APPLICABLE"
    },

    clearedAt: {
        type: Date,
        default: null
    }
},{_id: true});


const paymentAllocationSchema = new Schema({
    targetType: {
        type: String,
        enum: ["INVENTORY_MOVEMENT", "LOAN", "OPENING_BALANCE"],
        required: true
    },

    inventoryMovement: {
        type: Schema.Types.ObjectId,
        ref: "InventoryMovement",
        default: null
    },

    loan: {
        type: Schema.Types.ObjectId,
        ref: "Loan",
        default: null
    },

    amount: {
        type: Number,
        required: true,
        validate: isValidAmount
    }
},
{_id: true});

const paymentSchema = new Schema({
    // Idempotency-Key of the request that made this payment
    requestId: {
        type: String
    },

    voucherNumber: {
        type: String,
        unique: true,
        required: true
    },

    customer: {
        type: Schema.Types.ObjectId,
        ref: "Customer",
        required: true
    },

    direction: {
        type: String,
        enum: ["RECEIVED", "PAID"],
        required: true
    },

    purpose: {
        type: String,
        enum: [
            "RECEIPT_SETTLEMENT",
            "LOAN_DISBURSEMENT",
            "LOAN_REPAYMENT",
            "ON_ACCOUNT",
            "ADVANCE"
        ],
        required: true
    },

    date: {
        type: Date,
        required: true
    },

    totalAmount: {
        type: Number,
        required: true,
        validate: isValidAmount
    },

    breakdowns: {
        type: [paymentBreakdownSchema],
        required: true,
        validate: {
            validator: (breakdowns) => breakdowns.length > 0,
            message: "At least one payment breakdown is required!"
        }
    },

    allocations: {
        type: [paymentAllocationSchema],
        default: []
    },

    unallocatedAmount: {
        type: Number,
        default: 0,
        min: 0
    },

    linkedPayment: {
        type: Schema.Types.ObjectId,
        ref: "Payment",
        default: null
    },

    status: {
        type: String,
        enum: [
            "POSTED",
            "PARTIALLY_CLEARED",
            "CLEARED",
            "BOUNCED",
            "CANCELLED"
        ],
        default: "POSTED"
    },

    cancelledReason: {
        type: String,
        trim: true
    },

    notes: {
        type: String,
        trim: true,
        default: null
    },

    createdBy: {
        type: Schema.Types.ObjectId,
        ref: "User",
        required: true
    },

    updatedBy: {
        type: Schema.Types.ObjectId,
        ref: "User",
        default: null
    }
},
{timestamps: true});

paymentSchema.index({ customer: 1, date: -1 })
paymentSchema.index({ date: -1, _id: -1 })
paymentSchema.index({ "allocations.inventoryMovement": 1 })
paymentSchema.index({ "allocations.loan": 1 })
paymentSchema.index({ "breakdowns.clearanceStatus": 1 })

// The same request can never save two payments
paymentSchema.index(
    { requestId: 1 },
    { unique: true, partialFilterExpression: { requestId: { $type: "string" } } }
)

// Cheque and slip images are private, so a response only gets links that expire
paymentSchema.set("toJSON", {
    transform: (doc, ret) => {
        for(const breakdown of ret.breakdowns || [])
        {
            if(breakdown.image) breakdown.image = getPrivateLink(breakdown.image)
        }

        return ret
    }
})

export const Payment = mongoose.model("Payment", paymentSchema)