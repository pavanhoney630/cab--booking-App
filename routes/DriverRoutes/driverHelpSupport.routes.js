const express = require('express');
const router = express.Router();
const {
  raiseTicket,
  getTickets,
  getTicketMessages,
  sendMessage,
  updateTicketStatus
} = require('../../controllers/DriverControllers/driverHelpSupport.controller');
 
const { driverAuthToken } = require('../../middlewares/driver.middleware');
 

//✅ Driver Help Support Routes
router.post('/raise-ticket', driverAuthToken,raiseTicket);
router.get('/my-tickets',driverAuthToken, getTickets);
router.get('/ticket/:ticketId/messages',driverAuthToken, getTicketMessages);
router.post('/ticket/:ticketId/message',driverAuthToken, sendMessage);
router.put('/ticket/:ticketId/status', driverAuthToken, updateTicketStatus);
 
module.exports = router;
 
 