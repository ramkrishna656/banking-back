const mongoose = require("mongoose")

const blacklistSchema = new mongoose.Schema({
    token:{
        type: String,
        required:true,
        unique:true,
        trim:true   
    },
    reason:{
        type:String,
        default: "logout",
        trim:true
    },
    user:{
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        trim: true
    }
}, {timestamps:true} )

blacklistSchema.index({createdAt:1}, {expireAfterSeconds: 60*60*24*3})
const tokenBlacklistModel = mongoose.model("tokenBlacklist",blacklistSchema)
module.exports = tokenBlacklistModel 