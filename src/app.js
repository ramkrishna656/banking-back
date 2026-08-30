const express = require("express");
const cookieParser = require("cookie-parser");


const authRoutes = require("./routes/auth.routes");
const accountRoutes = require("./routes/acccount.routes");
const transactionRoutes = require("./routes/transcation.routes");

const app = express();

app.use(express.json()); // for parsing json
app.use(cookieParser()); // for cookies
app.use(express.urlencoded({ extended: true })); // for parsing url encoded

app.use("/api/auth", authRoutes); ///api/auth/register
app.use(["/api/account", "/api/accounts"], accountRoutes); ///api/account and /api/accounts
app.use(["/api/transaction", "/api/transactions"], transactionRoutes); // support both /api/transaction and /api/transactions

module.exports = app;
 
