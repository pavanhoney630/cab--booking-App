const mongoose = require('mongoose');
 
const driverUserMessageSchema = new mongoose.Schema({
  senderId: {
    type: mongoose.Schema.Types.ObjectId,
    required: true,
  },
  senderType: {
    type: String,
    enum: ['User', 'Driver', "DriverAuth"],
    required: true,
  },
  receiverId: {
    type: mongoose.Schema.Types.ObjectId,
    required: true,
  },
  receiverType: {
    type: String,
    enum: ['User', 'Driver', "DriverAuth"],
    required: true,
  },
  content: {
    type: String,
    required: true,
  },
  bookingId: {
    type: String,
    required: true,
  },
  read: {
    type: Boolean,
    default: false,
  },
}, { timestamps: true });
 
module.exports = mongoose.model('DriverUserMessage', driverUserMessageSchema);