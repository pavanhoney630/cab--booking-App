const express = require("express");
const {  getAllDriversList, getDriverWalletDetails, processRedemptionPayment, WalletStatusToggle } = require("../../controllers/AdminControllers/adminWallet.controller");

 
const router = express.Router();

//✅ Admin Wallet Routes
router.get("/getAllDriversList",  getAllDriversList); 
router.get("/getDriverWalletDetails/:driverId", getDriverWalletDetails);
router.put("/processRedemptionPayment/:redeemId", processRedemptionPayment);
router.put("/WalletStatusToggle", WalletStatusToggle);

 
module.exports = router;