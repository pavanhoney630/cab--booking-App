const Ride = require("../../models/UserModels/ride.model");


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

    // Validation check
    if (
      !pickupLocation ||
      !selectedPackage ||
      !userFor ||
      !pickups ||
      !user
    ) {
      return res.status(400).json({
        success: false,
        message: "pleas give all the required feilds",
      });
    }

    // Enum validation
    const validRideTypes = ["One Way", "Rental", "Outstation"];
    const validPickups = ["Pickup Now", "Pickup Later"];
    const validUserFor = ["For Me", "For Others"];
    const validRelationships = [
      "Friend",
      "Relative",
      "Mother",
      "Father",
      "Sibiling",
    ];
    const validPackages = ["1hr/10km", "1hr/20km", "1hr/30km","1hr/40km","1hr/50km", "1hr/60km"];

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

    if (!validPackages.includes(selectedPackage)) {
      return res
        .status(400)
        .json({ success: false, message: "Invalid selectedPackage value" });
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

    // Pickup Later Validation
    if (pickups === "Pickup Later") {
      if (!pickupLater || !pickupLater.pickupDate || !pickupLater.pickupTime) {
        return res.status(400).json({
          success: false,
          message: "Please provide pickupLater details",
        });
      }
    }

    //validation for dropLocation
    if (rideType === "One Way") {
      if (!dropLocation) {
        return res.status(400).json({
          success: false,
          message: "dropLocation is required for 'One Way' rides",
        });
      }
    }

    const newRide = new Ride({
      rideType,
      pickups,
      pickupLater: pickups === "Pickup Later" ? pickupLater : undefined,
      userFor,
      forOthers: userFor === "For Others" ? forOthers : undefined,
      pickupLocation,
      dropLocation: rideType === "One Way" ? dropLocation : undefined,
      selectedPackage,
      user,
    });

    await newRide.save();

    return res.status(201).json({
      success: true,
      message: "Ride created successfully",
      data: newRide,
    });
  } catch (error) {
    return res.status(500).json({ success: false, error: error.message });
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
      sortOrder = ""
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
      data: ride,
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
  const options = ["1hr/10km", "1hr/20km", "1hr/30km","1hr/40km","1hr/50km", "1hr/60km"];
  res.status(200).json({ success: true, options });
};

module.exports = {
  createRide,
  getAllRides,
  getRideById,
  getUserForOptions,
  getPickupOptions,
  getRelationshipOptions,
  getValidPackages,
};
