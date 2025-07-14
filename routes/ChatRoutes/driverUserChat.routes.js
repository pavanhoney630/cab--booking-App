const express = require('express');
const router = express.Router();
const { getDriverUserMessages } = require('../../controllers/ChatController/driverUserChat.controller');
 
router.get('/driver-user/:bookingId', getDriverUserMessages);
 
module.exports = router;