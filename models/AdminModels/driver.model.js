const mongoose = require("mongoose");

const GuarantorSchema = new mongoose.Schema({
  name: { type: String, required: true },
  mobile: { type: String, required: true },
  licenseNo: { type: String, required: true },
});

const DriverSchema = new mongoose.Schema({
  driverName: { type: String, required: true },
  mobileNo: { type: String, required: true },
  city: { type: String, required: true },
  address: { type: String, required: true },
  email: { type: String, unique: true, required: true },

  image: { type: String },
  aadharNumber: { type: String, required: true },
  aadharCardImage: { type: String, required: true },

  panCardNumber: { type: String, required: true },
  panCardImage: { type: String, required: true },

  licenceCardImage: { type: String, required: true },
  vehicleRCImage: { type: String, required: true },
  otherDocuments: {
    type: [String],
    default: [],
  },

  guarantor1: { type: GuarantorSchema, required: true },
  guarantor2: { type: GuarantorSchema, required: true },

  createdAt: { type: Date, default: Date.now },
});

module.exports = mongoose.model("Driver", DriverSchema);
