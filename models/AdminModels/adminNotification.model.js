const { Schema, model, mongoose } = require("mongoose");
 
const adminNotificationSchema = new Schema(
  {
    driverId: {
      type: mongoose.Schema.Types.ObjectId,
    },
    driverModel: {
      type: String,
 
      enum: ["Driver", "DriverAuth"],
    },
 
    redeemStatus: {
      type: String,
      enum: ["Pending", "Approved", "Deny", "Processed"],
      default: "Pending",
    },
 
    redemptionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "RedemptionRequest",
    },
    title: {
      type: String,
    },
    message: {
      type: String,
    },
 
    isRead: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true }
);
 
const adminNotificationModel = model(
  "adminNotification",
  adminNotificationSchema
);
module.exports = adminNotificationModel;