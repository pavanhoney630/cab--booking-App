const mongoose = require("mongoose");

const DriverAuthSchema = new mongoose.Schema({
    fullName:{
        type:String,
        required:true
    },
    mobileNo:{
        type:Number,
        required:true
    },
    email:{
        type:String,
        required:true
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
    
}, {timestamps:true})

module.exports = mongoose.model("DriverAuth", DriverAuthSchema);
