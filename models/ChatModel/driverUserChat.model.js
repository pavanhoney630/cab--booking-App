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
    type: mongoose.Schema.Types.ObjectId,
    ref:"Booking"
  },
  rideId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Ride',

  },
  bookingNumber: { type: String },
  read: {
    type: Boolean,
    default: false,
  },
}, { timestamps: true });

module.exports = mongoose.model('DriverUserMessage', driverUserMessageSchema);