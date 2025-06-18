const express = require("express");
const router = express.Router();
const { createTicket, getMyTickets } = require("../../controllers/UserController/userSupport.controller");
const { userValidateToken } = require("../../middlewares/user.middleware");

// Create a new support ticket
router.post("/createTicket", userValidateToken, createTicket);

// Get all tickets for the logged-in user
router.get("/getMyTickets", userValidateToken, getMyTickets);

module.exports = router;
