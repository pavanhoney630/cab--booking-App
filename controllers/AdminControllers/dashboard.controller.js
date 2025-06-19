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
      const { weeksAgo } = req.query;
      const offset = parseInt(weeksAgo) || 0;
  
      const now = new Date();
      
      // Get current day of week (0 = Sunday, 6 = Saturday)
      const currentDay = now.getDay();
  
      // Set to last Sunday
      const endOfWeek = new Date(now);
      endOfWeek.setDate(endOfWeek.getDate() - currentDay - (7 * offset) + 6); // Saturday
      endOfWeek.setHours(23, 59, 59, 999);
  
      const startOfWeek = new Date(endOfWeek);
      startOfWeek.setDate(endOfWeek.getDate() - 6); // Sunday
      startOfWeek.setHours(0, 0, 0, 0);
  
      const income = await Booking.aggregate([
        {
          $match: {
            createdAt: { $gte: startOfWeek, $lte: endOfWeek },
            bookingStatus: "Dropped"
          }
        },
        {
          $group: {
            _id: { $dayOfWeek: "$createdAt" }, // 1 (Sunday) to 7 (Saturday)
            totalIncome: { $sum: "$amount" }
          }
        },
        {
          $sort: { "_id": 1 } // sort by weekday
        }
      ]);
  
      // Map MongoDB's 1-7 dayOfWeek to readable names
      const daysMap = {
        1: "Sunday",
        2: "Monday",
        3: "Tuesday",
        4: "Wednesday",
        5: "Thursday",
        6: "Friday",
        7: "Saturday"
      };
  
      const result = Array.from({ length: 7 }, (_, i) => ({
        day: daysMap[i + 1],
        totalIncome: income.find(e => e._id === i + 1)?.totalIncome || 0
      }));
  
      return res.status(200).json({
        IncomeOverview: result
      });
  
    } catch (err) {
      return res.status(500).json({
        message: 'Failed to fetch income',
        error: err.message
      });
    }
  };
  
  

  //✅ Dropdown Api For Year
  const getYearDropdownData = async (req, res) => {
    try {
      const bookings = await Booking.find().select("createdAt");
  
      if (!bookings.length) {
        return res.status(404).json({
          success: false,
          message: "No orders found",
        });
      }
  
      const yearsSet = new Set();
      bookings.forEach((order) => {
        const year = new Date(order.createdAt).getFullYear();
        yearsSet.add(year);
      });
  
      const years = Array.from(yearsSet).sort((a, b) => b - a); 
  
      return res.status(200).json({
        success: true,
        message: "Years fetched successfully",
        years,
      });
  
    } catch (error) {
      console.error(error);
      return res.status(500).json({
        success: false,
        message: "Internal Server Error",
        error: error.message,
      });
    }
  };
  

module.exports = {
    getTotalCustomersCount,
    getTotalBookingsCount,
    getTotalCompletedRidesCount,
    getTotalCancelledBookingCount,
    getIncomeOverview,
    getBookingOverview,
    getYearDropdownData,
};





