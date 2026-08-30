const transactionModel = require("../db/models/transaction.model");
const ledgerModel = require("../db/models/ledger.model");
const accountModel = require("../db/models/account.model");
const userModel = require("../db/models/user.model");
const emailservice = require("../services/email.service");
const mongoose = require("mongoose");

/*
* - Create a new transaction
* THE 10-STEP TRANSFER FLOW:
* 1. Validate request
* 2. Validate idempotency key
* 3. Check account status
* 4. Derive sender balance from ledger
* 5. Create transaction (PENDING)
* 6. Create DEBIT ledger entry
* 7. Create CREDIT ledger entry
* 8. Mark transaction SUCCESS
* 9. Commit MongoDB session
* 10. Send email notification
*/

async function createTransactionController(req, res) {
    // STEP 1: Validate request
    const { fromAccount, toAccount, amount, idempotencyKey } = req.body;
    if (!fromAccount || !toAccount || amount === undefined || amount === null || !idempotencyKey) {
        return res.status(400).json({ message: "All fields are required (fromAccount, toAccount, amount, idempotencyKey)" });
    }

    const numAmount = Number(amount);
    if (isNaN(numAmount) || numAmount <= 0) {
        return res.status(400).json({ message: "Amount must be a positive number" });
    }

    if (fromAccount === toAccount) {
        return res.status(400).json({ message: "From account and to account cannot be same" });
    }

    if (!mongoose.Types.ObjectId.isValid(fromAccount) || !mongoose.Types.ObjectId.isValid(toAccount)) {
        return res.status(400).json({ message: "Invalid account ID format" });
    }

    try {
        // STEP 2: Validate idempotency key
        const isTransactionExists = await transactionModel.findOne({ idempotencyKey });
        if (isTransactionExists) {
            if (isTransactionExists.status === "success") {
                return res.status(200).json({
                    message: "Transaction already exists",
                    transaction: isTransactionExists
                });
            }
            return res.status(400).json({
                message: `Transaction already exists with status ${isTransactionExists.status}`,
                transaction: isTransactionExists
            });
        }

        // STEP 3: Check account status
        const fromUserAccount = await accountModel.findOne({
            user: req.user._id,
            _id: fromAccount,
            status: "active"
        });

        if (!fromUserAccount) {
            return res.status(400).json({ message: "Invalid fromAccount: Account not found, inactive, or does not belong to you" });
        }

        const toUserAccount = await accountModel.findOne({
            _id: toAccount,
            status: "active"
        });

        if (!toUserAccount) {
            return res.status(400).json({ message: "Invalid toAccount: Recipient account not found or inactive" });
        }

        // Start session for atomic transaction
        let session = null;
        let useSession = true;
        try {
            session = await mongoose.startSession();
            session.startTransaction();
        } catch (sErr) {
            useSession = false;
        }

        try {
            const options = useSession && session ? { session } : {};

            // STEP 4: Derive sender balance from ledger (inside session context)
            const balance = await fromUserAccount.getBalance(session);
            if (balance < numAmount) {
                if (useSession && session) {
                    await session.abortTransaction();
                    session.endSession();
                }
                return res.status(400).json({ message: "Insufficient balance" });
            }

            // STEP 5: Create transaction (PENDING)
            const transactions = await transactionModel.create(
                [
                    {
                        fromAccount,
                        toAccount,
                        amount: numAmount,
                        type: "transfer",
                        idempotencyKey,
                        status: "pending"
                    }
                ],
                options
            );

            const transaction = transactions[0];

            // STEP 6: Create DEBIT ledger entry
            await ledgerModel.create(
                [
                    {
                        account: fromAccount,
                        type: "debit",
                        amount: numAmount,
                        status: "success",
                        transactionId: transaction._id
                    }
                ],
                options
            );

            // STEP 7: Create CREDIT ledger entry
            await ledgerModel.create(
                [
                    {
                        account: toAccount,
                        type: "credit",
                        amount: numAmount,
                        status: "success",
                        transactionId: transaction._id
                    }
                ],
                options
            );

            // STEP 8: Mark transaction SUCCESS
            transaction.status = "success";
            await transaction.save(options);

            // STEP 9: Commit MongoDB session
            if (useSession && session) {
                await session.commitTransaction();
                session.endSession();
            }

            // STEP 10: Send email notification
            try {
                if (emailservice && typeof emailservice.sendTransactionEmail === "function") {
                    const recipientUser = await userModel.findById(toUserAccount.user);
                    const senderEmail = req.user.email;
                    const recipientEmail = recipientUser ? recipientUser.email : null;

                    // Send email to sender
                    if (senderEmail) {
                        emailservice.sendTransactionEmail({
                            to: senderEmail,
                            amount: numAmount,
                            transactionId: transaction._id,
                            type: "debit",
                            fromUserEmail: senderEmail,
                            toUserEmail: recipientEmail
                        }).catch(() => {});
                    }

                    // Send email to recipient
                    if (recipientEmail) {
                        emailservice.sendTransactionEmail({
                            to: recipientEmail,
                            amount: numAmount,
                            transactionId: transaction._id,
                            type: "credit",
                            fromUserEmail: senderEmail,
                            toUserEmail: recipientEmail
                        }).catch(() => {});
                    }
                }
            } catch (eErr) {
                console.error("Email notification error:", eErr.message);
            }

            return res.status(201).json({ message: "Transaction created successfully", transaction });

        } catch (trxErr) {
            if (useSession && session) {
                try {
                    await session.abortTransaction();
                    session.endSession();
                } catch (e) {}
            }

            // Handle duplicate idempotencyKey error during concurrent execution
            if (trxErr.code === 11000 && trxErr.keyPattern && trxErr.keyPattern.idempotencyKey) {
                const existing = await transactionModel.findOne({ idempotencyKey });
                if (existing) {
                    return res.status(200).json({
                        message: "Transaction already processed",
                        transaction: existing
                    });
                }
            }
            throw trxErr;
        }
    } catch (error) {
        return res.status(500).json({ message: error.message });
    }
}

async function getTransactionController(req, res) {
    try {
        const { id } = req.params;
        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({ message: "Invalid transaction ID format" });
        }
        const transaction = await transactionModel.findById(id);
        if (!transaction) {
            return res.status(404).json({ message: "Transaction not found" });
        }
        return res.status(200).json({ message: "Transaction fetched successfully", transaction });
    } catch (error) {
        return res.status(500).json({ message: error.message });
    }
}

async function createInitialFunds(req, res) {
    try {
        const rawAmount = req.body.amount;
        const amount = rawAmount !== undefined ? Number(rawAmount) : undefined;
        const { idempotencyKey } = req.body;

        if (!amount || isNaN(amount) || amount <= 0 || !idempotencyKey) {
            return res.status(400).json({ message: "Amount and idempotencyKey are required" });
        }

        // Check idempotency
        const existingTransaction = await transactionModel.findOne({ idempotencyKey });
        if (existingTransaction) {
            return res.status(200).json({
                message: "Transaction already exists",
                transaction: existingTransaction
            });
        }

        // Resolve recipient account
        let toUserAccount;
        const targetAccountId = req.body.toAccount;
        if (targetAccountId && typeof targetAccountId === "string" && targetAccountId.trim() !== "") {
            if (mongoose.Types.ObjectId.isValid(targetAccountId)) {
                toUserAccount = await accountModel.findOne({ _id: targetAccountId });
                if (!toUserAccount) {
                    toUserAccount = await accountModel.findOne({ user: targetAccountId });
                }
            }
        }
        if (!toUserAccount) {
            toUserAccount = await accountModel.findOne({ user: req.user._id });
        }
        if (!toUserAccount) {
            toUserAccount = await accountModel.create({ user: req.user._id, status: "active" });
        }

        if (!toUserAccount || toUserAccount.status !== "active") {
            return res.status(400).json({ message: "Recipient account is invalid or inactive" });
        }

        // Resolve system account
        let systemUser = await userModel.findOne({ systemUser: true });
        if (!systemUser) {
            systemUser = await userModel.create({
                name: "System Bank",
                email: "system@bank.com",
                password: "SystemUser@123",
                systemUser: true
            });
        }
        let fromUserAccount = await accountModel.findOne({ user: systemUser._id });
        if (!fromUserAccount) {
            fromUserAccount = await accountModel.create({
                user: systemUser._id,
                status: "active"
            });
        }

        let session = null;
        let useSession = true;
        try {
            session = await mongoose.startSession();
            session.startTransaction();
        } catch (sErr) {
            useSession = false;
        }

        try {
            const options = useSession && session ? { session } : {};

            const transactions = await transactionModel.create(
                [
                    {
                        fromAccount: fromUserAccount._id,
                        toAccount: toUserAccount._id,
                        amount,
                        type: "deposit",
                        idempotencyKey,
                        status: "pending"
                    }
                ],
                options
            );

            const transaction = transactions[0];

            await ledgerModel.create(
                [
                    {
                        account: fromUserAccount._id,
                        type: "debit",
                        amount: amount,
                        status: "success",
                        transactionId: transaction._id
                    }
                ],
                options
            );

            await ledgerModel.create(
                [
                    {
                        account: toUserAccount._id,
                        type: "credit",
                        amount: amount,
                        status: "success",
                        transactionId: transaction._id
                    }
                ],
                options
            );

            transaction.status = "success";
            await transaction.save(options);

            if (useSession && session) {
                await session.commitTransaction();
                session.endSession();
            }

            return res.status(201).json({
                message: "Initial funds transaction created successfully",
                transaction
            });
        } catch (trxErr) {
            if (useSession && session) {
                try {
                    await session.abortTransaction();
                    session.endSession();
                } catch (e) {}
            }
            throw trxErr;
        }
    } catch (error) {
        return res.status(500).json({ message: error.message });
    }
}

module.exports = {
    createTransactionController,
    getTransactionController,
    createInitialFunds
};