const jwt = require("jsonwebtoken");
const DriverModel = require("../../models/DriverModels/driverauth.model");



//✅ Signup
const signupDriver = async (req, res) => {
  try {
    const { fullName, mobileNo, email } = req.body;

    // Validate required fields
    const missingFields = [];
    if (!fullName) missingFields.push("Full Name");
    if (!mobileNo) missingFields.push("Mobile Number");
    if (!email) missingFields.push("Email");


    if (missingFields.length > 0) {
      return res.status(400).json({
        success: false,
        message: `Missing required field(s): ${missingFields.join(", ")}`,
      });
    }

    const isValidPhone = /^[6-9]\d{9}$/.test(mobileNo);
    if (!isValidPhone) {
      return res
        .status(400)
        .json({ success: false, message: "Invalid mobile number format." });
    }

    const existingUser = await DriverModel.exists({
      mobileNo,
      isVerified: true,
    });
    if (existingUser) {
      return res.status(400).json({
        success: false,
        message: "User already exists with this mobile number",
      });
    }

    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    const otpExpiresAt = new Date(Date.now() + 5 * 60 * 1000); // 5 minutes expiry

    const notVerifiedUser = await DriverModel.findOne({
      mobileNo,
      isVerified: false,
    });
    if (notVerifiedUser) {
      await DriverModel.findOneAndUpdate(
        { mobileNo },
        { otp, otpExpiresAt, fullName }
      );
    } else {
      const newUser = new DriverModel({
        fullName,
        mobileNo,
        email,
        otp,
        otpExpiresAt,
      });
      await newUser.save();
    }

    return res.status(201).json({
      success: true,
      message: "OTP sent successfully.",
      isForRegistration: true,
      data: { otp, mobileNo },
    });
  } catch (error) {
    console.error("Register Error:", error);
    res.status(500).json({ success: false, message: "Internal server error" });
  }
};

//✅ login
const loginDriver = async (req, res) => {
  try {
    const { mobileNo } = req.body;
    if (!mobileNo)
      return res.status(400).json({ message: "Phone number is required" });

    const isValidPhone = /^[6-9]\d{9}$/.test(mobileNo);
    if (!isValidPhone) {
      return res
        .status(400)
        .json({ success: false, message: "Invalid mobile number format." });
    }

    // Check if user exists
    const user = await DriverModel.findOne({ mobileNo });

    if (!user) {
      return res
        .status(404)
        .json({ success: false, message: "User not found" });
    }

    if (!user.isVerified) {
      return res.status(403).json({
        success: false,
        message:
          "User is not verified. Please complete OTP verification during registration.",
      });
    }

    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    const otpExpiresAt = new Date(Date.now() + 5 * 60 * 1000); // 5 minutes expiry

    user.otp = otp;
    user.otpExpiresAt = otpExpiresAt;
    await user.save();

    return res
      .status(200)
      .json({
        message: "OTP sent successfully",
        success: true,
        data: { otp, mobileNo },
      });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: error.message });
  }
};

//✅ verifyOtp
const verifyOtpDriver = async (req, res) => {
  try {
    const { mobileNo, otp } = req.body;
    if (!mobileNo || !otp)
      return res
        .status(400)
        .json({ message: "mobileNo number and OTP are required" });

    const driver = await DriverModel.findOne({ mobileNo });

    if (!driver) {
      return res.status(404).json({ message: "Driver not found" });
    }

    if (driver.otp !== Number(otp)) {
      return res.status(400).json({ message: "Invalid OTP" });
    }

    if (driver.otpExpiresAt < new Date()) {
      return res.status(400).json({ message: "OTP expired" });
    }

    // OTP verified → clear otp
    driver.otp = null;
    driver.otpExpiresAt = null;

    let isRegistered = false;
    if (!driver.isVerified) {
      driver.isVerified = true;
      isRegistered = true;
    }

    await driver.save();

    const payload = { id: driver._id };
    const token = jwt.sign(payload, process.env.JWT_SECRET);

    return res.status(200).json({
      success: true,
      message: "OTP verified successfully",
      driverId: driver._id,
      driverName: driver.driverName,
      drivermobileNo: driver.mobileNo,
      driverImage: driver.image,
      token,
      ...(isRegistered && { isRegistered: true })
    });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ success: false, message: error.message });
  }
};



//✅ Get Driver Profile
const getDriverProfile = async (req, res) => {
  try {
    const driverId = req.driver;
    if (!driverId) {
      return res.status(400).json({ message: "Driver ID is required" });
    }

    const driver = await DriverModel.findById(driverId).select("-otp -otpExpiresAt")

    if (!driver) {
      return res.status(404).json({ message: "Driver not found" });
    }

    res.status(200).json({
      message: "Driver profile fetched successfully",
      data: driver,
    });
  } catch (error) {
    console.error("Get Driver Profile Error:", error);
    res.status(500).json({
      message: "Something went wrong while fetching driver profile",
      error: error.message,
    });
  }
};


//✅ Resend OTP
const resendDriverOtp = async (req, res) => {
  try {
    const { mobileNo } = req.body;
    if (!mobileNo)
      return res.status(400).json({ message: "Phone number is required" });

    const driver = await DriverModel.findOne({ mobileNo });

    if (!driver) {
      return res.status(404).json({ message: "Driver not found" });
    }

    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    const otpExpiresAt = new Date(Date.now() + 5 * 60 * 1000);


    // Update OTP
    driver.otp = otp;
    driver.otpExpiresAt = otpExpiresAt;
    await driver.save();

    return res.status(200).json({
      message: "OTP resent successfully",
      success: true,
      data: { otp },
    });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ success: false, message: error.message });
  }
};


//✅ Update Driver Profile
const updateDriverProfile = async (req, res) => {
  try {
    const driverId = req.driver._id;

    const allowedUpdates = [
      'fullName', 'mobileNo', 'email', 'gender', 'DOB',
      'vehicleType', 'registrationNo', 'drivingLicenseNo',
      'aadharNumber', 'upiId'
    ];

    const updates = Object.fromEntries(
      Object.entries(req.body).filter(([key]) => allowedUpdates.includes(key))
    );

    // ✅ Direct field validations
    if (updates.DOB) {
      const dob = new Date(updates.DOB);
      const age = new Date().getFullYear() - dob.getFullYear();
      if (isNaN(dob.getTime()) || age < 18) {
        return res.status(400).json({ success: false, message: "DOB must be a valid date and user must be at least 18 years old" });
      }
    }

    if (updates.registrationNo && !/^[A-Z]{2}\d{2}[A-Z]{2}\d{4}$/.test(updates.registrationNo)) {
      return res.status(400).json({ success: false, message: "Invalid registration number format. Example: MH12AB1234" });
    }

   // Update this line in updateDriverProfile function
if (updates.drivingLicenseNo && !/^[A-Z]{2}\d{2}\s\d{11,13}$/.test(updates.drivingLicenseNo)) {
  return res.status(400).json({ 
    success: false, 
    message: "Invalid driving license number. Example: MH12 12345678901" 
  });
}

    if (updates.aadharNumber && !/^\d{12}$/.test(updates.aadharNumber)) {
      return res.status(400).json({ success: false, message: "Invalid Aadhar number. Must be a 12-digit number." });
    }

    if (updates.upiId && !/^[\w.-]+@[\w]{3,}$/.test(updates.upiId)) {
      return res.status(400).json({ success: false, message: "Invalid UPI ID format. Example: name@upi or abc@oksbi" });
    }

    // File uploads
    if (req.files) {
      const fileFields = ['vehicleImage', 'aadharCardImage', 'licenceCardImage', 'registrationImage'];
      fileFields.forEach(field => {
        if (req.files[field]?.[0]?.path) {
          updates[field] = req.files[field][0].path;
        }
      });
    }

    if (!Object.keys(updates).length) {
      return res.status(400).json({
        success: false,
        message: "No valid fields provided for update"
      });
    }

    const updatedDriver = await DriverModel.findByIdAndUpdate(
      driverId,
      { $set: updates },
      {
        new: true,
        runValidators: true,
        lean: true,
      }
    ).select('-otp -otpExpiresAt');

    if (!updatedDriver) {
      return res.status(404).json({
        success: false,
        message: "Driver not found"
      });
    }

    return res.status(200).json({
      success: true,
      message: "Driver profile updated successfully",
      data: updatedDriver
    });
  } catch (error) {
    console.error("Update Driver Profile Error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to update driver profile",
      error: error.message
    });
  }
};



//✅ logout
const logout = async (req, res) => {
  try {
    res.clearCookie("token");
    res.status(200).json({ message: "Driver Logout successfully", success: true });
  } catch (error) {
    console.error("Server Error:", error);
    res
      .status(500)
      .json({ message: "Something went wrong while logging out driver", success: false, error: error.message });
  }
};
module.exports = {
  signupDriver,
  loginDriver,
  verifyOtpDriver,
  getDriverProfile,
  resendDriverOtp,
  updateDriverProfile,
  logout,
};