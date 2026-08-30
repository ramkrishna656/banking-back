const mongoose = require("mongoose")

const transactionSchema = new mongoose.Schema({
    fromAccount:{
        type: mongoose.Schema.Types.ObjectId,
        ref: "Account",
        required: [true, "from account is required"],
        trim: true,
        index:true // query optimization
    },
    toAccount:{
        type: mongoose.Schema.Types.ObjectId,
        ref: "Account",
        required: [true, "to account is required"],
        trim: true,
        index:true // query optimization
    },
    amount:{
        type: Number,
        required: [true, "amount is required"],
        trim: true
    },
    type:{
        type: String,
        enum: ["deposit","withdrawal","transfer"],
        required: [true, "type is required"],
        trim: true
    },
    status:{
        type: String,
        enum: {values:["pending","success","failed","reserved","processing"],
            message:"enum validation failed for status {VALUE}"
        },
        default: "pending",
        required: [true, "status is required"],
        trim: true,
        index:true
    },
    idempotencyKey:{ // that key is used to prevent duplicate transactions , when you sent same request again then it will not process
        type: String,
        required: [true, "idempotency key is required"],
        unique: true,
        trim: true,
        index:true // query optimization
    }, 
    

}, {timestamps:true})    

const transactionModel = mongoose.model("Transaction",transactionSchema)
module.exports = transactionModel   
 