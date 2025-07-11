const Ticket = require('../../models/AdminModels/ticket.model');
const Message = require('../../models/ChatModel/messages.model');
 
// ✅ Get All Tickets
const getAllTickets = async (req, res) => {
  try {
    const tickets = await Ticket.find({})
    console.log(tickets)
      .populate('userId', 'fullName phoneNumber') 
 
      .sort({ createdAt: -1 }) 
      .lean();
 
    res.status(200).json({ success: true, tickets });
  } catch (err) {
    console.error('Get all tickets error:', err);
    res.status(500).json({ success: false, message: 'Failed to fetch tickets' });
  }
};
 
// ✅ Get Messages By Ticket ID
const getMessagesByTicketId = async (req, res) => {
  const { ticketId } = req.params;
 
  try {
    const ticketMessages = await Message.find({ ticketId }).sort({ createdAt: 1 });
    return res.status(200).json({ 
       success: true,
       message: 'Ticket Messages fetched successfully',
       ticketMessages,
       });
  } catch (err) {
    console.error('Error fetching messages:', err);
    return res.status(500).json({ success: false, message: 'Failed to fetch Ticket Messages' });
  }
};
 
// ✅ Update Ticket Status
const updateTicketStatus = async (req, res) => {
  const { ticketId } = req.params;
  const { status } = req.body;
 
  if (!['Ongoing', 'Solved'].includes(status)) {
    return res.status(400).json({ success: false, message: 'Invalid status value' });
  }
 
  try {
    const updated = await Ticket.findOneAndUpdate(
      { ticketId },
      { status },
      { new: true }
    );
 
    if (!updated) {
      return res.status(404).json({ success: false, message: 'Ticket not found' });
    }
 
    res.status(200).json({ success: true, ticket: updated });
  } catch (err) {
    console.error('Update ticket status error:', err);
    res.status(500).json({ success: false, message: 'Failed to update status' });
  }
};
 
module.exports = {
  getAllTickets,
  getMessagesByTicketId,
  updateTicketStatus
}
 
 
 