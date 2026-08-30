# railway
# banking-back

Viewed account.model.js:30-74

In a **Double-Entry Ledger Architecture** (which this banking system uses), **the current balance is NOT saved as a static number field on the `Account` document**.

Instead, balance is **saved as immutable transaction records in the `Ledger` database** and **derived dynamically whenever requested**.

---

### How Balance Works in This Codebase:

#### 1. Saving Balance Changes (Steps 6 & 7 in Transaction Flow)
When a transaction occurs in [`transaction.controller.js`](file:///c:/Users/biswa/OneDrive/Desktop/Banking/src/controller/transaction.controller.js#L115-L141), two new records are saved in the `Ledger` database collection:

- **DEBIT Entry** (removes funds from sender):
  ```js
  await ledgerModel.create([{ account: fromAccount, type: "debit", amount: amount, status: "success", transactionId: transaction._id }], options);
  ```
- **CREDIT Entry** (adds funds to receiver):
  ```js
  await ledgerModel.create([{ account: toAccount, type: "credit", amount: amount, status: "success", transactionId: transaction._id }], options);
  ```

---

#### 2. Deriving the Current Balance (Step 4 in Transaction Flow)
When `account.getBalance()` is called in [`account.model.js`](file:///c:/Users/biswa/OneDrive/Desktop/Banking/src/db/models/account.model.js#L30-L75), MongoDB aggregates all ledger entries for that account:

$$\text{Current Balance} = \sum (\text{Total Credits}) - \sum (\text{Total Debits})$$

```javascript
// From src/db/models/account.model.js
accountSchema.methods.getBalance = async function(session = null) {
    const aggregateQuery = ledgerModel.aggregate([
        { $match: { account: this._id, status: "success" } },
        {
            $group: {
                _id: null,
                totalDebit: { $sum: { $cond: [{ $eq: ["$type", "debit"] }, "$amount", 0] } },
                totalCredit: { $sum: { $cond: [{ $eq: ["$type", "credit"] }, "$amount", 0] } }
            }
        },
        { $project: { _id: 0, balance: { $subtract: ["$totalCredit", "$totalDebit"] } } }
    ]);
    ...
}
```


# Banking Backend

A backend API for a banking application built with **Node.js, Express.js, and MongoDB**.

The application follows a **double-entry ledger architecture** for handling account balances and transactions. Instead of storing a mutable balance directly on an account, the current balance is derived from successful debit and credit ledger entries.

## 🚀 Features

- User authentication and authorization
- Secure password hashing with bcrypt
- JWT-based authentication
- Cookie-based session handling
- Bank account management
- Money transfer and transaction processing
- Double-entry ledger architecture
- Dynamic account balance calculation
- MongoDB database integration using Mongoose
- Email functionality using Nodemailer
- Environment variable support with dotenv
- Development support with Nodemon

## 🛠️ Tech Stack

- **Runtime:** Node.js
- **Backend:** Express.js
- **Database:** MongoDB
- **ODM:** Mongoose
- **Authentication:** JWT
- **Password Security:** bcryptjs
- **Email:** Nodemailer
- **Environment Config:** dotenv
- **Development:** Nodemon

## 📁 Project Structure

```text
banking-back/
│
├── src/
│   ├── app.js
│   ├── controller/
│   ├── db/
│   │   ├── db.js
│   │   └── models/
│   ├── routes/
│   ├── middleware/
│   └── services/
│
├── server.js
├── package.json
├── package-lock.json
├── .env
└── README.md
---

### Why is it designed this way? (Security & Compliance)
1. **Auditability**: You can trace every single rupee transferred back to its exact transaction timestamp and origin.
2. **Immutability**: No developer, hacker, or database glitch can directly alter an account's balance field because `account.balance` does not exist as a simple field—it is calculated from tamper-proof ledger history.
