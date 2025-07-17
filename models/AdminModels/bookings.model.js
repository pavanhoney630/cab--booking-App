const mongoose = require("mongoose");
 
const bookingSchema = new mongoose.Schema(
  {
    bookingId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    // 📌 Customer Info
    customerName: {
      type: String,
      required: true,
      trim: true,
    },
    customerMobileNo: {
      type: Number,
      required: true,
      match: [/^[0-9]{10}$/, "Customer contact must be 10 digits"],
    },
    customerEmail: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      match: [/\S+@\S+\.\S+/, "Customer email is invalid"],
    },
 
    // 📌 Driver Info
    driverName: {
      type: String,
      required: true,
      trim: true,
    },
    driverMobileNo: {
      type: Number,
      required: true,
      match: [/^[0-9]{10}$/, " Contact Number must be 10 digits long"],
    },
    driverEmail: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      match: [/\S+@\S+\.\S+/, "Driver email is invalid"],
    },
    
    // Assigned driver reference (Driver OR DriverAuth)
    assignedDriver: {
      type: mongoose.Schema.Types.ObjectId,
      refPath: "driverModelType", // Dynamic reference to model
      default: null,
    },
 
    driverModelType: {
      type: String,
      enum: ["Driver", "DriverAuth"],
      default: null,
    },
 
    // 📌 Booking Info
    pickupLocation: {
      type: String,
      required: true,
      trim: true,
    },
    stoppage: {
      type: String,
      trim: true,
    },
    destination: {
      type: String,
      required: true,
      trim: true,
    },
    typeOfTaxi: {
      type: String,
      required: true,
    },
    totalAmount: {
      type: String,
      required: true,
      min: [0, "Amount cannot be negative"],
    },
    modeOfPayment: {
      type: String,
      enum: ["Cash", "Online"]
    },
    advancePayment: {
      type: String,
      default: "0.0",
    },
    advancePaymentDate: {
      type: String,
      default: "",
    },
    finalPayment: {
      type: String,
      default: "0.0",
    },
    finalPaymentDate: {
      type: String,
      default: "",
    },
    // 📌 New Fields from Bookings List
    bookingType: {
      type: String,
      enum: ["Online Booking", "Advance Booking"],
      default: "Advance Booking",
    },
    bookingTime: {
      type: String, // or use Date with time-only formatting if you want proper time logic
      required: true,
    },
    bookingStatus: {
      type: String,
      enum: ["Dropped", "In Process","Confirmed", "Cancelled" ,"Driver Cancelled"],
      default: "In Process",
    },
    // Add inside bookingSchema:
paymentStatus: {
  type: String,
  enum: ["Pending", "Advance Paid", "Paid"],
  default: "Pending",
},
 
razorpayAdvancePaymentId: {
  type: String,
  default: null,
},
 
razorpayFinalPaymentId: {
  type: String,
  default: null,
},
 
paymentLinkId: {
  type: String,
  default: null,
},
 
paymentLinkStatus: {
  type: String,
  enum: ["created", "paid", "cancelled", "expired"],
  default: "created",
},
 
deniedByDrivers: [
  {
    type: mongoose.Schema.Types.ObjectId,
    refPath: "deniedByModel", // dynamic ref
  },
],
deniedByModel: {
  type: String,
  enum: ["Driver", "DriverAuth"],
},
 
    // 📌 System-level
    isDeleted: {
      type: Boolean,
      default: false,
    },
     
 driverCancelReason: {
  type: String,
  enum: [
    "Long Pickup Distances",
    "Waiting Times",
    "Vehicle Issues",
    "Personal Emergencies",
    "Duplicate Booking",
    "Customer Requested Cancellation",
    "Road or Traffic Issues",
    "Others"
  ],
},
 
    
  },
  {
    timestamps: true,
  }
);
 
module.exports = mongoose.model("Booking", bookingSchema);