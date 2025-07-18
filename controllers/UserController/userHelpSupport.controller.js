const Ticket = require('../../models/AdminModels/ticket.model');
const Message = require('../../models/ChatModel/messages.model');
const Admin = require('../../models/AdminModels/admin.model');
// Generate auto ticket ID with prefix
const generateTicketId = async () => {
  const PREFIX = '9676886';
  const lastTicket = await Ticket.findOne().sort({ createdAt: -1 });
 
  let number = 1;
  if (lastTicket && lastTicket.ticketId) {
    const lastNum = parseInt(lastTicket.ticketId.slice(PREFIX.length), 10);
    number = lastNum + 1;
  }
 
  const padded = String(number).padStart(3, '0');
  return `${PREFIX}${padded}`;
};

//✅ Raise a new support ticket
const raiseTicket = async (req, res) => {
  try {
    const { issue } = req.body;
    if (!issue) return res.status(400).json({ message: 'Issue is required' });
 
    const ticketId = await generateTicketId();
 
    // ✅ Step 1: Get a default or first available admin
    const assignedAdmin = await Admin.findOne();
    if (!assignedAdmin) return res.status(500).json({ message: 'No admin available to assign' });
 
    const ticketData = {
      ticketId,
      issue,
      userId: req.user._id,
      userType: 'User',
      adminId: assignedAdmin._id
    };
 
    // ✅ Only add origin if it's a Driver
    if (req.user.type === 'Driver') {
      ticketData.origin = req.user.origin || 'SelfRegistered';
    }
 
    const newTicket = new Ticket(ticketData);
    await newTicket.save();
 
    return res.status(201).json({ success: true, ticket: newTicket });
  } catch (err) {
    console.error('Error raising ticket:', err);
    return res.status(500).json({ message: 'Failed to Raise Ticket' });
  }
};
 
 
//✅ Get all tickets raised by a driver (for now, dummy - real would use driverId)
const getTickets = async (req, res) => {
  try {
    const userId = req.user._id;
    
    console.log('Fetching tickets for user:', userId,);
 
    const tickets = await Ticket.find({ userId}).sort({ createdAt: -1 });
 
    return res.status(200).json({ 
     success: true,
     message: 'All Tickets fetched successfully',
     tickets
     });
  } catch (err) {
    console.error('Error fetching tickets:', err);
    return res.status(500).json({ message: 'Failed to fetch Tickets' });
  }
};
 
 
//✅ Send a message to a ticket
const sendMessage = async (req, res) => {
  try {
    const { ticketId } = req.params;
    const { content } = req.body;
 
    // Simulated driverId from auth middleware (you must implement it)
   const userId = req.user._id // replace this with req.user.id
    const senderType = req.user.type || 'User';
    const senderRefModel = req.user.type || 'User';

 
    if (!content) {
      return res.status(400).json({ message: "Message content is required" });
    }
 
    // ✅ Validate that ticket exists
    const ticketExists = await Ticket.findOne({ ticketId });
    if (!ticketExists) return res.status(404).json({ message: "Ticket not found" });
 
    // ✅ Create and save message
    const newMessage = new Message({
      senderId: userId,
      senderType,
      content,
      senderRefModel,
      ticketId,
      read: false
    });
 
    await newMessage.save();
 
    res.status(201).json({ 
      success: true, 
      message: 'Message sent successfully',
      newMessage });
 
  } catch (err) {
    console.error("Message send error:", err);
    res.status(500).json({ message: "Failed to send Message" });
  }
};
 
//✅ Update Ticket Status
const updateTicketStatus = async (req, res) => {
  try {
    const { ticketId } = req.params;
    const { status } = req.body;
 
    if (!['Ongoing', 'Solved'].includes(status)) {
      return res.status(400).json({ message: 'Invalid status' });
    }
 
    const updatedTicket = await Ticket.findOneAndUpdate(
      { ticketId },
      { status },
      { new: true }
    );
 
    if (!updatedTicket) {
      return res.status(404).json({ message: 'Ticket not found' });
    }
 
    res.status(200).json({ success: true, ticket: updatedTicket });
  } catch (err) {
    console.error('Error updating ticket status:', err);
    res.status(500).json({ message: 'Failed to Update TicketStatus' });
  }
};
 
module.exports = {
  raiseTicket,
  getTickets,
  sendMessage,
  updateTicketStatus
};