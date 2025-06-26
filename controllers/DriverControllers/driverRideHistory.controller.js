const Cab = require("../../models/AdminModels/cab.model");
const Driver = require("../../models/AdminModels/driver.model");
const DriverAuth = require("../../models/DriverModels/driverauth.model");
const RentalRide = require("../../models/UserModels/ride.model");
 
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
    const { status, fromDate, toDate } = req.query;
    const driverId = req.auth?.id; // Support both
    if (!driverId) {
      return res
        .status(401)
        .json({ message: "Unauthorized: Driver ID missing" });
    }
 
    const driverName = await getDriverName(driverId);
    if (!driverName) {
      return res
        .status(404)
        .json({ message: "Driver not found in any collection" });
    }
 
 
    // Filter base
    const filter = {
      rideStatus:
        status === "All"
          ? { $in: ["Completed", "Cancelled"] }
          : status === "Completed"
          ? "Completed"
          : "Cancelled",
      paymentStatus: "Paid",
    };
 
    // Get cabs of this driver
    const cabs = await Cab.find({ driverName });
    const cabIds = cabs.map((cab) => cab._id);
 
    if (!cabIds.length) {
      return res.status(200).json([]);
    }
 
    filter.cabDetails = { $in: cabIds };
 
    // Apply date filter
    if (fromDate && toDate) {
      filter.createdAt = {
        $gte: new Date(fromDate),
        $lte: new Date(new Date(toDate).setHours(23, 59, 59, 999)),
      };
    }
 
    const rides = await RentalRide.find(filter)
      .sort({ createdAt: -1 })
      .populate("cabDetails", "driverName vehicleNo image");
 
    const formatted = rides.map((ride) => ({
      id: ride._id,
      // pickupLocation: ride.pickupLocation,
      dropLocation: ride.dropLocation || "Not specified",
      status: ride.rideStatus,
      date: formatDate(ride.createdAt),
      amount: ride.fareEstimate?.pendingAmount || 0,
      // distance: ride.distance || "0 km",
      // duration: ride.duration || "0 mins",
      // driverName: ride.cabDetails?.driverName || driverName,
      // vehicleNo: ride.cabDetails?.vehicleNo || "Not assigned",
      image: ride.cabDetails?.image,
    }));
 
    res.status(200).json(formatted);
  } catch (error) {
    console.error("❌ Error in getBookingRideHistory:", error);
    res.status(500).json({ message: "Server Error", error: error.message });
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
      // driverContact: ride.cabDetails?.mobile || "Not available",
      // vehicleNo: ride.cabDetails?.vehicleNo || "Not assigned",
      amount: ride.fareEstimate?.pendingAmount || 0,
      distance: ride.distance || "0 km",
      date: formatDate(ride.createdAt),
      pickupLocation: ride.pickupLocation,
      dropLocation: ride.dropLocation || "Not specified",
      status: ride.rideStatus,
      ...(ride.rideStatus === "Completed"
        ? {
            paymentMethod: ride.paymentMethod || "Cash",
            transactionId: ride.transactionId || "Not specified",
            ...(ride.rating && {
              rating: ride.rating,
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
 
// Helper function to format date as shown in screenshots
function formatDate(date) {
  const d = new Date(date);
  const months = [
    "Jan",
    "Feb",
    "Mar",
    "Apr",
    "May",
    "Jun",
    "Jul",
    "Aug",
    "Sep",
    "Oct",
    "Nov",
    "Dec",
  ];
  const day = d.getDate();
  const month = months[d.getMonth()];
  const hours = d.getHours() % 12 || 12;
  const minutes = d.getMinutes().toString().padStart(2, "0");
  const ampm = d.getHours() >= 12 ? "PM" : "AM";
 
  return `${day} ${month} .${hours}:${minutes}${ampm}`;
}
 
module.exports = {
  getBookingRideHistory,
  getBookingRideDetailsById,
};