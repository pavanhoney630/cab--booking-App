const jwt = require("jsonwebtoken");
const DriverAuthModel = require("../../models/DriverModels/driverAuth.model");
const DriverModel = require("../../models/AdminModels/driver.model");
const VehicleTypeModel = require("../../models/AdminModels/vehicleType.model");
const { extractTextFromImage, extractAadharNumber } = require("../../utils/ocrUtils");

//✅ Signup
const signupDriver = async (req, res) => {
  try {
    const { fullName, mobileNo, email, gender, DOB, vehicleType, upiId, registrationNo, drivingLicenseNo } = req.body;
 
    console.log("Signup Request Body:", req.body);
 
    // --- Validate required fields ---
    const missingFields = [];
    if (!fullName) missingFields.push("Full Name");
    if (!mobileNo) missingFields.push("Mobile Number");
    if (!email) missingFields.push("Email");
    if (!gender) missingFields.push("Gender");
    if (!DOB) missingFields.push("Date of Birth");
    if (!vehicleType) missingFields.push("Vehicle Type");
    if (!upiId) missingFields.push("UPI ID");
 
    if (missingFields.length > 0) {
      return res.status(400).json({
        success: false,
        message: `Missing required field(s): ${missingFields.join(", ")}`,
      });
    }
 
    // --- Phone validation ---
    if (!/^[6-9]\d{9}$/.test(String(mobileNo))) {
      return res.status(400).json({ success: false, message: "Invalid mobile number format." });
    }
 
    // --- Check admin registration ---
    const adminDriver = await DriverModel.findOne({ mobileNo });
    if (adminDriver) {
      return res.status(400).json({
        success: false,
        message: "You are already registered by admin. Please login directly.",
      });
    }
 
    // --- Check self-registered ---
    const existingUser = await DriverAuthModel.findOne({ mobileNo, isVerified: true });
    if (existingUser) {
      return res.status(400).json({
        success: false,
        message: "Driver already exists with this mobile number",
      });
    }
 
    // --- Validate UPI ID format ---
    if (upiId && !/^[\w.-]+@[\w]{3,}$/.test(upiId)) {
      return res.status(400).json({ success: false, message: "Invalid UPI ID format. Example: name@upi or abc@oksbi" });
    }
 
    // --- Validate DOB ---
    let dobDate;
    if (DOB) {
      const [day, month, year] = DOB.split('-').map(Number);
      dobDate = new Date(year, month - 1, day);
 
      if (isNaN(dobDate.getTime())) {
        return res.status(400).json({ success: false, message: "DOB must be in DD-MM-YYYY format" });
      }
 
      const age = new Date().getFullYear() - dobDate.getFullYear();
      if (age < 18) {
        return res.status(400).json({ success: false, message: "Driver must be at least 18 years old" });
      }
    }
 
    // --- Validate Vehicle Type ---
    const validVehicleType = await VehicleTypeModel.findOne({ vehicleType });
    if (!validVehicleType) {
      const allTypes = await VehicleTypeModel.find().select("vehicleType").lean();
      const allowedVehicleTypes = allTypes.map(t => t.vehicleType);
      return res.status(400).json({
        success: false,
        message: `Invalid vehicleType. Allowed types: ${allowedVehicleTypes.join(', ')}`,
      });
    }
 
    // --- Validate Registration Number ---
    if (registrationNo && !/^[A-Z]{2}\d{2}[A-Z]{2}\d{4}$/.test(registrationNo)) {
      return res.status(400).json({ success: false, message: "Invalid registration number format. Example: MH12AB1234" });
    }
 
    // --- Validate Driving License Number ---
    if (drivingLicenseNo && !/^[A-Z]{2}\d{2}\s\d{11,13}$/.test(drivingLicenseNo)) {
      return res.status(400).json({ success: false, message: "Invalid driving license number. Example: MH12 12345678901" });
    }
 
    // --- File Uploads ---
    const fileFields = ['vehicleImage', 'aadharCardImage', 'licenceCardImage', 'registrationImage'];
    const uploadedFiles = {};
    let hasFiles = false;
    for (const field of fileFields) {
      if (req.files?.[field]?.[0]) {
        uploadedFiles[field] = req.files[field][0].path;
        hasFiles = true;
      }
    }
 
    if (!hasFiles) {
      return res.status(400).json({ success: false, message: "No files uploaded. Please upload at least one file." });
    }
 
    // --- Extract Aadhaar Number from Aadhaar Card Image ---
    let extractedAadharNumber = null;
 
if (uploadedFiles.aadharCardImage) {
  const aadharPath = uploadedFiles.aadharCardImage; // could be local path or Cloudinary URL
  const text = await extractTextFromImage(aadharPath);
  const number = extractAadharNumber(text);
 
  if (!number) {
    return res.status(400).json({ success: false, message: "Unable to extract Aadhaar number from image" });
  }
 
  extractedAadharNumber = number;
}
 
    // --- Create Driver ---
    const newDriver = await DriverAuthModel.create({
      fullName,
      mobileNo,
      email,
      gender,
      DOB: dobDate,
      vehicleType,
      upiId,
      registrationNo,
      drivingLicenseNo,
      aadharNumber: extractedAadharNumber,
      ...uploadedFiles,
      isVerified: false
    });
 
    return res.status(200).json({
      success: true,
      message: "Driver profile created successfully",
      data: newDriver,
    });
 
  } catch (error) {
    console.error(error);
    return res.status(500).json({ success: false, message: "Server Error", error: error.message });
  }
};
 

//✅ login
const loginDriver = async (req, res) => {
  try {
    const { mobileNo, lat, lng } = req.body;
 
    if (!mobileNo)
      return res.status(400).json({ message: "Phone number is required" });
 
    // if (lat == null || lng == null)
    //   return res.status(400).json({ message: "Latitude and longitude are required" });
 
    const isValidPhone = /^[6-9]\d{9}$/.test(mobileNo);
    if (!isValidPhone) {
      return res.status(400).json({ success: false, message: "Invalid mobile number format." });
    }
 
    const [adminDriver, selfRegisteredDriver] = await Promise.all([
      DriverModel.findOne({ mobileNo }),
      DriverAuthModel.findOne({ mobileNo }),
    ]);
 
    // ✅ Admin Driver => login directly without OTP
    if (adminDriver) {
      // Update.location
      // adminDriver.location = {
      //   type: "Point",
      //   coordinates: [lng, lat] // [longitude, latitude]
      // };
      await adminDriver.save();
 
      const payload = {
        id: adminDriver._id,
        driverType: "Driver"
      };
 
      const token = jwt.sign(payload, process.env.JWT_SECRET);
 
      return res.status(200).json({
        success: true,
        message: "Login successful (admin-added driver)",
        driverId: adminDriver._id,
        driverName: adminDriver.driverName,
        mobileNo: adminDriver.mobileNo,
        image: adminDriver.image || "",
        token,
        driverType: "Driver",
        isAdminAddedDriver: true
      });
    }
 
    // ✅ Self-Registered Driver => Send OTP
    if (!selfRegisteredDriver) {
      return res.status(404).json({ success: false, message: "User not found" });
    }
 
    // Update location for self-registered driver
    // selfRegisteredDriver.location = {
    //   type: "Point",
    //   coordinates: [lng, lat]
    // };
    await selfRegisteredDriver.save();
 
    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    const otpExpiresAt = new Date(Date.now() + 5 * 60 * 1000);
 
    await DriverAuthModel.updateOne(
      { mobileNo },
      { otp, otpExpiresAt }
    );
 
    return res.status(200).json({
      message: "OTP sent successfully",
      success: true,
      data: { otp, mobileNo },
      isAdminAddedDriver: false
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
    if (!mobileNo || !otp) {
      return res.status(400).json({
        success: false,
        message: "Mobile number and OTP are required"
      });
    }

    // Check in both models
    const [adminDriver, authDriver] = await Promise.all([
      DriverModel.findOne({ mobileNo }),
      DriverAuthModel.findOne({ mobileNo })
    ]);

    const driver = adminDriver || authDriver;
    const driverType = adminDriver ? 'Driver' : 'DriverAuth';

    if (!driver) {
      return res.status(404).json({
        success: false,
        message: "Driver not found"
      });
    }

    if (driver.otp !== Number(otp)) {
      return res.status(400).json({
        success: false,
        message: "Invalid OTP"
      });
    }

    if (driver.otpExpiresAt < new Date()) {
      return res.status(400).json({
        success: false,
        message: "OTP expired"
      });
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

    const payload = {
      id: driver._id,
      driverType // Include driver type in JWT payload
    };
    const token = jwt.sign(payload, process.env.JWT_SECRET);

    return res.status(200).json({
      success: true,
      message: "OTP verified successfully",
      driverId: driver._id,
      driverName: driver.driverName || driver.fullName,
      mobileNo: driver.mobileNo,
      image: driver.image || driver.vehicleImage,
      token,
      driverType,
      ...(isRegistered && { isRegistered: true })
    });
  } catch (error) {
    console.error(error);
    return res.status(500).json({
      success: false,
      message: error.message
    });
  }
};



//✅ Get Driver Profile
const getDriverProfile = async (req, res) => {
  try {
    const driverId = req.driver;
    if (!driverId) {
      return res.status(400).json({ message: "Driver ID is required" });
    }

    const driver = await DriverAuthModel.findById(driverId).select("-otp -otpExpiresAt").lean()

    if (!driver) {
      return res.status(404).json({ message: "Driver not found" });
    }

    if (driver.DOB) {
      const d = new Date(driver.DOB);
      const day = String(d.getDate()).padStart(2, '0');
      const month = String(d.getMonth() + 1).padStart(2, '0');
      const year = d.getFullYear();
      driver.DOB = `${day}-${month}-${year}`;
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

    const driver = await DriverAuthModel.findOne({ mobileNo });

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
    const driverId = req.driver.id;
 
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
  const [day, month, year] = updates.DOB.split('-').map(Number);
  const dobDate = new Date(year, month - 1, day);
 
  if (isNaN(dobDate.getTime())) {
    return res.status(400).json({ success: false, message: "DOB must be in DD-MM-YYYY format" });
  }
 
  const today = new Date();
  let age = today.getFullYear() - dobDate.getFullYear();
  const m = today.getMonth() - dobDate.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < dobDate.getDate())) {
    age--;
  }
 
  if (age < 18) {
    return res.status(400).json({ success: false, message: "Driver must be at least 18 years old" });
  }
 
  updates.DOB = dobDate;
}
 
    
 
    // ✅ Vehicle Type validation
    if (updates.vehicleType) {
      const validVehicleType = await VehicleTypeModel.findOne({ vehicleType: updates.vehicleType });
      if (!validVehicleType) {
        const allTypes = await VehicleTypeModel.find().select("_id vehicleType").lean();
        const allowedVehicleTypes = allTypes.map((type) => type.vehicleType);
        return res.status(400).json({
          success: false,
          message: `Invalid vehicleType. Allowed types: ${allowedVehicleTypes.join(', ')}`
        });
      }
    }
 
    // ✅ Registration Number validation
    if (updates.registrationNo && !/^[A-Z]{2}\d{2}[A-Z]{2}\d{4}$/.test(updates.registrationNo)) {
      return res.status(400).json({ success: false, message: "Invalid registration number format. Example: MH12AB1234" });
    }
 
    // ✅ Driving License Number validation
    if (updates.drivingLicenseNo && !/^[A-Z]{2}\d{2}\s\d{11,13}$/.test(updates.drivingLicenseNo)) {
      return res.status(400).json({
        success: false,
        message: "Invalid driving license number. Example: MH12 12345678901"
      });
    }
 
    // ✅ Aadhaar Number validation (only if not extracting from image)
    if (updates.aadharNumber && !/^\d{12}$/.test(updates.aadharNumber)) {
      return res.status(400).json({ success: false, message: "Invalid Aadhar number. Must be a 12-digit number." });
    }
 
    // ✅ UPI ID validation
    if (updates.upiId && !/^[\w.-]+@[\w]{3,}$/.test(updates.upiId)) {
      return res.status(400).json({ success: false, message: "Invalid UPI ID format. Example: name@upi or abc@oksbi" });
    }
 
    // ✅ File Uploads and Aadhaar OCR
    if (req.files) {
      const fileFields = ['vehicleImage', 'aadharCardImage', 'licenceCardImage', 'registrationImage'];
      for (const field of fileFields) {
        if (req.files[field]?.[0]?.path) {
          updates[field] = req.files[field][0].path;
 
          // Extract Aadhaar number if it's the Aadhaar image
          if (field === 'aadharCardImage') {
            try {
              const text = await extractTextFromImage(updates[field]);
              const number = extractAadharNumber(text);
              if (!number) {
                return res.status(400).json({ success: false, message: "Unable to extract Aadhaar number from image" });
              }
              updates.aadharNumber = number;
            } catch (err) {
              return res.status(400).json({ success: false, message: "Failed to extract Aadhaar number", error: err.message });
            }
          }
        }
      }
    }
 
    if (!Object.keys(updates).length) {
      return res.status(400).json({
        success: false,
        message: "No valid fields provided for update"
      });
    }
 
    const updatedDriver = await DriverAuthModel.findByIdAndUpdate(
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
 
    // Format DOB to DD-MM-YYYY
    if (updatedDriver.DOB) {
      const d = new Date(updatedDriver.DOB);
      updatedDriver.DOB = `${String(d.getDate()).padStart(2, '0')}-${String(d.getMonth() + 1).padStart(2, '0')}-${d.getFullYear()}`;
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

//✅ Get Driver Auth Dropdown
const getDriverAuthDropdown = async (req, res) => {
  try {
    const { search } = req.query;

    const searchRegex = search ? new RegExp(search, "i") : null;

    // Build queries
    const driverAuthQuery = { isVerified: true, isDeleted: false };
    if (searchRegex) {
      driverAuthQuery.fullName = { $regex: searchRegex };
    }

    const adminDriverQuery = { isVerified: true, isDeleted: false };
    if (searchRegex) {
      adminDriverQuery.driverName = { $regex: searchRegex };
    }

    // Fetch both drivers in parallel
    const [authDrivers, adminDrivers] = await Promise.all([
      DriverAuthModel.find(driverAuthQuery).select("_id fullName email mobileNo isVerified"),
      DriverModel.find(adminDriverQuery).select("_id driverName email mobileNo isVerified"),
    ]);

    // Normalize both results into common format
    const formattedDrivers = [
      ...authDrivers.map(driver => ({
        id: driver._id,
        name: driver.fullName,
        email: driver.email,
        mobileNo: driver.mobileNo || null,
        isVerified: driver.isVerified,
        // source: "DriverAuth",
      })),
      ...adminDrivers.map(driver => ({
        id: driver._id,
        name: driver.driverName,
        email: driver.email,
        mobileNo: driver.mobileNo || null,
        isVerified: driver.isVerified,
        // source: "Driver",
      })),
    ];

    res.status(200).json({
      success: true,
      message: "Driver dropdown fetched successfully",
      drivers: formattedDrivers,
    });
  } catch (error) {
    console.error("Error fetching combined drivers:", error.message);
    res.status(500).json({
      success: false,
      message: "Failed to fetch combined drivers",
      error: error.message,
    });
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
  getDriverAuthDropdown,
}