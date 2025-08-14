const Booking = require('../../models/AdminModels/bookings.model');
const Ride = require('../../models/UserModels/ride.model');
const DriverUserMessage = require('../../models/ChatModel/driverUserChat.model');
 
 //✅ Post Driver User Message
const postDriverUserMessage = async (req, res) => {
  try {
    const { id } = req.params;
    const { message, receiverId, receiverType } = req.body;
 
    const currentUserId =
      req.user?.id || req.user?._id || req.auth?.id || req.driver?._id;
 
    const senderType = req.user
      ? "User"
      : req.auth?.modelType || "DriverAuth";
 
    if (!id || !currentUserId || !message || !receiverId || !senderType || !receiverType) {
      return res.status(400).json({
        success: false,
        message: "Chat ID and all required message fields are needed",
      });
    }
 
    let bookingId, rideId, bookingNumber;
 
    const bookingDoc = await Booking.findById(id).select("bookingId");
    if (bookingDoc) {
      bookingId = bookingDoc._id;
      bookingNumber = bookingDoc.bookingId;
    } else {
      const rideDoc = await Ride.findById(id).select("rideBookingId");
      if (rideDoc) {
        rideId = rideDoc._id;
        bookingNumber = rideDoc.rideBookingId;
      } else {
        return res.status(404).json({
          success: false,
          message: "No booking or ride found for the given ID",
        });
      }
    }
 
    const messageData = {
      bookingNumber,
      senderId: currentUserId,
      receiverId,
      receiverType,
      content: message,
      senderType,
      read: false,
    };
 
    if (bookingId) messageData.bookingId = bookingId;
    if (rideId) messageData.rideId = rideId;
 
    const newMessage = new DriverUserMessage(messageData);
    await newMessage.save();
 
    return res.status(201).json({
      success: true,
      message: "Message sent successfully",
      newMessage,
    });
 
  } catch (error) {
    console.error("❌ Error in postDriverUserMessage:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to send message",
    });
  }
}; 


// ✅ Get all messages for either booking OR ride
const getDriverUserMessages = async (req, res) => {
  try {
    const { id } = req.params; // Could be Booking ID or Ride ID
 
    if (!id) {
      return res.status(400).json({
        success: false,
        message: "Booking or Ride ID is required",
      });
    }
 
    let bookingId, rideId, bookingNumber;
 
    // Try Booking first
    const bookingDoc = await Booking.findById(id).select("bookingId");
    if (bookingDoc) {
      bookingId = bookingDoc._id;
      bookingNumber = bookingDoc.bookingId;
    } 
    // If not Booking, try Ride
    else {
      const rideDoc = await Ride.findById(id).select("rideBookingId");
      if (rideDoc) {
        rideId = rideDoc._id;
        bookingNumber = rideDoc.rideBookingId;
      } else {
        return res.status(404).json({
          success: false,
          message: "No booking or ride found for the given ID",
        });
      }
    }
 
    // Build query based on whether it's a booking or a ride
    const query = bookingId
      ? { bookingId: bookingId }
      : { rideId: rideId };
 
    const messages = await DriverUserMessage.find(query)
      .sort({ createdAt: 1 }) // oldest to newest
      .lean();
 
    return res.status(200).json({
      success: true,
      message:"Get Messages Fetched Successfully",
      bookingNumber,
      messages,
    });
 
  } catch (error) {
    console.error("❌ Error in getDriverUserMessages:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch messages",
    });
  }
};
 
module.exports = {
  postDriverUserMessage,
  getDriverUserMessages,
};