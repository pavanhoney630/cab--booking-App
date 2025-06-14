const { Schema, model } = require("mongoose");

const driverNotificationSchema = new Schema(
  {
    fullName: {
      type: String,
      required: false,
    },
    driverId: {
      type: Schema.Types.ObjectId,
      ref: "DriverAuth", // still support for existing system
    },
    driverRefId: {
      type: Schema.Types.ObjectId,
      ref: "Driver", // for admin-added drivers
    },
    title: {
      type: String,
      required: true,
    },
    message: {
      type: String,
      required: true,
    },
    image: {
      type: String,
    },
    isRead: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true }
);

module.exports = model("DriverNotification", driverNotificationSchema);
