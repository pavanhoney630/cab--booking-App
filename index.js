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

//Admin routes
const adminRoutes = require("./routes/AdminRoutes/admin.routes");

const userRoutes = require("./routes/userRoutes/user.routes");
const driverRoutes = require("./routes/AdminRoutes/driver.routes");

const referEarnRoutes = require("./routes/AdminRoutes/referEarn.routes");










app.use("/api/admin", adminRoutes)
app.use("/api/users", userRoutes);
app.use("/api/driver", driverRoutes);
app.use("/api/referEarn", referEarnRoutes);

// ✅ connect to database
connectDB();

// ✅ server listening
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
    console.log(`Server is running on port ${PORT}`);
});
