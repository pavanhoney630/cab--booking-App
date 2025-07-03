const express = require("express");
const {
  getDriverWallet,
  getDriverWalletById,
  checkDriverAchievements,
  getRewardBalance
  // getRedemptionHistory,
  //   autoCreditOrPenalty,
 
  //   updateRideStats,
  //   checkDailyBonus,
  //   checkCancellationPenalty,
  //   resetMonthlyStats,
} = require("../../controllers/DriverControllers/driverWallet.controller");
const { driverAuthToken } = require("../../middlewares/driver.middleware");
 
const router = express.Router();
 
//✅ Driver Auth Routes
router.get("/wallet", driverAuthToken, getDriverWallet);
router.get("/walletById/:walletId", driverAuthToken, getDriverWalletById);
 
router.get("/redeem", driverAuthToken, getRewardBalance);
 
module.exports = router;