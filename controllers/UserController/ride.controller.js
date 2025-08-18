const Ride = require("../../models/UserModels/ride.model");
const { getFare } = require("../../services/map.services");
const { getDistanceTime } = require("../../services/map.services");
const Cab = require("../../models/AdminModels/cab.model");
const offerModel = require("../../models/AdminModels/offer.model");
const Razorpay = require("razorpay");
const razorpay = new Razorpay({
  key_id: process.env.RAZORPAY_KEY_ID || "rzp_live_D3D9CzhhPmwAZe",
  key_secret: process.env.RAZORPAY_KEY_SECRET || "gTPUidHTVpnljtGjLZHUcFV4",
});
const { generateRideUniqueBookingId } = require("../../utils/bookingId");
const { getDriverModelType } = require("../../utils/driverHelper");
const mongoose = require("mongoose");
const { formatDate } = require("../../utils/driverHelper");
const { createRidePaymentEntry, checkDriverAchievements } = require("../../utils/driverRewards");
const DriverCancellation = require("../../models/DriverModels/driverCancellation.model")
const { getAddressCoordinate, getDriversInTheRadius } = require("../../services/map.services");

// Helper function to convert seconds to duration text
function convertSecondsToDurationText(seconds) {
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) {
    return `${minutes} mins`;
  } else {
    const hrs = Math.floor(minutes / 60);
    const mins = minutes % 60;
    return `${hrs} hr${hrs > 1 ? "s" : ""} ${mins > 0 ? mins + " mins" : ""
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
    } = req.body;

    if (req.user.blockedStatus === "Blocked") {
      return res.status(403).json({
        success: false,
        message: "User is blocked and cannot book a ride",
      });
    }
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

    const dropPoints = Array.isArray(dropLocation)
      ? dropLocation
      : [dropLocation];
    if (!dropPoints.every((loc) => typeof loc === "string")) {
      return res.status(400).json({
        success: false,
        message: "dropLocation must be a string or array of strings",
      });
    }

    // Calculate total distance/duration
    let totalDistanceMeters = 0;
    let totalDurationSeconds = 0;
    const waypoints = [pickupLocation, ...dropPoints];

    for (let i = 0; i < waypoints.length - 1; i++) {
      const { distance, duration } = await getDistanceTime(
        waypoints[i],
        waypoints[i + 1]
      );
      totalDistanceMeters += distance.value;
      totalDurationSeconds += duration.value;
    }

    const calculatedDistance = parseFloat(
      (totalDistanceMeters / 1000).toFixed(1)
    );
    const calculatedDuration =
      convertSecondsToDurationText(totalDurationSeconds);

    // Intermediate stop validation
    const validateIntermediateStop = async (stop) => {
      const fromPickup = await getDistanceTime(pickupLocation, stop);
      const toDrop = await getDistanceTime(stop, dropLocation);
      const direct = await getDistanceTime(pickupLocation, dropLocation);
      const totalWithStop = fromPickup.distance.value + toDrop.distance.value;
      const allowedMargin = 1.5;

      if (totalWithStop > direct.distance.value * allowedMargin) {
        throw new Error(
          `${stop} must be between pickupLocation and dropLocation`
        );
      }
    };

    try {
      if (enterFirstStop) await validateIntermediateStop(enterFirstStop);
      if (enterAnotherStop) await validateIntermediateStop(enterAnotherStop);
    } catch (error) {
      return res.status(400).json({ success: false, message: error.message });
    }

    const cabs = await Cab.find({ isDeleted: false });
    console.log("Cabs:", cabs)
    if (!cabs || cabs.length === 0) {
      return res
        .status(404)
        .json({ success: false, message: "No cabs available" });
    }

    const fareEstimate = {};
    const cabOptions = [];

    for (const cab of cabs) {
      const perKmOptions = (cab.priceOptions || []).filter(
        (opt) => opt.rateType === "Per KM"
      );

      if (perKmOptions.length === 0) continue;

      const priceEstimates = [];

      for (const priceOption of perKmOptions) {
        const fare = getFare(totalDistanceMeters, totalDurationSeconds, {
          ...cab.toObject(),
          priceOptions: {
            rateType: priceOption.rateType,
            price: priceOption.price,
          },
        });

        priceEstimates.push({
          rateType: priceOption.rateType,
          price: `₹${fare}/-`,
        });
      }

      fareEstimate[cab.vehicleType] = priceEstimates;

      cabOptions.push({
        _id: cab._id,
        image: cab.image,
        vehicleType: cab.vehicleType,
        priceEstimates,
        distance: `${calculatedDistance} km`,
        duration: calculatedDuration,
      });
    }


    const uniqueRideBookingId = await generateRideUniqueBookingId();

    
    const pickupCoords = await getAddressCoordinate(pickupLocation);
    const dropCoords = await getAddressCoordinate(dropLocation);


    const rideData = new Ride({
      rideBookingId: uniqueRideBookingId,
      rideType: "One Way",
      pickups,
      pickupLater: pickups === "Pickup Later" ? pickupLater : undefined,
      userFor,
      user: req.user._id,
      pickupLocation,
      pickupCoordinates: pickupCoords,
      dropLocation,
      dropCoordinates: dropCoords,
      ...(enterFirstStop && { enterFirstStop }),
      ...(enterAnotherStop && { enterAnotherStop }),
      fareEstimate,
      distance: calculatedDistance,
      duration: calculatedDuration,
      cabOptions,
    });
    console.log(rideData);

    await rideData.save();

    return res.status(201).json({
      success: true,
      message: "One way ride created successfully",
      ride: {
        _id: rideData._id,
        rideBookingId: rideData.rideBookingId,
        rideType: "One Way",
        pickups,
        userFor,
        pickupLocation,
        pickupCoordinates: rideData.pickupCoordinates,
        bookingType: rideData.bookingType,
        dropLocation,
        dropCoordinates: rideData.dropCoordinates,
        ...(enterFirstStop && { enterFirstStop }),
        ...(enterAnotherStop && { enterAnotherStop }),
        fareEstimate,
        rideStatus: rideData.rideStatus,
        paymentStatus: rideData.paymentStatus,
        cabOptions,
        distance:` ${calculatedDistance} km`,
        duration: calculatedDuration,
        createdAt: rideData.createdAt,
      },
    });
  } catch (error) {
    console.error("One Way Booking Error:", error);
    return res.status(500).json({
      success: false,
      message: "Server error while booking ride",
      error: error.message,
    });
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
      bookingType,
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

    if (userFor === "For Me" && forOthers) {
      return res.status(400).json({
        success: false,
        message: "forOthers is not required when userFor is 'For Me'",
      });
    }

    if (userFor === "For Others") {
      if (
        !forOthers?.fullName ||
        !forOthers?.relationship ||
        !forOthers?.mobileNumber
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

    // Calculate time and distance from package
    const [hourStr, kmStr] = selectedPackage.split("/");
    const hours = parseInt(hourStr.replace("hr", "").trim());
    const kms = parseInt(kmStr.replace("km", "").trim());

    const calculatedDistance = kms;
    const calculatedDuration = `${hours} hour${hours !== 1 ? "s" : ""}`;
    const distanceMeters = kms * 1000;
    const durationSeconds = hours * 3600;

    const cabs = await Cab.find({ isDeleted: false });
    if (!cabs || cabs.length === 0) {
      return res
        .status(404)
        .json({ success: false, message: "No cabs available" });
    }

    const fareEstimate = {};
    const cabOptions = [];

    for (const cab of cabs) {
      const priceEstimates = [];

      if (Array.isArray(cab.priceOptions) && cab.priceOptions.length > 0) {
        for (const priceOption of cab.priceOptions) {
          let fare = 0;

          if (priceOption.rateType === "Per KM") {
            fare = kms * priceOption.price;
          } else if (priceOption.rateType === "Per Hour") {
            fare = hours * priceOption.price;
          }

          priceEstimates.push({
            rateType: priceOption.rateType,
            price: `₹${fare}/-`,
          });
        }
      }

      if (priceEstimates.length === 0) continue;

      fareEstimate[cab.vehicleType] = priceEstimates;

      cabOptions.push({
        _id: cab._id,
        image: cab.image,
        vehicleType: cab.vehicleType,
        priceEstimates,
        distance: `${calculatedDistance} km`,
        duration: calculatedDuration,
      });
    }

    const uniqueRideBookingId = await generateRideUniqueBookingId();
    const pickupCoords = await getAddressCoordinate(pickupLocation);
    const newRide = new Ride({
      rideBookingId: uniqueRideBookingId,
      rideType,
      pickups,
      pickupLater: pickups === "Pickup Later" ? pickupLater : undefined,
      userFor,
      user: req.user._id,
      forOthers: userFor === "For Others" ? forOthers : undefined,
      pickupLocation,
      pickupCoordinates: {
          lat: pickupCoords.lat || pickupCoords.latitude,
          lng: pickupCoords.lng || pickupCoords.longitude,
        }, 
      selectedPackage,
      distance: `${calculatedDistance} km`,
      duration: calculatedDuration,
      fareEstimate,
      cabOptions,
      bookingType,
    });

    await newRide.save();

    return res.status(201).json({
      success: true,
      message: `${rideType} ride created successfully`,
      ride: {
        _id: newRide._id,
        rideBookingId: newRide.rideBookingId,
        rideType,
        pickups,
        userFor,
        forOthers,
        user: req.user._id,
        pickupCoordinates: {
          lat: pickupCoords.lat || pickupCoords.latitude,
          lng: pickupCoords.lng || pickupCoords.longitude,
        },
        bookingType: newRide.bookingType,
        selectedPackage,
        distance: `${calculatedDistance} km`,
        duration: calculatedDuration,
        fareEstimate,
        cabOptions,
        rideStatus: newRide.rideStatus,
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

    const rides = await Ride.find({ user: userId }).select(
      "fareEstimate rideStatus distance duration"
    )
      .sort({ createdAt: -1 })
      .limit(1);
    const formattedRides = await Promise.all(
      rides.map(async (ride) => {
        // 1. Get available vehicle types from fareEstimate
        const vehicleTypes = Object.keys(ride.fareEstimate || {}).filter(
          (key) =>
            ["Sedan", "SUV", "HatchBack", "Auto", "Bike", "MPV"].includes(key)
        );

        // 2. Find all cabs matching those vehicleTypes and not deleted
        const cabs = await Cab.find({
          vehicleType: { $in: vehicleTypes },
          isDeleted: false,
        })
          .select("_id image vehicleType priceOptions")
          .lean();

        // 3. Merge fareEstimate price into each cab
        const enrichedCabs = cabs.map((cab) => {
          const cabPrice = ride.fareEstimate[cab.vehicleType] || [];
          return {
            _id: cab._id,
            vehicleType: cab.vehicleType,
            image: cab.image,
            price: cabPrice,  // Add corresponding price here
          };
        });

        // 4. Format distance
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

        // 5. Format duration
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
          cab: enrichedCabs,  // Now includes price field inside each cab
          distance: formattedDistance,
          duration: formattedDuration,
        };
      })
    );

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
      return res.status(400).json({
        success: false,
        message: "Ride ID is required",
      });
    }
 
    const ride = await Ride.findById(rideId).populate("cabDetails");
    if (!ride) {
      return res.status(404).json({
        success: false,
        message: "Ride not found",
      });
    }
 
    let selectedVehicleType =
      vehicleType || (ride.cabDetails && ride.cabDetails.vehicleType);
    if (!selectedVehicleType) {
      return res.status(400).json({
        success: false,
        message: "No vehicle type selected",
      });
    }
 
    // ✅ Extract base fare
    let baseFare = 0;
    if (
      ride.fareEstimate &&
      typeof ride.fareEstimate === "object" &&
      ride.fareEstimate[selectedVehicleType] &&
      Array.isArray(ride.fareEstimate[selectedVehicleType]) &&
      ride.fareEstimate[selectedVehicleType].length > 0 &&
      ride.fareEstimate[selectedVehicleType][0].price
    ) {
      const priceString = ride.fareEstimate[selectedVehicleType][0].price; // e.g., "₹44496/-"
      baseFare = parseInt(priceString.replace(/[^\d]/g, ""));
    }
 
    if (!baseFare || baseFare <= 0) {
      return res.status(400).json({
        success: false,
        message: `No valid fare found for vehicle type: ${selectedVehicleType}`,
      });
    }
 
    // ✅ Coupon discount logic
    let discountPercent = 0;
    let discountAmount = 0;
 
    if (couponCode) {
      const couponDoc = await offerModel.findOne({
        couponCode,
        userType: "User",
        isDeleted: false,
      });
 
      if (!couponDoc) {
        return res.status(400).json({
          success: false,
          message: "Invalid coupon code",
        });
      }
 
      discountPercent = parseFloat(
        couponDoc.discountPercent || couponDoc.discountRate || 0
      );
      discountAmount = Math.round((baseFare * discountPercent) / 100);
    }
 
    const totalAmount = Math.round(baseFare - discountAmount);
 
    // ✅ Advance & pending amounts
    let advanceAmount = Math.round(totalAmount * 0.2);
    let pendingAmount = totalAmount - advanceAmount;
 
    // If advance already paid, adjust values
    if (["Advance Paid", "Paid"].includes(ride.paymentStatus)) {
      // advanceAmount = 0;
      pendingAmount = totalAmount;
    }
 
    // ✅ Assign cabDetails if not already set
    if (!ride.cabDetails && vehicleType) {
      const cab = await Cab.findOne({
        vehicleType,
        isDeleted: false,
      });
 
      if (!cab) {
        return res.status(404).json({
          success: false,
          message: `No cab found for vehicle type: ${vehicleType}`,
        });
      }
 
      ride.cabDetails = cab._id;
    }
 
    // ✅ Update ride without adding extra response data
    ride.rideStatus = "Pending";
    ride.paymentStatus = ride.paymentStatus || "Unpaid";
    ride.couponCode = couponCode || undefined;
    ride.fareEstimate = {
      ...(ride.fareEstimate || {}),
      selectedVehicleType,
      baseFare,
      discountPercent,
      discountAmount,
      totalAmount,
      advanceAmount,
      pendingAmount,
    };
 
    await ride.save();
 
 
    // ✅ Get nearby drivers within 5 km of pickup point
    const pickupLat = ride.pickupCoordinates.lat;
    const pickupLng = ride.pickupCoordinates.lng;
    const nearbyDrivers = await getDriversInTheRadius(pickupLat, pickupLng, 5); // 5 km radius
    const driverCount = nearbyDrivers.length;
    
    return res.status(200).json({
      success: true,
      message: "Ride confirmed and updated successfully",
      data: {
        selectedVehicleType,
        baseFare,
        discountPercent,
        discountAmount,
        totalAmount,
        advanceAmount,
        pendingAmount,
        nearbyDriverCount: driverCount,
nearbyDrivers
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



//✅ pay Advance Payment
const payAdvancePayment = async (req, res) => {
  try {
    const { rideId } = req.params;
    const { paymentMethod } = req.body;

    if (!rideId) {
      return res.status(400).json({
        success: false,
        message: "Ride ID is required",
      });
    }

    if (!paymentMethod) {
      return res.status(400).json({
        success: false,
        message: "Payment method is required",
      });
    }

    // Validate payment method
    if (!["Cash", "Online"].includes(paymentMethod)) {
      return res.status(400).json({
        success: false,
        message: "Invalid payment method. Must be either 'Cash' or 'Online'",
      });
    }

    // Fetch ride details
    const ride = await Ride.findById(rideId)
      .populate("cabDetails")
      .populate("user");

    if (!ride) {
      return res.status(404).json({
        success: false,
        message: "Ride not found",
      });
    }

    // Block payment if ride is done/cancelled
    if (["Completed", "Cancelled"].includes(ride.rideStatus)) {
      return res.status(400).json({
        success: false,
        message: "Cannot process payment for completed or cancelled rides",
      });
    }

    // Block double payments
    if (
      ride.paymentStatus === "Advance Paid" ||
      ride.paymentStatus === "Paid"
    ) {
      return res.status(400).json({
        success: false,
        message: "Advance payment already processed for this ride",
      });
    }

    // Validate fare data
    // const totalAmount = ride.fareEstimate?.totalAmount;
    const advanceAmount = ride.fareEstimate?.advanceAmount;
    // const pendingAmount = ride.fareEstimate?.pendingAmount;

    if (!advanceAmount) {
      return res.status(400).json({
        success: false,
        message: "Ride fare information is incomplete",
      });
    }

    // Generate OTP for online payments
    const otp = Math.floor(1000 + Math.random() * 9000);

    // === CASH PAYMENT ===
    if (paymentMethod === "Cash") {
      ride.paymentStatus = "Advance Paid";
      ride.rideStatus = "Ongoing";
      ride.paymentMethod = paymentMethod;
      ride.fareEstimate.advanceAmount = 0; // ✅ Advance is paid
      await ride.save();

      return res.status(200).json({
        success: true,
        message: "Advance cash payment confirmed successfully",
        data: {
          rideId: ride._id,
          totalAmount: ride.fareEstimate.totalAmount,
          advanceAmount: ride.fareEstimate.advanceAmount, // will be 0
          pendingAmount: ride.fareEstimate.pendingAmount,
          paymentMethod,
          rideStatus: ride.rideStatus,
          paymentStatus: ride.paymentStatus,
        },
      });
    }

    // === ONLINE PAYMENT LINK ===
    if (paymentMethod === "Online") {
      const paymentLink = await razorpay.paymentLink.create({
        amount: advanceAmount * 100,
        currency: "INR",
        accept_partial: false,
        description: `Advance payment for ride #${ride._id.toString().slice(-6)}`,
        customer: {
          name: ride.user.fullName || "Customer",
          contact: ride.user.phoneNumber?.toString() || "",
          email: ride.user.email || "",
        },
        notes: {
          rideId: ride._id.toString(),
          vehicleType: ride.cabDetails?.vehicleType || "Not specified",
          pickupLocation: ride.pickupLocation,
          otp: otp.toString(),
        },
        callback_url: `${process.env.BASE_URL}/api/ride/verifyAdvancePayment`,
        callback_method: "get",
        options: {
          checkout: {
            name: "Ride Booking",
            description: `Advance payment for your ride (₹${advanceAmount})`,
            prefill: {
              contact: ride.user.phoneNumber?.toString() || "",
              email: ride.user.email || "",
            },
            theme: {
              color: "#3399cc",
            },
            config: {
              display: {
                blocks: {
                  banks: {
                    name: "Pay using UPI",
                    instruments: [
                      {
                        method: "upi",
                      },
                    ],
                  },
                },
                sequence: ["block.banks"],
              },
            },
          },
        },
      });

      // Save payment initiation info
      ride.paymentMethod = paymentMethod;
      ride.otp = otp;
      ride.paymentLinkId = paymentLink.id;
      ride.paymentLinkStatus = "created";
      await ride.save();

      return res.status(200).json({
        success: true,
        message: "Payment link created successfully",
        data: {
          paymentUrl: paymentLink.short_url,
          rideId: ride._id,
          otp,
          advanceAmount: ride.fareEstimate.advanceAmount,
          pendingAmount: ride.fareEstimate.pendingAmount,
          totalAmount: ride.fareEstimate.totalAmount,
          paymentMethod,
          rideStatus: ride.rideStatus,
          paymentStatus: ride.paymentStatus,
        },
      });
    }
  } catch (error) {
    console.error("Advance payment error:", error);
    return res.status(500).json({
      success: false,
      message: "Internal server error",
      error: error.message,
    });
  }
};

const verifyAdvancePayment = async (req, res) => {
  try {
    const {
      razorpay_payment_id,
      razorpay_payment_link_id,
      razorpay_payment_link_status
    } = req.query;

    if (!razorpay_payment_link_id) {
      return res.status(400).json({
        success: false,
        message: "Payment link ID is required",
      });
    }

    const paymentLink = await razorpay.paymentLink.fetch(
      razorpay_payment_link_id
    );
    const rideId = paymentLink.reference_id;

    if (paymentLink.status === "paid") {
      // Build query conditionally based on whether rideId exists and is valid
      const query = { paymentLinkId: razorpay_payment_link_id };

      if (rideId && mongoose.Types.ObjectId.isValid(rideId)) {
        query._id = rideId;
      }

      const ride = await Ride.findOne(query);

      if (!ride) {
        return res.status(404).json({
          success: false,
          message: "Ride not found",
        });
      }

      ride.paymentStatus = "Advance Paid";
      ride.rideStatus = "Ongoing";
      ride.paymentLinkStatus = razorpay_payment_link_status;
      ride.razorpayPaymentId = razorpay_payment_id || paymentLink.payments?.[0]?.payment_id || null;

      await ride.save();

      return res.status(200).json({
        success: true,
        message: "Advance Payment verified successfully",
        // redirectUrl: `${process.env.FRONTEND_URL}/payment-success?rideId=${ride._id}`,
        verifyAdvancePayment: {
          rideId: ride._id,
          paymentStatus: ride.paymentStatus,
          rideStatus: ride.rideStatus,
          advanceAmount: ride.fareEstimate?.advanceAmount || 0,
          pendingAmount: ride.fareEstimate?.pendingAmount || 0,
          transactionId: ride.razorpayPaymentId,
          paymentTime: formatDate(new Date()),
        },
      });
    } else {
      const errorMessage = `Payment not completed. Status: ${paymentLink.status}`;
      return res.status(400).json({
        success: false,
        message: errorMessage,
        // redirectUrl: `${process.env.FRONTEND_URL}/payment-failed?error=${encodeURIComponent(errorMessage)}`,
      });
    }
  } catch (error) {
    console.error("Payment verification error:", error);
    return res.status(500).json({
      success: false,
      message: "Payment verification failed",
      error: error.message,
      redirectUrl: `${process.env.FRONTEND_URL}/payment-failed?error=${encodeURIComponent(error.message)}`,
    });
  }
};


//✅ Pay remaining payment
const payRemainingPayment = async (req, res) => {
  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    const { rideId } = req.params;
    const { paymentMethod } = req.body;

    if (!process.env.BASE_URL) {
      await session.abortTransaction();
      return res.status(500).json({ success: false, message: "BASE_URL not set" });
    }

    if (!mongoose.Types.ObjectId.isValid(rideId)) {
      await session.abortTransaction();
      return res.status(400).json({ success: false, message: "Invalid Ride ID format" });
    }

    if (!["Cash", "Online"].includes(paymentMethod)) {
      await session.abortTransaction();
      return res.status(400).json({ success: false, message: "Invalid payment method" });
    }

    const ride = await Ride.findById(rideId)
      .populate("cabDetails")
      .populate("user")
      .session(session);

    if (!ride) {
      await session.abortTransaction();
      return res.status(404).json({ success: false, message: "Ride not found" });
    }

    // ✅ NEW CONDITION: If already paid, return error immediately
    if (ride.paymentStatus === "Paid") {
      await session.abortTransaction();
      return res.status(400).json({ success: false, message: "Remaining Payment is already paid" });
    }

    if (ride.paymentStatus !== "Advance Paid") {
      await session.abortTransaction();
      return res.status(400).json({ success: false, message: "Advance Payment must be paid first" });
    }

    const pendingAmount = ride.fareEstimate?.pendingAmount;
    const bookingFee = ride.fareEstimate?.bookingFee || 0;
    const totalAmount = ride.fareEstimate?.totalAmount || 0;

    if (!pendingAmount || pendingAmount <= 0) {
      await session.abortTransaction();
      return res.status(400).json({ success: false, message: "Invalid pending amount" });
    }

    if (paymentMethod === "Cash") {
      const now = new Date();
      ride.paymentStatus = "Paid";
      ride.paymentMethod = paymentMethod;
      ride.paymentCompletedAt = now;
      ride.completedAt = now;

      await ride.save({ session });

      const driverInfo = await getDriverModelType(ride.assignedDriver);
      if (!driverInfo) throw new Error("Driver not found");

      // ✅ REMOVED ride.rideStatus === "Completed" check
      await createRidePaymentEntry(
        ride.assignedDriver,
        driverInfo.model,
        ride._id,
        pendingAmount,
        paymentMethod,
        session
      );

      await DriverCancellation.create({
        rideId: ride._id,
        driverId: ride.assignedDriver,
        driverModel: driverInfo.model,
        driverBookingStatus: "Completed"
      });

      await checkDriverAchievements(ride.assignedDriver, session);

      await session.commitTransaction();

      return res.status(200).json({
        success: true,
        message: "Cash payment successful",
        data: {
          rideId: ride._id,
          paymentStatus: ride.paymentStatus,
          rideStatus: ride.rideStatus,
          paymentCompletedAt: ride.paymentCompletedAt,
          completedAt: ride.completedAt,
          earnings: { pendingAmount },
        },
      });
    }

    if (paymentMethod === "Online") {
      if (ride.paymentLinkFinalId && ride.paymentLinkFinalStatus === "created") {
        try {
          const existingLink = await razorpay.paymentLink.fetch(ride.paymentLinkFinalId);
          if (existingLink.status === "created") {
            return res.status(200).json({
              success: true,
              message: "Existing payment link reused",
              data: {
                paymentUrl: existingLink.short_url,
                rideId: ride._id,
                referenceId: ride.paymentFinalReferenceId,
                pendingAmount,
                totalAmount,
                bookingFee,
                paymentMethod,
                paymentStatus: ride.paymentStatus,
                rideStatus: ride.rideStatus,
              },
            });
          }
        } catch (e) {
          console.log("Failed to fetch existing link:", e.message);
        }
      }

      const callbackUrl = `${process.env.BASE_URL}/api/ride/remaining-payment/verify-final`;

      const paymentLink = await razorpay.paymentLink.create({
        reference_id: ride._id.toString(),
        amount: Math.round(pendingAmount * 100),
        currency: "INR",
        accept_partial: false,
        description: `Remaining payment for ride #${ride._id.toString().slice(-6)}`,
        customer: {
          name: ride.user.fullName || "Customer",
          contact: ride.user.phoneNumber?.toString() || "",
          email: ride.user.email || "",
        },
        notes: {
          rideId: ride._id.toString(),
          vehicleType: ride.cabDetails?.vehicleType || "Not specified",
          pickupLocation: ride.pickupLocation,
          paymentType: "Remaining",
          bookingFee: bookingFee.toString(),
        },
        callback_url: callbackUrl,
        callback_method: "get",
      });

      ride.paymentLinkFinalId = paymentLink.id;
      ride.paymentLinkFinalStatus = "created";
      ride.paymentMethod = paymentMethod;

      await ride.save({ session });
      await session.commitTransaction();

      return res.status(200).json({
        success: true,
        message: "Payment link created",
        data: {
          paymentUrl: paymentLink.short_url,
          rideId: ride._id,
          totalAmount,
          bookingFee,
          pendingAmount,
          referenceId: ride._id.toString(),
          paymentMethod,
          rideStatus: ride.rideStatus,
          paymentStatus: ride.paymentStatus,
        },
      });
    }
  } catch (err) {
    await session.abortTransaction();
    console.error("payRemainingPayment error:", err);
    return res.status(500).json({ success: false, message: "Payment link creation failed", error: err.message });
  } finally {
    session.endSession();
  }
};


//✅ Verify Remaining Payment

const verifyRemainingPayment = async (req, res) => {
  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    const {
      razorpay_payment_link_id,
      razorpay_payment_link_status,
      razorpay_payment_id,

    } = req.query;

    if (!razorpay_payment_link_id) {
      await session.abortTransaction();
      return res.status(400).json({ success: false, message: "Missing payment link ID" });
    }

    const paymentLink = await razorpay.paymentLink.fetch(razorpay_payment_link_id);
    const rideId = paymentLink.reference_id;

    if (!rideId || !mongoose.Types.ObjectId.isValid(rideId)) {
      await session.abortTransaction();
      return res.status(400).json({ success: false, message: "Invalid ride ID" });
    }

    if (paymentLink.status !== "paid") {
      const msg = `Payment not completed. Status: ${paymentLink.status}`;
      await session.abortTransaction();
      return res.status(400).json({
        success: false,
        message: msg,
        redirectUrl: `${process.env.FRONTEND_URL}/payment-failed?error=${encodeURIComponent(msg)}`,
      });
    }

    const ride = await Ride.findById(rideId).session(session);
    if (!ride) {
      await session.abortTransaction();
      return res.status(404).json({ success: false, message: "Ride not found" });
    }

    if (ride.paymentStatus === "Paid") {
      await session.abortTransaction();
      return res.status(200).json({
        success: true,
        message: "Already paid",
        redirectUrl: `${process.env.FRONTEND_URL}/payment-success?rideId=${ride._id}`,
      });
    }

    const generateTransactionId = () => `TXN${Date.now()}${Math.floor(1000 + Math.random() * 9000)}`;
    const transactionId = generateTransactionId();

    ride.paymentStatus = "Paid";
    ride.rideStatus = "Completed";
    ride.paymentLinkFinalStatus = razorpay_payment_link_status;
    ride.razorpayFinalPaymentId = razorpay_payment_id || paymentLink.payments?.[0]?.payment_id || null;
    ride.paymentCompletedAt = new Date();
    ride.completedAt = new Date();
    ride.transactionId = transactionId;

    await ride.save({ session });

    const driverInfo = await getDriverModelType(ride.assignedDriver);
    if (!driverInfo) throw new Error("Driver not found");

    const pendingAmount = ride.fareEstimate?.pendingAmount;
    if (!pendingAmount || pendingAmount <= 0) {
      throw new Error("Invalid pending amount");
    }

    await createRidePaymentEntry(
      ride.assignedDriver,
      driverInfo.model,
      ride._id,
      pendingAmount,
      "Online",
      ride.razorpayFinalPaymentId,
      session
    );

    await DriverCancellation.create({
      rideId: ride._id,
      driverId: ride.assignedDriver,
      driverModel: driverInfo.model,  // dynamically use same model
      driverBookingStatus: "Completed"
    });

    await checkDriverAchievements(ride.assignedDriver, session);
    await session.commitTransaction();

    const updatedRide = await Ride.findById(rideId).populate("user");

    return res.status(200).json({
      success: true,
      message: "Payment verified",
      redirectUrl: `${process.env.FRONTEND_URL}/payment-success?rideId=${updatedRide._id}`,
      data: {
        rideId: updatedRide._id,
        paymentStatus: updatedRide.paymentStatus,
        rideStatus: updatedRide.rideStatus,
        advanceAmount: updatedRide.fareEstimate?.advanceAmount || 0,
        pendingAmount: updatedRide.fareEstimate?.pendingAmount || 0,
        transactionId: updatedRide.transactionId,
        paymentTime: formatDate(updatedRide.paymentCompletedAt),
      },
    });
  } catch (error) {
    await session.abortTransaction();
    console.error("verifyRemainingPayment error:", error);
    return res.status(500).json({
      success: false,
      message: "Verification failed",
      error: error.message,
      redirectUrl: `${process.env.FRONTEND_URL}/payment-failed?error=${encodeURIComponent(error.message)}`,
    });
  } finally {
    session.endSession();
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




//✅ Get Remaining Payment
// const getRemainingPayment = async (req, res) => {
//   try {
//     const { payment_link_id, payment_link_status, rideId } = req.query;

//     if (!payment_link_id) {
//       return res.status(400).json({
//         success: false,
//         message: "Payment link ID is required",
//       });
//     }

//     // Verify payment with Razorpay
//     const paymentLink = await razorpay.paymentLink.fetch(payment_link_id);

//     if (paymentLink.status === "paid") {
//       // Find and update the ride using either paymentLinkId or rideId
//       const ride = await Ride.findOne({
//         $or: [{ paymentLinkId: payment_link_id }, { _id: rideId }],
//       });

//       if (!ride) {
//         return res.status(404).json({
//           success: false,
//           message: "Ride not found",
//         });
//       }

//       // Update ride details
//       ride.paymentStatus = "Paid";
//       ride.rideStatus = "Completed";
//       ride.paymentLinkStatus = payment_link_status;
//       ride.razorpayPaymentId = paymentLink.payments[0]?.payment_id || null;
//       ride.transactionId = paymentLink.payments[0]?.transaction_id || null;

//       await ride.save();

//       // Prepare response data
//       const responseData = {
//         success: true,
//         message: "Payment verified successfully",
//         data: {
//           rideId: ride._id,
//           paymentStatus: ride.paymentStatus,
//           rideStatus: ride.rideStatus,
//           advanceAmount: ride.fareEstimate.advanceAmount,
//           pendingAmount: ride.fareEstimate.pendingAmount,
//           transactionId: ride.transactionId,
//           paymentTime: new Date(),
//         },
//       };

//       // Send response based on request type (API call or redirect)
//       if (req.get("Accept")?.includes("application/json")) {
//         return res.status(200).json(responseData);
//       } else {
//         // Store payment verification in session for frontend
//         req.session.paymentVerification = responseData;
//         return res.redirect(
//           `${process.env.FRONTEND_URL}/payment-success?rideId=${ride._id}`
//         );
//       }
//     } else {
//       const errorMessage = `Payment not completed. Status: ${paymentLink.status}`;
//       if (req.get("Accept")?.includes("application/json")) {
//         return res.status(400).json({
//           success: false,
//           message: errorMessage,
//         });
//       } else {
//         return res.redirect(
//           `${process.env.FRONTEND_URL
//           }/payment-failed?error=${encodeURIComponent(errorMessage)}`
//         );
//       }
//     }
//   } catch (error) {
//     console.error("Payment verification error:", error);

//     const errorResponse = {
//       success: false,
//       message: "Payment verification failed",
//       error: error.message,
//     };

//     if (req.get("Accept")?.includes("application/json")) {
//       return res.status(500).json(errorResponse);
//     } else {
//       return res.redirect(
//         `${process.env.FRONTEND_URL}/payment-failed?error=${encodeURIComponent(
//           errorResponse.message
//         )}`
//       );
//     }
//   }
// };



module.exports = {
  oneWayRideBooking,
  rentalOutStationRideBooking,
  getAvailableCabsWithFare,
  confirmRideBooking,
  getUserForOptions,
  getPickupOptions,
  getRelationshipOptions,
  getValidPackages,
  payAdvancePayment,
  // getRemainingPayment,
  payRemainingPayment,
  verifyAdvancePayment,
  verifyRemainingPayment,
};