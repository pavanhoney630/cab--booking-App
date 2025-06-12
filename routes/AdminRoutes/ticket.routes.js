const express = require("express");
const router = express.Router();

const { createTicket, getDriverTickets, getTicketsMessages } = require("../../controllers/AdminControllers/ticket.controller");
const { userValidateToken } = require("../../middlewares/user.middleware");

router.post("/create",userValidateToken, createTicket);
router.get("/driver", getDriverTickets);
router.get("/messages", getTicketsMessages);

module.exports = router;
