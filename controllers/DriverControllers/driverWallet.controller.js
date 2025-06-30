const DriverAuth = require("../../models/DriverModels/driverauth.model");
const Driver = require("../../models/AdminModels/driver.model");
const RentalRide = require("../../models/UserModels/ride.model");
const DriverWallet = require("../../models/DriverModels/driverWallet.model");
const { formatDate } = require("../../utils/dateFormat");
const moment = require('moment');
const RedeemptionModel = require("../../models/DriverModels/RedeemRequest.model");
 
 //✅ Get Driver Wallet By Id
const getDriverWalletById = async (req, res) => {
  try {
    const driverId = req.auth?.id;
    const { walletId } = req.params;
 
    if (!walletId) {
      return res.status(400).json({
        success: false,
        message: "Wallet ID is required",
      });
    }
 
    const tx = await DriverWallet.findById(walletId)
      .populate("userId", "fullName image")
      .populate("rideId", "fareEstimate.distance fareEstimate.pendingAmount");
 
    if (!tx) {
      return res.status(404).json({
        success: false,
        message: "Wallet entry not found",
      });
    }
 
    const formatted = {
      transactionType: tx.transactionType,
      transactionId: tx.transactionId,
      transactionAmount: tx.amount,
      extraFees: tx.extraFees,
      totalAmount: tx.totalAmount || tx.amount + tx.extraFees,
      paymentMethod: tx.paymentMethod,
      pickupLocation: tx.pickupLocation,
      dropLocation: tx.dropLocation,
      recipientName: tx.recipientName,
      rideDate: formatDate(tx.rideDate),
      distance: tx.rideId?.fareEstimate?.distance || tx.distance || "NA",
      pendingAmount: tx.rideId?.fareEstimate?.pendingAmount || 0,
      paymentTime: formatDate(tx.paymentTime),
    };
 
    res.status(200).json({
      success: true,
      data: formatted,
    });
  } catch (error) {
    console.error("Driver Wallet Fetch by ID Error:", error);
    res.status(500).json({
      success: false,
      message: "Error fetching wallet entry",
      error: error.message,
    });
  }
};
 
//✅ Get Driver Wallet
const getDriverWallet = async (req, res) => {
  try {
    const driverId = req.auth?.id;
    const { filter = "All" } = req.query;
 
    let query = { driverId };
    if (["Credit", "Debit", "Cancel", "Bonus", "Penalty"].includes(filter)) {
      query.transactionType = filter;
    }
 
    // Get all transactions
    const allTransactions = await DriverWallet.find({ driverId });
 
    // Calculate REDEEMABLE AMOUNT (only bonus rewards)
    const redeemableAmount = allTransactions.reduce((total, transaction) => {
      if (transaction.transactionType === "Bonus") {
        return total + transaction.amount;
      }
      return total;
    }, 0);
 
    // Get filtered transactions for display
    const transactions = await DriverWallet.find(query)
      .sort({ createdAt: -1 })
      .populate({
        path: "userId",
        select: "fullName image",
      })
      .populate({
        path: "rideId",
        select: "fareEstimate.distance fareEstimate.pendingAmount",
      });
 
    // Format the response
    const formattedTransactions = transactions.map((tx) => ({
      _id: tx._id,
      transactionType: tx.transactionType,
      amount: tx.amount,
      recipientName: tx.recipientName,
      distance: tx.rideId?.fareEstimate?.distance || tx.distance,
      paymentTime: formatDate(tx.paymentTime),
      user: tx.userId ? {
        fullName: tx.userId.fullName,
        image: tx.userId.image,
      } : null,
      notes: tx.notes,
    }));
 
    res.status(200).json({
      success: true,
      data: {
        redeemAmount: redeemableAmount, 
        transactions: formattedTransactions,
      },
    });
  } catch (error) {
    console.error("Driver Wallet Fetch Error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch transactions",
      error: error.message,
    });
  }
};
 
//✅ Auto Credit or Penalty
const autoCreditOrPenalty = async (driverId) => {
  const today = moment().startOf("day");
  const monthStart = moment().startOf("month");
 
  // Count COMPLETED rides from RentalRide collection
  const todayRides = await RentalRide.countDocuments({
    driverId,
    status: "Completed",
    createdAt: { $gte: today.toDate() },
  });
 
  // Count CANCELLED rides from RentalRide collection
  const monthCancellations = await RentalRide.countDocuments({
    driverId,
    status: "Cancelled",
    createdAt: { $gte: monthStart.toDate() },
  });
 
  const entries = [];
 
  // Add bonus for 10+ rides
  if (todayRides >= 2) {
    entries.push({
      driverId,
      transactionType: "Bonus", 
      amount: 1500,
      notes: "Completed 10 rides in a day",
      rideDate: new Date()
    });
  }
 
  // Add penalty for 4+ cancellations
  if (monthCancellations >= 4) {
    entries.push({
      driverId,
      transactionType: "Penalty", // Changed to "Penalty" type
      amount: 100,
      notes: "Cancelled 4+ rides this month",
      rideDate: new Date()
    });
  }
 
  if (entries.length > 0) {
    await DriverWallet.insertMany(entries);
  }
};
 
//✅ Check Ride Achievements
const checkRideAchievements = async (req, res) => {
  try {
   const driverId = req.auth?.id;
    const now = new Date();
    let bonusAwarded = false;
    let penaltyApplied = false;
 
    // Check for 10 rides in a day bonus
    const startOfDay = new Date(now.setHours(0, 0, 0, 0));
    const endOfDay = new Date(now.setHours(23, 59, 59, 999));
    
    const ridesToday = await DriverWallet.countDocuments({
      driverId,
      transactionType: "Credit",
      createdAt: { $gte: startOfDay, $lte: endOfDay }
    });
    
    if (ridesToday >= 2) {
      const existingBonus = await DriverWallet.findOne({
        driverId,
        transactionType: "Bonus",
        notes: "Completed 10 rides in a day",
        createdAt: { $gte: startOfDay, $lte: endOfDay }
      });
      
      if (!existingBonus) {
        await DriverWallet.create({
          driverId,
          transactionType: "Bonus",
          amount: 1500,
          notes: "Completed 10 rides in a day",
          rideDate: new Date()
        });
        bonusAwarded = true; // Flag bonus as awarded
      }
    }
    
    // Check for 4 cancellations in a month penalty
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999);
    
    const cancellationsThisMonth = await DriverWallet.countDocuments({
      driverId,
      transactionType: "Cancel",
      createdAt: { $gte: startOfMonth, $lte: endOfMonth }
    });
    
    if (cancellationsThisMonth >= 4) {
      const existingPenalty = await DriverWallet.findOne({
        driverId,
        transactionType: "Penalty",
        notes: "For ride cancellation more than 4 times in a month",
        createdAt: { $gte: startOfMonth, $lte: endOfMonth }
      });
      
      if (!existingPenalty) {
        await DriverWallet.create({
          driverId,
          transactionType: "Penalty",
          amount: 100,
          notes: "For ride cancellation more than 4 times in a month",
          rideDate: new Date()
        });
        penaltyApplied = true; 
      }
    }
    
    res.status(200).json({
      message: "Achievements checked successfully",
      bonusAwarded,
      penaltyApplied,
      ridesToday,
      cancellationsThisMonth
    });
  } catch (error) {
    res.status(500).json({ 
      message: "Error checking ride achievements", 
      error: error.message 
    });
  }
};
 
//✅ Request Redemption
const requestRedemption = async (req, res) => {
  try {
    const driverId = req.auth?.id;
    const {
      amount,
      redemptionMethod,
      upiId,
      bankName,
      accountNumber,
      ifscCode,
      accountHolderName,
    } = req.body;
 
    // Calculate ONLY bonus rewards balance
    const allTransactions = await DriverWallet.find({ driverId });
    const redeemableAmount = allTransactions.reduce((total, transaction) => {
      return transaction.transactionType === "Bonus" 
        ? total + transaction.amount 
        : total;
    }, 0);
 
    if (amount > redeemableAmount) {
      return res.status(400).json({ 
        message: "Insufficient redeemable balance" 
      });
    }
 
    // Create redemption request
    const redemptionRequest = await RedemptionRequest.create({
      driverId,
      amount,
      redemptionMethod,
      upiId: redemptionMethod === "UPI" ? upiId : undefined,
      bankName: redemptionMethod === "Bank Transfer" ? bankName : undefined,
      accountNumber: redemptionMethod === "Bank Transfer" ? accountNumber : undefined,
      ifscCode: redemptionMethod === "Bank Transfer" ? ifscCode : undefined,
      accountHolderName: redemptionMethod === "Bank Transfer" ? accountHolderName : undefined,
      status: "Pending",
    });
 
    res.status(201).json({
      message: "Redemption request submitted successfully",
      redeemableAmount: redeemableAmount - amount, // Return remaining balance
      redemptionRequest,
    });
  } catch (error) {
    res.status(500).json({ 
      message: "Error creating redemption request",
      error: error.message,
    });
  }
};
 
//✅ Get Redemption History
const getRedemptionHistory = async (req, res) => {
  try {
    const driverId = req.auth?.id;
    const redemptionRequests = await RedeemptionModel.find({ driverId }).sort({
      createdAt: -1,
    });
 
    res.status(200).json(redemptionRequests);
  } catch (error) {
    res
      .status(500)
      .json({
        message: "Error fetching redemption history",
        error: error.message,
      });
  }
};
 
module.exports = {
  getDriverWallet,
  getDriverWalletById,
 autoCreditOrPenalty,
  checkRideAchievements,
  requestRedemption,
  getRedemptionHistory
};