const express = require('express');
const router = express.Router();
const {
  raiseTicket,
  getTickets,
  // getTicketMessages,
  sendMessage,
  updateTicketStatus
} = require('../../controllers/UserController/userHelpSupport.controller');
 
const { userValidateToken } = require('../../middlewares/user.middleware');
 

//✅ User Help Support Routes
router.post('/raise-ticket', userValidateToken,raiseTicket);
router.get('/getTickets',userValidateToken, getTickets);
// router.get('/ticket/:ticketId/messages',userValidateToken, getTicketMessages);
router.post('/sendMessage/:ticketId',userValidateToken, sendMessage);
router.put('/updateStatus/:ticketId', userValidateToken, updateTicketStatus);
 
module.exports = router;
 
 