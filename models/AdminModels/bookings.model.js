const mongoose = require("mongoose");
 
const bookingSchema = new mongoose.Schema(
  {
    // 📌 Customer Info
    customerName: {
      type: String,
      required: true,
      trim: true,
    },
    customerMobileNo: {
      type: String,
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
      type: String,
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
      enum: [
        "Auto",
        "Bike",
        "HatchBack",
        "Sedan",
        "SUV",
        "MPV",
      ],
    },
    amount: {
      type: Number,
      required: true,
      min: [0, "Amount cannot be negative"],
    },
    modeOfPayment: {
      type: String,
      enum: ["Cash", "Card", "Online", "UPI"],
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
      enum: ["Dropped", "In Process", "Cancelled"],
      default: "In Process",
    },
 
    // 📌 System-level
    isDeleted: {
      type: Boolean,
      default: false,
    },

    
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model("Booking", bookingSchema);
