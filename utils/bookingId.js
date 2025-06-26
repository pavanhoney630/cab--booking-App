
const Booking = require("../models/AdminModels/bookings.model");
// ✅ Generate Unique Booking ID
const generateUniqueBookingId = async () => {
    let bookingId;
    let isUnique = false;
  
    while (!isUnique) {
      const randomNum = Math.floor(1000000 + Math.random() * 9000000); // 7 digits
      bookingId = `AB${randomNum}`;
      const existing = await Booking.findOne({ bookingId });
      if (!existing) isUnique = true;
    }
  
    return bookingId;
  };

  module.exports = {generateUniqueBookingId};