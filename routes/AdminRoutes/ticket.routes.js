const express = require('express');
const router = express.Router();
const {
  getAllTickets,
  getMessagesByTicketId,
  updateTicketStatus
} = require('../../controllers/AdminControllers/ticket.controller');
 
router.get('/getTickets', getAllTickets);
router.get('/messages/:id', getMessagesByTicketId);
router.put('/:id/status', updateTicketStatus);
 
module.exports = router;