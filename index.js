const express = require("express");
const dotenv = require("dotenv");
const cors = require("cors");
const connectDB = require("./config/db")

//✅ dotenv config
dotenv.config();


//✅ express app
const app = express();

//✅ middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

//✅ cors
app.use(cors());

//✅ connect to database
connectDB();







//✅ Port On which server is running
const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
    console.log(`Server is running on port ${PORT}`);
});
