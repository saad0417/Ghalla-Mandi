import mongoose,{Schema} from 'mongoose';
import bcrypt from 'bcrypt'


const sessionSchema = new Schema({
    tokenHash:{
        type: String,
        required: true
    },
    renewedAt:{
        type: Date,
        required: true
    }
})

const userSchema = new Schema({

    name:{
        type: String,
        required: [true, "User's name is required!"],
        trim: true,
    },
    email: {
        type: String,
        required: [true, "Email is required!"],
        trim: true,
        unique: true,
        lowercase: true
    },
    password:{
        type: String,
        required: [true, "Password is required!"]
    },
    phone:{
        type: String,
    },
    role:{
        type: String,
        enum: ["SUPER_ADMIN", "MANAGER", "ACCOUNTANT", "DATA_ENTRY"],
        required: true
    },
    permissions:{
        type: [String],
        enum: ["CUSTOMER_VIEW", "CUSTOMER_MANAGE", "PRODUCT_MANAGE", "MOVEMENT_VIEW","MOVEMENT_MANAGE", "MOVEMENT_CANCEL", "PAYMENT_VIEW", "PAYMENT_MANAGE", "LOAN_VIEW", "LOAN_MANAGE", "BANK_MANAGE", "ACCOUNT_VIEW", "ACCOUNT_MANAGE", "JOURNAL_VIEW", "REPORT_VIEW", "USER_MANAGE"],
        default: []
    },
    isActive:{
        type: Boolean,
        default: true
    },
    lastLoginAt:{
        type: Date,
        default: null
    },
    createdBy:{
        type: Schema.Types.ObjectId,
        ref: "User",
        default: null
    },
    customer:{
        type: Schema.Types.ObjectId,
        ref: "Customer",
        default: null
    },
    // One for each logged in device
    sessions:{
        type: [sessionSchema],
        select: false
    },
    // For the link in the "forgot password" email. Only a hash is saved.
    resetTokenHash:{
        type: String,
        select: false
    },
    resetTokenExpiresAt:{
        type: Date,
        select: false
    }
}, { timestamps: true });

// These never leave the server. refreshToken is from users who logged in with the old code.
userSchema.set("toJSON", {
    transform: (doc, ret) => {
        delete ret.password
        delete ret.sessions
        delete ret.resetTokenHash
        delete ret.resetTokenExpiresAt
        delete ret.refreshToken

        return ret
    }
})

// password hashing
userSchema.pre("save", async function() {
    
    if(!this.isModified("password")) return

    this.password = await bcrypt.hash(this.password, 10)
    // A link that was sent before does not work any more
    this.resetTokenHash = undefined
    this.resetTokenExpiresAt = undefined
})

userSchema.methods.isPasswordCorrect = async function(password){
    return await bcrypt.compare(password, this.password)
}

export const User = mongoose.model('User', userSchema);