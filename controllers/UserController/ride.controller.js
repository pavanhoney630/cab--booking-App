const Ride = require("../../models/UserModels/ride.model");
const { getFare } = require("../../services/map.services");
const { getDistanceTime } = require("../../services/map.services");
const Cab = require("../../models/AdminModels/cab.model");
const offerModel = require("../../models/AdminModels/offer.model");

// Helper function to convert seconds to duration text
function convertSecondsToDurationText(seconds) {
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) {
    return `${minutes} mins`;
  } else {
    const hrs = Math.floor(minutes / 60);
    const mins = minutes % 60;
    return `${hrs} hr${hrs > 1 ? "s" : ""} ${
      mins > 0 ? mins + " mins" : ""
    }`.trim();
  }
}

//✅ OneWay Ride
const oneWayRideBooking = async (req, res) => {
  try {
    const {
      pickups,
      pickupLater,
      userFor,
      pickupLocation,
      dropLocation,
      enterFirstStop,
      enterAnotherStop,
      rideType,
    } = req.body;

    const validPickups = ["Pickup Now", "Pickup Later"];
    const validUserFor = ["For Me", "For Others"];

    if (!pickupLocation || !dropLocation || !pickups || !userFor) {
      return res
        .status(400)
        .json({ success: false, message: "Missing required fields" });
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

    if (pickups === "Pickup Later") {
      if (!pickupLater?.pickupDate || !pickupLater?.pickupTime) {
        return res.status(400).json({
          success: false,
          message:
            "pickupLater.pickupDate and pickupLater.pickupTime are required",
        });
      }
    }

    if (Array.isArray(dropLocation)) {
      const invalidEntries = dropLocation.some(
        (loc) => typeof loc !== "string"
      );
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

    // Calculate distance and duration
    let totalDistanceMeters = 0;
    let totalDurationSeconds = 0;
    const points = Array.isArray(dropLocation)
      ? [pickupLocation, ...dropLocation]
      : [pickupLocation, dropLocation];

    for (let i = 0; i < points.length - 1; i++) {
      const { distance, duration } = await getDistanceTime(
        points[i],
        points[i + 1]
      );
      totalDistanceMeters += distance.value;
      totalDurationSeconds += duration.value;
    }

    const calculatedDistance = parseFloat(
      (totalDistanceMeters / 1000).toFixed(1)
    );
    const calculatedDuration =
      convertSecondsToDurationText(totalDurationSeconds);

    // Find all non-deleted cabs
    const cabs = await Cab.find({ isDeleted: false });

    if (!cabs || cabs.length === 0) {
      return res.status(404).json({ success: false, message: "No cabs found" });
    }

    // Generate fare estimates and cab options
    const fareEstimate = {};
    const cabOptions = [];

    for (const cab of cabs) {
      const fare = await getFare(
        totalDistanceMeters,
        totalDurationSeconds,
        cab.vehicleType
      );
      fareEstimate[cab.vehicleType.toLowerCase()] = fare;

      cabOptions.push({
        _id: cab._id,
        image: cab.image,
        vehicleType: cab.vehicleType,
        price: `₹${fare}`,
        distance: `${calculatedDistance} km`,
        duration: calculatedDuration,
      });
    }

    // For now, pick the first cab (you can allow users to choose later)
    const selectedCab = cabs[0];

    // Validate intermediate stops
    const validateIntermediateStop = async (stop) => {
      const fromPickup = await getDistanceTime(pickupLocation, stop);
      const toDrop = await getDistanceTime(stop, dropLocation);
      const direct = await getDistanceTime(pickupLocation, dropLocation);
      const totalWithStop = fromPickup.distance.value + toDrop.distance.value;
      const marginPercentage = 0.5;

      if (totalWithStop > direct.distance.value * (1 + marginPercentage)) {
        throw new Error(
          `${stop} must be between pickupLocation and dropLocation.`
        );
      }
    };

    try {
      if (enterFirstStop) await validateIntermediateStop(enterFirstStop);
      if (enterAnotherStop) await validateIntermediateStop(enterAnotherStop);
    } catch (validationError) {
      return res
        .status(400)
        .json({ success: false, message: validationError.message });
    }

    const newNormalRide = new Ride({
      rideType: "One Way",
      pickups,
      pickupLater: pickups === "Pickup Later" ? pickupLater : undefined,
      userFor,
      user: req.user._id,
      pickupLocation,
      dropLocation,
      ...(enterFirstStop ? { enterFirstStop } : {}),
      ...(enterAnotherStop ? { enterAnotherStop } : {}),
      fareEstimate,
      cabDetails: selectedCab._id, // ✅ Correctly stored
      distance: calculatedDistance, // ✅ Save distance
      duration: calculatedDuration,
    });

    await newNormalRide.save();

    return res.status(201).json({
      success: true,
      message: "One Way Ride booked successfully",
      ride: {
        _id: newNormalRide._id,
        rideType: "One Way",
        pickups,
        userFor,
        pickupLocation,
        dropLocation,
        ...(enterFirstStop ? { enterFirstStop } : {}),
        ...(enterAnotherStop ? { enterAnotherStop } : {}),
        rideStatus: newNormalRide.rideStatus,
        paymentStatus: newNormalRide.paymentStatus,
        user: req.user._id,
        fareEstimate,
        cabDetails: selectedCab, // full details for frontend
        distance: `${calculatedDistance} km`,
        duration: calculatedDuration,
        createdAt: newNormalRide.createdAt,
        updatedAt: newNormalRide.updatedAt,
      },
    });
  } catch (error) {
    console.error("Ride Booking Error:", error);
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
    } = req.body;

    const validRideTypes = ["Rental", "OutStation"];
    const validPickups = ["Pickup Now", "Pickup Later"];
    const validUserFor = ["For Me", "For Others"];
    const validRelationships = [
      "Friend",
      "Relative",
      "Mother",
      "Father",
      "Sibling",
    ];
    const validPackages = [
      "1hr/10km",
      "1hr/20km",
      "1hr/30km",
      "1hr/40km",
      "1hr/50km",
      "1hr/60km",
    ];

    if (
      !rideType ||
      !pickupLocation ||
      !pickups ||
      !selectedPackage ||
      !userFor
    ) {
      return res
        .status(400)
        .json({ success: false, message: "Missing required fields" });
    }

    if (!validRideTypes.includes(rideType)) {
      return res
        .status(400)
        .json({ success: false, message: "Invalid rideType" });
    }

    if (!validPickups.includes(pickups)) {
      return res
        .status(400)
        .json({ success: false, message: "Invalid pickups value" });
    }

    if (!validPackages.includes(selectedPackage)) {
      return res
        .status(400)
        .json({ success: false, message: "Invalid selectedPackage" });
    }

    if (!validUserFor.includes(userFor)) {
      return res
        .status(400)
        .json({ success: false, message: "Invalid userFor value" });
    }

    if (userFor === "For Me") {
      if (forOthers) {
        return res.status(400).json({
          success: false,
          message: "forOthers is not required when userFor is 'For Me'",
        });
      }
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
      if (!pickupLater?.pickupDate || !pickupLater?.pickupTime) {
        return res.status(400).json({
          success: false,
          message:
            "pickupLater.pickupDate and pickupLater.pickupTime are required",
        });
      }
    }

    // Parse selectedPackage
    const [hourStr, kmStr] = selectedPackage.split("/");
    const hours = parseInt(hourStr.replace("hr", "").trim());
    const kms = parseInt(kmStr.replace("km", "").trim());

    const calculatedDistance = kms;
    const calculatedDuration = `${hours} hour${hours !== 1 ? "s" : ""}`;

    // Get available cabs
    const cabs = await Cab.find({ isDeleted: false });
    if (!cabs || cabs.length === 0) {
      return res.status(404).json({ success: false, message: "No cabs found" });
    }

    // Calculate fare for each cab
    const fareEstimate = {};
    const cabDetails = [];

    for (const cab of cabs) {
      const distanceMeters = kms * 1000;
      const durationSeconds = hours * 3600;

      const fare = await getFare(
        distanceMeters,
        durationSeconds,
        cab.vehicleType
      );

      fareEstimate[cab.vehicleType.toLowerCase()] = fare;

      cabDetails.push({
        _id: cab._id,
        image: cab.image,
        vehicleType: cab.vehicleType,
        price: `₹${fare}`,
        distance: `${calculatedDistance} km`,
        duration: calculatedDuration,
      });
    }
    const selectedCab = cabs[0];
    const newRide = new Ride({
      rideType,
      pickups,
      pickupLater: pickups === "Pickup Later" ? pickupLater : undefined,
      userFor,
      user: req.user._id,
      forOthers: userFor === "For Others" ? forOthers : undefined,
      pickupLocation,
      selectedPackage,
      distance: `${calculatedDistance} km`,
      duration: calculatedDuration,
      fareEstimate,
      cabDetails: selectedCab._id,
    });

    await newRide.save();

    return res.status(201).json({
      success: true,
      message: `${rideType} Ride created successfully`,
      ride: {
        _id: newRide._id,
        pickups,
        userFor,
        user: req.user._id,
        pickupLocation,
        selectedPackage,
        forOthers,
        distance: `${calculatedDistance} km`,
        duration: calculatedDuration,
        rideStatus: newRide.rideStatus,
        fareEstimate,
        cabDetails: selectedCab,
        createdAt: newRide.createdAt,
        updatedAt: newRide.updatedAt,
      },
    });
  } catch (error) {
    console.error("Ride Booking Error:", error);
    return res.status(500).json({
      success: false,
      message: "Internal Server Error",
      error: error.message,
    });
  }
};

//✅ Get Available Cabs with Fare
const getAvailableCabsWithFare = async (req, res) => {
  try {
    const userId = req.user._id;
    const rides = await Ride.find({ user: userId })
      .populate("cabDetails", "_id image vehicleType")
      .select("cabDetails fareEstimate rideStatus distance duration");

    const formattedRides = rides.map((ride) => {
      const cabInfo = ride.cabDetails
        ? {
            _id: ride.cabDetails._id,
            image: ride.cabDetails.image,
            vehicleType: ride.cabDetails.vehicleType,
          }
        : null;

      // Format distance
      let formattedDistance = "0 Km";
      if (ride.distance !== undefined && ride.distance !== null) {
        if (typeof ride.distance === "number") {
          formattedDistance = `${ride.distance} Km`;
        } else if (typeof ride.distance === "string") {
          const match = ride.distance.match(/(\d+(\.\d+)?)/);
          if (match) {
            formattedDistance = `${match[1]} Km`;
          }
        }
      }

      // Format duration
      let formattedDuration = "0 hour";
      if (ride.duration) {
        if (typeof ride.duration === "string") {
          formattedDuration = ride.duration.trim();
          if (!/(hour|minute|hr|min)/i.test(formattedDuration)) {
            formattedDuration += " hour";
          }
        } else if (typeof ride.duration === "number") {
          formattedDuration =
            ride.duration === 1 ? "1 hour" : `${ride.duration} hours`;
        }
      }

      return {
        rideId: ride._id,
        cab: cabInfo,
        distance: formattedDistance,
        duration: formattedDuration,
        //used Immediately Invoked Function Expression (IIFE) for price
        price: (() => {
          const price = {};
          if (ride.fareEstimate) {
            Object.keys(ride.fareEstimate).forEach((key) => {
              if (
                key === "sedan" ||
                key === "hatchback" ||
                key === "SUV" ||
                key === "auto" ||
                key === "bike" ||
                key === "luxury" ||
                key === "electric" ||
                key === "taxi" ||
                key === "mpv"
              ) {
                price[key] = ride.fareEstimate[key];
              }
            });
          }
          return price;
        })(),
        rideStatus: "Pending",
      };
    });

    return res.status(200).json({
      success: true,
      message: "Available cabs with fare fetched successfully",
      rides: formattedRides,
    });
  } catch (error) {
    console.error("Get Available Cabs Error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch available cabs Fare",
      error: error.message,
    });
  }
};

//✅ Confirm Ride Booking
const confirmRideBooking = async (req, res) => {
  try {
    const { rideId } = req.params;
    const { vehicleType, couponCode } = req.body;

    if (!rideId) {
      return res
        .status(400)
        .json({ success: false, message: "Ride ID is required" });
    }

    // Fetch the ride
    const ride = await Ride.findById(rideId).populate("cabDetails");
    if (!ride) {
      return res
        .status(404)
        .json({ success: false, message: "Ride not found" });
    }

    let selectedVehicleType = null;
    let totalAmount = 0;

    // Vehicle type handling
    if (vehicleType) {
      const cab = await Cab.findOne({
        vehicleType: vehicleType,
        isDeleted: false,
      });
      if (!cab) {
        return res.status(404).json({
          success: false,
          message: `No available cabs found for type: ${vehicleType}`,
        });
      }
      ride.cabDetails = cab._id;
      selectedVehicleType = vehicleType.toLowerCase();
    } else if (ride.cabDetails) {
      selectedVehicleType = ride.cabDetails.vehicleType.toLowerCase();
    } else {
      return res.status(400).json({
        success: false,
        message: "No vehicle type selected",
      });
    }

    // Base fare lookup
    if (ride.fareEstimate && ride.fareEstimate[selectedVehicleType]) {
      totalAmount = parseFloat(ride.fareEstimate[selectedVehicleType]);
    } else {
      return res.status(400).json({
        success: false,
        message: `No fare estimate found for vehicle type: ${selectedVehicleType}`,
      });
    }

    let discountPercent = 0;
    let discountAmount = 0;

    // Apply coupon if provided
    if (couponCode) {
      const couponDoc = await offerModel.findOne({
        couponCode: couponCode,
        $or: [
          { userType: "User" }, // Only apply coupons specifically for users or available to all
        ],
        isDeleted: false,
      });
      //  console.log('Available coupons:', couponDoc.map(c => c.couponCode));
      if (!couponDoc) {
        console.log("Searching for coupon code:", couponCode.trim());
        return res
          .status(400)
          .json({ success: false, message: "Invalid coupon code" });
      }
      if (couponDoc.discountPercent) {
        discountPercent = parseFloat(couponDoc.discountPercent);
      } else if (couponDoc.discountRate) {
        discountPercent = parseFloat(couponDoc.discountRate);
      }

      discountAmount = Math.round((totalAmount * discountPercent) / 100);
    } else {
      ride.couponCode = undefined;
    }
    // Final amount calculations
    const discountedTotal = Math.round(totalAmount - discountAmount);
    const advanceAmount = Math.round(discountedTotal * 0.2);
    const pendingAmount = discountedTotal - advanceAmount;

    // Update ride
    ride.rideStatus = "Ongoing";
    ride.paymentStatus = "unpaid";

    ride.fareEstimate = {
      ...ride.fareEstimate,
      selectedVehicleType,
      discountPercent,
      discountAmount,
      totalAmount: Math.round(totalAmount),
      totalAmountAfterDiscount: discountedTotal,
      advanceAmount,
      pendingAmount,
    };

    await ride.save();

    const updatedRide = await Ride.findById(ride._id)
      .populate("cabDetails")
      .populate("couponCode");

    return res.status(200).json({
      success: true,
      message: "Ride confirmed and updated successfully",
      data: {
        rideStatus: updatedRide.rideStatus,
        paymentStatus: updatedRide.paymentStatus,
        selectedVehicleType,
        baseFare: Math.round(totalAmount),
        discountPercent,
        discountAmount,
        totalAmount: discountedTotal,
        advanceAmount,
        pendingAmount,
      },
    });
  } catch (error) {
    console.error("Confirm Ride Booking Error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to confirm ride booking",
      error: error.message,
    });
  }
};

const cancleRideBooking = async (req, res) => {
  try {
    const { rideId } = req.params;
    if (!rideId) {
      return res
        .status(400)
        .json({ success: false, message: "Ride ID is required" });
    }
    const ride = await Ride.findById(rideId);
    if (!ride) {
      return res
        .status(404)
        .json({ success: false, message: "Ride not found" });
    }
    ride.rideStatus = "Cancelled";
    await ride.save();
    return res
      .status(200)
      .json({ success: true, message: "Ride cancelled successfully" });
  } catch (error) {
    console.error("Cancel Ride Booking Error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to cancel ride booking",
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
        .populate("cabDetails", "_id vehicleType tagLine image ")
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
        .json({ success: false, message: "Ride not found" });
    }

    // Create a copy of ride object and modify fareEstimate
    const rideObj = ride.toObject();

    if (rideObj.fareEstimate && rideObj.fareEstimate.selectedVehicleType) {
      const selectedType = rideObj.fareEstimate.selectedVehicleType;
      const selectedFare = rideObj.fareEstimate[selectedType];

      // Replace fareEstimate with only the selected vehicle's fare
      rideObj.fareEstimate = {
        [selectedType]: selectedFare,
        selectedVehicleType: selectedType,
        ...(rideObj.fareEstimate.discountPercent !== undefined && {
          discountPercent: rideObj.fareEstimate.discountPercent,
          discountAmount: rideObj.fareEstimate.discountAmount,
          advanceAmount: rideObj.fareEstimate.advanceAmount,
          pendingAmount: rideObj.fareEstimate.pendingAmount,
          totalAmount: rideObj.fareEstimate.totalAmount,

          // totalAmountAfterDiscount: rideObj.fareEstimate.totalAmountAfterDiscount,
        }),
      };
    }

    return res.status(200).json({
      success: true,
      message: "Ride fetched successfully",
      ride: rideObj,
    });
  } catch (error) {
    console.error("Get Ride By ID Error:", error);
    return res.status(500).json({
      success: false,
      message: "Internal Server Error",
      error: error.message,
    });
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
  oneWayRideBooking,
  rentalOutStationRideBooking,
  getAvailableCabsWithFare,
  confirmRideBooking,
  cancleRideBooking,
  getAllRidesBooking,
  getRideBookingById,
  getUserForOptions,
  getPickupOptions,
  getRelationshipOptions,
  getValidPackages,
};
