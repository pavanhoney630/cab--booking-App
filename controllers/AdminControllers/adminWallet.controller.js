const RedemptionRequest = require("../../models/DriverModels/redemption.model");
const Driver = require("../../models/AdminModels/driver.model");
const DriverAuth = require("../../models/DriverModels/driverAuth.model");
const DriverWallet = require("../../models/DriverModels/driverWallet.model");
const Ride = require("../../models/UserModels/ride.model");
const Cab = require("../../models/AdminModels/cab.model");
// const driverNotificationModel = require("../../models/DriverModels/driverNotification.model");
 
 
 //✅ Get All Drivers List
 const getAllDriversList = async (req, res) => {
  try {
    const { search = "", fromDate, toDate, page = 1, limit = 10 } = req.query;
    const skip = (page - 1) * limit;

    // Step 1: Build date filter for wallet
    const dateFilter = {};
    if (fromDate || toDate) {
      dateFilter.createdAt = {};
      if (fromDate) dateFilter.createdAt.$gte = new Date(fromDate);
      if (toDate) dateFilter.createdAt.$lte = new Date(toDate);
    }

    // Step 2: Get all distinct driverIds from wallet
    const driverIds = await DriverWallet.distinct("driverId", dateFilter);
    console.log("🔍 Driver IDs found in wallet:", driverIds);

    if (!driverIds.length) {
      return res.status(200).json({
        success: true,
        totalCount: 0,
        currentPage: Number(page),
        totalPages: 0,
        data: [],
      });
    }

    // Step 3: Process each driverId
    const driverData = await Promise.all(
      driverIds.map(async (driverId) => {
        const driver = await Driver.findById(driverId) || await DriverAuth.findById(driverId);
        if (!driver) return null;

        const driverModel = driver instanceof Driver ? "Driver" : "DriverAuth";

        // 🟠 Match cab using vehicleNo from driver's registrationNo or vehicleRCNumber
        const cab = await Cab.findOne({
          vehicleNo: driver.registrationNo || driver.vehicleRCNumber,
        });

        const walletTxns = await DriverWallet.find({ driverId, driverModel });

        if (!walletTxns || walletTxns.length === 0) return null;

        let walletBalance = 0;
        walletTxns.forEach((txn) => {
          if (["Credit", "Bonus"].includes(txn.transactionType)) {
            walletBalance += txn.amount;
          } else if (["Debit", "RedeemRequest", "RedeemPaid", "Penalty"].includes(txn.transactionType)) {
            walletBalance -= txn.amount;
          }
        });

        return {
          driverId: driver._id,
          driverName: driver.fullName || driver.driverName || "N/A",
          email: driver.email || "N/A",
          contactNo: driver.mobileNo || "N/A",
          licenseNumber: driver.drivingLicenseNo?.trim() || "N/A",
          cabNumber: cab?.vehicleNo || "N/A",
          walletStatus: driver.blockedStatus || "Active",
          balanceAmount: walletBalance.toFixed(2),
        };
      })
    );

    const cleaned = driverData.filter(Boolean);

    // Step 4: Search filter
    const searchTerm = search.toLowerCase();
    const filtered = cleaned.filter((driver) => {
      return (
        driver.driverName.toLowerCase().includes(searchTerm) ||
        driver.licenseNumber.toLowerCase().includes(searchTerm) ||
        driver.cabNumber.toLowerCase().includes(searchTerm)
      );
    });

    // Step 5: Pagination
    const paginated = filtered.slice(skip, skip + Number(limit));
    const finalData = paginated.map((item) => ({
      ...item,
    }));

    return res.status(200).json({
      success: true,
      totalCount: filtered.length,
      currentPage: Number(page),
      totalPages: Math.ceil(filtered.length / limit),
      data: finalData,
    });
  } catch (error) {
    console.error("❌ Error in getAllDriversList:", error);
    return res.status(500).json({
      success: false,
      message: "Error fetching driver wallet list",
      error: error.message,
    });
  }
};

 
//✅ Get Driver Wallet Details
const getDriverWalletDetails = async (req, res) => {
  try {
    const { driverId } = req.params;
    const { search = "", fromDate, toDate, page = 1, limit = 10 } = req.query;
    const skip = (page - 1) * limit;
 
    const driver =
      (await Driver.findById(driverId)) ||
      (await DriverAuth.findById(driverId));
 
    if (!driver) {
      return res.status(404).json({
        success: false,
        message: "Driver not found",
      });
    }
 
    const driverModel = driver instanceof Driver ? "Driver" : "DriverAuth";
 
    const cab = await Cab.findOne({
      driverName: driver.fullName || driver.driverName,
      mobile: driver.mobileNo,
    });
 
    const walletTxns = await DriverWallet.find({ driverId, driverModel });
 
    if (!walletTxns || walletTxns.length === 0) {
      return res.status(200).json({
        success: true,
        driverDetails: {
          name: driver.fullName || driver.driverName,
          email: driver.email,
          phone: driver.mobileNo,
          cabNumber: cab?.vehicleNo || "N/A",
          licenseNumber: driver.drivingLicenseNo?.trim() ? driver.drivingLicenseNo : "N/A",
          image: driver.image,
        },
        walletBalance: 0,
        totalTransactions: 0,
        currentPage: Number(page),
        totalPages: 0,
        transactions: [],
      });
    }
 
    let walletBalance = 0;
    walletTxns.forEach((txn) => {
      if (["Credit", "Bonus"].includes(txn.transactionType)) {
        walletBalance += txn.amount;
      } else if (
        ["Debit", "RedeemRequest", "RedeemPaid", "Penalty"].includes(txn.transactionType)
      ) {
        walletBalance -= txn.amount;
      }
    });
 
    // Filter by search & date
    let filteredTxns = walletTxns.filter((txn) => {
      const description = (txn.notes || "").toLowerCase();
      const amount = txn.amount?.toString() || "";
      const type = (txn.transactionType || "").toLowerCase();
      const searchTerm = search.toLowerCase();
      return (
        description.includes(searchTerm) ||
        type.includes(searchTerm) ||
        amount.includes(searchTerm)
      );
    });
 
    if (fromDate || toDate) {
      const gte = fromDate ? new Date(fromDate) : null;
      const lte = toDate ? new Date(toDate) : null;
 
      filteredTxns = filteredTxns.filter((txn) => {
        const createdAt = new Date(txn.createdAt);
        return (!gte || createdAt >= gte) && (!lte || createdAt <= lte);
      });
    }
 
    const paginated = filteredTxns
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
      .slice(skip, skip + Number(limit));
 
    const formatted = await Promise.all(
      paginated.map(async (txn, index) => {
        let customerName = "N/A";
        let subText = txn.notes || "";
 
        if (txn.rideId) {
          const ride = await Ride.findById(txn.rideId).populate("user", "fullName");
          customerName = ride?.user?.fullName || "N/A";
        } else {
          if (["Credit", "Bonus"].includes(txn.transactionType)) {
            customerName = "Amount Added On Wallet";
          } else {
            customerName = "Amount Deducted";
          }
        }
 
        return {
          // srNo: skip + index + 1,
          customerName,
          subText, // this can be shown under customerName in frontend
          amount:
            txn.transactionType === "Credit" || txn.transactionType === "Bonus"
              ? `+${txn.amount}`
              : `-${txn.amount}`,
          details: txn.notes || "N/A",
          date: new Date(txn.createdAt).toLocaleDateString("en-US", {
            month: "short",
            day: "numeric",
          }),
          time: new Date(txn.createdAt).toLocaleTimeString("en-US", {
            hour: "2-digit",
            minute: "2-digit",
          }),
        };
      })
    );
 
    return res.status(200).json({
      success: true,
      driverDetails: {
        name: driver.fullName || driver.driverName,
        email: driver.email,
        phone: driver.mobileNo,
        cabNumber: cab?.vehicleNo || "N/A",
        licenseNumber: driver.drivingLicenseNo?.trim() ? driver.drivingLicenseNo : "N/A",
        image: driver.image,
      },
      walletBalance,
      totalTransactions: filteredTxns.length,
      currentPage: Number(page),
      totalPages: Math.ceil(filteredTxns.length / limit),
      transactions: formatted,
    });
  } catch (error) {
    console.error("Error fetching driver wallet details:", error);
    return res.status(500).json({
      success: false,
      message: "Error fetching driver wallet details",
      error: error.message,
    });
  }
};
 
//✅ Process Redemption Payment
const processRedemptionPayment = async (req, res) => {
  try {
    const { id } = req.params;
    const { amount, reason } = req.body;
 
    // Step 1: Find the redemption request
    const request = await RedemptionRequest.findById(id);
    if (!request) {
      return res.status(404).json({
        success: false,
        message: "Redemption request not found",
      });
    }
 
    // Step 2: Check if request is in Processed state
    if (request.redeemStatus !== "Processed") {
      return res.status(400).json({
        success: false,
        message: "Request is not in Processed state",
      });
    }
 
    const finalAmount = amount || request.amount;
    if (!finalAmount || finalAmount <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid amount to redeem",
      });
    }
 
    // Step 3: Update the wallet transaction
    const walletEntry = await DriverWallet.findById(
      request.walletTransactionId
    );
    if (!walletEntry) {
      return res.status(404).json({
        success: false,
        message: "Associated wallet transaction not found",
      });
    }
 
    walletEntry.transactionType = "RedeemPaid";
    walletEntry.notes = reason || `Redeem approved for ₹${finalAmount}`;
    await walletEntry.save();
 
    // Step 4: Update redemption request
    request.redeemStatus = "Approved";
    request.processedAt = new Date();
    await request.save();
 
    // Step 5: Deduct from driver reward balance
    const reward = await DriverReward.findOne({ driverId: request.driverId });
    if (reward) {
      reward.balance -= finalAmount;
      if (reward.balance < 0) reward.balance = 0;
      await reward.save();
    }
 
    return res.status(200).json({
      success: true,
      message: "Redemption processed and approved",
      walletTransactionId: walletEntry._id,
    });
  } catch (err) {
    console.error("Error in processRedemptionPayment:", err);
    return res.status(500).json({
      success: false,
      message: "Server Error",
    });
  }
};
 
 
 
 
 
module.exports = {
  getAllDriversList,
  getDriverWalletDetails,
  processRedemptionPayment,
};
 
 
 