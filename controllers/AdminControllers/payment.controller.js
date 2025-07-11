const Booking = require("../../models/AdminModels/bookings.model");
const Ride = require("../../models/UserModels/ride.model");
const User = require("../../models/UserModels/user.model");
const DriverAuth = require("../../models/DriverModels/driverauth.model");
const Driver = require("../../models/AdminModels/driver.model"); // ✅ this is your actual model
 
 
const getAllPayments = async (req, res) => {
  try {
    const {
      search = "",
      fromDate,
      toDate,
      page = 1,
      limit = 10,
    } = req.query;
 
    const skip = (page - 1) * limit;
 
    // 📅 Date filter logic
    const dateFilter = {};
    if (fromDate || toDate) {
      dateFilter.$and = [];
      if (fromDate) {
        dateFilter.$and.push({ createdAt: { $gte: new Date(fromDate) } });
      }
      if (toDate) {
        const endOfDay = new Date(toDate);
        endOfDay.setHours(23, 59, 59, 999);
        dateFilter.$and.push({ createdAt: { $lte: endOfDay } });
      }
    }
 
    // ===== Booking Payments =====
    const bookingMatch = {
      isDeleted: false,
      ...(search && { bookingId: { $regex: search, $options: "i" } }),
      ...dateFilter,
    };
 
    const bookings = await Booking.find(bookingMatch).sort({ createdAt: -1 });
 
    const bookingPayments = bookings
      .filter((b) => b.paymentStatus === "Paid")
      .map((b) => ({
        bookingId: b.bookingId,
        date: b.createdAt,
        customerName: b.customerName,
        driverName: b.driverName,
        status: b.paymentStatus || "Pending",
      }));
 
    // ===== Ride Payments =====
    const rideMatch = {
      ...(search && { rideBookingId: { $regex: search, $options: "i" } }),
      ...dateFilter,
    };
 
    const rides = await Ride.find(rideMatch)
      .populate("user", "fullName")
      .sort({ createdAt: -1 });
 
    const ridePayments = await Promise.all(
      rides
        .filter((r) => r.paymentStatus === "Paid") // ✅ Only Paid rides
        .map(async (r) => {
          let driverName = "Not Assigned";
          let driverIdToFetch = null;
 
          if (
            r.assignedDriver &&
            typeof r.assignedDriver === "object" &&
            r.assignedDriver._id
          ) {
            driverIdToFetch = r.assignedDriver._id;
          } else if (
            r.assignedDriver &&
            typeof r.assignedDriver === "object" &&
            r.assignedDriver.driverId
          ) {
            driverIdToFetch = r.assignedDriver.driverId;
          } else if (typeof r.assignedDriver === "string") {
            driverIdToFetch = r.assignedDriver;
          }
 
          if (driverIdToFetch) {
            try {
              const driverDoc = await Driver.findById(driverIdToFetch).select("driverName");
              if (driverDoc) {
                driverName = driverDoc.driverName;
              }
            } catch (err) {
              console.error("Error fetching driver:", err.message);
            }
          }
 
          return {
            bookingId: r.rideBookingId || "N/A", // ✅ Will be correct if rideBookingId exists
            date: r.paymentCompletedAt || r.createdAt,
            customerName:
              r.userFor === "For Others"
                ? r.forOthers?.fullName
                : r.user?.fullName || "N/A",
            driverName,
            status: r.paymentStatus || "Unpaid",
          };
        })
    );
 
    // ===== Combine & Sort by date (Recent first)
    const allPayments = [...bookingPayments, ...ridePayments].sort(
      (a, b) => new Date(b.date) - new Date(a.date)
    );
 
    // ✅ Apply pagination AFTER sorting
    const paginatedPayments = allPayments.slice(skip, skip + parseInt(limit));
 
    return res.status(200).json({
      success: true,
      message: "Paid payments fetched successfully",
      data: paginatedPayments,
      total: allPayments.length,
    });
  } catch (error) {
    console.error("Error fetching payments:", error);
    return res.status(500).json({
      success: false,
      message: "Something went wrong while fetching payments",
      error: error.message,
    });
  }
};
 
 
const getSinglePaymentDetails = async (req, res) => {
  try {
    const { id } = req.params;
    const { type } = req.query;
 
    if (!id || !type) {
      return res.status(400).json({
        success: false,
        message: "Payment ID and type (booking/ride) are required",
      });
    }
 
    let paymentDetails;
 
    if (type === "booking") {
      const booking = await Booking.findOne({ bookingId: id });
 
      if (!booking) {
        return res.status(404).json({
          success: false,
          message: "Booking not found",
        });
      }
 
      paymentDetails = {
        bookingId: booking.bookingId,
        customerName: booking.customerName,
        driverName: booking.driverName || "Not Assigned",
        date: booking.createdAt,
        pickupLocation: booking.pickupLocation,
        stoppage: booking.stoppage || "NA",
        destination: booking.destination,
        transactionId: booking.razorpayFinalPaymentId || booking.razorpayAdvancePaymentId || "NA",
        modeOfPayment: booking.modeOfPayment || "NA",
        advancePayment: booking.advancePayment || 0,
        finalPayment: booking.finalPayment || 0,
        totalAmount: Number(booking.advancePayment || 0) + Number(booking.finalPayment || 0),
      };
 
    } else if (type === "ride") {
      const ride = await Ride.findOne({ rideBookingId: id }).populate("user", "fullName");
 
      if (!ride) {
        return res.status(404).json({
          success: false,
          message: "Ride not found",
        });
      }
 
      let driverName = "Not Assigned";
      let driverIdToFetch = null;
 
      if (ride.assignedDriver && typeof ride.assignedDriver === "object" && ride.assignedDriver._id) {
        driverIdToFetch = ride.assignedDriver._id;
      } else if (
        ride.assignedDriver &&
        typeof ride.assignedDriver === "object" &&
        ride.assignedDriver.driverId
      ) {
        driverIdToFetch = ride.assignedDriver.driverId;
      } else if (typeof ride.assignedDriver === "string") {
        driverIdToFetch = ride.assignedDriver;
      }
 
      if (driverIdToFetch) {
        const driverDoc = await Driver.findById(driverIdToFetch).select("driverName");
        if (driverDoc) {
          driverName = driverDoc.driverName;
        }
      }
 
      paymentDetails = {
        bookingId: ride.rideBookingId,
        customerName:
          ride.userFor === "For Others"
            ? ride.forOthers?.fullName
            : ride.user?.fullName || "N/A",
        driverName,
        date: ride.paymentCompletedAt || ride.createdAt,
        pickupLocation: ride.pickupLocation || "NA",
        stoppage: ride.stoppage || "NA",
        destination: ride.dropLocation || "NA",
        transactionId: ride.paymentLinkFinalId || ride.paymentLinkId || "NA",
        modeOfPayment: ride.modeOfPayment || "NA",
        advancePayment: ride.advancePayment || 0,
        finalPayment: ride.fareEstimate?.totalFare
        ? Number(ride.fareEstimate.totalFare)
        : 0,
    
      // ✅ Total amount logic (advance + final OR estimate)
      totalAmount:
        Number(ride.advancePayment || 0) +
        (ride.fareEstimate?.totalFare
          ? Number(ride.fareEstimate.totalFare)
          : 0),
      };
    } else {
      return res.status(400).json({
        success: false,
        message: "Invalid type. It must be 'booking' or 'ride'",
      });
    }
 
    return res.status(200).json({
      success: true,
      message: "Payment details fetched successfully",
      data: paymentDetails,
    });
 
  } catch (error) {
    console.error("Error fetching single payment details:", error);
    return res.status(500).json({
      success: false,
      message: "Internal Server Error",
      error: error.message,
    });
  }
};
 
 
module.exports = {
  getAllPayments,
  getSinglePaymentDetails
};
 