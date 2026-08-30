const accountModel = require("../db/models/account.model");

async function createAccount(req, res) {
    try {
        const user = req.user;

        let account = await accountModel.findOne({ user: user._id });
        if (!account) {
            account = await accountModel.create({
                user: user._id
            });
        }

        return res.status(201).json({
            message: "Account processed successfully",
            account
        });
    } catch (error) {
        return res.status(500).json({ message: error.message });
    }
}

async function getAccount(req, res) {
    try {
        let accounts = await accountModel.find({ user: req.user._id });

        if (!accounts || accounts.length === 0) {
            const newAccount = await accountModel.create({
                user: req.user._id,
                status: "active",
                currency: "INR"
            });
            accounts = [newAccount];
        }

        return res.status(200).json({
            message: "Accounts fetched successfully",
            data: accounts
        });
    } catch (error) {
        return res.status(500).json({ message: error.message });
    }
}

async function getBalance(req,res){
    const {accountId} = req.params;
    if(!accountId)return res.status(400).json({message:"Account id is required"})
    try {
        const account = await accountModel.findOne({ _id: accountId,user:req.user._id });
        if(!account)return res.status(404).json({message:"No accounts found"})
        const balance = await account.getBalance();
        return res.status(200).json({balance})
    } catch (error) {
        return res.status(500).json({message:error.message})
    }
}    
    

module.exports = { createAccount, getAccount, getBalance };
