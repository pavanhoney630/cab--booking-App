const mongoose = require("mongoose");

const RatingSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  rating: { type: Number, required: true, min: 1, max: 5 },
  review: { type: String },
}, {trimeStamps:true});   
 


const DriverAuthSchema = new mongoose.Schema(
  {
    fullName: {
      type: String,
      required: true,
    },
    mobileNo: {
      type: Number,
      required: true,
    },
    email: {
      type: String,
      required: true,
    },
    gender: {
      type: String,
      enum: ["Male", "Female", "Others"],
    },
    DOB: {
      type: Date,
    },
    vehicleType: {
      type: String,
    },
   registrationNo: { type: String },
    registrationImage: { type: String },
 
 
    // ✅ Driving License
    drivingLicenseNo: { type: String },
    licenceCardImage: { type: String },
   
 
    // ✅ Aadhar
    aadharNumber: { type: String },
    aadharCardImage: { type: String },
    extractedAadharNumber: { type: String }, // OCR extracted
 
    image: {
      type: String,
      default:
        "https://static.vecteezy.com/system/resources/previews/020/911/740/non_2x/user-profile-icon-profile-avatar-user-icon-male-icon-face-icon-profile-icon-free-png.png",
    },
    upiId: {
      type: String,
    },
    vehicleImage: {
      type: String,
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
    isDeleted: {
      type: Boolean,
      default: false,
    },
    blockedStatus: {
      type: String,
      enum: ["Active", "Blocked"],
      default: "Active",
    },
    location: {
      type: {
        type: String,
        enum: ['Point'],
        default: 'Point'
      },
      coordinates: {
        type: [Number],
        default: [0, 0], // [longitude, latitude]
      }
    },
    ratings: [RatingSchema],
    averageRating: { type: Number, default: 2.5 },
  },
  { timestamps: true }
);

DriverAuthSchema.index({ location: "2dsphere" });

DriverAuthSchema.methods.calculateAverageRating = function () {
  if (this.ratings.length === 0) {
    this.averageRating = 0;
  } else {
    const total = this.ratings.reduce((sum, r) => sum + r.rating, 0);
    this.averageRating = total / this.ratings.length;
  }
  return this.averageRating;
};

module.exports = mongoose.model("DriverAuth", DriverAuthSchema);
