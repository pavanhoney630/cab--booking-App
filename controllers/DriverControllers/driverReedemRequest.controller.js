const mongoose = require("mongoose");
const DriverReward = require("../../models/DriverModels/driverReward.model");
const DriverWallet = require("../../models/DriverModels/driverWallet.model");
const RedemptionRequest = require("../../models/DriverModels/driverRedemption.model");
const AdminNotification = require("../../models/AdminModels/adminNotification.model");
 
// ✅ Create redemption request
  const createRedemptionRequest = async (req, res) => {
    const session = await mongoose.startSession();
    session.startTransaction();
   
    try {
      const driverId = req.auth.id;
      const { amount, redemptionMethod, upiId, bankDetails } = req.body;
   
      // Validate reward balance
      const reward = await DriverReward.findOne({ driverId }).session(session);
      if (!reward || reward.balance < amount) {
        await session.abortTransaction();
        return res.status(400).json({
          success: false,
          message: "Insufficient reward balance",
          availableBalance: reward?.balance || 0,
        });
      }
   
      // 1. Create Redemption Request
      const redemptionRequest = await RedemptionRequest.create(
        [
          {
            driverId,
            driverModel: reward.driverModel,
            amount,
            redeemStatus: "Pending",
            redemptionMethod,
            ...(redemptionMethod === "UPI"
              ? { upiDetails: { upiId } }
              : { bankDetails }),
          },
        ],
        { session }
      );
   
      // 2. Create Wallet Entry
      const walletEntry = await DriverWallet.create(
        [
          {
            driverId,
            driverModel: reward.driverModel,
            transactionType: "RedeemRequest",
            amount,
            redeemStatus: "Pending",
            referenceId: redemptionRequest[0]._id,
            referenceModel: "RedemptionRequest",
            notes: `Redemption request (${redemptionMethod})`,
          },
        ],
        { session }
      );
   
      // 3. Link Wallet Transaction to Redemption Request
      redemptionRequest[0].walletTransactionId = walletEntry[0]._id;
      await redemptionRequest[0].save({ session });
   
      // 4. Create Admin Notification
      await AdminNotification.create(
        [
          {
            driverId,
            driverModel: reward.driverModel,
            // amount,
            redeemStatus: "Pending",
            // redemptionMethod,
            redemptionId: redemptionRequest[0]._id,
            title: "Redemption Request Sent",
            message: `A driver sent a request to redeem ₹${amount} via ${redemptionMethod}.`,
            isRead: false,
          },
        ],
        { session }
      );
   
      // 5. Save reward (optional: deduct if needed)
      // reward.balance -= amount;
      await reward.save({ session });
   
      // 6. Commit
      await session.commitTransaction();
   
      return res.status(200).json({
        success: true,
        message: "Redemption request created successfully",
        data: {
          requestId: redemptionRequest[0]._id,
          upiId,
          amount,
          status: "Pending",
          redemptionMethod,
          createdAt: redemptionRequest[0].createdAt,
        },
      });
    } catch (error) {
      await session.abortTransaction();
      console.error("Redemption error:", error);
      return res.status(500).json({
        success: false,
        message: "Failed to create redemption request",
        error: error.message,
      });
    } finally {
      session.endSession();
    }
  };

//✅ Get Driver Redemptions
const getDriverRedemptions = async (req, res) => {
    try {
      const redemptions = await RedemptionRequest.find({
        driverId: req.auth.id,
      }).sort({ createdAt: -1 });
   
      return res.status(200).json({
        success: true,
        message:"Redeem Amount Transactions History Fetched Successfully",
        redeemTransactionsHistory: redemptions,
      });
    } catch (error) {
      return res.status(500).json({
        success: false,
        message: "Failed To Fetch Redeem Amount Transactions History",
        error: error.message,
      });
    }
  };

module.exports = {
  createRedemptionRequest,
  getDriverRedemptions,
}
