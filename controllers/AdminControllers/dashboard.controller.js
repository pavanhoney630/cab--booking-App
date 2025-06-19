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

//✅ Get Booking Overview
const getBookingOverview = async (req, res) => {
    try {
      const { year } = req.query;
      const numericYear = parseInt(year);
  
      // Validate year
      if (!numericYear || numericYear < 2000 || numericYear > 2030) {
        return res.status(400).json({ message: "Year is required" });
      }
  
      const startDate = new Date(`${numericYear}-01-01T00:00:00Z`);
      const endDate = new Date(`${numericYear + 1}-01-01T00:00:00Z`);
  
      // Fetch records concurrently
      const [bookings, rides, users] = await Promise.all([
        Booking.find({ createdAt: { $gte: startDate, $lt: endDate }, isDeleted: false }),
        Ride.find({ createdAt: { $gte: startDate, $lt: endDate }, rideStatus: "Completed" }),
        User.find({ createdAt: { $gte: startDate, $lt: endDate }, isDeleted: false }),
      ]);
  
      // If there's no data at all, return an empty array
      if (bookings.length === 0 && rides.length === 0 && users.length === 0) {
        return res.status(200).json({
          success: true,
          message: "No booking overview data found for this year",
          BookingOverview: [],
        });
      }
  
      const countByMonth = (items) => {
        const counts = new Array(12).fill(0);
        items.forEach(item => {
          const month = new Date(item.createdAt).getUTCMonth(); // 0-indexed
          counts[month]++;
        });
        return counts;
      };
  
      const bookingCounts = countByMonth(bookings);
      const rideCounts = countByMonth(rides);
      const customerCounts = countByMonth(users);
  
      const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun",
                      "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  
      const data = months.map((monthName, index) => ({
        monthName,
        totalBookings: bookingCounts[index],
        totalRides: rideCounts[index],
        totalCustomer: customerCounts[index],
      }));
  
      res.status(200).json({
        success: true,
        message: "Booking overview fetched successfully",
        BookingOverview: data,
      });
  
    } catch (error) {
      console.error("Booking Overview Error:", error);
      res.status(500).json({
        message: "Failed to fetch booking overview",
        error: error.message
      });
    }
  };
  
  //✅ Get Income Overview
  const getIncomeOverview = async (req, res) => {
    try {
      const { timeFrame } = req.query; // timeFrame: week, month, year
  
      const now = new Date();
      let start;
  
      if (timeFrame === "week") {
        start = new Date(now.setDate(now.getDate() - 7));
      } else if (timeFrame === "month") {
        start = new Date(now.getFullYear(), now.getMonth(), 1);
      } else {
        // default to year if timeFrame is "year" or missing/invalid
        start = new Date(now.getFullYear(), 0, 1);
      }
  
      const income = await Booking.aggregate([
        {
          $match: {
            bookingTime: { $gte: start },
            bookingStatus: "Dropped"
          }
        },
        {
          $group: {
            _id: null,
            totalIncome: { $sum: "$amount" }
          }
        }
      ]);
  
      res.json({ timeFrame, totalIncome: income[0]?.totalIncome || 0 });
    } catch (err) {
      res.status(500).json({ message: 'Failed to fetch income', error: err.message });
    }
  };
  

module.exports = {
    getTotalCustomersCount,
    getTotalBookingsCount,
    getTotalCompletedRidesCount,
    getTotalCancelledBookingCount,
    getIncomeOverview,
    getBookingOverview,
};





