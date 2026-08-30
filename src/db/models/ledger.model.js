const mongoose = require("mongoose")

const ledgerSchema = new mongoose.Schema({
    account:{
        type: mongoose.Schema.Types.ObjectId,
        ref: "Account",
        required: [true, "account is required"],
        trim: true,
        immutable:true, // prevent to update account_id 
        index:true 
    },
    type:{
        type: String,
        enum: ["debit","credit"],
        required: [true, "type is required"],
        immutable:true, // prevent to update 
        trim: true
    },
    amount:{
        type: Number,
        required: [true, "amount is required"],
        immutable:true // prevent to update amount
    },
    status:{
        type: String,
        enum: ["pending","success","failed"],
        required: [true, "status is required"],
        trim: true
    },
    transactionId:{
        type: mongoose.Schema.Types.ObjectId,
        ref: "Transaction",
        required: [true, "transactionId is required"],
        trim: true,
        immutable:true,
        index:true
    }

})
// prevent any type of modifiaction in ledger

function preventLedgerModifcation(){
    throw new Error("ledger entries are immutable");
}

ledgerSchema.pre("findOneAndUpdate", preventLedgerModifcation)
ledgerSchema.pre("updateMany", preventLedgerModifcation)
ledgerSchema.pre("updateOne", preventLedgerModifcation)
ledgerSchema.pre("deleteOne", preventLedgerModifcation)
ledgerSchema.pre("replaceOne", preventLedgerModifcation)
ledgerSchema.pre("remove", preventLedgerModifcation)
ledgerSchema.pre("findOneAndReplace", preventLedgerModifcation)
ledgerSchema.pre("deleteMany", preventLedgerModifcation)





const ledgerModel = mongoose.model("Ledger",ledgerSchema)
module.exports = ledgerModel    