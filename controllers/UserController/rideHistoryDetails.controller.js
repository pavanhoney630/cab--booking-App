const Ride  = require("../../models/UserModels/ride.model");
const { getFare } = require("../../services/map.services");

//✅ Get User Ride History
const getUserRideHistory = async (req, res) => {
    try {
      const userId = req.user._id;
      let { fromDate, toDate } = req.query;
   
      let query = { user: userId };
   
      // Helper to parse DD/MM/YYYY format into Date
      const parseDate = (str) => {
        const [day, month, year] = str.split("/");
        return new Date(`${year}-${month}-${day}`);
      };
   
      // If fromDate and toDate are provided, filter rides by date
      if (fromDate && toDate) {
        try {
          const from = parseDate(fromDate);
          const to = parseDate(toDate);
          to.setHours(23, 59, 59, 999);
   
          if (from > to) {
            return res.status(400).json({ message: "fromDate must not be after toDate." });
          }
   
          query.createdAt = { $gte: from, $lte: to };
        } catch (err) {
          return res.status(400).json({ message: "Invalid date format. Use DD/MM/YYYY." });
        }
      }
   
      const rides = await Ride.find(query)
        .sort({ createdAt: -1 })
        .select("_id rideStatus dropLocation pickupLater fareEstimate createdAt");
   
      const formatRide = (ride) => {
        const createdAt = new Date(ride.createdAt);
        const date = ride.pickupLater?.pickupDate || createdAt.toLocaleDateString("en-GB"); // DD/MM/YYYY
        const time = ride.pickupLater?.pickupTime || createdAt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
   
        return {
          _id: ride._id,
          dropLocation: ride.dropLocation || "No drop location",
          date,
          time,
          fare: ride.fareEstimate?.totalFare || "₹0",
          canRate: ride.rideStatus === "Completed",
        };
      };
   
      const upcoming = rides
        .filter((ride) => ["Pending", "Ongoing"].includes(ride.rideStatus))
        .map(formatRide);
   
      const past = rides
        .filter((ride) => ["Completed", "Cancelled"].includes(ride.rideStatus))
        .map(formatRide);
   
      res.status(200).json({ upcoming, past });
    } catch (error) {
      console.error("Error fetching ride history:", error);
      res.status(500).json({ message: "Internal server error" });
    }
  };

  module.exports = {
    getUserRideHistory,
  };