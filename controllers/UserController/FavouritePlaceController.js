const FavoritePlace = require("../../models/UserModels/favouritePlace.model");
const Ride = require("../../models/UserModels/ride.model");
const Cab = require("../../models/AdminModels/cab.model");
const { getFare, getDistanceTime } = require("../../services/map.services");
const { generateRideUniqueBookingId } = require("../../utils/bookingId");

//✅ Convert seconds to duration text
function convertSecondsToDurationText(seconds) {
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) {
    return `${minutes} mins`;
  } else {
    const hrs = Math.floor(minutes / 60);
    const mins = minutes % 60;
    return `${hrs} hr${hrs > 1 ? "s" : ""} ${mins > 0 ? mins + " mins" : ""
      }`.trim();
  }
}


//✅ Get All Favourite Places
const getAllFavouritePlaces = async (req, res) => {
    try {
      const userId = req.user._id;
  
      const favorites = await FavoritePlace.find({ user: userId }).sort({ addedAt: -1 });
  
      return res.status(200).json({
        success: true,
        message: "All favorite places fetched successfully",
        count: favorites.length,
        favorites,
      });
    } catch (error) {
      console.error("Get All Favorite Places Error:", error);
      return res.status(500).json({ success: false, message: error.message });
    }
  };


//✅ Book Ride
const bookRide = async (req, res) => {
  try {
    const { pickupLocation, pickups, pickupLater } = req.body;
    const userId = req.user._id;
    const { dropLocationId } = req.params;
 
    if (!pickupLocation || !pickups) {
      return res.status(400).json({
        success: false,
        message: "pickupLocation and pickups are required",
      });
    }
 
    if (pickups === "Pickup Later") {
      if (!pickupLater?.pickupDate || !pickupLater?.pickupTime) {
        return res.status(400).json({
          success: false,
          message:
            "pickupLater.pickupDate and pickupLater.pickupTime are required",
        });
      }
    }
 
    // Fetch dropLocation from FavoritePlace
    const favoritePlace = await FavoritePlace.findOne({
      _id: dropLocationId,
      user: userId,
    });
 
    
 
    if (!favoritePlace) {
      return res.status(404).json({
        success: false,
        message: "Favorite place not found",
      });
    }
 
    const dropLocation = favoritePlace.dropLocation;
 
 
    // Step 1: Distance + Duration
    const { distance, duration } = await getDistanceTime(
      pickupLocation,
      dropLocation
    );
    const totalDistanceMeters = distance.value;
    const totalDurationSeconds = duration.value;
 
    const calculatedDistance = parseFloat(
      (totalDistanceMeters / 1000).toFixed(1)
    );
    const calculatedDuration =
      convertSecondsToDurationText(totalDurationSeconds);
 
    // Step 2: Cab + Fare Logic
    const cabs = await Cab.find({ isDeleted: false });
    if (!cabs || cabs.length === 0) {
      return res.status(404).json({
        success: false,
        message: "No cabs available",
      });
    }
 
    const fareEstimate = {};
    const cabOptions = [];
 
    for (const cab of cabs) {
      const perKmOptions = (cab.priceOptions || []).filter(
        (opt) => opt.rateType === "Per KM"
      );
      if (perKmOptions.length === 0) continue;
 
      const priceEstimates = [];
 
      for (const priceOption of perKmOptions) {
        const fare = getFare(totalDistanceMeters, totalDurationSeconds, {
          ...cab.toObject(),
          priceOptions: {
            rateType: priceOption.rateType,
            price: priceOption.price,
          },
        });
 
        priceEstimates.push({
          rateType: priceOption.rateType,
          price: `₹${fare}/-`,
        });
      }
 
      fareEstimate[cab.vehicleType] = priceEstimates;
 
      cabOptions.push({
        _id: cab._id,
        image: cab.image,
        vehicleType: cab.vehicleType,
        priceEstimates,
        distance: `${calculatedDistance} km`,
        duration: calculatedDuration,
      });
    }
 
    // Step 3: Create Ride
    const uniqueRideBookingId = await generateRideUniqueBookingId();
 
    const ride = new Ride({
      rideBookingId: uniqueRideBookingId,
      rideType: "One Way",
      pickups,
      pickupLater: pickups === "Pickup Later" ? pickupLater : undefined,
      userFor: "For Me",
      user: userId,
      pickupLocation,
      dropLocation,
      fareEstimate,
      distance: `${calculatedDistance} km`,
      duration: calculatedDuration,
      cabOptions,
    });
 
    await ride.save();
 
    return res.status(201).json({
      success: true,
      message: "Ride booked successfully",
      ride: {
        _id: ride._id,
        rideBookingId: ride.rideBookingId,
        rideType: ride.rideType,
        pickups: ride.pickups,
        pickupLater: ride.pickupLater,
        pickupLocation: ride.pickupLocation,
        dropLocation: ride.dropLocation,
        userFor: ride.userFor,
        fareEstimate,
        cabOptions,
        distance: ride.distance,
        duration: ride.duration,
        rideStatus: ride.rideStatus,
        paymentStatus: ride.paymentStatus,
        createdAt: ride.createdAt,
      },
    });
  } catch (error) {
    console.error("Book Ride Error:", error);
    return res.status(500).json({
      success: false,
      message: "Internal server error",
      error: error.message,
    });
  }
};
//✅Get Past Rides
const getPastRides = async (req, res) => {
  try {
    const userId = req.user._id;
    let { fromDate, toDate } = req.query;
 
    const parseDate = (str) => {
      const [day, month, year] = str.split("/");
      return new Date(`${year}-${month}-${day}`);
    };
 
    let query = { user: userId, rideStatus: "Completed" };
 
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
      .select("dropLocation distance");
 
    // Format the result
    const past = rides.map((ride) => {
      let distance = "";
 
      if (typeof ride.distance === "string") {
        distance = ride.distance;
      } else if (typeof ride.distance === "number") {
        // Convert number to km with 2 decimal places
        distance = `${ride.distance.toFixed(2)} km`;
      }
 
      return {
        dropLocation: ride.dropLocation || "N/A",
        distance : `${ride.distance} km`,
      };
    });
 
    res.status(200).json({
      success: true,
      message: "Completed ride drop locations with distance fetched successfully",
      past
    });
  } catch (error) {
    console.error("Error fetching ride history:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch ride history"
    });
  }
};
  
module.exports = {
    getAllFavouritePlaces,
    getPastRides,
    bookRide
}
