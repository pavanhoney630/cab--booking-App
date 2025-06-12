const Ticket = require('../../models/AdminModels/ticket.model');
const { v4: uuidv4 } = require('uuid');
const Message = require('../../models/ChatModel/messages.model');

const createTicket = async (req, res) => {
    try {
      const userId = req.user.id;         // Extracted from auth middleware
      const userType = req.user.role;     // 'Driver' or 'User'
      const { subject, message } = req.body;
  
      if (!subject || !message) {
        return res.status(400).json({ success: false, message: "Subject and message are required." });
      }
  
      const ticketId = uuidv4(); // Unique ticket ID for reference and socket room
  
      const newTicket = new Ticket({
        ticketId,
        createdBy: userId,
        createdByModel: userType,
        subject,
        status:'Ongoing',
      });
  
      await newTicket.save();
  
      await Message.create({
        ticketId: ticketId,               // Associated via UUID
        senderId: userId,
        senderType: userType,
        receiverType: 'Admin',           // Assuming Admin is always the receiver
        content: message,
        read: false
      });
  
      return res.status(201).json({ success: true, ticket: newTicket, ticketId });
    } catch (error) {
      console.error('Create ticket error:', error);
      return res.status(500).json({ success: false, error: error.message });
    }
  };
  
  const getDriverTickets = async (req, res) => {
    try {
      const driverId = req.params.driverId;
      const tickets = await Ticket.find({ createdBy: driverId, createdByModel: 'Driver' }).sort({ createdAt: -1 });
      return res.status(200).json({ success: true, tickets });
    } catch (err) {
      return res.status(500).json({ success: false, error: err.message });
    }
  };
  
  const getTicketsMessages = async (req, res) => {
    try {
      const userId = req.user.id;
      const userType = req.user.role;
  
      const tickets = await Ticket.find({
        createdBy: userId,
        createdByModel: userType,
      }).sort({ createdAt: -1 });
  
      return res.status(200).json({ success: true, tickets });
    } catch (error) {
      console.error('Get tickets error:', error);
      return res.status(500).json({ success: false, error: error.message });
    }
  };

module.exports = {
  createTicket,
  getDriverTickets,
  getTicketsMessages,
};