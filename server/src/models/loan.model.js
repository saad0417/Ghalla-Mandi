import mongoose, {Schema} from 'mongoose';

const isValidAmount = {
    validator: value => Number.isFinite(value) && Math.round(value * 100) / 100 === value,
    message: "Amount must be finite with at most two decimal places!"
}

const loanSchema = new Schema({
    loanNumber: {
        type: String,
        unique: true,
        required: true
    },

    customer: {
        type: Schema.Types.ObjectId,
        ref: "Customer",
        required: true
    },

    loanDate: {
        type: Date,
        required: true
    },

    principalAmount: {
        type: Number,
        required: true,
        min: 0.01,
        validate: isValidAmount
    },

    // Fixed when the loan is given. 0 is a loan without interest.
    interestAmount: {
        type: Number,
        default: 0,
        min: 0,
        validate: isValidAmount
    },

    repaidAmount: {
        type: Number,
        default: 0,
        min: 0,
        validate: isValidAmount
    },

    remainingAmount: {
        type: Number,
        required: true,
        min: 0,
        validate: isValidAmount
    },

    expectedSettlementProduct: {
        type: Schema.Types.ObjectId,
        ref: "Product",
        default: null
    },

    dueDate: {
        type: Date,
        default: null
    },

    status: {
        type: String,
        enum: ["ACTIVE", "PARTIALLY_REPAID", "CLOSED", "WRITTEN_OFF", "CANCELLED"],
        default: "ACTIVE"
    },

    disbursementPayment: {
        type: Schema.Types.ObjectId,
        ref: "Payment",
        default: null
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

loanSchema.index({ customer: 1, status: 1 })
loanSchema.index({ loanDate: -1, _id: -1 })

export const Loan = mongoose.model("Loan", loanSchema)
