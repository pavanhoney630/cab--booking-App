const mongoose = require('mongoose');
 
const messageSchema = new mongoose.Schema({
  ticketId: { type: String, required: true },
 
  senderId: { type: mongoose.Schema.Types.ObjectId},
  senderType: { type: String, enum: ['User', 'Driver', 'DriverAuth','Admin'] },
 
 
  receiverId: { type: mongoose.Schema.Types.ObjectId },
  receiverType: { type: String, enum: ['User', 'Driver', 'DriverAuth','Admin']},

 
  content: { type: String, required: true },
  read: { type: Boolean, default: false }
}, { timestamps: true });
 
module.exports = mongoose.model('Messages', messageSchema);