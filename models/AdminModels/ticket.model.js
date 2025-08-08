const mongoose = require('mongoose');

 
const ticketSchema = new mongoose.Schema({
  ticketId: {
    type: String,
    unique: true,
    required: true,
  },
 
  issue: {
    type: String,
    required: true,
  },
 
  status: {
    type: String,
    enum: ['Ongoing', 'Solved'],
    default: 'Ongoing',
  },
 
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    // required: true,
    userType:"User",
    ref:"User"
  },
  driverId: {
    type: mongoose.Schema.Types.ObjectId,
    // required: true,
    userType:"Driver",
    ref:"Driver"
  },
  driverAuthId: {
    type: mongoose.Schema.Types.ObjectId,
    // required: true,
    userType:"DriverAuth",
    ref:"DriverAuth"
  },

  adminId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Admin',
  },
 
  userType: {
    type: String,
    enum: ['User', 'Driver', 'DriverAuth'],
    required: true
  },
 
  raisedByName: {
    type: String,
    
  },
 
  raisedByPhone: {
    type: String,
   
  }
 
}, { timestamps: true });
 
module.exports = mongoose.model('Ticket', ticketSchema);