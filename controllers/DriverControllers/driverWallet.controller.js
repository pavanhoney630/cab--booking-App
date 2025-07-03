
const DriverAuth = require("../../models/DriverModels/driverAuth.model");
const Driver = require("../../models/AdminModels/driver.model");
const RentalRide = require("../../models/UserModels/ride.model");
const DriverWallet = require("../../models/DriverModels/driverWallet.model")
const DriverReward = require("../../models/DriverModels/driverReward.model")
const { formatDate } = require("../../utils/dateFormat");
const moment = require("moment");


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
      user: tx.userId
        ? {
          fullName: tx.userId.fullName,
          image: tx.userId.image,
        }
        : null,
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

//✅ Get Driver Wallet By ID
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

//✅ Get Redemption History
const getRedemptionHistory = async (req, res) => {
  try {
    const driverId = req.auth?.id;
    const redemptionRequests = await RedeemptionModel.find({ driverId }).sort({
      createdAt: -1,
    });

    res.status(200).json(redemptionRequests);
  } catch (error) {
    res.status(500).json({
      message: "Error fetching redemption history",
      error: error.message,
    });
  }
};

//✅ Bonus Rules
const BONUS_RULES = {
  dailyRidesThreshold: 2,
  bonusAmount: 1500,
};

const PENALTY_RULES = {
  monthlyCancellationsThreshold: 4,
  penaltyAmount: 100,
};

// Helper function to get driver model type
const getDriverModelType = async (driverId) => {
  const driverAuth = await DriverAuth.findById(driverId);
  if (driverAuth) return { model: "DriverAuth", doc: driverAuth };

  const driver = await Driver.findById(driverId);
  if (driver) return { model: "Driver", doc: driver };

  return null;
};

// Auto check and apply bonus/penalty
const checkDriverAchievements = async (driverId) => {
  const driverInfo = await getDriverModelType(driverId);
  if (!driverInfo) throw new Error("Driver not found");

  const today = moment().startOf("day");
  const monthStart = moment().startOf("month");

  // Get or create reward record
  let reward = await DriverReward.findOne({ driverId });
  if (!reward) {
    reward = new DriverReward({
      driverId,
      driverModel: driverInfo.model,
      balance: 0,
    });
    await reward.save();
  }

  // Check for bonus
  const todayRides = await RentalRide.countDocuments({
    driverId,
    status: "Completed",
    createdAt: { $gte: today.toDate() },
  });

  if (
    todayRides >= BONUS_RULES.dailyRidesThreshold &&
    (!reward.lastBonusGiven || moment(reward.lastBonusGiven).isBefore(today))
  ) {
    reward.balance += BONUS_RULES.bonusAmount;
    reward.lastBonusGiven = new Date();
    await reward.save();

    await DriverWallet.create({
      driverId,
      driverModel: driverInfo.model,
      transactionType: "Bonus",
      amount: BONUS_RULES.bonusAmount,
      notes: `Completed ${BONUS_RULES.dailyRidesThreshold}+ rides in a day`,
    });
  }

  // Check for penalty
  const monthCancellations = await RentalRide.countDocuments({
    driverId,
    status: "Cancelled",
    createdAt: { $gte: monthStart.toDate() },
  });

  if (
    monthCancellations >= PENALTY_RULES.monthlyCancellationsThreshold &&
    (!reward.lastPenaltyApplied ||
      moment(reward.lastPenaltyApplied).isBefore(monthStart))
  ) {
    reward.balance = Math.max(0, reward.balance - PENALTY_RULES.penaltyAmount);
    reward.lastPenaltyApplied = new Date();
    await reward.save();

    await DriverWallet.create({
      driverId,
      driverModel: driverInfo.model,
      transactionType: "Penalty",
      amount: PENALTY_RULES.penaltyAmount,
      notes: `Cancelled ${PENALTY_RULES.monthlyCancellationsThreshold}+ rides this month`,
    });
  }

  return reward;
};


// ✅ Create redemption request
const createRedemptionRequest = async (req, res) => {
  try {
    const driverId = req.auth.id;
    const driverInfo = await getDriverModelType(driverId);

    if (!driverInfo) {
      return res.status(404).json({
        success: false,
        message: "Driver not found",
      });
    }

    const { amount, redemptionMethod, upiId, bankDetails } = req.body;

    // Validate amount
    const reward = await DriverReward.findOne({ driverId });
    if (!reward || reward.balance < amount) {
      return res.status(400).json({
        success: false,
        message: "Insufficient reward balance",
      });
    }

    // Create redemption request
    const redemption = new DriverWallet({
      driverId,
      driverModel: driverInfo.model,
      transactionType: "RedeemRequest",
      amount,
      status: "Pending",
      redemptionDetails: {
        redemptionMethod,
        ...(redemptionMethod === "UPI" ? { upiId } : bankDetails),
      },
    });

    await redemption.save();

    res.status(200).json({
      success: true,
      message: "Redemption request created successfully",
      redemption,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Error creating redemption request",
      error: error.message,
    });
  }
};

// ✅ Get reward balance
const getRewardBalance = async (req, res) => {
  try {
    const driverId = req.auth.id;
    const driverInfo = await getDriverModelType(driverId);

    if (!driverInfo) {
      return res.status(404).json({
        success: false,
        message: "Driver not found",
      });
    }

    const reward = (await DriverReward.findOne({ driverId })) || {
      balance: 0,
      driverModel: driverInfo.model,
    };

    res.status(200).json({
      success: true,
      balance: reward.balance,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Error fetching reward balance",
      error: error.message,
    });
  }
};



module.exports = {
  getDriverWallet,
  getDriverWalletById,
  checkDriverAchievements,
  createRedemptionRequest,
  getRewardBalance,
  getRedemptionHistory,
};