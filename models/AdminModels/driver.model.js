const mongoose = require("mongoose");

const GuarantorSchema = new mongoose.Schema({
  name: { type: String, required: true },
  mobile: { type: String, required: true },
  licenseNo: { type: String, required: true },
});

const RatingSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  rating: { type: Number, required: true, min: 1, max: 5 },
  review: { type: String },
}, {trimeStamps:true});   


const DriverSchema = new mongoose.Schema(
  {
    driverName: { type: String, required: true },
    mobileNo: {
      type: Number,
      unique: true,
      required: true,
      match: [/^[0-9]{10}$/, "Mobile number must be 10 digits"],
    },
    city: { type: String, required: true },
    address: { type: String, required: true },
    email: {
      type: String,
      unique: true,
      required: [true, "Email is Required"],
      match: [/^\S+@\S+\.\S+$/, 'Invalid email format'],
    },

    image: { type: String },
    aadharNumber: { type: String, unique: true, required: true },
    aadharCardImage: { type: String,  },

    panCardNumber: { type: String, unique: true, },
    panCardImage: { type: String, },

    licenseNumber: { type: String, unique: true, },
    licenseCardImage: { type: String, },
    vehicleRCImage: { type: String,  },
    otherDocuments: {
      type: [String],
      default: [],
    },

    guarantor1: { type: GuarantorSchema, required: true },
    guarantor2: { type: GuarantorSchema, required: true },
    isDeleted: {
      type: Boolean,
      default: false,
    },
    blockedStatus: {
      type: String,
      enum: ["Active", "Blocked"],
      default: "Active",
    },
    isVerified: {
      type: Boolean,
      default: false,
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
  {
    timestamps: true,
  }
);

DriverSchema.index({ location: "2dsphere" });

DriverSchema.methods.calculateAverageRating = function () {
  if (this.ratings.length === 0) {
    this.averageRating = 0;
  } else {
    const total = this.ratings.reduce((sum, r) => sum + r.rating, 0);
    this.averageRating = total / this.ratings.length;
  }
  return this.averageRating;
};

module.exports = mongoose.model("Driver", DriverSchema);
