//✅ Confirm payment
const confirmPayment = async (req, res) => {
  try {
    const { id } = req.params;
    const { paymentMethod } = req.body;
 
    const order = await Order.findById(id)
      .populate("user")
      .populate("items.product");
 
    if (!order) {
      return res.status(404).json({ message: "Order not found" });
    }
 
    // 🚫 Already delivered? Stop.
    if (order.status === "Delivered" || order.deliveryStatus === "Delivered") {
      return res.status(400).json({
        message:
          "Order already delivered, no further payment processing allowed.",
      });
    }
 
    // 🚫 Already paid? Stop.
    if (order.paymentStatus === "Success") {
      return res
        .status(400)
        .json({ message: "Payment already confirmed for this order." });
    }
 
    // 🚫 Delivery not accepted yet? Stop.
    if (order.deliveryStatus !== "Accepted") {
      return res
        .status(400)
        .json({ message: "User has not accepted the delivery yet." });
    }
 
    const user = await User.findById(order.user);
    const productNames = order.items
      .map((item) => {
        return `${item.product.productName} x${item.quantity}`;
      })
      .join(", ");
 
    // Store payment method
    order.paymentMethod = paymentMethod;
 
    // === Cash or COD Payment ===
    if (paymentMethod === "Cash" || paymentMethod === "COD") {
      order.cashReceived = true;
      order.paymentStatus = "Success";
      order.status = "Delivered";
      order.deliveryStatus = "Delivered";
      await order.save();
      const userNotification = new userNotificationModel({
        userId: order.user._id,
        title: "Order Delivered",
        message: "Your order has been delivered successfully",
        image: order.items?.[0]?.product?.image?.[0] || null,
      });
 
      await userNotification.save();
 
      return res.status(200).json({
        message: "Cash payment confirmed and order delivered.",
        data: {
          orderId: order.orderId,
          amount: order.totalAmount,
          paymentMethod: order.paymentMethod,
          cashReceived: true,
          yourEarning: `₹${(order.totalAmount * 0.1).toFixed(0)}`,
          user: {
            fullName: order.user.fullName,
            gender: order.user.gender,
            phoneNumber: order.user.phoneNumber,
          },
          orderDate: order.orderDate.toDateString(),
          orderTime: order.orderDate.toLocaleTimeString(),
          productDetails: order.items.map((item) => ({
            name: item.product.productName,
            quantity: item.quantity,
            price: item.price,
          })),
        },
      });
    }
 
    // === Online Payment ===
    if (paymentMethod === "Online") {
      const paymentLink = await razorpay.paymentLink.create({
        amount: order.totalAmount * 100,
        currency: "INR",
        accept_partial: false,
        description: `Order #${order.orderId} | ${order.items
          .map((item) => `${item.product.productName} x${item.quantity}`)
          .join(", ")}`,
        customer: {
          name: order.user.fullName,
          contact: order.user.phoneNumber.toString(),
        },
        notify: {
          sms: true,
          email: true,
        },
        notes: {
          "Order ID": order.orderId,
          Product: productNames,
          "Delivery Slot": "12PM - 2PM",
          Gender: user.gender,
          "Customer Name": user.fullName,
          "Phone Number": user.phoneNumber,
        },
        // callback_url: "http://localhost:8000/api/order/payment/verify",
        callback_method: "get",
        options: {
          checkout: {
            name: "Women Care",
            description: `Order #${order.orderId}`,
            prefill: {
              contact: order.user.phoneNumber.toString(),
              email: order.user.email || "",
            },
            theme: {
              color: "#3399cc",
            },
            config: {
              display: {
                blocks: {
                  banks: {
                    name: "Pay using QR",
                    instruments: [
                      {
                        method: "qr",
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
 
      order.razorpayLinkId = paymentLink.id;
      order.razorpayLinkStatus = "created";
      await order.save();
 
      return res.status(200).json({
        message: "Online payment link created successfully",
        paymentUrl: paymentLink.short_url,
        paymentMethod: order.paymentMethod,
        orderId: order.orderId,
        user: {
          fullName: order.user.fullName,
          gender: order.user.gender,
          contactNumber: order.user.phoneNumber,
        },
        orderDate: order.createdAt.toDateString(),
        timeSlot: paymentLink.notes["Delivery Slot"] || "Not specified",
        productDetails: order.items.map((item) => ({
          name: item.product.productName,
          quantity: item.quantity,
          price: item.price,
        })),
      });
    }
 
    return res.status(400).json({ message: "Invalid payment method" });
  } catch (err) {
    console.error("Payment confirmation error:", err);
    return res.status(500).json({ message: "Server error" });
  }
};
 
//✅ Verify Online Payment
const verifyOnlinePayment = async (req, res) => {
  try {
    const {
      razorpay_payment_id,
      razorpay_payment_link_id,
      razorpay_payment_link_status,
    } = req.query;
 
    // Fetch order using razorpayLinkId
    const order = await Order.findOne({
      razorpayLinkId: razorpay_payment_link_id,
    });
 
    if (!order) {
      return res.status(404).json({ message: "Order not found" });
    }
 
    if (razorpay_payment_link_status === "paid") {
      order.paymentStatus = "Success";
      order.status = "Delivered";
      order.deliveryStatus = "Delivered";
      order.cashReceived = false; // because it's online
      await order.save();
 
      return res.status(200).json({
        message: "Online payment verified and order delivered",
        data: {
          orderId: order.orderId,
          paymentId: razorpay_payment_id,
          yourEarning: `₹${(order.totalAmount * 0.1).toFixed(0)}`,
        },
      });
    }
 
    return res.status(400).json({ message: "Payment not completed yet" });
  } catch (error) {
    console.error("Payment verification error:", error);
    return res
      .status(500)
      .json({ message: "Server error during payment verification" });
  }
};







const completeRemainingPayment = async (req, res) => {
  try {
    const { rideId, paymentMethod, otp } = req.body;

    // Validate input
    if (!rideId || !paymentMethod) {
      return res.status(400).json({
        success: false,
        message: "Ride ID and payment method are required",
      });
    }

    if (!["cash", "online"].includes(paymentMethod)) {
      return res.status(400).json({
        success: false,
        message: "Invalid payment method. Must be either 'cash' or 'online'",
      });
    }

    // Fetch the ride
    const ride = await RentalRide.findById(rideId)
      .populate("cabDetails")
      .populate("user");

    if (!ride) {
      return res.status(404).json({
        success: false,
        message: "Ride not found",
      });
    }

    // Validate ride status
    if (ride.rideStatus === "Completed") {
      return res.status(400).json({
        success: false,
        message: "Ride already completed",
      });
    }

    if (ride.rideStatus !== "Ongoing") {
      return res.status(400).json({
        success: false,
        message: "Ride is not in progress",
      });
    }

    // Validate payment status
    if (ride.paymentStatus !== "advance pay") {
      return res.status(400).json({
        success: false,
        message: "No advance payment found for this ride",
      });
    }

    // Validate OTP if provided (for cash payments)
    if (paymentMethod === "cash" && (!otp || ride.otp !== parseInt(otp))) {
      return res.status(401).json({
        success: false,
        message: "Invalid OTP for cash payment",
      });
    }

    // Get pending amount
    const pendingAmount = ride.fareEstimate?.pendingAmount || 
                         Math.round(ride.fareEstimate?.totalAmountAfterDiscount * 0.7);

    if (pendingAmount <= 0) {
      return res.status(400).json({
        success: false,
        message: "No pending amount to pay",
      });
    }

    // Handle cash payment
    if (paymentMethod === "cash") {
      ride.paymentStatus = "paid";
      ride.rideStatus = "Completed";
      ride.completedAt = new Date();
      await ride.save();

      return res.status(200).json({
        success: true,
        message: "Remaining payment completed with cash",
        data: {
          rideId: ride._id,
          amountPaid: pendingAmount,
          totalAmount: ride.fareEstimate.totalAmountAfterDiscount,
          paymentStatus: ride.paymentStatus,
          rideStatus: ride.rideStatus,
        },
      });
    }

    // Handle online payment
    if (paymentMethod === "online") {
      const paymentLink = await razorpay.paymentLink.create({
        amount: pendingAmount * 100,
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
          paymentType: "remaining",
          vehicleType: ride.cabDetails?.vehicleType || "Not specified",
        },
        callback_url: `${process.env.BASE_URL}/api/rides/payment/complete-verify`,
      });

      // Update ride with payment link details
      ride.paymentLinkId = paymentLink.id;
      ride.paymentLinkStatus = "created";
      await ride.save();

      return res.status(200).json({
        success: true,
        message: "Payment link created for remaining amount",
        data: {
          paymentUrl: paymentLink.short_url,
          amount: pendingAmount,
          rideId: ride._id,
        },
      });
    }

  } catch (error) {
    console.error("Remaining payment error:", error);
    return res.status(500).json({
      success: false,
      message: "Internal server error",
      error: error.message,
    });
  }
};