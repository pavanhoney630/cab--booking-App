const RedemptionRequest = require("../../models/DriverModels/driverRedemption.model");
const Driver = require("../../models/AdminModels/driver.model");
const DriverAuth = require("../../models/DriverModels/driverAuthNotification.model");
const DriverWallet = require("../../models/DriverModels/driverWallet.model");
const Ride = require("../../models/UserModels/ride.model");
const Cab = require("../../models/AdminModels/cab.model");
const DriverReward = require("../../models/DriverModels/driverReward.model");
const driverNotificationModel = require("../../models/DriverModels/driverAdminNotification.model");


//✅ Get All Drivers List
const getAllDriversList = async (req, res) => {
  try {
    let { page = 1, limit = 10, search = "", from, to, sortOrder = "desc" } = req.query;
    page = parseInt(page);
    limit = parseInt(limit);
    const skip = (page - 1) * limit;

    //✅ Date Format Helper Function
    const formatDate = (date) => {
      const d = new Date(date);
      const day = String(d.getDate()).padStart(2, '0');
      const month = String(d.getMonth() + 1).padStart(2, '0');
      const year = d.getFullYear();
      return `${day}/${month}/${year}`;
    };

    //✅ Date Parse Helper Function
    const parseDDMMYYYY = (dateStr) => {
      const [day, month, year] = dateStr.split('/');
      return new Date(`${year}-${month}-${day}`);
    };

    

    const allDriverIds = await DriverWallet.distinct("driverId");
    if (!allDriverIds.length) {
      return res.status(200).json({
        success: true,
        message: "No drivers found",
        totalCount: 0,
        totalPages: 0,
        currentPage: page,
        previous: false,
        next: false,
        driversWalletList: [],
      });
    }

    const driverData = await Promise.all(
      allDriverIds.map(async (driverId) => {
        const driver =
          (await Driver.findById(driverId)) ||
          (await DriverAuth.findById(driverId));
        if (!driver) return null;

        // Filter driver by createdAt between "from" and "to"
        if (from || to) {
          const fromDate = from ? parseDDMMYYYY(from) : null;
          const toDate = to ? parseDDMMYYYY(to) : null;
          const createdAt = new Date(driver.createdAt);

          if (
            (fromDate && createdAt < fromDate) ||
            (toDate && createdAt > toDate.setHours(23, 59, 59, 999))
          ) {
            return null;
          }
        }

        let cab = null;
        try {
          cab = await Cab.findOne({ driverName: driver._id });
        } catch (err) {
          console.error("Cab lookup error for driverId:", driver._id, err.message);
        }

        const reward = await DriverReward.findOne({
          driverId: driver._id,
          driverModel: driver instanceof Driver ? "Driver" : "DriverAuth",
        });

        const latestWallet = await DriverWallet.findOne({
          driverId: driver._id,
          driverModel: driver instanceof Driver ? "Driver" : "DriverAuth",
        }).sort({ createdAt: -1 }).select("walletStatus");
         

        return {
          driverId: driver._id,
          date: formatDate(driver.createdAt),
          driverName: driver.fullName || driver.driverName || "N/A",
          licenseNumber: driver.drivingLicenseNo?.trim()
            ? driver.drivingLicenseNo
            : "N/A",
          cabNumber: cab?.vehicleNo || "N/A",
          walletStatus: latestWallet?.walletStatus || "Active",
          walletBalance: reward?.balance ?? "",
          createdAt: driver.createdAt, // keep for sorting
          updatedAt: driver.updatedAt,
        };
      })
    );

    const cleaned = driverData.filter(Boolean);

    // Apply search
    const searchTerm = search.toLowerCase();
    const filtered = cleaned.filter((driver) => {
      return (
        driver.driverName.toLowerCase().includes(searchTerm) ||
        driver.licenseNumber.toLowerCase().includes(searchTerm) ||
        driver.cabNumber.toLowerCase().includes(searchTerm)
      );
    });

    // Apply sorting by createdAt
    const sorted = filtered.sort((a, b) => {
      const dateA = new Date(a.createdAt);
      const dateB = new Date(b.createdAt);
      return sortOrder === "asc" ? dateA - dateB : dateB - dateA;
    });

    const paginated = sorted.slice(skip, skip + limit);

    const totalCount = filtered.length;
    const totalPages = Math.ceil(totalCount / limit);
    const hasPrevious = page > 1;
    const hasNext = page < totalPages;

    return res.status(200).json({
      success: true,
      message: "Driver wallet list fetched successfully",
      totalCount,
      totalPages,
      currentPage: page,
      previous: hasPrevious,
      next: hasNext,
      driversWalletList: paginated,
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
    const { page = 1, limit = 10, from, to } = req.query;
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
    const cab = await Cab.findOne({ driverName: driver._id });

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

    // Calculate wallet balance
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

    // Filter by from/to dates (format: 'Jul 11, 2025')
    let filteredTxns = walletTxns;
    if (from || to) {
      const parseDate = (str) => new Date(str);
      const fromDate = from ? parseDate(from) : null;
      const toDate = to ? new Date(parseDate(to).setHours(23, 59, 59, 999)) : null;

      filteredTxns = filteredTxns.filter((txn) => {
        const createdAt = new Date(txn.createdAt);
        return (!fromDate || createdAt >= fromDate) && (!toDate || createdAt <= toDate);
      });
    }

    const paginated = filteredTxns
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
      .slice(skip, skip + Number(limit));

    const formatted = await Promise.all(
      paginated.map(async (txn) => {
        let customerName = "N/A";
        let subText = txn.notes || "";

        if (txn.rideId) {
          const ride = await Ride.findById(txn.rideId).populate("user", "fullName");
          customerName = ride?.user?.fullName || "N/A";
        } else {
          customerName = ["Credit", "Bonus"].includes(txn.transactionType)
            ? "Amount Added On Wallet"
            : "Amount Deducted";
        }

        return {
          customerName,
          subText,
          amount:
            txn.transactionType === "Credit" || txn.transactionType === "Bonus"
              ? `+${txn.amount}`
              : `-${txn.amount}`,
          details: txn.notes || "N/A",
          date: new Date(txn.createdAt).toLocaleDateString("en-US", {
            month: "short",
            day: "numeric",
            year: "numeric",
          }),
          time: new Date(txn.createdAt).toLocaleTimeString("en-US", {
            hour: "2-digit",
            minute: "2-digit",
          }),
        };
      })
    );

    const totalCount = filteredTxns.length;
    const totalPages = Math.ceil(totalCount / limit);
    const hasPrevious = page > 1;
    const hasNext = page < totalPages;

    return res.status(200).json({
      success: true,
      message: "Driver Wallet By Id Fetched Successfully",
      driverDetails: {
        name: driver.fullName || driver.driverName,
        email: driver.email,
        phone: driver.mobileNo,
        cabNumber: cab?.vehicleNo || "N/A",
        licenseNumber: driver.drivingLicenseNo?.trim() ? driver.drivingLicenseNo : "N/A",
        image: driver.image,
      },
      walletBalance,
      totalTransactions: totalCount,
      currentPage: Number(page),
      totalPages,
      previous: hasPrevious,
      next: hasNext,
      transactions: formatted,
    });
  } catch (error) {
    console.error("❌ Error fetching driver wallet details:", error);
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
    const { redeemId } = req.params;
    const { amount, reason } = req.body;

    // Step 1: Find the redemption request
    const request = await RedemptionRequest.findById(redeemId);
    if (!request) {
      return res.status(404).json({
        success: false,
        message: "Redemption request not found",
      });
    }

    // Step 2: Ensure it's in 'Processed' state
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

    // Step 4: Update redemption request status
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

    // Step 6: Send notification to correct driver model
    let driverDoc = await DriverAuth.findById(request.driverId);
    if (driverDoc) {
      await driverAuthNotificationModel.create({
        fullName: driverDoc.fullName || driverDoc.name || "Driver",
        driverId: driverDoc._id,
        title: "Redemption Paid",
        message: `${driverDoc.fullName}, your redemption amount of ₹${finalAmount} has been successfully paid via ${request.redemptionMethod}.`,
      });
    } else {
      driverDoc = await Driver.findById(request.driverId);
      if (driverDoc) {
        await driverNotificationModel.create({
          fullName: driverDoc.driverName || driverDoc.name || "Driver",
          driverId: driverDoc._id,
          title: "Redemption Paid",
          message: `${driverDoc.driverName}, your redemption amount of ₹${finalAmount} has been successfully paid via ${request.redemptionMethod}.`,
        });
      }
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

//✅ Block driverWallet
const WalletStatusToggle = async (req, res) => {
  try {
    const { driverId } = req.body;
 
    if (!driverId) {
      return res.status(400).json({
        success: false,
        message: "Both driverId and driverId are required.",
      });
    }
 
    // Fetch latest wallet entry to check current status
    const walletEntry = await DriverWallet.findOne({ driverId })
      .sort({ createdAt: -1 })
      .select("walletStatus driverModel");
 
    if (!walletEntry) {
      return res.status(404).json({
        success: false,
        message: "Driver wallet entry not found.",
      });
    }
 
    const isBlocked = walletEntry.walletStatus === "Blocked";
    const newStatus = isBlocked ? "Active" : "Blocked";
 
    // Update all wallet entries of this driver with new status
    await DriverWallet.updateMany(
      { driverId },
      { walletStatus: newStatus }
    );
 
    return res.status(200).json({
      success: true,
      message: `Driver wallet has been ${isBlocked ? "unblocked" : "blocked"} successfully.`,
      updatedStatus: newStatus,
      driverModel: walletEntry.driverModel,
    });
 
  } catch (error) {
    console.error("Error toggling driver wallet status:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to toggle driver wallet status.",
    });
  }
};




module.exports = {
  getAllDriversList,
  getDriverWalletDetails,
  processRedemptionPayment,
  WalletStatusToggle,
};


