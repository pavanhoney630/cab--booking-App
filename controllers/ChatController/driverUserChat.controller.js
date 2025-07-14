const DriverUserMessage = require('../../models/ChatModel/driverUserChat.model');
 
const getDriverUserMessages = async (req, res) => {
  try {
    const { bookingId } = req.params;
 
    if (!bookingId) {
      return res.status(400).json({ success: false, message: 'Booking ID is required' });
    }
 
    const messages = await DriverUserMessage.find({ bookingId }).sort({ createdAt: 1 });
 
    res.status(200).json({ success: true, messages });
  } catch (error) {
    console.error('Fetch driver-user chat error:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch messages' });
  }
};
 
module.exports = {
  getDriverUserMessages,
};
  