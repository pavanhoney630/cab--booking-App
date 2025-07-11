const mongoose = require('mongoose');

const messageSchema = new mongoose.Schema({
  ticketId: { type: String, required: true },

  senderId: { type: mongoose.Schema.Types.ObjectId, required: true },
  senderType: { type: String, enum: ['User', 'Driver', 'DriverAuth'], required: true },
  senderRefModel: { type: String, enum: ['User', 'Driver', 'DriverAuth'], required: true },

  receiverId: { type: mongoose.Schema.Types.ObjectId },
  receiverType: { type: String, enum: ['User', 'Driver', 'DriverAuth']},
  receiverRefModel: { type: String, enum: ['User', 'Driver', 'DriverAuth']},

  content: { type: String, required: true },
  read: { type: Boolean, default: false }
}, { timestamps: true });

module.exports = mongoose.model('Messages', messageSchema);
