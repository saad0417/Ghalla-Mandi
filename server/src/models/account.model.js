import mongoose, {Schema} from 'mongoose'

const accountSchema = new Schema({
    accountCode:{
        type: String,
        required: true,
        trim: true,
        uppercase: true,
        unique: true
    },
    name:{
        type: String,
        required: true,
        trim: true
    },
    accountType:{
        type: String,
        enum: ["ASSET", "LIABILITY", "EQUITY", "INCOME", "EXPENSE"],
        required: true
    },
    bank:{
        type: Schema.Types.ObjectId,
        ref: "Bank"
    },
    isActive:{
        type: Boolean,
        default: true
    },
    createdBy:{
        type: Schema.Types.ObjectId,
        ref: "User",
        required: true
    }
}, {timestamps: true})

export const Account = mongoose.model("Account", accountSchema)
