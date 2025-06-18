const express = require("express");
const router = express.Router();
const { createTicket, getMyTickets } = require("../../controllers/DriverControllers/driverSupport.controller");
const { driverAuthToken } = require("../../middlewares/driver.middleware");

router.post("/createTicket",driverAuthToken, createTicket);
router.get("/getMyTickets",driverAuthToken, getMyTickets);

module.exports = router;
