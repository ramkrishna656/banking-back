const userModel = require("../db/models/user.model");
const tokenBlacklistModel = require("../db/models/blacklist.model");
const jwt = require("jsonwebtoken");
const emailservice = require("../services/email.service");
/*
-user register controller
-post /api/auth/register
*/
async function userRegisterController(req,res){
    const {email,password,name} = req.body
    if(!name || !email || !password){
        return res.status(400).json({message:"All fields are required"}) // input data validation
    }
    try {
        const isUserExits = await userModel.findOne({email})  // check user exist in db
        if(isUserExits){
            return res.status(400).json({message:"User already exists",status:"fail"})
        }
        const user = await userModel.create({name,email,password}) 
        const jwtSecret = process.env.JWT_SECRET || process.env.JWT_SERECT;
        const token = jwt.sign({user:user._id}, jwtSecret, {expiresIn:"10d"});
        // create jwt token 
        const options = {
            httpOnly: true,
            secure: process.env.NODE_ENV === "production",
            sameSite: "lax",
            maxAge: 1000 * 60 * 60 * 24 * 10
        }
        res.cookie("token",token,options)
        
        // Send registration email asynchronously or safely
        try {
            await emailservice.sendRegistration(user.email, user.name);
        } catch (emailErr) {
            console.error("Error sending registration email:", emailErr);
        }

        return res.status(201).json({message:"User registered successfully",
            user:{
                _id: user._id,
                name:user.name,
                email:user.email
            },
            status:"success",
            token
        })
    } catch (error) {
        if (error.code === 11000) {
            return res.status(400).json({ message: "User already exists", status: "fail" });
        }
        return res.status(500).json({ message: error.message, status: "fail" });  // server error
    }
}

async function userLoginController(req,res){
    try {
        const {email,password} = req.body;
        if(!email || !password){
            return res.status(400).json({message:"All fields are required"})
        } 
        const user = await userModel.findOne({email}).select("+password")
        if(!user){
            return res.status(401).json({message:"Invalid credentials",status:"fail"})
        }
        const isPasswordValid = await user.comparePassword(password)
        if(!isPasswordValid){
            return res.status(401).json({message:"Invalid credentials"})
        }
        const jwtSecret = process.env.JWT_SECRET || process.env.JWT_SERECT;
        const token = jwt.sign ({user:user._id}, jwtSecret, {expiresIn:"10d"});
        const options = {
            httpOnly: true,
            secure: process.env.NODE_ENV === "production",
            sameSite: "lax",
            maxAge: 1000 * 60 * 60 * 24 * 10
        }
        res.cookie("token",token,options)
        return res.status(200).json({message:"User logged in successfully",user,token})
    } catch (error) {
        return res.status(500).json({message:error.message})
    }
}   

async function userLogoutController(req,res){
    try {
        const token = req.cookies.token || req.headers.authorization?.split(" ")[1] || req.headers.cookie?.split("=")[1];
        if(!token){
            return res.status(401).json({message:"No token found"})
        }
        const jwtSecret = process.env.JWT_SECRET || process.env.JWT_SERECT;
        const decodedToken = jwt.verify(token,jwtSecret)
        const user = await userModel.findById(decodedToken.user)
        if(!user){
            return res.status(401).json({message:"Invalid token"})
        }
        const tokenBlacklist = new tokenBlacklistModel({
            token,
            user:user._id
        })
        await tokenBlacklist.save()
        res.clearCookie("token")
        return res.status(200).json({message:"User logged out successfully",status:"success"})
    } catch (error) {
        return res.status(500).json({message:error.message})
    }
}

module.exports = {userRegisterController,userLoginController,userLogoutController}   
