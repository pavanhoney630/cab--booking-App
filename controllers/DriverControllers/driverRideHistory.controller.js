const Cab = require("../../models/AdminModels/cab.model");
const Driver = require("../../models/AdminModels/driver.model");
const DriverAuth = require("../../models/DriverModels/driverAuth.model");
const RentalRide = require("../../models/UserModels/ride.model");
const { formatDate } = require("../../utils/dateFormat");
const mongoose = require("mongoose");

// ✅Get driver name helper
const getDriverName = async (driverId) => {
  try {
    if (!driverId) {
      console.error("⚠️ Missing driverId in getDriverName");
      return null;
    }
 
    const driverAuth = await DriverAuth.findById(driverId).select("fullName");
    if (driverAuth) return driverAuth.fullName;
 
    const driver = await Driver.findById(driverId).select("driverName");
    if (driver) return driver.driverName;
 
    console.warn("⚠️ Driver not found in either collection:", driverId);
    return null;
  } catch (error) {
    console.error("❌ Error in getDriverName:", error);
    return null;
  }
};
 
// ✅ Main route handler
const getBookingRideHistory = async (req, res) => {
  try {
    const { status = "All", from, to } = req.query;
    const driverId = req.auth?.id;

    console.log("🔍 Starting getBookingRideHistory with params:", {
      status,
      from,
      to,
      driverId,
    });

    if (!driverId || !mongoose.Types.ObjectId.isValid(driverId)) {
      return res.status(401).json({
        success: false,
        message: "Unauthorized: Invalid or missing driver ID",
      });
    }

    // 1. First, check if the driver exists in any collection
    const driverAuth = await DriverAuth.findById(driverId);
    const driver = await Driver.findById(driverId);
    console.log("👤 Driver check - Auth:", !!driverAuth, "Driver:", !!driver);

    // 2. Find all cabs for this driver
    const cabs = await Cab.find({ driverName: driverId });
    console.log(`🚗 Found ${cabs.length} cabs for driver ${driverId}:`, 
      cabs.map(c => ({ id: c._id, vehicleNo: c.vehicleNo }))
    );

    if (!cabs.length) {
      console.log("⚠️ No cabs found for driver. Checking cab collection...");
      const allCabs = await Cab.find({}).limit(2);
      console.log("Sample of cabs in database:", 
        allCabs.map(c => ({ 
          id: c._id, 
          driverName: c.driverName,
          driverNameType: typeof c.driverName
        }))
      );
      return res.status(200).json([]);
    }

    const cabIds = cabs.map((cab) => cab._id);
    console.log("🔑 Cab IDs to search for:", cabIds);

    // 3. Build the base filter
    const filter = {
      cabDetails: { $in: cabIds },
      paymentStatus: "Paid",
      $or: [
        { rideStatus: "Completed" },
        { rideStatus: "Cancelled" }
      ]
    };

    console.log("🔍 Base query filter:", JSON.stringify(filter, null, 2));

    // 4. Check if there are any rides at all in the database
    const totalRides = await RentalRide.countDocuments({});
    console.log(`📊 Total rides in database: ${totalRides}`);

    // 5. Check for any rides with the cab IDs (without status filter)
    const anyRides = await RentalRide.find({ 
      cabDetails: { $in: cabIds } 
    }).limit(2);
    
    console.log(`🔍 Found ${anyRides.length} rides for these cabs (any status):`, 
      anyRides.map(r => ({
        id: r._id,
        cabDetails: r.cabDetails,
        rideStatus: r.rideStatus,
        paymentStatus: r.paymentStatus
      }))
    );

    // 6. Execute the actual query
    const rides = await RentalRide.find(filter)
      .sort({ createdAt: -1 })
      .populate("cabDetails", "driverName vehicleNo image");

    console.log(`✅ Found ${rides.length} rides matching all criteria`);

    // 7. Format the response
    const formatted = rides.map((ride) => ({
      id: ride._id,
      dropLocation: ride.dropLocation || "Not specified",
      status: ride.rideStatus,
      date: formatDate(ride.createdAt),
      amount: ride.fareEstimate?.pendingAmount || 0,
      image: ride.cabDetails?.image || "",
    }));

    res.status(200).json(formatted);
  } catch (error) {
    console.error("❌ Error in getBookingRideHistory:", error);
    res.status(500).json({
      success: false,
      message: "Failed To Fetch Booking Ride History",
      error: error.message,
    });
  }
};
 
//✅ Get booking ride details by id
const getBookingRideDetailsById = async (req, res) => {
  try {
    const { id } = req.params;
    const driverId = req.auth?.id;
 
    // Get driverName from either DriverAuth or Driver
    const driverName = await getDriverName(driverId);
    if (!driverName) {
      return res.status(404).json({ message: "Driver not found" });
    }
 
    // Find all cab IDs assigned to this driver
    const cabs = await Cab.find({ driverName });
    const cabIds = cabs.map((cab) => cab._id);
 
    if (cabIds.length === 0) {
      return res
        .status(403)
        .json({ message: "No cabs assigned to this driver" });
    }
 
    // Find ride for the cab(s)
    const ride = await RentalRide.findOne({
      _id: id,
      rideStatus: { $in: ["Completed", "Cancelled"] },
      cabDetails: { $in: cabIds },

    })
      .populate("user", "fullName email mobile image")
      .populate("cabDetails", "driverName vehicleNo mobile");
 
    if (!ride) {
      return res
        .status(404)
        .json({ message: "Ride not found or not authorized for this driver" });
    }
 
    // Format response
    const response = {
      customerName: ride.user?.fullName || "Customer",
      userImage: ride.user?.image,
      driverName: ride.cabDetails?.driverName || driverName,
      amount: ride.fareEstimate?.pendingAmount || 0,
      distance: `${ride.distance} km` || "0 km",
      date: formatDate(ride.createdAt),
      pickupLocation: ride.pickupLocation,
      dropLocation: ride.dropLocation || "Not specified",
      status: ride.rideStatus,
      ...(ride.rideStatus === "Completed"
        ? {
            paymentMethod: ride.paymentMethod || "Cash",
            transactionId: ride.transactionId || "Not specified",
            ...(ride.ratings && {
              rating: ride.ratings,
              review: ride.review || "No review provided",
            }),
          }
        : {
            cancelReason: ride.cancelReason || "Not specified",
            otherReason: ride.OtherReason || "",
          }),
    };
 
    res.status(200).json(response);
  } catch (error) {
    console.error("Error in getBookingRideDetailsById:", error);
    res.status(500).json({ message: "Server error", error: error.message });
  }
};
 
 
module.exports = {
  getBookingRideHistory,
  getBookingRideDetailsById,
};