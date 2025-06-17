const RentalRide = require("../../models/UserModels/ride.model");

// Helper: Format createdAt into "14 Jun 2025 11:59 AM" in IST
const formatDateTimeScreenshotStyle = (isoDate) => {
  const date = new Date(isoDate);

  // Convert to IST (+5:30)
  const istOffset = 5.5 * 60 * 60 * 1000;
  const istDate = new Date(date.getTime() + istOffset);

  const optionsDate = {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  };

  const optionsTime = {
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
    timeZone: "Asia/Kolkata",
  };

  const datePart = istDate.toLocaleDateString("en-GB", optionsDate); // 14 Jun 2025
  const timePart = istDate.toLocaleTimeString("en-US", optionsTime).replace(/:\d+ /, " "); // 11:59 AM

  return `${datePart} ${timePart}`;
};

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

    // Determine what location(s) to show
    let locationDisplay = {};
    if (ride.rideType === "oneway") {
      locationDisplay = {
        pickupLocation: ride.pickupLocation,
        dropLocation: ride.dropLocation,
      };
    } else if (["rental", "OutStation"].includes(ride.rideType)) {
      locationDisplay = {
        pickupLocation: ride.pickupLocation,
      };
    }

    const response = {
      rideDetails: {
        rideType: ride.rideType,
        pickups: ride.pickups,
        pickupTime:
          ride.pickups === "Pickup Later"
            ? ride.pickupLater.pickupTime
            : "Now",
        pickupDate:
          ride.pickups === "Pickup Later"
            ? ride.pickupLater.pickupDate
            : new Date().toISOString().split("T")[0],
        rideStatus: ride.rideStatus,
        paymentStatus: ride.paymentStatus,
        paymentMethod: ride.paymentMethod,
        distance: ride.distance,
        stops: [ride.enterFirstStop, ride.enterAnotherStop].filter(Boolean),
        userFor: ride.userFor,
        forOthers: ride.userFor === "For Others" ? ride.forOthers : null,
        createdAtFormatted: formatDateTimeScreenshotStyle(ride.createdAt),
        ...locationDisplay,
      },
      fareDetails: {
        totalAmount: ride.fareEstimate?.totalAmount || 0,
        advanceAmount: ride.fareEstimate?.advanceAmount || 0,
        pendingAmount: ride.fareEstimate?.pendingAmount || 0,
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
