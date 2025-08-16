const Booking = require("../../models/AdminModels/bookings.model");
const Ride = require("../../models/UserModels/ride.model");
const Cab = require("../../models/AdminModels/cab.model");
const Driver = require("../../models/AdminModels/driver.model");
const DriverAuth = require("../../models/DriverModels/driverAuth.model");
const userNotificationModel = require("../../models/UserModels/userNotification.model");
const { formatTime } = require("../../utils/getBookingTypeHelper")
const adminNotificationModel = require("../../models/AdminModels/adminNotification.model")
const DriverCancellation = require("../../models/DriverModels/driverCancellation.model")
const { formatDate } = require("../../utils/getBookingTypeHelper")
const mongoose = require("mongoose")
const { getDriversInTheRadius } = require("../../services/map.services")
//✅ Get Booking Type
const getBookingsByType = async (req, res) => {
  try {
    const { type } = req.query;
    const driverId = req.auth?.id;
    const isAdminAddedDriver = req.auth?.type === "AdminAdded";
 
    if (!type || !["Online", "Accepted"].includes(type)) {
      return res.status(400).json({
        success: false,
        message: "Please provide valid type: Online or Accepted",
      });
    }
 
    if (!driverId) {
      return res.status(400).json({
        success: false,
        message: "Driver ID is required",
      });
    }
 
    const driverCabs = await Cab.find({
      driverName: isAdminAddedDriver ? driverId : { $exists: true },
      isDeleted: false,
    });
 
    if (driverCabs.length === 0) {
      return res.status(404).json({
        success: false,
        message: "No matching vehicle types found for this driver",
      });
    }
 
    const baseQuery = {
      bookingType: "Online Booking",
      rideStatus: { $in: ["Pending", "Ongoing"] },
      rideType: "One Way",
      paymentStatus: "Advance Paid",
      cabDetails: { $in: driverCabs.map(cab => cab._id) },
    };
 
    const driverObjectId = new mongoose.Types.ObjectId(driverId);
 
    let rides;
 
    if (type === "Online") {
      rides = await Ride.find({
        ...baseQuery,
        assignedDriver: { $ne: driverObjectId },
        deniedByDrivers: { $ne: driverObjectId },
      })
        .populate("user", "fullName phoneNumber")
        .populate({
          path: "cabDetails",
          select: "vehicleType driverName",
        })
        .sort({ createdAt: -1 })
        .lean();
    } else {
      rides = await Ride.find({
        ...baseQuery,
        assignedDriver: driverObjectId,
      })
        .populate("user", "fullName phoneNumber")
        .populate({
          path: "cabDetails",
          select: "vehicleType driverName",
        })
        .sort({ createdAt: -1 })
        .lean();
    }
 
    const processedRides = rides.map(ride => ({
      rideId: ride._id,
      rideType: ride.rideType,
      customerName:
        ride.userFor === "For Me"
          ? ride.user?.fullName || "Customer"
          : ride.forOthers?.fullName || "Customer",
      customerPhoneNumber: ride.user?.phoneNumber || "",
      distance: ride.distance ? `${ride.distance}` : "0 KM",
      pickupLocation: { address: ride.pickupLocation },
      pickupLocationCoordinates: ride.pickupCoordinates,
      dropLocation: { address: ride.dropLocation },
      dropLocationCoordinates: ride.dropCoordinates,
      pickupDateTime:
        ride.pickups === "Pickup Later"
          ? `${formatDate(ride.pickupLater?.pickupDate)}, ${ride.pickupLater?.pickupTime}`
          : `Today, ${formatTime(ride.createdAt)}`,
      paymentMethod: ride.paymentMethod || "Cash",
      amount: ride.fareEstimate?.pendingAmount || 0,
      status: ride.rideStatus || "Pending",
      bookingType: "Online Booking",
      isAssigned: type === "Accepted",
    }));
 
    return res.status(200).json({
      success: true,
      message: "Bookings fetched successfully",
      rides: processedRides,
      tabType: type,
    });
  } catch (error) {
    console.error("Error in getOnlineBookingsByType:", error);
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};




//✅ Handle Driver Response
const handleDriverResponse = async (req, res) => {
  try {
    const { bookingId } = req.params;
    const { action, bookingType } = req.body;
    const driverId = req.auth?.id;

    if (!driverId) {
      return res.status(401).json({
        success: false,
        message: "Unauthorized: Driver ID missing",
      });
    }

    const [driverAuth, adminDriver] = await Promise.all([
      DriverAuth.findById(driverId),
      Driver.findById(driverId),
    ]);

    if (
      driverAuth?.blockedStatus === "Blocked" ||
      adminDriver?.blockedStatus === "Blocked"
    ) {
      return res.status(403).json({
        success: false,
        message: "Driver has been blocked by admin and cannot accept any rides",
      });
    }

    if (!bookingId || !action || !bookingType) {
      return res.status(400).json({
        success: false,
        message: "Booking ID, action, and booking type are required",
      });
    }

    if (!["Accept", "Deny"].includes(action)) {
      return res.status(400).json({
        success: false,
        message: "Action must be either 'Accept' or 'Deny'",
      });
    }

    if (!["Online", "Advance"].includes(bookingType)) {
      return res.status(400).json({
        success: false,
        message: "Booking type must be either 'Online' or 'Advance'",
      });
    }

    const Model = bookingType === "Advance" ? Booking : Ride;

    // ✅ Populate user details
    const booking = await Model.findById(bookingId)
      .populate("user", "fullName image");

    if (!booking) {
      return res.status(404).json({
        success: false,
        message: "Booking not found",
      });
    }

    const userId = booking.user?._id || booking.userId;

    // ===== DENY LOGIC =====
    if (action === "Deny") {
      const updateData = { $addToSet: { deniedByDrivers: driverId } };
      if (bookingType === "Advance") {
        updateData.bookingStatus = "Driver Cancelled";
        updateData.assignedDriver = null;
      }
      await Model.findByIdAndUpdate(bookingId, updateData);

      if (userId) {
        await userNotificationModel.create({
          userId,
          title: "Booking Denied",
          message: "Your booking was denied by the driver.",
        });
      }

      await adminNotificationModel.create({
        title: "Driver Denied a Booking",
        message: `A driver has denied a booking with ID: ${bookingId}`,
      });

      return res.status(200).json({
        success: true,
        message: "Ride denied successfully",
      });
    }

    // ===== ACCEPT LOGIC =====
    if (bookingType === "Advance") {
      if (booking.assignedDriver) {
        if (booking.assignedDriver.toString() === driverId.toString()) {
          return res.status(200).json({
            success: true,
            message: "You are already assigned to this ride. No need to accept again.",
          });
        } else {
          return res.status(400).json({
            success: false,
            message: "This ride is already assigned to another driver",
          });
        }
      }
    }

    const updateData = { assignedDriver: driverId };
    if (bookingType === "Advance") {
      updateData.bookingStatus = "Confirmed";
    }

    const updatedBooking = await Model.findByIdAndUpdate(
      bookingId,
      { $set: updateData },
      { new: true }
    ).populate("user", "fullName image");

    if (userId) {
      await userNotificationModel.create({
        userId,
        title: "Booking Accepted",
        message: `Your booking has been accepted by the driver.`,
      });
    }

    return res.status(200).json({
      success: true,
      message: "Ride accepted and assigned successfully",
      booking: {
        _id: updatedBooking._id,
        rideBookingId: updatedBooking.rideBookingId,
        rideType: updatedBooking.rideType,
        pickups: updatedBooking.pickups,
        pickupLocation: updatedBooking.pickupLocation,
        dropLocation: updatedBooking.dropLocation,
        rideStatus: updatedBooking.rideStatus,
        paymentStatus: updatedBooking.paymentStatus,
        customerName: updatedBooking.user?.fullName || "Customer",
        customerProfilePhoto: updatedBooking.user?.image || null,
        distance: updatedBooking.distance,
        duration: updatedBooking.duration,
        advanceAmount: updatedBooking.fareEstimate?.advanceAmount || 0,
        pendingAmount: updatedBooking.fareEstimate?.pendingAmount || 0,
        totalAmount: updatedBooking.fareEstimate?.totalAmount || 0,
        bookingType: updatedBooking.bookingType,
        paymentMethod: updatedBooking.paymentMethod,
        assignedDriver: updatedBooking.assignedDriver,
        isAssigned: updatedBooking.isAssigned,
      },
      ...(bookingType === "Advance" ? { bookingStatus: "Confirmed" } : {}),
    });
  } catch (error) {
    console.error("Error in handleDriverResponse:", error);
    return res.status(500).json({
      success: false,
      message: "Failed Ride Accepted Successfully",
      error: error.message,
    });
  }
};




//✅ Get User Booking Ride By Id
const getUserBookingRideById = async (req, res) => {
  try {
    const { id } = req.params;
    const { type } = req.query;
    const driverId = req.auth?.id;

    if (!driverId) {
      return res.status(400).json({
        success: false,
        message: "Driver ID is required",
      });
    }

    if (!id) {
      return res.status(400).json({
        success: false,
        message: "Please provide valid rideId",
      });
    }

    if (!type || !["Online", "Advance"].includes(type)) {
      return res.status(400).json({
        success: false,
        message: "Please provide valid type: Online or Advance",
      });
    }

    const formatDate = (date) => {
      const options = { day: "numeric", month: "short", year: "numeric" };
      return new Date(date).toLocaleDateString("en-US", options);
    };

    const formatTime = (date) => {
      const options = { hour: "2-digit", minute: "2-digit", hour12: true };
      return new Date(date).toLocaleTimeString("en-US", options);
    };

    let rideBooking = null;

    if (type === "Advance") {
      const booking = await Booking.findById(id).lean();
      if (!booking) {
        return res.status(404).json({
          success: false,
          message: "Advance booking not found",
        });
      }

      rideBooking = {
        _id: booking._id,
        customerName: booking.customerName,
        image: booking.image,
        distance: `${Math.floor(Math.random() * 3) + 1} KM`, // Approx
        pickupDateTime: `${formatDate(booking.bookingTime)}, ${formatTime(
          booking.bookingTime
        )}`,
        pickupLocation: booking.pickupLocation,
        ...(booking.enterFirstStop || booking.enterAnotherStop
          ? {
            stoppage: `${booking.enterFirstStop || ""}${booking.enterFirstStop && booking.enterAnotherStop ? ", " : ""
              }${booking.enterAnotherStop || ""}`,
          }
          : {}),
        dropLocation: booking.destination,
        advanceAmount: booking.advanceAmount || 0,
        pendingAmount: booking.amount - (booking.advanceAmount || 0),
        totalAmount: booking.amount,
      };
    } else if (type === "Online") {
      const ride = await Ride.findById(id)
        .populate("user", "fullName image")
        .lean();

      if (!ride) {
        return res.status(404).json({
          success: false,
          message: "Online ride not found",
        });
      }

      rideBooking = {
        _id: ride._id,
        customerName:
          ride.userFor === "For Others"
            ? ride.forOthers?.fullName
            : ride.user?.fullName || "Customer",
        distance: ride.distance ? `${ride.distance} KM` : "0 KM",
        pickupDateTime:
          ride.pickups === "Pickup Later"
            ? `${formatDate(ride.pickupLater.pickupDate)}, ${ride.pickupLater.pickupTime
            }`
            : `Today, ${formatTime(ride.createdAt)}`,
        pickupLocation: ride.pickupLocation,
        ...(ride.enterFirstStop || ride.enterAnotherStop
          ? {
            stoppage: `${ride.enterFirstStop || ""}${ride.enterFirstStop && ride.enterAnotherStop ? ", " : ""
              }${ride.enterAnotherStop || ""}`,
          }
          : {}),
        dropLocation: ride.dropLocation,
        advanceAmount: ride.fareEstimate?.advanceAmount || 0,
        pendingAmount: ride.fareEstimate?.pendingAmount || 0,
        totalAmount:
          (ride.fareEstimate?.advanceAmount || 0) +
          (ride.fareEstimate?.pendingAmount || 0),
      };
    }

    res.status(200).json({
      success: true,
      message: "Booking details retrieved successfully",
      rideBooking,
    });
  } catch (error) {
    console.error("Error in getBookingByRideId:", error);
    res.status(500).json({
      success: false,
      message: "Server Error",
      error: error.message,
    });
  }
};

//✅ Driver Reach Location
const driverReachLocation = async (req, res) => {
  try {
    const driverId = req.auth?.id;
    const { bookingId } = req.params;

    if (!driverId) {
      return res.status(401).json({
        success: false,
        message: "Unauthorized: Driver ID missing",
      });
    }

    if (!bookingId) {
      return res.status(400).json({
        success: false,
        message: "Booking ID is required",
      });
    }

    let ride = await Ride.findById(bookingId);
    let model = "Ride";

    if (!ride) {
      ride = await Booking.findById(bookingId);
      model = "Booking";
    }

    if (!ride) {
      return res.status(404).json({
        success: false,
        message: "Booking not found in Rental or Booking model",
      });
    }

    // Booking-specific checks
    if (model === "Booking") {
      if (
        ride.bookingStatus === "Driver Cancelled" ||
        ride.bookingStatus === "Cancelled"
      ) {
        return res.status(400).json({
          success: false,
          message: "Cannot generate OTP. Booking has been cancelled.",
        });
      }

      if (!ride.driverEmail || ride.bookingStatus !== "In Process") {
        return res.status(400).json({
          success: false,
          message:
            "Cannot generate OTP. Booking must be in 'In Process' state and have a driver assigned.",
        });
      }
    }

    // Check if driver is assigned to this ride
    if (!ride.assignedDriver) {
      return res.status(400).json({
        success: false,
        message: "No driver assigned to this ride",
      });
    }

    if (ride.assignedDriver.toString() !== driverId.toString()) {
      return res.status(403).json({
        success: false,
        message: "You are not the assigned driver for this ride",
      });
    }

    // Generate 4-digit OTP
    const otp = Math.floor(1000 + Math.random() * 9000).toString();

    // For RentalRide, only update OTP without changing status
    if (model === "Ride") {
      await Ride.findByIdAndUpdate(
        bookingId,
        { otp },
        { runValidators: false }
      );
    }
    // For Booking, update normally
    else {
      ride.otp = otp;
      await ride.save();
    }

    // Fetch userId to notify
    let userId = null;

    if (model === "Ride") {
      userId = ride.user;
    } else {
      const user = await User.findOne({ email: ride.userEmail });
      if (user) {
        userId = user._id;
      }
    }

    if (userId) {
      await userNotificationModel.create({
        userId,
        title: "OTP for Ride Verification",
        message: `Your driver has arrived. Please share this OTP: ${otp} with the driver.,`
      });
    }

    return res.status(200).json({
      success: true,
      message: `OTP generated and saved successfully in ${model}`,
      otp,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed To Generate OTP",
      error: error.message,
    });
  }
};

//✅ Verify Ride Booking OTP
const verifyRideBookingOTP = async (req, res) => {
  try {
    const { rideId } = req.params;
    const { rideType, otp } = req.body
    const driverId = req.auth?.id;

    if (!rideId || !otp || !rideType) {
      return res.status(400).json({
        success: false,
        message: "Ride ID, OTP, and ride type are required",
      });
    }

    if (!["Online", "Advance"].includes(rideType)) {
      return res.status(400).json({
        success: false,
        message: "Ride type must be 'Online' or 'Advance'",
      });
    }

    const Model = rideType === "Online" ? Ride : Booking;
    const ride = await Model.findById(rideId);

    if (!ride) {
      return res.status(404).json({
        success: false,
        message: "Ride not found",
      });
    }

    // ✅ Convert both values to string before comparison
    if (
      !ride.assignedDriver ||
      String(ride.assignedDriver) !== String(driverId)
    ) {
      return res.status(403).json({
        success: false,
        message: "You are not authorized to verify OTP for this ride",
      });
    }

    // ✅ OTP match
    if (String(ride.otp) !== String(otp)) {
      return res.status(400).json({
        success: false,
        message: "Invalid OTP",
      });
    }

    // ✅ Change ride status from Ongoing → In Progress
    ride.rideStatus = "In Progress";
    await ride.save();

    return res.status(200).json({
      success: true,
      message: "OTP verified. Ride started successfully.",
      ride,
    });
  } catch (error) {
    console.error("Error in verifyRideBookingOTP:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to verify OTP",
    });
  }
};

//✅ Cancel Ride By Driver
const cancelRideByDriver = async (req, res) => {
  try {
    const { rideId } = req.params;
    const { cancelReason, type } = req.body;
    const driverId = req.driver._id;
    const driverModel = req.auth.modelType;

    
    if (!rideId || !cancelReason || !type) {
      return res.status(400).json({
        success: false,
        message: "rideId, cancelReason, and type are required",
      });
    }

    if (!["Online", "Advance"].includes(type)) {
      return res.status(400).json({
        success: false,
        message: "Invalid type. Must be 'Online' or 'Advance'",
      });
    }



    // ✅ ONLINE RIDE LOGIC
    if (type === "Online") {
      const ride = await Ride.findById(rideId).populate("user", "fullName");

      if (!ride) {
        return res.status(404).json({ success: false, message: "Ride not found" });
      }

      if (!ride.assignedDriver || ride.assignedDriver.toString() !== driverId.toString()) {
        return res.status(403).json({ success: false, message: "Not authorized for this ride" });
      }

      // Update deniedByDrivers array
      if (!ride.deniedByDrivers) ride.deniedByDrivers = [];

      const alreadyDenied = ride.deniedByDrivers.includes(driverId.toString());
      if (!alreadyDenied) ride.deniedByDrivers.push(driverId);

      ride.assignedDriver = null;
      await ride.save();

      // Log cancellation
      const cancellation = await DriverCancellation.create({
        rideId,
        driverId,
        driverModel,
        driverCancellationReason: cancelReason,
        driverBookingStatus: "Cancelled",
      });

      // Notify user
      let userNotificationStatus = "User not found; notification not sent.";
      if (ride.user?._id) {
        await userNotificationModel.create({
          userId: ride.user._id,
          title: "Your Ride Was Cancelled",
          message: `The driver has cancelled your ride (${ride.rideBookingId}). Reason: ${cancelReason}. You will be assigned a new driver shortly.`,
        });
        userNotificationStatus = "User notification sent successfully.";
      }

      return res.status(200).json({
        success: true,
        message: "Online ride cancelled successfully",
        data: cancellation,
        userNotificationStatus,

      });
    }

    // ✅ ADVANCE BOOKING LOGIC
    if (type === "Advance") {
      const booking = await Booking.findById(rideId);
      if (!booking) {
        return res.status(404).json({ success: false, message: "Booking not found" });
      }

      if (!booking.assignedDriver || booking.assignedDriver.toString() !== driverId.toString()) {
        return res.status(403).json({ success: false, message: "Not authorized for this booking" });
      }

      // Update deniedByDrivers array
      if (!booking.deniedByDrivers) booking.deniedByDrivers = [];

      const alreadyDenied = booking.deniedByDrivers.includes(driverId.toString());
      if (!alreadyDenied) booking.deniedByDrivers.push(driverId);

      booking.assignedDriver = null;
      await booking.save();

      // Log cancellation
      const cancellation = await DriverCancellation.create({
        rideId,
        driverId,
        driverModel,
        driverCancellationReason: cancellationReason,
        driverBookingStatus: "Cancelled",
      });

      // Notify user
      const user = await User.findOne({ phoneNumber: booking.customerMobileNo });
      let userNotificationStatus = "User not found; notification not sent.";
      if (user?._id) {
        await userNotificationModel.create({
          userId: user._id,
          title: "Your Advance Booking Was Cancelled",
          message: `The driver has cancelled your ride (${booking.bookingId}). Reason: ${cancellationReason}. You will be assigned a new driver shortly.`,
        });
        userNotificationStatus = "User notification sent successfully.";
      }

      // Notify admin
      await adminNotificationModel.create({
        title: "Advance Booking Cancelled",
        message: `Driver ${booking.driverName} (${booking.driverMobileNo}) cancelled booking ${booking.bookingId}. Reason: ${cancellationReason}`,
      });

      return res.status(200).json({
        success: true,
        message: "Advance booking cancelled successfully",
        rideCancellationHistory: cancellation,
        userNotificationStatus,

      });
    }
  } catch (error) {
    console.error("Cancellation error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed To Cancel Ride",
    });
  }
};


//✅ Ride Cancel DropDown
const rideCancellations = async (req, res) => {
  try {
    const rideCancelReason = [
      "Long Pickup Distances",
      "Waiting Times",
      "Vehicle Issues",
      "Personal Emergencies",
      "Duplicate Booking",
      "Customer Requested Cancellation",
      "Road or Traffic Issues",
      "Others"
    ]
    return res.status(200).json({
      success: true,
      message: "Ride Cancellations Fetch Successfully",
      rideCancelReason,
    })
  } catch (error) {
    console.log(error)
    return res.status(500).json({
      success: false,
      message: "Failed To Get Ride Cancellations",
    })
  }
}


//✅ Complete Ride By Driver
const driverCompleteRide = async (req, res) => {
  try {
    const driverId = req.auth?.id;
    const { bookingId } = req.params;

    if (!driverId) {
      return res.status(401).json({
        success: false,
        message: "Unauthorized: Driver ID missing",
      });
    }

    if (!bookingId) {
      return res.status(400).json({
        success: false,
        message: "Booking ID is required",
      });
    }

    let ride = await Ride.findById(bookingId);
    let model = "Ride";

    if (!ride) {
      ride = await Booking.findById(bookingId);
      model = "Booking";
    }

    if (!ride) {
      return res.status(404).json({
        success: false,
        message: "Booking not found in Rental or Booking model",
      });
    }

    // Booking-specific checks
    if (model === "Booking") {
      if (
        ride.bookingStatus === "Driver Cancelled" ||
        ride.bookingStatus === "Cancelled"
      ) {
        return res.status(400).json({
          success: false,
          message: "Cannot generate OTP. Booking has been cancelled.",
        });
      }

      if (!ride.driverEmail || ride.bookingStatus !== "In Process") {
        return res.status(400).json({
          success: false,
          message:
            "Cannot generate OTP. Booking must be in 'In Process' state and have a driver assigned.",
        });
      }
    }

    // Check if driver is assigned to this ride
    if (!ride.assignedDriver) {
      return res.status(400).json({
        success: false,
        message: "No driver assigned to this ride",
      });
    }

    if (ride.assignedDriver.toString() !== driverId.toString()) {
      return res.status(403).json({
        success: false,
        message: "You are not the assigned driver for this ride",
      });
    }

    // Generate 4-digit OTP
    const rideOtp = Math.floor(1000 + Math.random() * 9000).toString();

    // For RentalRide, only update OTP without changing status
    if (model === "Ride") {
      await Ride.findByIdAndUpdate(
        bookingId,
        { rideOtp },
        { runValidators: false }
      );
    }
    // For Booking, update normally
    else {
      ride.rideOtp = rideOtp;
      await ride.save();
    }

    // Fetch userId to notify
    let userId = null;

    if (model === "Ride") {
      userId = ride.user;
    } else {
      const user = await UserModel.findOne({ email: ride.userEmail });
      if (user) {
        userId = user._id;
      }
    }

    if (userId) {
      await userNotificationModel.create({
        userId,
        title: "OTP for Ride Verification",
        message: `Your Ride is completed. Please share this OTP: ${rideOtp} with the driver.,`,
      });
    }

    return res.status(200).json({
      success: true,
      message: `OTP generated and saved successfully in ${model}`,
      rideOtp,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed To Generate OTP",
      error: error.message,
    });
  }
};

//✅ Verify Complete Ride Booking OTP
const verifyCompleteRideBookingOTP = async (req, res) => {
  try {
    const { rideId } = req.params;
    const { rideType, rideOtp } = req.body;
    const driverId = req.auth?.id;

    if (!rideId || !rideOtp || !rideType) {
      return res.status(400).json({
        success: false,
        message: "Ride ID, OTP, and ride type are required",
      });
    }

    if (!["Online", "Advance"].includes(rideType)) {
      return res.status(400).json({
        success: false,
        message: "Ride type must be 'Online' or 'Advance'",
      });
    }

    const Model = rideType === "Online" ? Ride : Booking;
    const ride = await Model.findById(rideId);
    console.log("ride", ride);

    if (!ride) {
      return res.status(404).json({
        success: false,
        message: "Ride not found",
      });
    }

    // ✅ Convert both values to string before comparison
    if (
      !ride.assignedDriver ||
      String(ride.assignedDriver) !== String(driverId)
    ) {
      return res.status(403).json({
        success: false,
        message: "You are not authorized to verify OTP for this ride",
      });
    }

    // ✅ OTP match
    if (String(ride.rideOtp) !== String(rideOtp)) {
      return res.status(400).json({
        success: false,
        message: "Invalid OTP",
      });
    }
    console.log("ride", ride);

    ride.rideStatus = "Completed";
    await ride.save();

    return res.status(200).json({
      success: true,
      message: "OTP verified. Ride completed successfully.",
    });
  } catch (error) {
    console.error("Error in verifyRideBookingOTP:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to verify OTP",
    });
  }
};



module.exports = {
  getBookingsByType,
  getUserBookingRideById,
  handleDriverResponse,
  verifyRideBookingOTP,
  driverReachLocation,
  cancelRideByDriver,
  driverCompleteRide,
  verifyCompleteRideBookingOTP,
};
