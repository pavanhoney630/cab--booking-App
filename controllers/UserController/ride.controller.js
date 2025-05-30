const Ride = require("../../models/UserModels/ride.model");
const getFare = require("../../utils/getFare");
const { getDistanceTime } = require("../../services/map.services");

//✅ Normal Plan Ride
const normalRide = async (req, res) => {
  try {
    const {
      pickups,
      pickupLater,
      userFor,
      pickupLocation,
      dropLocation,
      user,
    } = req.body;

    const validPickups = ["Pickup Now", "Pickup Later"];
    const validUserFor = ["For Me", "For Others"];

    //✅ Required Fields Validation
    if (!pickupLocation || !dropLocation || !pickups || !userFor || !user) {
      return res
        .status(400)
        .json({ success: false, message: "Missing required fields" });
    }

    //✅ Pickups Validation
    if (!validPickups.includes(pickups)) {
      return res
        .status(400)
        .json({ success: false, message: "Invalid pickups value" });
    }

    //✅ User For Validation
    if (!validUserFor.includes(userFor)) {
      return res
        .status(400)
        .json({ success: false, message: "Invalid userFor value" });
    }

    //✅ Pickup Later Validation
    if (pickups === "Pickup Later") {
      if (!pickupLater || !pickupLater.pickupDate || !pickupLater.pickupTime) {
        return res.status(400).json({
          success: false,
          message: "Please provide pickupLater details",
        });
      }
    }

    let calculatedDistance = null;
    let fareEstimate = null;

    try {
      const { distance, duration } = await getDistanceTime(
        pickupLocation,
        dropLocation
      );

      calculatedDistance = parseFloat((distance.value / 1000).toFixed(1)); // km
      calculatedDuration = duration.text;
      fareEstimate = await getFare(pickupLocation, dropLocation);
    } catch (error) {
      return res.status(500).json({
        success: false,
        message: "Error calculating distance/fare using GoMaps API",
        error: error.message,
      });
    }

    const newNormalRide = new Ride({
      pickups,
      pickupLater,
      userFor,
      pickupLocation,
      dropLocation,
      user,
      distance: calculatedDistance ? `${calculatedDistance} km` : undefined,
      duration: calculatedDuration || undefined,
    });

    await newNormalRide.save();

    return res.status(201).json({
      success: true,
      message: "Normal Ride created successfully",
      newNormalRide,
      fareEstimate,
    });
  } catch (error) {
    console.log(error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

//✅ Create Ride
const createRide = async (req, res) => {
  try {
    const {
      rideType,
      pickups,
      pickupLater,
      userFor,
      forOthers,
      pickupLocation,
      dropLocation,
      selectedPackage,
      user,
    } = req.body;

    const validRideTypes = ["One Way", "Rental", "OutStation"];
    const validPickups = ["Pickup Now", "Pickup Later"];
    const validUserFor = ["For Me", "For Others"];
    const validRelationships = [
      "Friend",
      "Relative",
      "Mother",
      "Father",
      "Sibiling",
    ];
    const validPackages = [
      "1hr/10km",
      "1hr/20km",
      "1hr/30km",
      "1hr/40km",
      "1hr/50km",
      "1hr/60km",
    ];

    const fareRatesByCity = {
      // Mumbai: { perHour: 100, perKm: 10 },
      // Delhi: { perHour: 90, perKm: 9 },
      Default: { perHour: 80, perKm: 8 },
    };

    const getFareRateForLocation = (location) => {
      const city = typeof location === "string" ? location : location.city;
      return fareRatesByCity[city] || fareRatesByCity["Default"];
    };

    // Validate common required fields
    if (!rideType || !pickupLocation || !pickups || !userFor || !user) {
      return res
        .status(400)
        .json({ success: false, message: "Missing required fields" });
    }

    if (!validRideTypes.includes(rideType)) {
      return res
        .status(400)
        .json({ success: false, message: "Invalid rideType value" });
    }

    if (!validPickups.includes(pickups)) {
      return res
        .status(400)
        .json({ success: false, message: "Invalid pickups value" });
    }

    if (!validUserFor.includes(userFor)) {
      return res
        .status(400)
        .json({ success: false, message: "Invalid userFor value" });
    }

    // Validate One Way specific fields
    if (rideType === "One Way") {
      if (!dropLocation) {
        return res.status(400).json({
          success: false,
          message: "dropLocation is required for 'One Way' rides",
        });
      }

      if (selectedPackage) {
        return res.status(400).json({
          success: false,
          message: "selectedPackage should not be provided for 'One Way' rides",
        });
      }
    }

    // Validate Rental/OutStation specific fields
    if (["Rental", "OutStation"].includes(rideType)) {
      if (!selectedPackage || !validPackages.includes(selectedPackage)) {
        return res.status(400).json({
          success: false,
          message:
            "selectedPackage is required and must be valid for Rental or OutStation rides",
        });
      }

      if (dropLocation) {
        return res.status(400).json({
          success: false,
          message:
            "dropLocation should not be provided for 'Rental' or 'OutStation' rides",
        });
      }
    }

    // For Others validation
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

    // Pickup Later validation
    if (pickups === "Pickup Later") {
      if (!pickupLater || !pickupLater.pickupDate || !pickupLater.pickupTime) {
        return res.status(400).json({
          success: false,
          message: "Please provide pickupLater details",
        });
      }
    }

    let calculatedDistance = null;
    let calculatedDuration = null;
    let fareEstimate = null;

    // One Way fare estimation
    if (rideType === "One Way") {
      try {
        const { distance, duration } = await getDistanceTime(
          pickupLocation,
          dropLocation
        );
        calculatedDistance = parseFloat((distance.value / 1000).toFixed(1)); // in KM
        calculatedDuration = duration.text;
        fareEstimate = await getFare(pickupLocation, dropLocation);
      } catch (error) {
        return res.status(500).json({
          success: false,
          message: "Error calculating distance/fare using GoMaps API",
          error: error.message,
        });
      }
    }

    // Rental or OutStation fare estimation
    if (["Rental", "OutStation"].includes(rideType)) {
      try {
        const [hourStr, kmStr] = selectedPackage.split("/");
        const hours = parseInt(hourStr.replace("hr", "").trim());
        const kms = parseInt(kmStr.replace("km", "").trim());

        calculatedDuration = `${hours} hour${hours !== 1 ? "s" : ""}`;
        calculatedDistance = kms;

        // Get fare rates
        const { perHour, perKm } = getFareRateForLocation(pickupLocation);

        const baseFare = perHour * hours + perKm * kms;

        fareEstimate = {
          auto: baseFare,
          car: baseFare * 1.2, // 20% higher for car
          bike: baseFare * 0.8, // 20% lower for bike
        };
      } catch (err) {
        return res.status(400).json({
          success: false,
          message: "Failed to parse selectedPackage for distance and duration",
        });
      }
    }

    // Create and save Ride
    const newRide = new Ride({
      rideType,
      pickups,
      pickupLater: pickups === "Pickup Later" ? pickupLater : undefined,
      userFor,
      forOthers: userFor === "For Others" ? forOthers : undefined,
      pickupLocation,
      dropLocation: rideType === "One Way" ? dropLocation : undefined,
      selectedPackage: ["Rental", "OutStation"].includes(rideType)
        ? selectedPackage
        : undefined,
      user,
      distance: calculatedDistance ? `${calculatedDistance} km` : undefined,
      duration: calculatedDuration || undefined,
      fareEstimate,
    });

    await newRide.save();

    return res.status(201).json({
      success: true,
      message: "Ride created successfully",
      newRide,
      // fareEstimate,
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
const getAllRides = async (req, res) => {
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
const getRideById = async (req, res) => {
  try {
    const { id } = req.params;
    const ride = await Ride.findById(id).populate(
      "user",
      "_id fullName image phoneNumber"
    );

    if (!ride) {
      return res
        .status(404)
        .json({ success: false, message: "Rental ride not found" });
    }

    return res.status(200).json({
      success: true,
      message: "Rental ride fetched successfully",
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
  normalRide,
  createRide,
  getAllRides,
  getRideById,
  getUserForOptions,
  getPickupOptions,
  getRelationshipOptions,
  getValidPackages,
};
