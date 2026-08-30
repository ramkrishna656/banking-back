const jwt = require("jsonwebtoken")
const userModel = require("../db/models/user.model")
const tokenBlacklistModel = require("../db/models/blacklist.model")

async function authMiddleware(req,res,next){
    try {
        const token = req.cookies.token || req.headers.authorization?.split(" ")[1];
        if(!token){
            return res.status(401).json({message:"Unauthorized"})
        }
        const blacklistedToken = await tokenBlacklistModel.findOne({token});
        if(blacklistedToken){
            return res.status(401).json({message:"Unauthorized"})
        }
        const decodedToken = jwt.verify(token,process.env.JWT_SECRET);
        const user = await userModel.findById(decodedToken.user);
        if(!user){
            return res.status(401).json({message:"Unauthorized"})
        }
        req.user = user;
        next();
    } catch (error) {
        return res.status(500).json({message:"Invalid token"})    
    }
}

async function authsystemUserMiddleware(req,res,next){
    const token = req.cookies.token || req.headers.authorization?.split(" ")[1];
    if(!token){
        return res.status(401).json({message:"Unauthorized"})
    }
    try {
        const blacklistedToken = await tokenBlacklistModel.findOne({token});
        if(blacklistedToken){
            return res.status(401).json({message:"Unauthorized"})
        }
        const decoded = jwt.verify(token,process.env.JWT_SECRET);
        const user = await userModel.findById(decoded.user).select("+systemUser");
        if(!user.systemUser){
            return res.status(403).json({message:"Forbidden"})
        }
        req.user = user;
        return next();
    } catch (error) {
        return res.status(500).json({message:"Invalid token"})    
    }
}

module.exports = {authMiddleware,authsystemUserMiddleware};

