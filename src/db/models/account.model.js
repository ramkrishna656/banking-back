const mongoose = require("mongoose")
const ledgerModel = require("./ledger.model")

const accountSchema = new mongoose.Schema({
    user: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: [true, "user is required"],
        trim: true,
        index:true
    },
    status: {
        type: String,
        enum: ["active","frozen","suspended"],
        default: "active", 
        trim: true
    },
    
    currency:{
        type: String,
        default: "INR", // only for india
        trim: true
    }


}, {timestamps:true})

accountSchema.index({user:1,status:1}) 

accountSchema.methods.getBalance = async function(session = null){
    const aggregateQuery = ledgerModel.aggregate([
        {
            $match: {
                account: this._id,
                status: "success"
            }
        },
        {
            $group: {
                _id: null,
                totalDebit: {
                    $sum: {
                        $cond: {
                            if: { $eq: ["$type", "debit"] },
                            then: "$amount",
                            else: 0
                        }
                    }
                },
                totalCredit: {
                    $sum: {
                        $cond: {
                            if: { $eq: ["$type", "credit"] },
                            then: "$amount",
                            else: 0
                        }
                    }
                }
            }
        },
        {
            $project: {
                _id: 0,
                balance: {
                    $subtract: ["$totalCredit", "$totalDebit"]
                }
            }
        }
    ]);

    if (session) {
        aggregateQuery.session(session);
    }

    const balanceData = await aggregateQuery;

    if (balanceData.length === 0) {
        return 0;
    }
    return balanceData[0].balance;
}


const accountModel = mongoose.model("Account",accountSchema)
module.exports = accountModel   