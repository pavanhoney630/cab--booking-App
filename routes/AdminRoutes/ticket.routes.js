const express = require('express');
const router = express.Router();
const {
  getAllTickets,
  getMessagesByTicketId,
  updateTicketStatus,
  GetalluserType
} = require('../../controllers/AdminControllers/ticket.controller');
 
router.get('/getAllTickets', getAllTickets);
router.get('/getMessagesById/:ticketId', getMessagesByTicketId);
router.put('/updatedTicketStatus/:ticketId', updateTicketStatus);
router.get('/getAllUserType', GetalluserType);
 
module.exports = router;