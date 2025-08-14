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
      const { id, userId } = data; // id can be Booking _id or Ride _id

      if (!id || !userId) {
        console.log("❌ Missing id or userId:", data);
        return socket.emit('error', { message: 'Missing id or userId' });
      }

      try {
        // Detect user type
        let userType = 'User';
        if (await DriverAuth.exists({ _id: userId })) {
          userType = 'DriverAuth';
        } else if (await Driver.exists({ _id: userId })) {
          userType = 'Driver';
        }

        // Detect if this is booking or ride
        let query;
        const bookingDoc = await Booking.findById(id).select("_id");
        if (bookingDoc) {
          query = { bookingId: bookingDoc._id };
        } else {
          const rideDoc = await Ride.findById(id).select("_id");
          if (rideDoc) {
            query = { rideId: rideDoc._id };
          } else {
            return socket.emit('error', { message: 'No booking or ride found' });
          }
        }

        socket.join(id);
        console.log(`✅ ${userType} [${userId}] joined room: ${id}`);

        // Mark unread as read
        await DriverUserMessage.updateMany(
          { ...query, receiverId: userId, read: false },
          { $set: { read: true } }
        );

      } catch (err) {
        console.error('❌ Error in joinDriverUserChatRoom:', err);
        return socket.emit('error', { message: 'Failed to join room' });
      }
    });


    // ✅ SEND driver-user chat (Booking or Ride)
    socket.on('driverUserChat', async (data) => {
      try {
        const { id, senderId, receiverId, receiverType, content } = data;

        if (!id || !senderId || !receiverId || !receiverType || !content) {
          return socket.emit('error', { message: 'Missing required fields' });
        }

        // Detect sender type
        let senderType = 'User';
        if (await DriverAuth.exists({ _id: senderId })) {
          senderType = 'DriverAuth';
        } else if (await Driver.exists({ _id: senderId })) {
          senderType = 'Driver';
        }

        // Detect booking or ride
        let bookingId = null, rideId = null, bookingNumber = null;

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
            return socket.emit('error', { message: 'No booking or ride found' });
          }
        }

        const newChat = new DriverUserMessage({
          bookingNumber,
          bookingId,
          rideId,
          senderId,
          senderType,
          receiverId,
          receiverType,
          content,
          read: false,
        });

        const savedChat = await newChat.save();

        const enrichedMessage = {
          ...savedChat.toObject(),
          createdAt: savedChat.createdAt || new Date(),
        };

        io.to(id).emit('receiveDriverUserChat', enrichedMessage);
        console.log(`📤 Emitted driver-user message to room [${id}]`, enrichedMessage);

      } catch (error) {
        console.error('❌ Driver-user chat error:', error);
        socket.emit('error', { message: 'Failed to send driver-user message' });
      }
    });



    // ✅ MARK messages as read (Booking or Ride)
    socket.on('markDriverUserChatAsRead', async ({ id, readerId }) => {
      try {
        let query;
        const bookingDoc = await Booking.findById(id).select("_id");
        if (bookingDoc) {
          query = { bookingId: bookingDoc._id };
        } else {
          const rideDoc = await Ride.findById(id).select("_id");
          if (rideDoc) {
            query = { rideId: rideDoc._id };
          } else {
            return socket.emit('error', { message: 'No booking or ride found' });
          }
        }

        await DriverUserMessage.updateMany(
          { ...query, receiverId: readerId, read: false },
          { $set: { read: true } }
        );

        socket.emit("driverUserMessagesMarkedRead", { id });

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
    socket.on('driverLiveLocation', async (data) => {
      try {
        const { rideId, bookingId, driverId, lat, lng, heading, speed } = data || {};
        if ((!rideId && !bookingId) || !driverId || lat == null || lng == null) {
          return socket.emit('error', { message: 'Missing rideId/bookingId, driverId, lat, or lng' });
        }

        // 1️⃣ Try updating driver location in whichever driver model contains this driver
        let driver = await DriverAuth.findById(driverId);
        if (!driver) driver = await Driver.findById(driverId);

        if (driver) {
          driver.currentCoordinates = { lat, lng };
          driver.heading = heading || null;
          driver.speed = speed || null;
          driver.lastUpdated = Date.now();
          await driver.save();
        }

        // 2️⃣ Optionally store location in ride or booking for quick fetch
        if (rideId) {
          await Ride.findByIdAndUpdate(rideId, { driverCurrentCoordinates: { lat, lng } });
        } else if (bookingId) {
          await Booking.findByIdAndUpdate(bookingId, { driverCurrentCoordinates: { lat, lng } });
        }

        // 3️⃣ Calculate ETA from driver to pickup point if ride/booking found
        let distanceTime = null;
        let pickupCoordinates = null;

        if (rideId) {
          const ride = await Ride.findById(rideId).lean();
          pickupCoordinates = ride?.pickupCoordinates;
        } else if (bookingId) {
          const booking = await Booking.findById(bookingId).lean();
          pickupCoordinates = booking?.pickupCoordinates;
        }

        if (pickupCoordinates?.lat && pickupCoordinates?.lng) {
          distanceTime = await getDistanceTime(
            `${lat},${lng}`,
            `${pickupCoordinates.lat},${pickupCoordinates.lng}`
          );
        }

        // 4️⃣ Broadcast live location + ETA
        const roomId = rideId || bookingId;
        io.to(roomId).emit('updateDriverLocation', {
          driverId,
          lat,
          lng,
          heading: heading || null,
          speed: speed || null,
          timestamp: Date.now(),
          eta: distanceTime?.durationText || null,
          distance: distanceTime?.distanceText || null
        });

        console.log(
          `Live location update from Driver [${driverId}] for ${rideId ? 'ride' : 'booking'} [${roomId}]: ${lat}, ${lng}`
        );

      } catch (err) {
        console.error('Error in driverLiveLocation:', err);
        socket.emit('error', { message: 'Failed to process live location' });
      }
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