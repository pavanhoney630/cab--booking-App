const Booking = require("../../models/AdminModels/bookings.model");
const RentalRide = require("../../models/UserModels/ride.model");
const Cab = require("../../models/AdminModels/cab.model");
const Driver = require("../../models/AdminModels/driver.model");
const DriverAuth = require("../../models/DriverModels/driverAuth.model");
const userNotificationModel = require("../../models/UserModels/userNotification.model");
const adminNotificationModel = require("../../models/AdminModels/adminNotification.model");
const mongoose = require("mongoose");

//✅ Get Booking Type
const getBookingsByType = async (req, res) => {
  try {
    const { type } = req.query;
    const driverId = req.auth?.id;

    if (!type || !["Online", "Advance"].includes(type)) {
      return res.status(400).json({
        success: false,
        message: "Please provide valid type: Online or Advance",
      });
    }

    if (!driverId) {
      return res.status(400).json({
        success: false,
        message: "Driver ID is required",
      });
    }

    // ✅ Identify driver and get their ObjectId
    let driverObjId = mongoose.Types.ObjectId.isValid(driverId)
      ? new mongoose.Types.ObjectId(driverId)
      : null;

    if (!driverObjId) {
      return res.status(400).json({
        success: false,
        message: "Invalid driver ID format",
      });
    }

    // ✅ Get driver's cabs directly using the driver's ObjectId
    const matchingCabs = await Cab.find({
      driverName: driverObjId,
      isDeleted: false,
    });

    if (!matchingCabs.length) {
      return res.status(200).json({
        success: true,
        requestRideBookings: {
          onlineBookings: [],
          advanceBookings: [],
        },
        message: "No cabs found for this driver",
      });
    }

    const driverVehicleTypes = matchingCabs.map((cab) => cab.vehicleType);
    const cabIds = matchingCabs.map((cab) => cab._id);

    // ✅ Fetch both types of bookings in parallel
    const [bookings, allRides] = await Promise.all([
      type === "Advance"
        ? Booking.find({
          bookingType: "Advance Booking",
          // bookingStatus: "In Process",
          $or: [
            {
              bookingStatus: "In Process",
              $or: [
                { assignedDriver: { $exists: false } },
                { assignedDriver: null },
              ],
              deniedByDrivers: { $ne: driverObjId },
            },
            {
              assignedDriver: driverObjId,
            },
          ],
          isDeleted: false,
        })
          .sort({ createdAt: -1 })
          .lean()
        : Promise.resolve([]),

      type === "Online"
        ? RentalRide.find({
          bookingType: "Online Booking",
          rideStatus: "Ongoing",
          $or: [
            {
              rideStatus: "Ongoing",
              $or: [
                { assignedDriver: { $exists: false } },
                { assignedDriver: null },
              ],
              deniedByDrivers: { $ne: driverObjId },
              cabDetails: { $in: cabIds },
            },
            {
              assignedDriver: driverObjId,
            },
          ],
        })
          .populate("user", "fullName mobile")
          .populate({
            path: "cabDetails",
            select: "vehicleType driverName",
          })
          .sort({ createdAt: -1 })
          .lean()
        : Promise.resolve([]),
    ]);

    // ✅ Helper functions
    const formatDate = (date) =>
      new Date(date).toLocaleDateString("en-US", {
        day: "numeric",
        month: "short",
        year: "numeric",
      });

    const formatTime = (date) =>
      new Date(date).toLocaleTimeString("en-US", {
        hour: "2-digit",
        minute: "2-digit",
        hour12: true,
      });

    const isToday = (date) => {
      const today = new Date();
      const d = new Date(date);
      return (
        d.getDate() === today.getDate() &&
        d.getMonth() === today.getMonth() &&
        d.getFullYear() === today.getFullYear()
      );
    };

    const formatBookingDateTime = (date) => {
      if (!date) return "Not specified";
      const d = new Date(date);
      return isToday(d)
        ? `Today, ${formatTime(d)}`
        : `${formatDate(d)}, ${formatTime(d)}`;
    };

    const response = {
      onlineBookings: [],
      advanceBookings: [],
    };

    // ✅ Advance Bookings
    if (type === "Advance") {
      bookings.forEach((booking) => {
        const vehicleType = booking.typeOfTaxi;
        const isAssignedToThisDriver =
          booking.assignedDriver &&
          booking.assignedDriver.toString() === driverId.toString();
        const isUnassignedWithMatchingVehicle =
          !booking.assignedDriver && driverVehicleTypes.includes(vehicleType);

        if (isAssignedToThisDriver || isUnassignedWithMatchingVehicle) {
          response.advanceBookings.push({
            id: booking._id,
            customerName: booking.customerName,
            distance: `${Math.floor(Math.random() * 20) + 1} KM`,
            pickupLocation: booking.pickupLocation,
            dropLocation: booking.destination,
            pickupDateTime: formatBookingDateTime(
              booking.bookingTime || booking.createdAt
            ),
            paymentMethod: booking.modeOfPayment || "Cash",
            amount: booking.totalAmount,
            status: booking.bookingStatus,
            type: "Advance Booking",
            isAssigned: isAssignedToThisDriver,
            assignedDriverId: booking.assignedDriver || "",
          });
        }
      });
    }

    // ✅ Online Bookings
    if (type === "Online") {
      for (const ride of allRides) {
        const vehicleType =
          ride.cabDetails?.vehicleType ||
          ride.fareEstimate?.selectedVehicleType;

        const isAssignedToThisDriver =
          ride.assignedDriver &&
          ride.assignedDriver.toString() === driverId.toString();
        const isUnassignedWithMatchingVehicle =
          !ride.assignedDriver && driverVehicleTypes.includes(vehicleType);

        if (isAssignedToThisDriver || isUnassignedWithMatchingVehicle) {
          response.onlineBookings.push({
            id: ride._id,
            customerName:
              ride.userFor === "For Me"
                ? ride.user?.fullName || "Customer"
                : ride.forOthers?.fullName || "Customer",
            distance: ride.distance ? `${ride.distance}` : "0 KM",
            pickups: ride.pickups,
            pickupLocation: ride.pickupLocation,
            dropLocation: ride.dropLocation,
            pickupDateTime:
              ride.pickups === "Pickup Later"
                ? `${formatDate(ride.pickupLater?.pickupDate)}, ${ride.pickupLater?.pickupTime
                }`
                : `Today, ${formatTime(ride.createdAt)}`,
            paymentMethod: ride.paymentMethod || "Cash",
            amount: ride.fareEstimate?.pendingAmount || 0,
            status: ride.rideStatus || "Pending",
            type: "Online Booking",
            isAssigned: isAssignedToThisDriver,
          });
        }
      }
    }

    res.status(200).json({
      success: true,
      requestRideBookings: response,
    });
  } catch (error) {
    console.error("Error in getBookingsByType:", error);
    res.status(500).json({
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

    // ✅ Validate driver ID
    if (!driverId) {
      return res.status(401).json({
        success: false,
        message: "Unauthorized: Driver ID missing",
      });
    }

    // ✅ Check if driver is blocked
    const [driverAuth, adminDriver] = await Promise.all([
      DriverAuth.findById(driverId),
      Driver.findById(driverId),
    ]);

    if (
      (driverAuth?.blockedStatus === "Blocked") ||
      (adminDriver?.blockedStatus === "Blocked")
    ) {
      return res.status(403).json({
        success: false,
        message: "Driver has been blocked by admin and cannot accept any rides",
      });
    }

    // ✅ Validate input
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

    const Model = bookingType === "Advance" ? Booking : RentalRide;
    const booking = await Model.findById(bookingId);

    if (!booking) {
      return res.status(404).json({
        success: false,
        message: "Booking not found",
      });
    }

    const userId = booking.user || booking.userId;

    // ✅ Handle Deny
    if (action === "Deny") {
      const updateData = {
        $addToSet: { deniedByDrivers: driverId },
      };

      if (bookingType === "Advance") {
        updateData.bookingStatus = "Driver Cancelled";
        updateData.assignedDriver = null; // ✅ Always clear assigned driver
      }

      await Model.findByIdAndUpdate(bookingId, updateData);

      // Notify user
      if (userId) {
        await userNotificationModel.create({
          userId: userId,
          title: "Booking Denied",
          message: "Your booking was denied by the driver.",
        });
      }

      // Notify admin
      await adminNotificationModel.create({

        title: "Driver Denied a Booking",
        message: `A driver has denied a booking with ID: ${bookingId}`,
      });

      return res.status(200).json({
        success: true,
        message: "Ride denied successfully",
      });
    }

    // ✅ Prevent accepting if already assigned (Advance only)
    if (bookingType === "Advance") {
      if (booking.assignedDriver) {
        if (booking.assignedDriver.toString() === driverId) {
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

    // ✅ Handle Accept
    const otp = Math.floor(1000 + Math.random() * 9000);
    const updateData = {
      assignedDriver: driverId,
      otp,
    };

    if (bookingType === "Advance") {
      updateData.bookingStatus = "Confirmed";
    }

    await Model.findByIdAndUpdate(bookingId, { $set: updateData });

    // Notify user with OTP
    if (userId) {
      await userNotificationModel.create({
        userId,
        title: "Booking Accepted",
        message: `Your booking has been accepted by the driver. Your OTP is ${otp}.`,
      });
    }

    return res.status(200).json({
      success: true,
      message: "Ride accepted and assigned successfully",
      otp,
      ...(bookingType === "Advance" ? { bookingStatus: "Confirmed" } : {}),
    });

  } catch (error) {
    console.error("Error in handleDriverResponse:", error);
    return res.status(500).json({
      success: false,
      message: "Internal Server Error",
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
      const ride = await RentalRide.findById(rideId)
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

    const Model = rideType === "Online" ? RentalRide : Booking;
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

    return res.status(200).json({
      success: true,
      message: "OTP verified. Ride started successfully.",
    });
  } catch (error) {
    console.error("Error in verifyRideBookingOTP:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to verify OTP",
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

    let ride = await RentalRide.findById(bookingId);
    let model = "RentalRide";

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
    if (model === "RentalRide") {
      await RentalRide.findByIdAndUpdate(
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

    if (model === "RentalRide") {
      userId = ride.user;
    } else {
      const user = await User.findOne({ email: ride.userEmail });
      if (user) {
        userId = user._id;
      }
    }

    if (userId) {
      await UserNotification.create({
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

//✅ Cancel Ride By Driver
const cancelRideByDriver = async (req, res) => {
  try {
    const { rideId } = req.params;
    const { cancellationReason, type } = req.body;
    const driverId = req.driver._id;
    const driverModel = req.auth.modelType;
 
    if (!rideId || !cancellationReason || !type) {
      return res.status(400).json({
        success: false,
        message: "rideId, cancellationReason, and type are required",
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
        driverCancellationReason: cancellationReason,
        driverBookingStatus: "Cancelled",
      });
 
      // Notify user
      let userNotificationStatus = "User not found; notification not sent.";
      if (ride.user?._id) {
        await userNotificationModel.create({
          userId: ride.user._id,
          title: "Your Ride Was Cancelled",
          message: `The driver has cancelled your ride (${ride.rideBookingId}). Reason: ${cancellationReason}. You will be assigned a new driver shortly.`,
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
        data: cancellation,
          userNotificationStatus,
        
      });
    }
  } catch (error) {
    console.error("Cancellation error:", error);
    return res.status(500).json({
      success: false,
      message: "Internal server error",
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
};
