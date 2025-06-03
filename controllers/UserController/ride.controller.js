const Ride = require("../../models/UserModels/ride.model");
const {getFare} = require("../../services/map.services");
const { getDistanceTime } = require("../../services/map.services");


// Helper function to convert seconds to duration text
function convertSecondsToDurationText(seconds) {
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) {
    return `${minutes} mins`;
  } else {
    const hrs = Math.floor(minutes / 60);
    const mins = minutes % 60;
    return `${hrs} hr${hrs > 1 ? "s" : ""} ${mins > 0 ? mins + " mins" : ""}`.trim();
  }
}
//✅ NormalOneWay Ride
const normalOneWayRideBooking = async (req, res) => {
  try {
    const {
      pickups,
      pickupLater,
      userFor,
      forOthers,
      pickupLocation,
      dropLocation,
      user,
      rideType,
    } = req.body;

    const validPickups = ["Pickup Now", "Pickup Later"];
    const validUserFor = ["For Me", "For Others"];
    const validRelationships = ["Friend", "Relative", "Mother", "Father", "Sibling"];
    const resolvedRideType = rideType || "Normal";

    if (rideType && rideType !== "One Way") {
      return res.status(400).json({
        success: false,
        message: "Only 'One Way' or normal rides are supported",
      });
    }

    if (!pickupLocation || !dropLocation || !pickups || !userFor || !user) {
      return res.status(400).json({
        success: false,
        message: "Missing required fields",
      });
    }

    if (!validPickups.includes(pickups)) {
      return res.status(400).json({
        success: false,
        message: "Invalid pickups value",
      });
    }

    if (!validUserFor.includes(userFor)) {
      return res.status(400).json({
        success: false,
        message: "Invalid userFor value",
      });
    }

    if (userFor === "For Others") {
      if (
        !forOthers ||
        !forOthers.fullName ||
        !forOthers.relationship ||
        !forOthers.mobileNumber
      ) {
        return res.status(400).json({
          success: false,
          message: "Please provide all details for 'For Others'",
        });
      }

      if (!validRelationships.includes(forOthers.relationship)) {
        return res.status(400).json({
          success: false,
          message: "Invalid relationship value in forOthers",
        });
      }
    }

    if (pickups === "Pickup Later") {
      if (!pickupLater || !pickupLater.pickupDate || !pickupLater.pickupTime) {
        return res.status(400).json({
          success: false,
          message: "pickupLater.pickupDate and pickupLater.pickupTime are required",
        });
      }
    }

    if (Array.isArray(dropLocation)) {
      const invalidEntries = dropLocation.some((loc) => typeof loc !== "string");
      if (invalidEntries) {
        return res.status(400).json({
          success: false,
          message: "All dropLocation values must be strings",
        });
      }
    } else if (typeof dropLocation !== "string") {
      return res.status(400).json({
        success: false,
        message: "dropLocation must be a string or an array of strings",
      });
    }

    // --- Calculate total distance and duration ---
    let totalDistanceMeters = 0;
    let totalDurationSeconds = 0;

    const points = Array.isArray(dropLocation)
      ? [pickupLocation, ...dropLocation]
      : [pickupLocation, dropLocation];

    for (let i = 0; i < points.length - 1; i++) {
      const origin = points[i];
      const destination = points[i + 1];

      const { distance, duration } = await getDistanceTime(origin, destination);
      totalDistanceMeters += distance.value;
      totalDurationSeconds += duration.value;
    }

    const calculatedDistance = parseFloat((totalDistanceMeters / 1000).toFixed(1));
    const calculatedDuration = convertSecondsToDurationText(totalDurationSeconds);

    const fareEstimate = await getFare(totalDistanceMeters, totalDurationSeconds);

    const newNormalRide = new Ride({
      rideType: resolvedRideType === "One Way" ? "One Way" : undefined,
      pickups,
      pickupLater: pickups === "Pickup Later" ? pickupLater : undefined,
      userFor,
      forOthers: userFor === "For Others" ? forOthers : undefined,
      pickupLocation,
      dropLocation:
        resolvedRideType === "One Way"
          ? Array.isArray(dropLocation)
            ? dropLocation
            : [dropLocation]
          : Array.isArray(dropLocation)
          ? dropLocation.length === 1
            ? dropLocation[0]
            : dropLocation
          : dropLocation,
      user,
      distance: `${calculatedDistance} km`,
      duration: calculatedDuration,
      fareEstimate,
    });

    await newNormalRide.save();

    const responseMessage =
      resolvedRideType === "One Way"
        ? "One Way ride is booked successfully"
        : "Normal Ride booked successfully";

    return res.status(201).json({
      success: true,
      message: responseMessage,
      newNormalRide,
    });
  } catch (error) {
    console.error("Error booking ride:", error);
    return res.status(500).json({ success: false, message: error.message });
  }
};



//✅ Book Ride for Rental and OutStation
const rentalOutStationRideBooking = async (req, res) => {
  try {
    const {
      rideType,
      pickups,
      pickupLater,
      userFor,
      forOthers,
      pickupLocation,
      selectedPackage,
      user,
    } = req.body;

    const validRideTypes = ["Rental", "OutStation"];
    const validPickups = ["Pickup Now", "Pickup Later"];
    const validUserFor = ["For Me", "For Others"];
    const validRelationships = ["Friend", "Relative", "Mother", "Father", "Sibiling"];
    const validPackages = [
      "1hr/10km",
      "1hr/20km",
      "1hr/30km",
      "1hr/40km",
      "1hr/50km",
      "1hr/60km",
    ];

    const fareRatesByCity = {
      Default: { perHour: 80, perKm: 8 },
    };

    const getFareRateForLocation = (location) => {
      const city = typeof location === "string" ? location : location.city;
      return fareRatesByCity[city] || fareRatesByCity["Default"];
    };

    if (!rideType || !pickupLocation || !pickups || !selectedPackage || !userFor || !user) {
      return res.status(400).json({ success: false, message: "Missing required fields" });
    }

    if (!validRideTypes.includes(rideType)) {
      return res.status(400).json({ success: false, message: "Invalid rideType" });
    }

    if (!validPickups.includes(pickups)) {
      return res.status(400).json({ success: false, message: "Invalid pickups value" });
    }

    if (!validPackages.includes(selectedPackage)) {
      return res.status(400).json({ success: false, message: "Invalid selectedPackage" });
    }

    if (!validUserFor.includes(userFor)) {
      return res.status(400).json({ success: false, message: "Invalid userFor value" });
    }

    if (userFor === "For Others") {
      if (!forOthers || !forOthers.fullName || !forOthers.relationship || !forOthers.mobileNumber) {
        return res.status(400).json({
          success: false,
          message: "Please provide all details for 'For Others'",
        });
      }

      if (!validRelationships.includes(forOthers.relationship)) {
        return res.status(400).json({
          success: false,
          message: "Invalid relationship value in forOthers",
        });
      }
    }

    if (pickups === "Pickup Later") {
      if (!pickupLater || !pickupLater.pickupDate || !pickupLater.pickupTime) {
        return res.status(400).json({
          success: false,
          message: "pickupLater.pickupDate and pickupLater.pickupTime are required",
        });
      }
    }

    let calculatedDistance = null;
    let calculatedDuration = null;
    let fareEstimate = null;

    try {
      const [hourStr, kmStr] = selectedPackage.split("/");
      const hours = parseInt(hourStr.replace("hr", "").trim());
      const kms = parseInt(kmStr.replace("km", "").trim());

      calculatedDuration = `${hours} hour${hours !== 1 ? "s" : ""}`;
      calculatedDistance = kms;

      const { perHour, perKm } = getFareRateForLocation(pickupLocation);
      const baseFare = perHour * hours + perKm * kms;

      fareEstimate = {
        auto: baseFare,
        car: baseFare * 1.2,
        bike: baseFare * 0.8,
      };
    } catch (err) {
      return res.status(400).json({
        success: false,
        message: "Failed to parse selectedPackage for distance and duration",
      });
    }

    const newRide = new Ride({
      rideType,
      pickups,
      pickupLater: pickups === "Pickup Later" ? pickupLater : undefined,
      userFor,
      forOthers: userFor === "For Others" ? forOthers : undefined,
      pickupLocation,
      selectedPackage,
      user,
      distance: calculatedDistance ? `${calculatedDistance} km` : undefined,
      duration: calculatedDuration || undefined,
      fareEstimate,
    });

    await newRide.save();

    return res.status(201).json({
      success: true,
      message: `${rideType} Ride created successfully`,
      newRide,

    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Internal Server Error",
      error: error.message,
    });
  }
};


//✅ Get All Rides
const getAllRidesBooking = async (req, res) => {
  try {
    let {
      page = 1,
      limit = 10,
      pickupSearch = "",
      dropSearch = "",
      rideType = "",
      sortOrder = "",
    } = req.query;

    page = parseInt(page);
    limit = parseInt(limit);

    // Build dynamic search filter
    const searchFilter = {};

    if (pickupSearch) {
      searchFilter.pickupLocation = { $regex: pickupSearch, $options: "i" };
    }

    if (dropSearch) {
      searchFilter.dropLocation = { $regex: dropSearch, $options: "i" };
    }

    if (rideType) {
      searchFilter.rideType = { $regex: rideType, $options: "i" };
    }

    const [totalRides, rides] = await Promise.all([
      Ride.countDocuments(searchFilter),
      Ride.find(searchFilter)
        .populate("user", "_id fullName image phoneNumber")
        .sort(
          sortOrder === "asc"
            ? { createdAt: 1 }
            : sortOrder === "desc"
            ? { createdAt: -1 }
            : {}
        )
        .skip((page - 1) * limit)
        .limit(limit),
    ]);

    const totalPages = Math.ceil(totalRides / limit);
    const hasPrevious = page > 1;
    const hasNext = page < totalPages;

    res.status(200).json({
      success: true,
      message: "Rides fetched successfully",
      totalRides,
      totalPages,
      currentPage: page,
      previous: hasPrevious,
      next: hasNext,
      data: rides,
    });
  } catch (error) {
    console.error("Get All Rental Rides Error:", error);
    return res.status(500).json({ success: false, error: error.message });
  }
};

//✅ Get Ride By Id
const getRideBookingById = async (req, res) => {
  try {
    const { id } = req.params;
    const ride = await Ride.findById(id).populate(
      "user",
      "_id fullName image phoneNumber"
    );

    if (!ride) {
      return res
        .status(404)
        .json({ success: false, message: "ride not found" });
    }

    return res.status(200).json({
      success: true,
      message: "Ride By Id  fetched successfully",
      ride,
    });
  } catch (error) {
    return res.status(500).json({ success: false, error: error.message });
  }
};

//✅ DropDown Api's for  Get User For Options
const getUserForOptions = (req, res) => {
  const options = ["For Me", "For Others"];
  res.status(200).json({ success: true, options });
};

//✅ DropDown Api's for Get Pickup Options
const getPickupOptions = (req, res) => {
  const options = ["Pickup Now", "Pickup Later"];
  res.status(200).json({ success: true, options });
};

//✅ DropDown Api's for Get Relationship Options
const getRelationshipOptions = (req, res) => {
  const options = ["Friend", "Relative", "Mother", "Father", "Sibiling"];
  res.status(200).json({ success: true, options });
};

// ✅ DropDown Api's for Get validPackages
const getValidPackages = (req, res) => {
  const options = [
    "1hr/10km",
    "1hr/20km",
    "1hr/30km",
    "1hr/40km",
    "1hr/50km",
    "1hr/60km",
  ];
  res.status(200).json({ success: true, options });
};

module.exports = {
  normalOneWayRideBooking,
  rentalOutStationRideBooking,
  getAllRidesBooking,
  getRideBookingById,
  getUserForOptions,
  getPickupOptions,
  getRelationshipOptions,
  getValidPackages,
};
