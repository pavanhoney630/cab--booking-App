const { v4: uuidv4 } = require('uuid');
const Ticket = require('../../models/AdminModels/ticket.model');

const createTicket = async (req, res) => {
  try {
    const { subject, message } = req.body;
    const userId = req.user.id;
    const userType = req.user.role; // 'User' | 'Driver' | 'DriverAuth'

    if (!subject || !message) {
      return res.status(400).json({ success: false, message: "Subject and message are required." });
    }

    const ticket = new Ticket({
      ticketId: uuidv4(),
      subject,
      issue: message,
      createdBy: userId,
      createdByModel: userType
    });

    await ticket.save();
    res.status(201).json({ success: true, ticket });
  } catch (error) {
    console.error('Error:', error);
    res.status(500).json({ success: false, message: error.message });
  }
};
const getMyTickets = async (req, res) => {
    try {
      const userId = req.user.id;
      const userType = req.user.role;
  
      const tickets = await Ticket.find({ createdBy: userId, createdByModel: userType }).sort({ createdAt: -1 });
      res.status(200).json({ success: true, tickets });
    } catch (error) {
      res.status(500).json({ success: false, message: error.message });
    }
  };

  module.exports = {
    createTicket,
    getMyTickets,
  };