const userModel = require("../../models/UserModels/user.model");
const userNotificationModel = require("../../models/UserModels/userNotification.model");
const driverNotificationModel = require("../../models/DriverModels/driverNotification.model");
const adminNotificationModel = require("../../models/AdminModels/adminNotification.model");
const DriverWallet = require("../../models/DriverModels/driverWallet.model");
const RedemptionRequest = require("../../models/DriverModels/driverRedemption.model");
const { getDriverDetails } = require("../../utils/driverHelper");
const { formatDate } = require("../../utils/dateFormat");
const DriverAuth = require("../../models/DriverModels/driverAuth.model");
const Driver = require("../../models/AdminModels/driver.model");


//✅ Get Users Type Dropdown
const getUsersTypeDropdown = (req, res) => {
  try {
    const usersType = ["All", "User", "Drivers"];
    res.status(200).json({ success: true, usersType });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

// Optimization: mapping user type to model, idKey, and notification model
const userTypeMap = {
  User: {
    model: userModel,
    key: "userId",
    notificationModel: userNotificationModel,
  },
  Drivers: {
    models: [
      {
        model: DriverAuth,
        key: "driverId",
        modelName: "DriverAuth",
      },
      {
        model: Driver,
        key: "driverId",
        modelName: "Driver",
      },
    ],
    notificationModel: driverNotificationModel,
  },
  All: {
    models: [
      {
        model: userModel,
        notificationModel: userNotificationModel,
        key: "userId",
      },
      {
        model: DriverAuth,
        notificationModel: driverNotificationModel,
        key: "driverId",
        modelName: "DriverAuth",
      },
      {
        model: Driver,
        notificationModel: driverNotificationModel,
        key: "driverId",
        modelName: "Driver",
      },
    ],
  },
};

//✅ Add Notification
const addNotification = async (req, res) => {
  try {
    const { notificationTitle, notificationMessage, usersType } = req.body;
    const image = req.file?.path;
 
    // Input validation
    if (!notificationTitle || !notificationMessage || !usersType) {
      return res.status(400).json({
        success: false,
        message:
          "notificationTitle, notificationMessage & usersType are required.",
      });
    }
 
    if (usersType === "All") {
      
      const [users, driverAuthUsers, adminDriverUsers] = await Promise.all([
        userModel.find().select("_id"),
        DriverAuth.find().select("_id"),
        Driver.find().select("_id"),
      ]);
 
      const userNotifications = users.map((user) => ({
        userId: user._id,
        title: notificationTitle,
        message: notificationMessage,
        image: image || null,
      }));
 
      // Notifications for DriverAuth model
      const driverAuthNotifications = driverAuthUsers.map((driver) => ({
        driverId: driver._id,
        driverModel: "DriverAuth",
        title: notificationTitle,
        message: notificationMessage,
        image: image || null,
      }));
 
      // Notifications for Driver model (AdminModels)
      const adminDriverNotifications = adminDriverUsers.map((driver) => ({
        driverId: driver._id,
        driverModel: "Driver", 
        title: notificationTitle,
        message: notificationMessage,
        image: image || null,
      }));
 
      // Combine all driver notifications
      const allDriverNotifications = [
        ...driverAuthNotifications,
        ...adminDriverNotifications,
      ];
 
      await Promise.all([
        userNotificationModel.insertMany(userNotifications),
        driverNotificationModel.insertMany(allDriverNotifications),
      ]);
    } else if (usersType === "Drivers") {
      // Handle sending to both driver models only
      const [driverAuthUsers, adminDriverUsers] = await Promise.all([
        DriverAuth.find().select("_id"),
        Driver.find().select("_id"),
      ]);
 
      // Notifications for DriverAuth model
      const driverAuthNotifications = driverAuthUsers.map((driver) => ({
        driverId: driver._id,
        driverModel: "DriverAuth", 
        title: notificationTitle,
        message: notificationMessage,
        image: image || null,
      }));
 
      // Notifications for Driver model (AdminModels)
      const adminDriverNotifications = adminDriverUsers.map((driver) => ({
        driverId: driver._id,
        driverModel: "Driver", 
        title: notificationTitle,
        message: notificationMessage,
        image: image || null,
      }));
 
      // Combine all driver notifications
      const allDriverNotifications = [
        ...driverAuthNotifications,
        ...adminDriverNotifications,
      ];
 
      await driverNotificationModel.insertMany(allDriverNotifications);
    } else if (usersType === "User") {
      // Handle single user type (users only)
      const userTypeData = userTypeMap[usersType];
 
      if (!userTypeData) {
        return res.status(400).json({
          success: false,
          message:
            "Invalid user type provided. Use 'User', 'Drivers', or 'All'.",
        });
      }
 
      const users = await userTypeData.model.find().select("_id");
 
      const notifications = users.map((user) => ({
        [userTypeData.key]: user._id,
        title: notificationTitle,
        message: notificationMessage,
        image: image || null,
      }));
 
      await userTypeData.notificationModel.insertMany(notifications);
    } else {
      return res.status(400).json({
        success: false,
        message: "Invalid user type provided. Use 'User', 'Drivers', or 'All'.",
      });
    }
 
    res.status(200).json({
      success: true,
      message: `Notification sent successfully!`,
    });
  } catch (error) {
    console.error("Error sending notification:", error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

//create Notification
const createNotification = async (req, res) => {
  try {
    const { title, message } = req.body;

    // Validate request data
    if (!title || !message) {
      return res.status(400).json({ success: false, message: "Title and message are required." });
    }

    // Create notification document
    const notification = new adminNotificationModel({
      title,
      message,
    });

    // Save notification to the database
    await notification.save();
    return res.status(201).json({ success: true, message: "Notification created successfully." });
  } catch (error) {
    console.error("Error creating notification:", error);
    return res.status(500).json({ success: false, message: error.message });
  }
};


//✅ Get Admin Read Notifications
const getAdminReadNotification = async(req, res)=>{
  try {
    const notifications = await adminNotificationModel.find({
      isRead: true
    }).sort({ createdAt: -1 });
    return res.status(200).json({ success: true, notifications });
  } catch (error) {
    console.log(error)
    return res.status(500).json({ success: false, message: error.message });
  }
};

//✅ Get Admin Unread Notifications
const getAdminUnreadNotification = async(req, res)=>{
  try {
    const notifications = await adminNotificationModel.find({
      isRead: false
    }).sort({ createdAt: -1 });
    return res.status(200).json({ success: true, notifications });
  } catch (error) {
    console.log(error)
    return res.status(500).json({ success: false, message: error.message });
  }
};

//✅ Update Admin Status of Unread Notification
const updateAdminStatusOfUnreadNotification = async (req, res) => {
  try {
      const { id } = req.params;
      const result = await adminNotificationModel.updateOne(
          { _id: id },
          { $set: { isRead: true } }
      );

      if (result.modifiedCount === 0) {
          return res.status(404).json({
              success: false,
              message: "Notification not found or already marked as read",
          });
      }

      res
          .status(200)
          .json({ success: true, message: "Status updated successfully!" });
  } catch (error) {
      console.error(error);
      return res.status(500).json({ success: false, message: error.message });
  }
};

//✅ Get Redeem Admin Notifications
const getRedeemAdminNotifications = async (req, res) => {
  try {
    const notifications = await adminNotificationModel
      .find({})
      .sort({ createdAt: -1 })
      .lean();
 
    const formatted = await Promise.all(
      notifications.map(async (notify) => {
        const { name, vehicleImage } = await getDriverDetails(
          notify.driverId,
          notify.driverModel,
          notify.redemptionId
        );
 
        return {
          _id: notify._id,
          driverName: name,
          redeemId: notify.redemptionId,
          vehicleImage,
          title: notify.title,
          message: notify.message,
          isRead: notify.isRead,
          createdAt: formatDate(notify.createdAt),
        };
      })
    );
 
    // ✅ Only include notifications with a valid driver name and image
    const filtered = formatted.filter(
      (item) => item.driverName !== "Unknown" && item.vehicleImage
    );
 
    res.status(200).json({
      success: true,
      message: "Admin redeem notifications fetched successfully!",
      redeemNotifications: filtered,
    });
  } catch (error) {
    console.error("Error fetching admin notifications:", error);
    res.status(500).json({
      success: false,
      message: "Failed to get admin notifications",
      error: error.message,
    });
  }
};

//✅ Respond to Redemption Request
const respondToRedemptionRequest = async (req, res) => {
  const { redeemId } = req.params;
  const { action, adminNotes } = req.body;
 
  if (!["Approved", "Deny"].includes(action)) {
    return res.status(400).json({
      success: false,
      message: "Invalid action. Use 'Approved' or 'Deny'.",
    });
  }
 
  try {
    const request = await RedemptionRequest.findById(redeemId);
    if (!request) {
      return res.status(404).json({
        success: false,
        message: "Redemption request not found",
      });
    }
 
    // Only allow if current status is "Pending"
    if (request.redeemStatus !== "Pending") {
      return res.status(400).json({
        success: false,
        message: `Redemption request is already ${request.redeemStatus}`,
      });
    }
 
    // Update redeem request
    request.redeemStatus = action === "Approved" ? "Processed" : "Deny";
    if (action === "Approved") {
      request.processedAt = new Date();
    }
    if (adminNotes) {
      request.adminNotes = adminNotes;
    }
    await request.save();
 
    // ✅ Update wallet entry using walletTransactionId
    if (request.walletTransactionId) {
      const walletEntry = await DriverWallet.findById(
        request.walletTransactionId
      );
      if (walletEntry) {
        if (action === "Deny") {
          walletEntry.transactionType = "Cancel";
        }
        await walletEntry.save();
      }
    }
 
    // ✅ Update admin notification
    await adminNotificationModel.findOneAndUpdate(
      { redemptionId: request._id },
      {
        isRead: true,
        redeemStatus: request.redeemStatus,
      }
    );
 
    // ✅ Identify driver and send notification
    let driverDoc = await DriverAuth.findById(request.driverId);
    let driverModel = "DriverAuth";
 
    if (!driverDoc) {
      driverDoc = await Driver.findById(request.driverId);
      driverModel = "Driver";
    }
 
    if (driverDoc) {
      await driverNotificationModel.create({
        fullName: driverDoc.fullName || driverDoc.name || "Driver",
        driverId: driverDoc._id,
        driverModel,
        title: "Redemption Request Update",
        message:
          action === "Approved"
            ? "Your redemption request has been approved and processed."
            : "Your redemption request has been denied by admin.",
      });
    }
 
    res.status(200).json({
      success: true,
      message: `Redemption request ${action} successfully.`,
      data: request,
    });
  } catch (err) {
    console.error("Admin redemption response error:", err);
    res.status(500).json({
      success: false,
      message: "Server error during admin redemption response",
      error: err.message,
    });
  }
};
 
 
 






module.exports = {
  getUsersTypeDropdown,
  addNotification,
  createNotification,
  getAdminReadNotification,
  getAdminUnreadNotification,
  updateAdminStatusOfUnreadNotification,
  getRedeemAdminNotifications,
  respondToRedemptionRequest
};
