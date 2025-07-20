const express = require("express");
const router = express.Router();
const {
  oneWayRideBooking,
  rentalOutStationRideBooking,
  getUserForOptions,
  getPickupOptions,
  getRelationshipOptions,
  getValidPackages,
  getAvailableCabsWithFare,
  confirmRideBooking,
  payAdvancePayment,
  verifyAdvancePayment,
  getRemainingPayment,
  payRemainingPayment,
  getRideBookingById,
} = require("../../controllers/UserController/ride.controller");
const { userValidateToken } = require("../../middlewares/user.middleware");

// Rental Ride Router
router.post("/bookRide", userValidateToken, oneWayRideBooking);
router.post(
  "/bookRentalOrOutstation",
  userValidateToken,
  rentalOutStationRideBooking
);
router.get(
  "/getAvailableCabsWithFare",
  userValidateToken,
  getAvailableCabsWithFare
);

router.post(
  "/confirmRideBooking/:rideId",
  userValidateToken,
  confirmRideBooking
);
router.post(
  "/payAdvancePayment/:rideId",
  userValidateToken,
  payAdvancePayment
);
router.get(
  "/verifyAdvancePayment",
  userValidateToken,
  verifyAdvancePayment
);
// router.get("/getRideBookingById/:id", getRideBookingById);
router.get("/getAllUserOptions", getUserForOptions);
router.get("/getAllPickupOptions", getPickupOptions);
router.get("/getAllRelationshipOptions", getRelationshipOptions);
router.get("/getAllValidPackages", getValidPackages);
// router.get("/getRemainingPayment/:rideId", userValidateToken, getRemainingPayment);
router.post("/payRemainingPayment/:rideId", userValidateToken, payRemainingPayment);
// router.get("/getRideBookingById/:rideId", userValidateToken,  getRideBookingById);
module.exports = router;
