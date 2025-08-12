const socketio = require('socket.io');
const Message = require('../models/ChatModel/messages.model');
const DriverUserMessage = require('../models/ChatModel/driverUserChat.model');
 
 
 
let io;
 
const initializeSocket = (server) => {
  io = socketio(server, {
    cors: {
      origin: ["http://localhost:5173"], // Update in prod
      methods: ["GET", "POST"],
    },
  });
 
  io.on('connection', (socket) => {
    console.log(`✅ New client connected: ${socket.id}`);
 
    socket.onAny((event, ...args) => {
      console.log(`📡 EVENT: ${event}, args`);
    });
 
    // 🔹 TICKET-BASED CHAT (Support ↔ User/Driver)
    socket.on('joinChat', async (data) => {
      try {
        const { userId, userType, room: ticketId } = data;
        if (!userId || !userType || !ticketId) {
          return socket.emit('error', { message: 'Missing userId, userType, or ticketId' });
        }
 
        socket.join(ticketId);
        console.log(`🛎️ ${userType} [${userId}] joined ticket room: ${ticketId}`);
 
        await Message.updateMany(
          { receiverId: userId, ticketId, read: false },
          { $set: { read: true } }
        );
 
        socket.emit('joinedChat', { success: true, room: ticketId });
        
      } catch (error) {
        console.error('❌ Join chat error:', error);
        socket.emit('error', { message: 'Failed to join chat' });
      }
    });
 
   socket.on('sendMessage', async (data) => {
  try {
    const {
      senderId,
      senderType,
      content,
      ticketId,
      senderRefModel
    } = data;
 
    if (!senderId || !senderType || !senderRefModel || !content || !ticketId) {
      return socket.emit('error', { message: 'Missing required fields' });
    }
 
    const validTypes = ['User', 'Driver', 'Support'];
    if (!validTypes.includes(senderType)) {
      return socket.emit('error', { message: 'Invalid senderType' });
    }
 
    const isValidObjectId = (id) => /^[a-f\d]{24}$/i.test(id);
    if (!isValidObjectId(ticketId)) {
      return socket.emit('error', { message: 'Invalid ticketId format' });
    }
 
    const Ticket = Message.db.model('Ticket');
    const ticket = await Ticket.findById(ticketId);
 
    if (!ticket) {
      return socket.emit('error', { message: 'Ticket not found' });
    }
 
    let receiverId, receiverType;
    if (senderType === 'Support') {
      receiverId = ticket.userId;
      receiverType = ticket.userType;
    } else {
      receiverId = ticket.adminId;
      receiverType = 'Support';
    }
 
    const newMessage = new Message({
      senderId,
      senderType,
      senderRefModel,
      receiverId,
      receiverType,
      content,
      ticketId: ticketId,
      read: false,
    });
 
    console.log(`📥 New message from ${senderType} [${senderId}] in ticket [${ticketId}]:`, content);
 
    const savedMessage = await newMessage.save();
 
    io.to(ticket._id.toString()).emit('newMessage', savedMessage);
    console.log(`📤 Message sent to ticket room [${ticket._id}]`, savedMessage);
 
  } catch (error) {
    console.error('❌ Message send error:', error);
    socket.emit('error', { message: 'Failed to send message' });
  }
});
 
 
 
 
    // 🔹 BOOKING-BASED CHAT (Driver ↔ User)
    socket.on('joinDriverUserChatRoom', async (data) => {
      const { bookingId, userId, userType } = data;
 
      if (!bookingId || !userId || !userType) {
        console.log("❌ Missing join data:", data);
        return socket.emit('error', { message: 'Missing bookingId, userId, or userType' });
      }
 
      socket.join(bookingId);
      console.log(`✅ ${userType} [${userId}] joined booking room: ${bookingId}`);
 
      await DriverUserMessage.updateMany(
        { bookingId, receiverId: userId, read: false },
        { $set: { read: true } }
      );
    });
 
    socket.on('driverUserChat', async (data) => {
      try {
        console.log("📥 Received driverUserChat from frontend:", data);
 
        const {
          bookingId,
          senderId,
          senderType,
          receiverId,
          receiverType,
          content
        } = data;
 
        if (!bookingId || !senderId || !senderType || !receiverId || !receiverType || !content) {
          return socket.emit('error', { message: 'Missing driver-user chat fields' });
        }
 
        const newChat = new DriverUserMessage({
          bookingId,
          senderId,
          senderType,
          receiverId,
          receiverType,
          content,
          read: false
        });
 
        const savedChat = await newChat.save();
 
        const enrichedMessage = {
          ...savedChat.toObject(),
          createdAt: savedChat.createdAt || new Date()
        };
 
        io.to(bookingId).emit('receiveDriverUserChat', enrichedMessage);
        console.log(`📤 Emitted driver-user message to [${bookingId}], enrichedMessage`);
      } catch (error) {
        console.error('❌ Driver-user chat error:', error);
        socket.emit('error', { message: 'Failed to send driver-user message' });
      }
    });
 
    // 🔹 OPTIONAL READ EVENTS
    socket.on("markMessagesAsRead", async ({ ticketId, readerId }) => {
      try {
        await Message.updateMany(
          { ticketId, receiverId: readerId, read: false },
          { $set: { read: true } }
        );
        socket.emit("messagesMarkedRead", { ticketId });
      } catch (error) {
        console.error("❌ Error marking messages as read:", error);
      }
    });
 
    socket.on('markDriverUserChatAsRead', async ({ bookingId, readerId }) => {
      try {
        await DriverUserMessage.updateMany(
          { bookingId, receiverId: readerId, read: false },
          { $set: { read: true } }
        );
        socket.emit("driverUserMessagesMarkedRead", { bookingId });
      } catch (error) {
        console.error("❌ Error marking driver-user messages as read:", error);
      }
    });
    socket.on('joinRideRoom', (data) => {
      const { rideId, driverId } = data || {};
      if (!rideId || !driverId) {
        return socket.emit('error', { message: 'rideId and driverId are required to join ride room' });
      }
      socket.join(rideId);
      console.log(`Driver [${driverId}] joined ride room: ${rideId}`);
    });
  
    // Driver sends live location updates during the ride
    socket.on('driverLiveLocation', (data) => {
      const { rideId, driverId, lat, lng, heading, speed } = data || {};
      if (!rideId || !driverId || lat == null || lng == null) {
        return socket.emit('error', { message: 'Missing rideId, driverId, lat or lng in live location update' });
      }
  
      // Broadcast live location update to everyone in the ride room (likely passenger client)
      io.to(rideId).emit('updateDriverLocation', {
        driverId,
        lat,
        lng,
        heading: heading || null,
        speed: speed || null,
        timestamp: Date.now(),
      });
  
      console.log(`Live location update from Driver [${driverId}] for ride [${rideId}]: ${lat}, ${lng}`);
    });
  
    // Optionally handle disconnects or leave room
    socket.on('leaveRideRoom', (data) => {
      const { rideId } = data || {};
      if (rideId) {
        socket.leave(rideId);
        console.log(`Socket ${socket.id} left ride room: ${rideId}`);
      }
    });
  
    });


 
  return io;
  }
 
module.exports = {
  initializeSocket,
  getIO: () => io,
}