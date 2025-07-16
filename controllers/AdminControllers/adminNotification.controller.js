const userModel = require("../../models/UserModels/user.model");
const userNotificationModel = require("../../models/UserModels/userNotification.model");
const driverNotificationModel = require("../../models/DriverModels/driverAdminNotification.model");
const adminNotificationModel = require("../../models/AdminModels/adminNotification.model");
const DriverWallet = require("../../models/DriverModels/driverWallet.model");
const RedemptionRequest = require("../../models/DriverModels/driverRedemption.model");
const { getDriverDetails } = require("../../utils/driverHelper");
const { formatDate } = require("../../utils/dateFormat");
const driverAuthNotificationModel = require("../../models/DriverModels/driverAuthNotification.model");
const Driver = require("../../models/AdminModels/driver.model");
const DriverAuth = require("../../models/DriverModels/driverAuth.model")


//✅ Get Users Type Dropdown
const getUsersTypeDropdown = (req, res) => {
  try {
    const usersType = ["All", "User", "Driver"];
    res.status(200).json({ success: true, usersType });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};
 
// Updated userTypeMap
// const userTypeMap = {
//   User: {
//     model: userModel,
//     key: "userId",
//     notificationModel: userNotificationModel,
//   },
//   Driver: {
//     models: [
//       {
//         model: DriverAuth,
//         key: "driverId",
//         modelName: "DriverAuth",
//       },
//       {
//         model: Driver,
//         key: "driverId",
//         modelName: "Driver",
//       },
//     ],
//     notificationModel: driverNotificationModel,
//   },
//   All: {
//     models: [
//       {
//         model: userModel,
//         notificationModel: userNotificationModel,
//         key: "userId",
//       },
//       {
//         model: DriverAuth,
//         notificationModel: driverNotificationModel,
//         key: "driverId",
//         modelName: "DriverAuth",
//       },
//       {
//         model: Driver,
//         notificationModel: driverNotificationModel,
//         key: "driverId",
//         modelName: "Driver",
//       },
//     ],
//   },
// };
 
// Updated addNotification function
const addNotification = async (req, res) => {
  try {
    const { notificationTitle, notificationMessage, usersType } = req.body;
    const image = req.file?.path;
 
    if (!notificationTitle || !notificationMessage || !usersType) {
      return res.status(400).json({
        success: false,
        message:
          "notificationTitle, notificationMessage & usersType are required.",
      });
    }
 
    const getNotificationPayload = (
      users,
      title,
      message,
      image,
      key = "userId"
    ) => {
      return users.map((user) => ({
        [key]: user._id,
        fullName: user.fullName || user.driverName || "User",
        title,
        message,
        ...(image ? { image } : {}),
      }));
    };
 
    if (usersType === "All") {
      const [users, driverAuthUsers, adminDriverUsers] = await Promise.all([
        userModel.find().select("_id fullName"),
        DriverAuth.find().select("_id fullName"),
        Driver.find().select("_id driverName"),
      ]);
 
      const userNotifications = getNotificationPayload(
        users,
        notificationTitle,
        notificationMessage,
        image,
        "userId"
      );
      const driverAuthNotifications = getNotificationPayload(
        driverAuthUsers,
        notificationTitle,
        notificationMessage,
        image,
        "driverId"
      );
      const adminDriverNotifications = getNotificationPayload(
        adminDriverUsers,
        notificationTitle,
        notificationMessage,
        image,
        "driverId"
      );
 
      await Promise.all([
        userNotificationModel.insertMany(userNotifications),
        driverAuthNotificationModel.insertMany(driverAuthNotifications),
        driverNotificationModel.insertMany(adminDriverNotifications),
      ]);
    } else if (usersType === "Driver") {
      const [driverAuthUsers, adminDriverUsers] = await Promise.all([
        DriverAuth.find().select("_id fullName"),
        Driver.find().select("_id driverName"),
      ]);
 
      const driverAuthNotifications = getNotificationPayload(
        driverAuthUsers,
        notificationTitle,
        notificationMessage,
        image,
        "driverId"
      );
      const adminDriverNotifications = getNotificationPayload(
        adminDriverUsers,
        notificationTitle,
        notificationMessage,
        image,
        "driverId"
      );
 
      await Promise.all([
        driverAuthNotificationModel.insertMany(driverAuthNotifications),
        driverNotificationModel.insertMany(adminDriverNotifications),
      ]);
    } else if (usersType === "User") {
      const users = await userModel.find().select("_id fullName");
      const userNotifications = getNotificationPayload(
        users,
        notificationTitle,
        notificationMessage,
        image,
        "userId"
      );
      await userNotificationModel.insertMany(userNotifications);
    } else {
      return res.status(400).json({
        success: false,
        message: "Invalid user type provided. Use 'User', 'Driver', or 'All'.",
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
  const { id } = req.params;
  const { action, adminNotes } = req.body;
 
  if (!["Approved", "Deny"].includes(action)) {
    return res.status(400).json({
      success: false,
      message: "Invalid action. Use 'Approved' or 'Deny'.",
    });
  }
 
  try {
    const request = await RedemptionRequest.findById(id);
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
    let driverNotificationPayload = null;
 
    if (driverDoc) {
      // Send to DriverAuthNotification collection
      driverNotificationPayload = {
        fullName: driverDoc.fullName || driverDoc.name || "Driver",
        driverId: driverDoc._id,
        title: "Redemption Request Update",
        message:
          action === "Approved"
            ? `${driverDoc.fullName}, your ₹${request.amount} redemption request has been approved and processed via ${request.redemptionMethod}.`
            : `${driverDoc.fullName}, your redemption request has been denied by admin.`,
      };
      await driverAuthNotificationModel.create(driverNotificationPayload);
    } else {
      driverDoc = await Driver.findById(request.driverId);
      if (driverDoc) {
        // Send to DriverNotification collection
        driverNotificationPayload = {
          fullName: driverDoc.driverName || driverDoc.name || "Driver",
          driverId: driverDoc._id,
          title: "Redemption Request Update",
          message:
            action === "Approved"
              ? `${driverDoc.driverName}, your ₹${request.amount} redemption request has been approved and processed via ${request.redemptionMethod}.`
              : `${driverDoc.driverName}, your redemption request has been denied by admin.`,
        };
        await driverNotificationModel.create(driverNotificationPayload);
      }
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
