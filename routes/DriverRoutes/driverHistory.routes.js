const express = require("express");
const router = express.Router();
const { getDriverHistory, getDriverRideHistoryById } = require("../../controllers/DriverControllers/driverRideHistory.controller");
const { driverAuthToken } = require("../../middlewares/driver.middleware");

router.get("/getDriverRideHistory", driverAuthToken, getDriverHistory);
router.get("/getDriverRideHistoryById/:id", driverAuthToken, getDriverRideHistoryById);

module.exports = router;