import mongoose, {Schema} from 'mongoose'

// One line of the log: who did what, and when. Names are copied, so the line stays readable after the record is deleted.
const activitySchema = new Schema({
    user:{
        type: Schema.Types.ObjectId,
        ref: "User",
        required: true
    },
    userName:{
        type: String,
        required: true
    },
    // The last part of the address that was called, for example "create-payment"
    action:{
        type: String,
        required: true
    },
    // The receipt, customer, grain or person it was done to
    record:{
        type: Schema.Types.ObjectId
    },
    recordName:{
        type: String
    },
    customerName:{
        type: String
    },
    amount:{
        type: Number
    }
}, {timestamps: {createdAt: true, updatedAt: false}})

activitySchema.index({createdAt: -1, _id: -1})
activitySchema.index({user: 1, createdAt: -1, _id: -1})

export const Activity = mongoose.model("Activity", activitySchema)
