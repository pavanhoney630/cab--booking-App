const express = require("express");
const router = express.Router();
const { getTotalCustomersCount, getTotalBookingsCount, getTotalCompletedRidesCount, getTotalCancelledBookingCount } = require("../../controllers/AdminControllers/dashboard.controller");

//✅ Admin Dashboard Routes
router.get("/totalCustomers", getTotalCustomersCount);
router.get("/totalBookings", getTotalBookingsCount);
router.get("/completedRides", getTotalCompletedRidesCount);
router.get("/cancelledBookings", getTotalCancelledBookingCount);
// router.get("/bookingOverview", getBookingOverview);

module.exports = router;
