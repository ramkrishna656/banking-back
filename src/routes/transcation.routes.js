const { Router } = require("express");
const transactionRoutes = Router();
const { authMiddleware } = require("../middleware/auth.middleware");
const transactionController = require("../controller/transaction.controller");

// create transaction
transactionRoutes.post("/", authMiddleware, transactionController.createTransactionController);

// create initial funds transaction from system user
transactionRoutes.post("/system/initial-funds", authMiddleware, transactionController.createInitialFunds);

// get transaction by id
transactionRoutes.get("/:id", authMiddleware, transactionController.getTransactionController);

module.exports = transactionRoutes; 