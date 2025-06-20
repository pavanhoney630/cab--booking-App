
const Booking = require("../../models/AdminModels/bookings.model");
const AdminDriver = require("../../models/AdminModels/driver.model");
const DriverAuth = require("../../models/DriverModels/driverauth.model");


// ✅ Create Booking
const createBooking = async (req, res) => {
    try {
      const {
        customerName,
        customerMobileNo,
        customerEmail,
        driverName,
        driverMobileNo,
        driverEmail,
        pickupLocation,
        stoppage,
        destination,
        typeOfTaxi,
        amount,
        modeOfPayment,
        bookingType,
        bookingTime,
        bookingStatus,
      } = req.body;
  
      // 📌 Validate bookingTime: must be a valid Date
      const bookingDate = new Date(bookingTime);
      if (!bookingTime || isNaN(bookingDate.getTime())) {
        return res.status(400).json({
          success: false,
          message: "Invalid bookingTime. Please provide a valid date in ISO format (e.g., 2025-06-11T10:30:00.000Z).",
        });
      }
  
      // 📌 Validate driver existence in either Driver or DriverAuth model
      const driverExists =
        (await AdminDriver.findOne({
          driverName,
          mobileNo: driverMobileNo,
          email: driverEmail,
          isDeleted: false,
          isVerified: true,
        })) ||
        (await DriverAuth.findOne({
          fullName: driverName,
          mobileNo: driverMobileNo,
          email: driverEmail,
          isVerified: true,
        }));
        console.log(driverExists);
  
      if (!driverExists) {
        return res.status(400).json({
          success: false,
          message: "Driver not found in system. Please register driver first.",
        });
      }
  
      // 📌 Create the booking
      const newBooking = await Booking.create({
        customerName,
        customerMobileNo,
        customerEmail,
        driverName,
        driverMobileNo,
        driverEmail,
        pickupLocation,
        stoppage,
        destination,
        typeOfTaxi,
        amount,
        modeOfPayment,
        bookingType,
        bookingTime: bookingDate, // store valid Date object
        bookingStatus,
      });
  
      return res.status(201).json({
        success: true,
        message: "Booking created successfully",
        data: newBooking,
      });
    } catch (error) {
      console.error("Error creating booking:", error.message);
      return res.status(500).json({
        success: false,
        message: "Failed to create booking",
        error: error.message,
      });
    }
  };
  


// ✅ Get All Bookings (Paginated + Filtered + Ascending by Time)
const getAllBookings = async (req, res) => {
    try {
      let {
        page = 1,
        limit = 10,
        bookingType,
        bookingStatus,
        fromDate,
        toDate,
        sortOrder = "desc"  // ✅ default is descending
      } = req.query;
  
      // Parse numbers
      page = parseInt(page);
      limit = parseInt(limit);
      const skip = (page - 1) * limit;
  
      // Initialize filters
      const filter = { isDeleted: false };
  
      // ✅ Validate and filter bookingType
      const allowedTypes = ["Online Booking", "Advance Booking"];
      if (bookingType) {
        if (!allowedTypes.includes(bookingType)) {
          return res.status(400).json({
            success: false,
            message: `Invalid bookingType. Allowed values are: ${allowedTypes.join(", ")}`,
          });
        }
        filter.bookingType = bookingType;
      }
  
      // ✅ Validate and filter bookingStatus
      const allowedStatuses = ["Dropped", "In Process", "Cancelled"];
      if (bookingStatus) {
        if (!allowedStatuses.includes(bookingStatus)) {
          return res.status(400).json({
            success: false,
            message: `Invalid bookingStatus. Allowed values are: ${allowedStatuses.join(", ")}`,
          });
        }
        filter.bookingStatus = bookingStatus;
      }
  
      // ✅ Filter by createdAt date range
      if (fromDate || toDate) {
        filter.createdAt = {};
        if (fromDate) filter.createdAt.$gte = new Date(fromDate);
        if (toDate) {
          const to = new Date(toDate);
          to.setHours(23, 59, 59, 999);
          filter.createdAt.$lte = to;
        }
      }
  
      // ✅ Determine sort option
      const sortOption =
        sortOrder === "asc"
          ? { bookingTime: 1 }
          : { bookingTime: -1 }; // default desc
  
      // Fetch data
      const [totalBookings, bookings] = await Promise.all([
        Booking.countDocuments(filter),
        Booking.find(filter)
          .sort(sortOption)
          .skip(skip)
          .limit(limit),
      ]);
  
      const totalPages = Math.ceil(totalBookings / limit);
      const hasPrevious = page > 1;
      const hasNext = page < totalPages;
  
      return res.status(200).json({
        success: true,
        message: "All Bookings fetched successfully",
        totalBookings,
        totalPages,
        currentPage: page,
        previous: hasPrevious,
        next: hasNext,
        bookings,
      });
  
    } catch (error) {
      console.error("Error fetching bookings:", error.message);
      return res.status(500).json({
        success: false,
        message: "Failed to fetch bookings",
        error: error.message,
      });
    }
  };
  
  

// ✅ Get Booking By ID
const getBookingById = async (req, res) => {
    try {
        const booking = await Booking.findOne({
            _id: req.params.id,
            isDeleted: false,
        });

        if (!booking) {
            return res.status(404).json({
                success: false,
                message: "Booking not found",
            });
        }

        return res.status(200).json({
            success: true,
            message: "Booking By ID fetched successfully",
            booking,
        });
    } catch (error) {
        console.error("Error fetching booking by ID:", error.message);
        return res.status(500).json({
            success: false,
            message: "Failed to fetch booking",
            error: error.message,
        });
    }
};

// ✅ Update Booking by ID
const updateBooking = async (req, res) => {
  try {
    const { id } = req.params;
 
  
    const {
      driverName,
      driverMobileNo,
      driverEmail,
      ...filteredBody
    } = req.body;
 
    const updatedBooking = await Booking.findByIdAndUpdate(id, filteredBody, {
      new: true,
      runValidators: true,
    });
 
    if (!updatedBooking) {
      return res.status(404).json({
        success: false,
        message: "Booking not found",
      });
    }
 
    return res.status(200).json({
      success: true,
      message: "Booking updated successfully",
      updatedBooking,
    });
  } catch (error) {
    console.error("Error updating booking:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to update booking",
      error: error.message,
    });
  }
};

// ✅  Delete Booking 
const deleteBooking = async (req, res) => {
    try {
        const { id } = req.params;
        const booking = await Booking.findByIdAndUpdate(
            id,
            { isDeleted: true },
            { new: true }
        );

        if (!booking) {
            return res.status(404).json({
                success: false,
                message: "Booking not found",
            });
        }

        return res.status(200).json({
            success: true,
            message: "Booking deleted successfully",
        });
    } catch (error) {
        console.error("Error deleting booking:", error.message);
        return res.status(500).json({
            success: false,
            message: "Failed to delete booking",
            error: error.message,
        });
    }
};


// ✅Get All Previous Booking
const getAllPreviousBooking = async (req, res) => {
  try {
    let {
      page = 1,
      limit = 10,
      sortOrder = "desc"  // default is descending
    } = req.query;

    // Parse to integers
    page = parseInt(page);
    limit = parseInt(limit);
    const skip = (page - 1) * limit;

    // Sort logic
    const sortOption = sortOrder === "asc" 
      ? { bookingTime: 1 } 
      : { bookingTime: -1 };

    // Filter for only active bookings
    const filter = { isDeleted: false };

    // Fetch paginated data
    const [totalBookings, bookings] = await Promise.all([
      Booking.countDocuments(filter),
      Booking.find(filter)
        .select("driverName driverMobileNo driverEmail")
        .select("customerName customerMobileNo customerEmail")
        .sort(sortOption)
        .skip(skip)
        .limit(limit)
    ]);

    const totalPages = Math.ceil(totalBookings / limit);
    const hasPrevious = page > 1;
    const hasNext = page < totalPages;

    return res.status(200).json({
      success: true,
      message: "All Previous Bookings fetched successfully",
      totalBookings,
      totalPages,
      currentPage: page,
      previous: hasPrevious,
      next: hasNext,
      bookings
    });

  } catch (error) {
    console.error("Error fetching previous bookings:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch previous bookings",
      error: error.message,
    });
  }
};


const getParticularUserBooking = async(req, res) =>{
  try {
    
    const{customerEmail} = req.query;

    const bookings = await Booking.find({
      customerEmail: customerEmail.toLowerCase(),
      isDeleted: false,
    })
      .sort({ createdAt: -1 });

    if (bookings.length === 0) {
      return res.status(404).json({
        success: false,
        message: "No bookings found for this user",
      });
    }

    res.status(200).json({
      success: true,
      message: "Bookings for this user retrieved successfully",
      bookings,
    });
  } catch (error) {
    console.log(error)
    return res.status(500).json({
      success:false,
      message:"Failed to fetch particular user bookings"
    })
  }
}

//✅ Get Previous Booking By DriverID
const getPreviousBookingById = async (req, res) => {
  try {
    const { driverEmail } = req.query;

    const bookings = await Booking.find({
      driverEmail: driverEmail.toLowerCase(),
      isDeleted: false,
    })
      .sort({ createdAt: -1 });

    if (bookings.length === 0) {
      return res.status(404).json({
        success: false,
        message: "No bookings found for this driver",
      });
    }

    res.status(200).json({
      success: true,
      message: "Bookings for this driver retrieved successfully",
      bookings,
    });
  } catch (error) {
    console.error("Error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to retrieve bookings",
    });
  }
};


// ✅ DropDown API For Booking Type
const getBookingTypeOptions = (req, res) => {
    try {
        const options = ["Online Booking", "Advance Booking"];
        return res.status(200).json({ success: true, options });
    } catch (error) {
        console.error(error);
        return res.status(500).json({
            success: false,
            message: "Failed To Get Booking Type Options",
            error: error.message,
        });
    }
};

// ✅ DropDown API For Booking Status
const getBookingStatusOptions = (req, res) => {
    try {
        const options = ["Dropped", "In Process", "Cancelled"];
        return res.status(200).json({ success: true, options });
    } catch (error) {
        console.error(error);
        return res.status(500).json({
            success: false,
            message: "Failed To Get Booking Status Options",
            error: error.message,
        });
    }
};

module.exports = {
    createBooking,
    getAllBookings,
    getBookingById,
    updateBooking,
    deleteBooking,
    getBookingTypeOptions,
    getBookingStatusOptions,
    getAllPreviousBooking,
    getPreviousBookingById,
    getParticularUserBooking
};