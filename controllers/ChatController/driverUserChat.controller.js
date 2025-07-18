const DriverUserMessage = require('../../models/ChatModel/driverUserChat.model');
 
const getDriverUserMessages = async (req, res) => {
  try {
    const { bookingId } = req.params;
 
    const currentUserId = req.user?.id || req.user?._id || req.auth?.id;
 
    if (!bookingId || !currentUserId) {
      return res.status(400).json({
        success: false,
        message: 'Booking ID and user ID are required',
      });
    }
 
    // ✅ Mark unread messages as read for this user
    await DriverUserMessage.updateMany(
      { bookingId, receiverId: currentUserId, read: false },
      { $set: { read: true } }
    );
 
    // ✅ Fetch all messages for the booking
    const messages = await DriverUserMessage.find({ bookingId }).sort({ createdAt: 1 });
 
    // ✅ Optionally enrich message for frontend clarity
    const enriched = messages.map((msg) => ({
      ...msg.toObject(),
      senderTypeInfo: msg.senderType,
    }));
 
    return res.status(200).json({
      success: true,
      messages: enriched,
    });
  } catch (error) {
    console.error('❌ Error in getDriverUserMessages:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to fetch messages',
    });
  }
};
 
 
module.exports = {
  getDriverUserMessages,
};
  