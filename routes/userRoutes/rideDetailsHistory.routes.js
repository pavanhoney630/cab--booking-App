const express = require("express");
const router = express.Router();
const { getUserRideHistory } = require("../../controllers/UserController/rideHistoryDetails.controller");
const { userValidateToken } = require("../../middlewares/user.middleware");

router.get("/ride-history",userValidateToken, getUserRideHistory);

module.exports = router;
