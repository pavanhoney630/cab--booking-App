const express = require("express");
const router = express.Router();
const { getBookingsByType, handleDriverResponse, getUserBookingRideById, verifyRideBookingOTP, driverReachLocation } = require("../../controllers/DriverControllers/getBookingType.controller");
const { driverAuthToken } = require("../../middlewares/driver.middleware");

router.get("/getBookingType", driverAuthToken, getBookingsByType);
router.post("/rideResponse/:bookingId", driverAuthToken, handleDriverResponse);
router.get("/getUserBookingRideById/:id", driverAuthToken, getUserBookingRideById);
router.post("/verifyOtp/:rideId", driverAuthToken, verifyRideBookingOTP);
router.post("/driverReachLocation/:bookingId", driverAuthToken, driverReachLocation);

module.exports = router;