const express = require("express");
const router = express.Router();
const {
  oneWayRideBooking ,
  rentalOutStationRideBooking,
  getAllRidesBooking,
  getRideBookingById,
  getUserForOptions,
  getPickupOptions,
  getRelationshipOptions,
  getValidPackages,
  getAvailableCabsWithFare,
  confirmRideBooking,
} = require("../../controllers/UserController/ride.controller");
const { userValidateToken } = require("../../middlewares/user.middleware");
 
// Rental Ride Router
router.post("/bookRide", userValidateToken, oneWayRideBooking)
router.post("/bookRentalOrOutstation", userValidateToken, rentalOutStationRideBooking);
router.get("/getAvailableCabsWithFare", userValidateToken, getAvailableCabsWithFare);
router.get("/getAllRideBooking", getAllRidesBooking)
router.post("/confirmRideBooking/:rideId", userValidateToken, confirmRideBooking);
router.get("/getRideBookingById/:id", getRideBookingById); 
router.get("/getAllUserOptions", getUserForOptions);
router.get("/getAllPickupOptions", getPickupOptions);
router.get("/getAllRelationshipOptions",getRelationshipOptions);
router.get("/getAllValidPackages", getValidPackages);
 
module.exports = router;
 