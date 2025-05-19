const express = require("express");
const {
  registerUser,
  loginUser,
  sendPhoneOTP,
  verifyPhoneOTP,
} = require("../../controllers/UserController/user.controller");



const router = express.Router();


router.route("/signup").post(registerUser);
// router.route("/login").post(loginUser);

router.post("/send-phone-otp", sendPhoneOTP);
router.post("/verify-phone-otp", verifyPhoneOTP);


module.exports = router;