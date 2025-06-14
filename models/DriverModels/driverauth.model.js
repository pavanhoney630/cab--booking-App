const mongoose = require("mongoose");

const DriverAuthSchema = new mongoose.Schema({
  fullName: {
    type: String,
    required: true
  },
  mobileNo: {
    type: Number,
    required: true
  },
  email: {
    type: String,
    required: true
  },
  gender: {
    type: String,
    enum: ["Male", "Female", "Others"],
  },
  DOB: {
    type: Date,
    default: ""
  },
  vehicleType: {
    type: String,
    default: ""
  },
  driverAddress:{
    type:String,
    default:""
  },
  registrationNo: {
    type: String,
    default: ""
  },
  registrationImage: {
    type: String,

    default: ""
  },
  drivingLicenseNo: {
    type: String,

    default: ""
  },
  licenceCardImage: { type: String, },

  aadharNumber: {
    type: String,

    default: ""
  },
  aadharCardImage: {
    type: String,
    default: ""
  },
  upiId: {
    type: String,

    default: ""
  },
  vehicleImage: {
    type: String,
    default: ""
  },
  otp: {
    type: Number,
  },
  otpExpiresAt: {
    type: Date,
  },
  isVerified: {
    type: Boolean,
    default: false,
  },

}, { timestamps: true })

module.exports = mongoose.model("DriverAuth", DriverAuthSchema);
