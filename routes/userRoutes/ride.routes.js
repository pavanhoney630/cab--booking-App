const express = require("express");
const router = express.Router();
const {
  createRide,
  getAllRides,
  getRideById,
  getUserForOptions,
  getPickupOptions,
  getRelationshipOptions,
  getValidPackages,
  normalRide,
} = require("../../controllers/UserController/ride.controller");
 
// Rental Ride Router
router.post("/planRide", normalRide);
router.post("/createRide", createRide);
router.get("/getAllRide", getAllRides)
router.get("/getRideById/:id", getRideById); 
router.get("/getAllUserForOptions", getUserForOptions);
router.get("/getAllPickupOptions", getPickupOptions);
router.get("/getAllRelationshipOptions",getRelationshipOptions);
router.get("/getAllValidPackages", getValidPackages);
 
module.exports = router;
 