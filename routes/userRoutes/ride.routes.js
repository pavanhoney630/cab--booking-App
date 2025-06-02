const express = require("express");
const router = express.Router();
const {
  normalOneWayRideBooking ,
  rentalOutStationRideBooking,
  getAllRidesBooking,
  getRideBookingById,
  getUserForOptions,
  getPickupOptions,
  getRelationshipOptions,
  getValidPackages,
} = require("../../controllers/UserController/ride.controller");
 
// Rental Ride Router
router.post("/bookRide", normalOneWayRideBooking)
router.post("/bookRentalOrOutstation", rentalOutStationRideBooking);
router.get("/getAllRideBooking", getAllRidesBooking)
router.get("/getRideBookingById/:id", getRideBookingById); 
router.get("/getAllUserOptions", getUserForOptions);
router.get("/getAllPickupOptions", getPickupOptions);
router.get("/getAllRelationshipOptions",getRelationshipOptions);
router.get("/getAllValidPackages", getValidPackages);
 
module.exports = router;
 