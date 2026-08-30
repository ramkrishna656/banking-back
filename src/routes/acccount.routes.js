const express = require("express"); 
const {authMiddleware} = require("../middleware/auth.middleware");
const accountController = require("../controller/account.controller");

const router = express.Router();

router.post("/",authMiddleware,accountController.createAccount);

router.get("/",authMiddleware,accountController.getAccount);

// get balance 
router.get("/balance/:accountId",authMiddleware,accountController.getBalance);


module.exports = router; 