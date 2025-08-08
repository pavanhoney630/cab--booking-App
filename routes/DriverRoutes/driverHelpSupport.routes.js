const express = require('express');
const router = express.Router();
const {
  raiseTicket,
  getTickets,
  getTicketMessages,
  sendMessage,
} = require('../../controllers/DriverControllers/driverHelpSupport.controller');
 
const { driverAuthToken } = require('../../middlewares/driver.middleware');
 

//✅ Driver Help Support Routes
router.post('/raise-ticket', driverAuthToken,raiseTicket);
router.get('/getAllMyTickets',driverAuthToken, getTickets);
router.get('/ticket/:ticketId/messages',driverAuthToken, getTicketMessages);
router.post('/message/:ticketId',driverAuthToken, sendMessage);

 
module.exports = router;
 
 