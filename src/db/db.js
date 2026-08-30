const mongoose = require("mongoose");
const dotenv = require("dotenv");

dotenv.config();

const connectDB = async () => {
    try {
        await mongoose.connect(process.env.MONGO_URI);
        console.log("MongoDB connected");

        // Drop stale username_1 index if present from prior schema definitions
        try {
            await mongoose.connection.collection("users").dropIndex("username_1");
            console.log("Stale index 'username_1' dropped successfully");
        } catch (idxError) {
            // Ignore if index doesn't exist (code 27 or IndexNotFound)
        }
    } catch (error) {
        console.log(error);
        process.exit(1); // server end if not conntect to mongodb
    }
};

module.exports = connectDB;
 