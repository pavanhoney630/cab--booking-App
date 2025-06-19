const User = require("../../models/UserModels/user.model.js");
const Booking = require("../../models/AdminModels/bookings.model.js");
const Ride = require("../../models/UserModels/ride.model.js");


//✅ Get Total Customers Count
const getTotalCustomersCount = async (req, res) => {
    try {
        const totalCustomers = await User.countDocuments({ isDeleted: false });

        res.status(200).json({
            success: true,
            message: "Total customers fetched successfully",
            TotalCustomers: totalCustomers,
        });
    } catch (error) {
        console.error("Error fetching total customers:", error);
        res.status(500).json({
            success: false,
            message: "Failed to fetch total customers",
            error: error.message,
        });
    }
};



//✅ Get Total Bookings Count 
const getTotalBookingsCount = async (req, res) => {
    try {
        const totalBookings = await Booking.countDocuments({ isDeleted: false });

        res.status(200).json({
            success: true,
            message: "Total bookings fetched successfully",
            TotalBookings: totalBookings,
        });
    } catch (error) {
        console.error("Error fetching total bookings:", error);
        res.status(500).json({
            success: false,
            message: "Failed to fetch total bookings",
            error: error.message,
        });
    }
};




//✅ Get Total Completed Rides Count 
const getTotalCompletedRidesCount = async (req, res) => {
    try {
        const totalCompletedRides = await Ride.countDocuments({
            rideStatus: "Completed"
        });

        res.status(200).json({
            success: true,
            message: "Total completed rides fetched successfully",
            TotalCompletedRides: totalCompletedRides,
        });
    } catch (error) {
        console.error("Error fetching completed rides:", error);
        res.status(500).json({
            success: false,
            message: "Failed to fetch completed rides",
            error: error.message,
        });
    }
};




//✅ Get Total Cancelled Bookings Count 
const getTotalCancelledBookingCount = async (req, res) => {
    try {
        const cancelBookings = await Booking.countDocuments({
            bookingStatus: "Cancelled",
            isDeleted: false,
        });

        res.status(200).json({
            success: true,
            message: "Cancelled bookings fetched successfully",
            TotalCancelledBookings: cancelBookings,
        });
    } catch (error) {
        console.error("Error fetching cancelled bookings:", error);
        res.status(500).json({
            success: false,
            message: "Failed to fetch cancelled bookings",
            error: error.message,
        });
    }
};



module.exports = {
    getTotalCustomersCount,
    getTotalBookingsCount,
    getTotalCompletedRidesCount,
    getTotalCancelledBookingCount,
};





