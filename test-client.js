const io = require('socket.io-client');

// Create socket connection
const socket = io('http://localhost:9000', {
  transports: ['websocket']
});

// Connection events
socket.on('connect', () => {
  console.log('✅ Connected to server, socket ID:', socket.id);
  
  // Test Case 1: Join Chat
  console.log('\n🔄 Testing joinChat...');
  socket.emit('joinChat', {
    userId: '682b2941ee2102e17daff4dc',
    userType: 'User'
  });
});

socket.on('disconnect', () => {
  console.log('❌ Disconnected from server');
});

// Chat events
socket.on('joinedChat', (data) => {
  console.log('✅ Joined chat successfully:', data);
  
  // Test Case 2: Send Message after joining
  console.log('\n🔄 Testing sendMessage...');
  socket.emit('sendMessage', {
    senderId: '682b2941ee2102e17daff4dc',
    senderType: 'User',
    receiverId: '68359520f0e63261717abad9',
    receiverType: 'Driver',
    content: 'Hello, I need a ride!'
  });
});

socket.on('newMessage', (message) => {
  console.log('✅ New message received:', message);
});

socket.on('error', (error) => {
  console.log('❌ Error received:', error);
});

// Handle connection errors
socket.on('connect_error', (error) => {
  console.log('❌ Connection error:', error.message);
});

// Test different scenarios after 2 seconds
setTimeout(() => {
  console.log('\n🔄 Testing invalid user type...');
  socket.emit('joinChat', {
    userId: '682b2941ee2102e17daff4dc',
    userType: 'Admin' // Invalid type
  });
}, 2000);

setTimeout(() => {
  console.log('\n🔄 Testing missing fields...');
  socket.emit('sendMessage', {
    senderId: '682b2941ee2102e17daff4dc',
    senderType: 'User',
    // Missing receiverId, receiverType, content
  });
}, 4000);

// Keep the connection alive
setTimeout(() => {
  console.log('\n🔄 Disconnecting...');
  socket.disconnect();
  process.exit(0);
}, 6000);