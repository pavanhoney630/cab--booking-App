const express = require("express");
const http = require("http");
const dotenv = require("dotenv");
const cors = require("cors");
const connectDB = require("./config/db");
const { initializeSocket } = require("./utils/socket.io");

// ✅ dotenv config
dotenv.config();

// ✅ express app
const app = express();

// ✅ middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cors());

// ✅ connect to database
connectDB();

// ✅ routes

//Admin Import Routes
const adminRoutes = require("./routes/AdminRoutes/admin.routes");
const settingsRoutes = require("./routes/AdminRoutes/settings.routes");
const driverRoutes = require("./routes/AdminRoutes/driver.routes");
const referEarnRoutes = require("./routes/AdminRoutes/referEarn.routes");
const cabRoutes = require("./routes/AdminRoutes/cab.routes");
const offerRoutes = require("./routes/AdminRoutes/offer.routes");
const notificationRoutes = require("./routes/AdminRoutes/adminNotification.routes");
const ticketRoutes = require("./routes/AdminRoutes/ticket.routes");
const bookingRoutes = require("./routes/AdminRoutes/bookings.routes");

//Driver Import Routes
const driverAuthRoutes = require("./routes/DriverRoutes/driverAuth.routes");
const driverNotificationRoutes = require("./routes/DriverRoutes/driverNotification.routes");
const OngoingRideDetails = require("./routes/DriverRoutes/rideDetails.routes")

//User Import Routes
const userRoutes = require("./routes/userRoutes/user.routes");
const rideRoutes = require("./routes/userRoutes/ride.routes");
const savePlacesRoutes = require("./routes/userRoutes/savePlaces.routes");
const favouritePlaceRoutes = require("./routes/userRoutes/favouritePlace.routes");
const mapRoutes = require("./routes/userRoutes/map.routes");
const languageRoutes = require("./routes/userRoutes/language.routes");
const userNotificationRoutes = require("./routes/userRoutes/userNotification.routes");
const userSupportRoutes = require("./routes/userRoutes/userSupport.routes");

//Chat Import Routes
const chatRoutes = require("./routes/userRoutes/userChat.routes");
const driverChatRoutes = require("./routes/DriverRoutes/driverChat.routes");
const driverSupportRoutes = require("./routes/DriverRoutes/driverSupport.routes");


//Admin Use Routes
app.use("/api/admin", adminRoutes);
app.use("/api/driver", driverRoutes);
app.use("/api/referEarn", referEarnRoutes);
app.use("/api", settingsRoutes);
app.use("/api/cab", cabRoutes);
app.use("/api/offer", offerRoutes);
app.use("/api/notification", notificationRoutes);
app.use("/api/ticket", ticketRoutes);
app.use("/api/booking", bookingRoutes);

//Driver Use Routes
app.use("/api/driverAuth", driverAuthRoutes);
app.use("/api/driverNotification", driverNotificationRoutes);
app.use("/api/rideDetails", OngoingRideDetails)
app.use("/api/driverSupport", driverSupportRoutes)


//User Use Routes
app.use("/api/user", userRoutes);
app.use("/api/ride", rideRoutes);
app.use("/api/savePlaces", savePlacesRoutes);
app.use("/api/favouritePlace", favouritePlaceRoutes);
app.use("/api/map", mapRoutes);
app.use("/api/language", languageRoutes);
app.use("/api/userNotification", userNotificationRoutes);
app.use("/api/userSupport", userSupportRoutes);

//Chat Use Routes
app.use("/api/userChat", chatRoutes);
app.use("/api/driverChat", driverChatRoutes);


// ✅ Create HTTP server
const server = http.createServer(app);

// ✅ Initialize Socket.IO
initializeSocket(server);

// ✅ server listening
const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`Server is running on port ${PORT}`);
});
