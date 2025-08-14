const express = require('express');
const router = express.Router();
const { getDriverUserMessages, postDriverUserMessage, } = require('../../controllers/ChatController/driverUserChat.controller');
const { userValidateToken } = require('../../middlewares/user.middleware');
const { driverAuthToken } = require('../../middlewares/driver.middleware');
 
router.post('/userChat/:id', userValidateToken, postDriverUserMessage);
router.get('/userDriverChat/:id', userValidateToken, getDriverUserMessages);
router.post('/driverChat/:id', driverAuthToken, postDriverUserMessage);
router.get('/driverUserChat/:id', driverAuthToken, getDriverUserMessages);
 
 
 
module.exports = router;
 
 