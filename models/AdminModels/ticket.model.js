const mongoose = require('mongoose');

const ticketSchema = new mongoose.Schema({
  ticketId: { type: String, unique: true },
  issue: { type: String },
  status: { type: String, enum: ['Ongoing', 'Solved'], default: 'Ongoing' }
}, { timestamps: true });

module.exports = mongoose.model('Ticket', ticketSchema);
