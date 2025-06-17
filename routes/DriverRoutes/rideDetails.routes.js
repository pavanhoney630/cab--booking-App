const express = require("express");
const { getOngoingRideDetails } = require("../../controllers/DriverControllers/getRideDetails.controller");
const router = express.Router();




//✅ Driver Auth Routes
router.get("/getOngoingRideDetails/:rideId", getOngoingRideDetails);


module.exports = router;
