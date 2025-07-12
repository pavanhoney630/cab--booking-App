const express = require("express");
const {  getAllDriversList, getDriverWalletDetails, processRedemptionPayment } = require("../../controllers/AdminControllers/adminWallet.controller");

 
const router = express.Router();

//✅ Admin Wallet Routes
router.get("/getAllDriversList",  getAllDriversList); 
router.get("/getDriverWalletDetails/:driverId", getDriverWalletDetails);
router.put("/processRedemptionPayment/:driverId", processRedemptionPayment);

 
module.exports = router;