const Ticket = require('../../models/AdminModels/ticket.model');
const Message = require('../../models/ChatModel/messages.model');
const Admin = require('../../models/AdminModels/admin.model');
const DriverModel = require('../../models/AdminModels/driver.model');
const DriverAuthModel = require('../../models/DriverModels/driverAuth.model');
const mongoose = require('mongoose');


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
    const requesterId = req.driver._id; // from auth middleware

    // Identify driver type
    const adminDriver = await DriverModel.findById(requesterId);
    const selfDriver = await DriverAuthModel.findById(requesterId);

    let userType = "";
    // let raisedByName = "";
    // let raisedByPhone = "";
    let driverId = undefined;      // use undefined so field is not stored at all
    let driverAuthId = undefined;

    if (adminDriver) {
      // Admin-added driver
      userType = "Driver";
      driverId = adminDriver._id;
      // raisedByName = adminDriver.driverName || '';
      // raisedByPhone = adminDriver.mobileNo || '';

      // 🚫 Prevent duplicate open tickets for this driver
      const openTicket = await Ticket.findOne({
        driverId: adminDriver._id,
        status: { $ne: 'Solved' }
      });
      if (openTicket) {
        return res.status(400).json({ message: 'You already have an active ticket. Please wait until it is resolved.' });
      }

    } else if (selfDriver) {
      // Self-registered driver
      userType = "DriverAuth";
      driverAuthId = selfDriver._id;
      // raisedByName = selfDriver.fullName || '';
      // raisedByPhone = selfDriver.mobileNo || '';

      // 🚫 Prevent duplicate open tickets for this driverAuth
      const openTicket = await Ticket.findOne({
        driverAuthId: selfDriver._id,
        status: { $ne: 'Solved' }
      });
      if (openTicket) {
        return res.status(400).json({ message: 'You already have an active ticket. Please wait until it is resolved.' });
      }

    } else {
      return res.status(404).json({ message: 'Driver not found in either model' });
    }

    // Assign an admin
    const assignedAdmin = await Admin.findOne();
    if (!assignedAdmin) return res.status(500).json({ message: 'No admin available to assign' });

    // Check ticketId uniqueness
    const existingTicket = await Ticket.findOne({ ticketId });
    if (existingTicket) return res.status(400).json({ message: 'Ticket already exists' });

    // Create new ticket (only including relevant driver field)
    const newTicket = new Ticket({
      ticketId,
      issue,
      ...(driverId ? { driverId } : {}),
      ...(driverAuthId ? { driverAuthId } : {}),
      userType,
      adminId: assignedAdmin._id
    });

    await newTicket.save();

    return res.status(201).json({
      success: true,
      message: 'Ticket Raised Successfully',
      ticket: newTicket
    });

  } catch (err) {
    console.error('❌ Error raising ticket:', err);
    return res.status(500).json({ message: 'Failed to Raise Ticket' });
  }
};


 
 
 
//✅ Get all tickets raised by a driver (for now, dummy - real would use driverId)
const getTickets = async (req, res) => {
  try {
    const driverId = req.driver._id;
    
    console.log('Fetching tickets for driver:', driverId,);
 
    const tickets = await Ticket.find({
      $or:[
        {driverId:driverId},
        {driverAuthId:driverId}
      ]
    }).sort({ createdAt: -1 });
    console.log('Tickets:', tickets);
 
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
 
 
//✅ Get messages related to a ticket
const getTicketMessages = async (req, res) => {
  try {
    const { ticketId } = req.params;
    const messages = await Message.find({ ticketId }).sort({ createdAt: 1 });
    return res.status(200).json({ messages, success: true });
  } catch (err) {
    console.error('Error fetching messages:', err);
    return res.status(500).json({ message: 'Failed to fetch Ticket Messages' });
  }
};
 
//✅ Send a message to a ticket
const sendMessage = async (req, res) => {
  try {
    const { ticketId } = req.params;
    const { content } = req.body;

    const driverId = req.driver._id; // from auth middleware
    const senderType = req.driver.type || 'Driver';

    if (!content) {
      return res.status(400).json({ message: "Message content is required" });
    }

    if(!mongoose.Types.ObjectId.isValid(ticketId)){
      return res.status(400).json({ message: "Invalid ticket ID" });
    }
    // ✅ Validate ticket exists
    const ticket = await Ticket.findById(ticketId);
    if (!ticket) return res.status(404).json({ message: "Ticket not found" });

    // ✅ Find the assigned admin's _id from the ticket
    const admin = await Admin.findById(ticket.adminId);
    if (!admin) return res.status(404).json({ message: "Admin not found for this ticket" });

    // ✅ Create and save message
    const newMessage = new Message({
      ticketId,
      senderId: driverId,
      senderType,
      receiverId: admin._id,      // actual ObjectId
      receiverType: 'Admin',
      content,
      read: false
    });

    await newMessage.save();

    res.status(201).json({ 
      success: true,
      message:"Message sent Successfully", 
      newMessage 
    });

  } catch (err) {
    console.error("Message send error:", err);
    res.status(500).json({ message: "Failed to send Message" });
  }
};


module.exports = {
  raiseTicket,
  getTickets,
  getTicketMessages,
  sendMessage,

};