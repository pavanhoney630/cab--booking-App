const express = require("express");
const router = express.Router();
const {
    createBooking,
    getAllBookings,
    getBookingById,
    updateBooking,
    deleteBooking,
    getBookingTypeOptions,
    getBookingStatusOptions,

} = require("../../controllers/AdminControllers/booking.controller");


// ✅ Booking Routes
router.post("/addBookings", createBooking);
router.get("/getAllBooking", getAllBookings);
router.get("/getBooking/:id", getBookingById);
router.put("/updateBooking/:id", updateBooking);
router.put("/deleteBooking/:id", deleteBooking);
router.get("/getAllBookingTypes", getBookingTypeOptions);
router.get("/getAllBookingStatus", getBookingStatusOptions);

module.exports = router;
