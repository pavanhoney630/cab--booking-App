const driverNotificationModel = require("../../models/DriverModels/driverAdminNotification.model");
const driverAuthNotificationModel = require("../../models/DriverModels/driverAuthNotification.model");
const {
    getUnreadNotificationCount,
    fetchNotifications,
    updateNotificationStatus,
    updateAllNotificationsStatus,
} = require("../../utils/notification");

 

//✅ Driver Notification Controller
const getDriverNotificationCount = async (req, res) => {
    try {
      const driver = req.driver;
   
      // ✅ Detect the correct model based on driver's structure
      const model = driver?.driverName
        ? driverNotificationModel       // Admin-added driver
        : driverAuthNotificationModel;  // Self-registered driver
   
      const count = await getUnreadNotificationCount(
        model,
        driver,
        "driverId"
      );
   
      return res.status(200).json({ success: true, count });
   
    } catch (error) {
      console.error("❌ Error in getDriverNotificationCount:", error);
      return res.status(500).json({ success: false, message: error.message });
    }
};
 
//✅ Driver Read Notifications Controller
const getDriverReadNotifications = async (req, res) => {
    try {
      const driver = req.driver;
   
      const model = driver?.driverName
        ? driverNotificationModel
        : driverAuthNotificationModel;
   
      const notifications = await fetchNotifications(
        model,
        driver,
        true, // ✅ read notifications
        "driverId"
      );
   
      if (notifications.length === 0) {
        return res.status(404).json({
          success: false,
          message: "No read notifications found.",
        });
      }
   
      return res.status(200).json({ success: true, notifications });
    } catch (error) {
      console.error("❌ Error in getDriverReadNotifications:", error);
      return res.status(500).json({ success: false, message: error.message });
    }
  };

  
//✅ Driver Unread Notifications Controller
const getDriverUnreadNotifications = async (req, res) => {
    try {
      const driver = req.driver;
   
      const model = driver?.driverName
        ? driverNotificationModel
        : driverAuthNotificationModel;
   
      const notifications = await fetchNotifications(
        model,
        driver,
        false, // ✅ unread notifications
        "driverId"
      );
   
      if (notifications.length === 0) {
        return res.status(404).json({
          success: false,
          message: "No unread notifications found.",
        });
      }
   
      return res.status(200).json({ success: true, notifications });
    } catch (error) {
      console.error("❌ Error in getDriverUnreadNotifications:", error);
      return res.status(500).json({ success: false, message: error.message });
    }
  };
 
//✅ Driver Update Status of Unread Notification Controller
const updateDriverStatusOfUnreadNotification = async (req, res) => {
    try {
      const driver = req.driver;
 
      const model = driver?.driverName
        ? driverNotificationModel
        : driverAuthNotificationModel;
 
      const { id } = req.params;
 
        const result = await updateNotificationStatus(
            model,
            id,
            driver,
            "driverId",
            "driverAuthId"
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

//✅ Update Driver All Status Of Unread Notification Controller
const updateDriverAllStatusOfUnreadNotification = async (req, res) => {
    try {
      const driver = req.driver;
 
      const model = driver?.driverName
        ? driverNotificationModel
        : driverAuthNotificationModel;
 
        const result = await updateAllNotificationsStatus(
            model,
            driver,
            "driverId"
        );
 
        if (result.modifiedCount === 0) {
            return res.status(404).json({
                success: false,
                message: "No unread notifications found",
            });
        }
 
        res.status(200).json({
            success: true,
            message: `${result.modifiedCount} notifications marked as read.`,
        });
    } catch (error) {
        console.error(error);
        return res.status(500).json({ success: false, message: error.message });
    }
};

//✅ Get All Driver Notifications Controller
const getAllDriverNotifications = async (req, res) => {
    try {
      const driver = req.driver;
   
      // ✅ Determine model based on driver's schema (no isVerified flag)
      let model;
      if (driver?.driverName) {
        // Means this is admin-added (Driver model)
        model = driverNotificationModel;
      } else {
        // Means this is self-registered (DriverAuth model)
        model = driverAuthNotificationModel;
      }
   
      const notifications = await model.find(
        { driverId: driver._id },
        {
          fullName: 1,
          title: 1,
          message: 1,
          isRead: 1,
          createdAt: 1,
          updatedAt: 1,
        }
      ).sort({ createdAt: -1 });
   
      if (!notifications || notifications.length === 0) {
        return res.status(404).json({
          success: false,
          message: "No notifications found for this driver",
        });
      }
   
      return res.status(200).json({
        success: true,
        notifications,
      });
   
    } catch (error) {
      console.error("❌ Error in getAllDriverNotifications:", error);
      return res.status(500).json({
        success: false,
        message: "Server error while fetching notifications",
      });
    }
  };
   
 
module.exports = {
    getDriverNotificationCount,
    getDriverReadNotifications,
    getDriverUnreadNotifications,
    updateDriverStatusOfUnreadNotification,
    updateDriverAllStatusOfUnreadNotification,
    getAllDriverNotifications,
};