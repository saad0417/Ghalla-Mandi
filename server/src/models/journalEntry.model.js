import mongoose, {Schema} from 'mongoose'

const amount = {
    type: Number,
    required: true,
    default: 0,
    min: 0,
    validate: {
        validator: value => Number.isFinite(value) && Math.round(value * 100) / 100 === value,
        message: "Amount must be finite with at most two decimal places!"
    }
}

const journalLineSchema = new Schema({
    account:{
        type: Schema.Types.ObjectId,
        ref: "Account",
        required: true
    },
    customer:{
        type: Schema.Types.ObjectId,
        ref: "Customer"
    },
    debit: amount,
    credit: amount
}, {_id: false})

const isBalanced = (lines) => {
    if (lines.length < 2) return false

    // Compare whole paisa to avoid decimal rounding errors
    let debit = 0
    let credit = 0

    for (const line of lines) {
        if (!line || (line.debit > 0) === (line.credit > 0)) return false

        debit += Math.round(line.debit * 100)
        credit += Math.round(line.credit * 100)
    }

    return Number.isSafeInteger(debit) && debit === credit
}

const journalEntrySchema = new Schema({
    date:{
        type: Date,
        default: Date.now,
        required: true
    },
    sourceType:{
        type: String,
        enum: ["OPENING_BALANCE", "INVENTORY_MOVEMENT", "PAYMENT", "REVERSAL"],
        required: true
    },
    sourceId:{ // For a reversal, use the original journal entry id
        type: Schema.Types.ObjectId,
        required: true
    },
    narration:{
        type: String,
        trim: true
    },
    lines:{
        type: [journalLineSchema],
        required: true,
        validate: {
            validator: isBalanced,
            message: "Each line needs a debit or a credit, and both totals must match!"
        }
    },
    createdBy:{
        type: Schema.Types.ObjectId,
        ref: "User",
        required: true
    }
}, {timestamps: true})

journalEntrySchema.index({sourceType: 1, sourceId: 1}, {unique: true})
journalEntrySchema.index({"lines.account": 1, date: 1})
journalEntrySchema.index({"lines.customer": 1, date: 1})

export const JournalEntry = mongoose.model("JournalEntry", journalEntrySchema)
