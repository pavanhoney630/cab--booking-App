const Booking = require("../../models/AdminModels/bookings.model");
const Ride = require("../../models/UserModels/ride.model");
const DriverAuth = require("../../models/DriverModels/driverAuth.model"); // ✅ Self-registered driver
const Driver = require("../../models/AdminModels/driver.model"); // ✅ Admin-added driver

// ✅ Get All Payments
const getAllPayments = async (req, res) => {
  try {
    let { page = 1, limit = 10, search = "", fromDate, toDate, sortOrder = "" } = req.query;
    page = parseInt(page);
    limit = parseInt(limit);
    const skip = (page - 1) * limit;

    // Ensure consistent sortOrder like getAllCabs
    sortOrder = sortOrder === "desc" ? -1 : sortOrder === "asc" ? 1 : -1;

    const formatDate = (date) => {
      const d = new Date(date);
      const day = String(d.getDate()).padStart(2, '0');
      const month = String(d.getMonth() + 1).padStart(2, '0');
      const year = d.getFullYear();
      return `${day}/${month}/${year}`;
    };

    const parseDDMMYYYY = (dateStr) => {
      const [day, month, year] = dateStr.split('/');
      return new Date(`${year}-${month}-${day}`);
    };

    const dateFilter = {};
    if (fromDate || toDate) {
      dateFilter.$and = [];
      if (fromDate) dateFilter.$and.push({ createdAt: { $gte: parseDDMMYYYY(fromDate) } });
      if (toDate) {
        const endOfDay = parseDDMMYYYY(toDate);
        endOfDay.setHours(23, 59, 59, 999);
        dateFilter.$and.push({ createdAt: { $lte: endOfDay } });
      }
    }

    // === Booking Payments ===
    const bookingMatch = {
      isDeleted: false,
      ...(search && { bookingId: { $regex: search, $options: "i" } }),
      ...dateFilter,
    };

    const bookings = await Booking.find(bookingMatch);

    const bookingPayments = bookings
      .filter((b) => b.paymentStatus === "Paid")
      .map((b) => ({
        bookingId: b.bookingId,
        bookingType:b.bookingType,
        customerName: b.customerName,
        driverName: b.driverName,
        status: b.paymentStatus || "Pending",
        rawDate: b.createdAt,
        date: formatDate(b.createdAt),
      }));

    // === Ride Payments ===
    const rideMatch = {
      ...(search && { rideBookingId: { $regex: search, $options: "i" } }),
      ...dateFilter,
    };

    const rides = await Ride.find(rideMatch).populate("user", "fullName");

    const ridePayments = await Promise.all(
      rides
        .filter((r) => r.paymentStatus === "Paid")
        .map(async (r) => {
          let driverName = "Not Assigned";
          let driverIdToFetch = null;

          if (typeof r.assignedDriver === "object" && r.assignedDriver?._id) {
            driverIdToFetch = r.assignedDriver._id;
          } else if (
            typeof r.assignedDriver === "object" &&
            r.assignedDriver?.driverId
          ) {
            driverIdToFetch = r.assignedDriver.driverId;
          } else if (typeof r.assignedDriver === "string") {
            driverIdToFetch = r.assignedDriver;
          }

          if (driverIdToFetch) {
            let driverDoc = await Driver.findById(driverIdToFetch).select("driverName");
            if (!driverDoc) {
              const driverAuthDoc = await DriverAuth.findById(driverIdToFetch).select("fullName");
              if (driverAuthDoc) driverDoc = { driverName: driverAuthDoc.fullName };
            }
            if (driverDoc) driverName = driverDoc.driverName;
          }

          const paymentDate = r.paymentCompletedAt || r.createdAt;

          return {
            bookingId: r.rideBookingId || "N/A",
            bookingType:r.bookingType,
            customerName:
              r.userFor === "For Others"
                ? r.forOthers?.fullName
                : r.user?.fullName || "N/A",
            driverName,
            status: r.paymentStatus || "Unpaid",
            rawDate: paymentDate,
            date: formatDate(paymentDate),
          };
        })
    );

    // === Merge, sort, paginate ===
    const allPayments = [...bookingPayments, ...ridePayments].sort((a, b) => {
      return sortOrder === 1
        ? new Date(a.rawDate) - new Date(b.rawDate)
        : new Date(b.rawDate) - new Date(a.rawDate);
    });

    const paginated = allPayments.slice(skip, skip + limit);
    const total = allPayments.length;
    const totalPages = Math.ceil(total / limit);
    const hasPrevious = page > 1;
    const hasNext = page < totalPages;

    return res.status(200).json({
      success: true,
      message: "All Paid Payments Fetched Successfully",
      total,
      totalPages,
      currentPage: page,
      previous: hasPrevious,
      next: hasNext,
      Payments: paginated,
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


// ✅ Get Single Payment Details
const getPaymentDetailsById = async (req, res) => {
  try {
    const { bookingId, bookingType } = req.query;

    if (!bookingId || !bookingType) {
      return res.status(400).json({
        success: false,
        message: "Booking ID and type (booking/ride) are required",
      });
    }

    let paymentDetails;

    if (bookingType === "Advance Booking") {
      const booking = await Booking.findOne({ bookingId: bookingId });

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

    } else if (bookingType === "Online Booking") {
      const ride = await Ride.findOne({ rideBookingId: bookingId }).populate("user", "fullName");

      if (!ride) {
        return res.status(404).json({
          success: false,
          message: "Ride Booking not found",
        });
      }

      let driverName = "Not Assigned";
      let driverIdToFetch = null;

      if (typeof ride.assignedDriver === "object" && ride.assignedDriver?._id) {
        driverIdToFetch = ride.assignedDriver._id;
      } else if (
        typeof ride.assignedDriver === "object" &&
        ride.assignedDriver?.driverId
      ) {
        driverIdToFetch = ride.assignedDriver.driverId;
      } else if (typeof ride.assignedDriver === "string") {
        driverIdToFetch = ride.assignedDriver;
      }

      // ✅ Modified: Check Driver then fallback to DriverAuth
      if (driverIdToFetch) {
        let driverDoc = await Driver.findById(driverIdToFetch).select("driverName");
        if (!driverDoc) {
          const driverAuthDoc = await DriverAuth.findById(driverIdToFetch).select("fullName");
          if (driverAuthDoc) driverDoc = { driverName: driverAuthDoc.fullName };
        }
        if (driverDoc) driverName = driverDoc.driverName;
      }

      // ✅ Updated: Pull values from ride.fareEstimate.{advanceAmount, pendingAmount, totalAmount}
      const advance = ride.fareEstimate?.advanceAmount || 0;
      const final = ride.fareEstimate?.pendingAmount || 0;
      const total = ride.fareEstimate?.totalAmount || (Number(advance) + Number(final));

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
        modeOfPayment: ride.paymentMethod || "NA",
        advancePayment: Number(advance),         // ✅ From ride.fareEstimate.advanceAmount
        finalPayment: Number(final),             // ✅ From ride.fareEstimate.pendingAmount
        totalAmount: Number(total),              // ✅ From ride.fareEstimate.totalAmount
      };
    } else {
      return res.status(400).json({
        success: false,
        message: "Invalid type. It must be 'Advance Booking' or 'Online Booking'",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Payment details fetched successfully",
       paymentDetails,
    });

  } catch (error) {
    console.error("Error fetching single payment details:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch payment details",
      error: error.message,
    });
  }
};


module.exports = {
  getAllPayments,
  getPaymentDetailsById,
};