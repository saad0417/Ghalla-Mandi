import mongoose,{Schema} from 'mongoose';

const isValidAmount = {
    validator: value => Number.isFinite(value) && Math.round(value * 100) / 100 === value,
    message: "Amount must be finite with at most two decimal places!"
}

const ledgerEntrySchema = new mongoose.Schema({

    customer: {
        type: Schema.Types.ObjectId,
        ref: "Customer",
        required: true
    },

    date: {
        type: Date,
        required: true
    },

    entryType: {
        type: String,
        enum: [
            "OPENING_BALANCE",
            "CROP_PURCHASE",
            "CROP_SALE",
            "COMMISSION",
            "CHARGE",
            "LOAN_DISBURSED",
            "LOAN_INTEREST",
            "LOAN_REPAYMENT",
            "PAYMENT_RECEIVED",
            "PAYMENT_MADE",
            "CHEQUE_BOUNCE",
            "ADJUSTMENT"
        ],
        required: true
    },

    narration: {
        type: String,
        trim: true
    },

    debit: {
        type: Number,
        default: 0,
        min: 0,
        validate: isValidAmount
    },

    credit: {
        type: Number,
        default: 0,
        min: 0,
        validate: isValidAmount
    },

    sourceType: {
        type: String,
        enum: ["INVENTORY_MOVEMENT", "PAYMENT", "LOAN", "MANUAL"],
        required: true
    },

    sourceId: {
        type: Schema.Types.ObjectId,
        default: null
    },

    isReversed: {
        type: Boolean,
        default: false
    },

    reversalOf: {
        type: Schema.Types.ObjectId,
        ref: "LedgerEntry",
        default: null
    },

    createdBy: {
        type: Schema.Types.ObjectId,
        ref: "User",
        required: true
    }
},

{timestamps: true});

// Each row is either a debit or a credit, never both and never empty
ledgerEntrySchema.pre("validate", function() {
    if((this.debit > 0) === (this.credit > 0))
    {
        this.invalidate("debit", "Ledger entry needs either a debit or a credit!")
    }
})

ledgerEntrySchema.index({ customer: 1, date: 1 })
ledgerEntrySchema.index({ sourceType: 1, sourceId: 1 })

// An entry can be reversed only once
ledgerEntrySchema.index(
    { reversalOf: 1 },
    { unique: true, partialFilterExpression: { reversalOf: { $type: "objectId" } } }
)


export const LedgerEntry = mongoose.model("LedgerEntry", ledgerEntrySchema)