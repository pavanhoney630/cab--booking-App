const socketio = require('socket.io');
const messageModel = require('./models/chatModels/message.model');

let io;

const initializeSocket = (server) => {
  io = socketio(server, {
    cors: {
      origin: "*",
      methods: ["GET", "POST"]
    },
    transports: ['websocket', 'polling']
  });

  io.on('connection', (socket) => {
    console.log('New connection received, socket ID:', socket.id);
  
    // Debug all incoming events
    socket.onAny((eventName, ...args) => {
      console.log('Incoming event:', eventName, args);
    });

    // Join user/driver specific room
    socket.on('joinChat', async (data) => {
      try {
        console.log('joinChat event received:', data);
        
        const { userId, userType } = data;
        
        if (!userId || !userType || !['User', 'Driver'].includes(userType)) {
          console.log('Invalid user data:', { userId, userType });
          return socket.emit('error', { message: 'Invalid user data' });
        }

        const roomName = `${userType}_${userId}`;
        socket.join(roomName);
        console.log(`${userType} ${userId} joined chat room: ${roomName}`);
        
        // Mark messages as read
        await messageModel.updateMany(
          { 
            receiver: userId, 
            receiverModel: userType,
            read: false 
          },
          { $set: { read: true } }
        );
        
        console.log('Messages marked as read for user:', userId);
        socket.emit('joinedChat', { success: true, roomName });
        
      } catch (error) {
        console.error('Join chat error:', error);
        socket.emit('error', { message: 'Failed to join chat', error: error.message });
      }
    });

    // Handle message sending
    socket.on('sendMessage', async (data) => {
      try {
        console.log('sendMessage event received:', data);
        
        const { senderId, senderType, receiverId, receiverType, content } = data;
        
        // Validate input
        if (!senderId || !senderType || !receiverId || !receiverType || !content) {
          console.log('Missing required fields:', data);
          return socket.emit('error', { message: 'Missing required fields' });
        }
        
        if (!['User', 'Driver'].includes(senderType) || !['User', 'Driver'].includes(receiverType)) {
          console.log('Invalid user types:', { senderType, receiverType });
          return socket.emit('error', { message: 'Invalid user types' });
        }
        
        // Create and save message
        const newMessage = new messageModel({
          sender: senderId,
          senderModel: senderType,
          receiver: receiverId,
          receiverModel: receiverType,
          content,
          read: false
        });
        
        const savedMessage = await newMessage.save();
        console.log('Message saved:', savedMessage._id);
        
        // Emit to sender
        const senderRoom = `${senderType}_${senderId}`;
        io.to(senderRoom).emit('newMessage', savedMessage);
        console.log('Message emitted to sender room:', senderRoom);
        
        // Emit to receiver
        const receiverRoom = `${receiverType}_${receiverId}`;
        io.to(receiverRoom).emit('newMessage', savedMessage);
        console.log('Message emitted to receiver room:', receiverRoom);
        
      } catch (error) {
        console.error('Message send error:', error);
        socket.emit('error', { message: 'Failed to send message', error: error.message });
      }
    });

    socket.on('disconnect', () => {
      console.log(`Client disconnected: ${socket.id}`);
    });
  });

  return io;
};

module.exports = { initializeSocket, getIO: () => io };