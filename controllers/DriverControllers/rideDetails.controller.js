const RentalRide = require("../../models/UserModels/ride.model");

// get ride detail
const getOngoingRideDetails = async (req, res) => {
  try {
    const { rideId } = req.params;

    let query = { rideStatus: "Ongoing" };

    if (rideId) {
      query._id = rideId;
    } else {
      return res.status(400).json({
        success: false,
        message: "Please provide either rideId or userId",
      });
    }

    const ride = await RentalRide.findOne(query).populate(
      "user",
      "fullName mobileNo email image"
    );

    if (!ride) {
      return res.status(404).json({
        success: false,
        message: "No ongoing ride found",
      });
    }

    // Format the response
    const response = {
      rideDetails: {
        rideType: ride.rideType,
        pickups: ride.pickups,
        pickupLocation: ride.pickupLocation,
        dropLocation: ride.dropLocation,
        stops: [ride.enterFirstStop, ride.enterAnotherStop].filter(Boolean),
        rideStatus: ride.rideStatus,
        paymentStatus: ride.paymentStatus,
        paymentMethod: ride.paymentMethod,
        distance: ride.distance,
        duration: ride.duration,
        pickupTime:
          ride.pickups === "Pickup Later" ? ride.pickupLater.pickupTime : "Now",
        pickupDate:
          ride.pickups === "Pickup Later"
            ? ride.pickupLater.pickupDate
            : new Date().toISOString().split("T")[0],
        userFor: ride.userFor,
        forOthers: ride.userFor === "For Others" ? ride.forOthers : null,
      },
      fareDetails: {
        baseFare: ride.fareEstimate?.baseFare || 0,
        discountPercent: ride.fareEstimate?.discountPercent || 0,
        discountAmount: ride.fareEstimate?.discountAmount || 0,
        totalAmount: ride.fareEstimate?.totalAmount || 0,
        advanceAmount: ride.fareEstimate?.advanceAmount || 0,
        pendingAmount: ride.fareEstimate?.pendingAmount || 0,
        couponCode: ride.couponCode || null,
      },
      userDetails: ride.user,
      cabDetails: ride.cabDetails,
    };

    return res.status(200).json({
      success: true,
      message: "Ongoing ride details retrieved successfully",
      data: response,
    });
  } catch (error) {
    console.error("Get Ongoing Ride Error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to retrieve ongoing ride details",
      error: error.message,
    });
  }
};

module.exports = { getOngoingRideDetails };
