const mongoose = require("mongoose");
 
const driverCancellationSchema = new mongoose.Schema(
  {
    rideId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Ride", // Only Ride for now; later can also support Booking
      required: true,
    },
    driverId: {
      type: mongoose.Schema.Types.ObjectId,
      refPath: "driverModel",
      required: true,
    },
    driverModel: {
      type: String,
      required: true,
      enum: ["Driver", "DriverAuth"],
    },
    driverCancellationReason: {
      type: String,
      enum: [  "Long Pickup Distances",
    "Waiting Times",
    "Vehicle Issues",
    "Personal Emergencies",
    "Duplicate Booking",
    "Customer Requested Cancellation",
    "Road or Traffic Issues",
     "Others"
        ],
      required: true,
    },
    driverBookingStatus: {
      type: String,
      enum: ["Pending", "Completed", "Cancelled"],
      default: "Pending",
    },
  },
  { timestamps: true }
);
 
module.exports = mongoose.model("DriverCancellation", driverCancellationSchema);