const Cab = require("../../models/AdminModels/cab.model");
const Booking = require("../../models/AdminModels/bookings.model");
const DriverCancellation = require("../../models/DriverModels/driverCancellation.model");
const Ride = require("../../models/UserModels/ride.model");
const { formatDate } = require("../../utils/dateFormat");
const mongoose = require("mongoose");


 
//✅ Get driver history
const getDriverHistory = async (req, res) => {
  try {
    const driverId = req.auth.id;
    console.log("driverId", driverId)
    const { status = "All", fromDate, toDate } = req.query;
 
    const query = {
      driverId: new mongoose.Types.ObjectId(driverId),
    };
 
    if (status === "Cancelled" || status === "Completed") {
      query.driverBookingStatus = status;
    } else if (status === "All") {
      query.driverBookingStatus = { $in: ["Completed", "Cancelled"] };
    }
 
    if (fromDate || toDate) {
      query.createdAt = {};
      if (fromDate) query.createdAt.$gte = new Date(fromDate);
      if (toDate) query.createdAt.$lte = new Date(toDate);
    }
 
    const cancellations = await DriverCancellation.find(query).sort({
      createdAt: -1,
    });
 
    const rideIds = cancellations.map((c) => c.rideId.toString());
 
    const [rides, bookings] = await Promise.all([
      Ride.find({ _id: { $in: rideIds } }),
      Booking.find({ _id: { $in: rideIds } }),
    ]);
 
    const allRides = [...rides, ...bookings];
 console.log("allRides", allRides )
    const cabDetailIds = rides.map((r) => r.cabDetails).filter(Boolean);
    const assignDriverIds = bookings.map((b) => b.assignedDriver).filter(Boolean);
 
    const cabs = await Cab.find({
      $or: [
        { _id: { $in: cabDetailIds } },
        { driverName: { $in: assignDriverIds } },
      ],
    });
 
    const result = cancellations.map((cancellation) => {
      const ride = allRides.find(
        (r) => r._id.toString() === cancellation.rideId.toString()
      );
 
      let cabImage = "";
 
      if (ride?.cabDetails) {
        const cab = cabs.find(
          (c) => c._id.toString() === ride.cabDetails?.toString()
        );
        if (cab) cabImage = cab.image;
      }
 
      if (!cabImage && ride?.assignedDriver) {
        const cab = cabs.find(
          (c) => c.driverName?.toString() === ride.assignedDriver?.toString()
        );
        if (cab) cabImage = cab.image;
      }
 
      return {
        rideId: cancellation.rideId.toString(),
        dropLocation:
          ride?.dropLocation ||
          ride?.destination ||
          ride?.pickupLocation ||
          "Unknown",
        date: formatDate(ride?.createdAt || cancellation.createdAt),
        amount: ride?.totalAmount || ride?.fareEstimate?.totalFare || "216.00",
        status: cancellation.driverBookingStatus,
        cabImage,
      };
    });
    console.log("result", result)
 
    return res.json({
      success: true,
      message: "Driver Ride History fetched Successfully",
      rideHistory: result,
    });
  } catch (error) {
    console.error("getDriverHistory error:", error);
   return res.status(500).json({ success: false, message: "Failed To Fetch Driver Ride History" });
  }
};
 
 
 
//✅ Get driver ride history by id
const getDriverRideHistoryById = async (req, res) => {
  try {
    const { id } = req.params;
 
    // 1. Find cancellation record
    const cancellationRecord = await DriverCancellation.findById(id);
    if (!cancellationRecord) {
      return res.status(404).json({
        success: false,
        message: "Cancellation record not found",
      });
    }
 
    // 2. Try to find the ride in Ride model
    const ride = await Ride.findById(cancellationRecord.rideId)
      .populate("user", "fullname image mobileNo")
      .populate("cabDetails", "image driverName");
 
    if (ride) {
      const rideData = {
        pickupLocation: ride.pickupLocation,
        dropLocation: ride.dropLocation,
        paymentMethod: ride.paymentMethod,
        rating: ride.ratings,
        review: ride.review,
        distance: ride.distance,
        duration: ride.duration,
        fullname: ride.user?.fullname,
        userProfile: ride.user?.image,
        mobileNo: ride.user?.mobileNo,
        cabImage: ride.cabDetails?.image,
        fare:
          ride.fareEstimate?.pendingAmount ||
          ride.fareEstimate?.total ||
          "0.00",
        status: cancellationRecord.driverBookingStatus,
        reason: cancellationRecord.driverCancellationReason,
        date: formatDate(cancellationRecord.createdAt),
      };
 
      // Remove null or undefined values
      const filteredRideData = Object.fromEntries(
        Object.entries(rideData).filter(
          ([_, v]) => v !== null && v !== undefined
        )
      );
 
      return res.status(200).json({
        success: true,
        message: "Ride history fetched",
        rideData: filteredRideData,
      });
    }
 
    // 3. If not found in Ride, try Booking
    const booking = await Booking.findById(cancellationRecord.rideId);
    if (booking) {
      const bookingData = {
        customerName: booking.customerName,
        pickupLocation: booking.pickupLocation,
        dropLocation: booking.destination,
        stoppage: booking.stoppage,
        finalPayment: booking.finalPayment,
        rating: booking.ratings,
        review: booking.review,
        status: cancellationRecord.driverBookingStatus,
        reason: cancellationRecord.driverCancellationReason,
        date: formatDate(cancellationRecord.createdAt),
      };
 
      // Add user data if found
      const user = await User.findOne({
        phoneNumber: booking.customerMobileNo,
      });
 
      if (user?.image) {
        bookingData.userProfile = user.image;
      }
 
      const { driverId, driverModel } = cancellationRecord;
 
      let cabDriver = null;
      if (driverModel === "Driver") {
        cabDriver = await Driver.findById(driverId);
      } else if (driverModel === "DriverAuth") {
        cabDriver = await DriverAuth.findById(driverId);
      }
 
      if (cabDriver) {
        const cab = await Cab.findOne({ driverName: cabDriver._id });
 
        if (cab?.image) {
          bookingData.cabImage = cab.image;
        }
      }
 
      const filteredBookingData = Object.fromEntries(
        Object.entries(bookingData).filter(
          ([_, v]) =>
            v !== null &&
            v !== undefined &&
            !(typeof v === "object" && Object.keys(v).length === 0)
        )
      );
 
      return res.status(200).json({
        success: true,
        message: "Booking history fetched",
        bookingData: filteredBookingData,
      });
    }
 
    return res.status(404).json({
      success: false,
      message: "No ride or booking found for the provided ID",
    });
  } catch (error) {
    console.error("Error fetching driver ride history:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch ride history",
      error: error.message,
    });
  }
};
 
module.exports = {
  getDriverHistory,
  getDriverRideHistoryById,
};