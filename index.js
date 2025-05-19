const express = require("express");
const dotenv = require("dotenv");
const cors = require("cors");
const connectDB = require("./config/db");

// ✅ dotenv config
dotenv.config();

// ✅ express app
const app = express();

// ✅ middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cors());

// ✅ routes
const userRoutes = require("./routes/userRoutes/user.routes");
app.use("/api/v1/user", userRoutes);

// ✅ connect to database
connectDB();

// ✅ server listening
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
    console.log(`Server is running on port ${PORT}`);
});
