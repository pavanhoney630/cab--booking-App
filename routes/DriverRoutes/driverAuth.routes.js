const express = require("express");
const router = express.Router();
const {
  signupDriver,
  loginDriver,
  verifyOtpDriver,
  getDriverProfile,
  resendDriverOtp,
  updateDriverProfile,
  logout,
} = require("../../controllers/DriverControllers/driverAuth.controller");
const { upload } = require("../../config/cloudinary");
const { driverAuthToken } = require("../../middlewares/driver.middleware");


//✅ Driver Auth Routes
router.post("/signup", signupDriver);
router.post("/login", loginDriver);
router.post("/verify-otp", verifyOtpDriver);
router.get("/getDriverProfile", driverAuthToken, getDriverProfile);
router.post("/resend-otp", resendDriverOtp);
router.put(
  "/updateDriverProfile",
  driverAuthToken,
  upload.fields([
    { name: "image", maxCount: 1 },
    { name: "aadharCardImage", maxCount: 1 },
    { name: "panCardImage", maxCount: 1 },
    { name: "licenceCardImage", maxCount: 1 },
    { name: "vehicleRCImage", maxCount: 1 },
    { name: "otherDocuments", maxCount: 5 },
  ]),
  updateDriverProfile
);
router.post("/logout", driverAuthToken, logout);
module.exports = router;
