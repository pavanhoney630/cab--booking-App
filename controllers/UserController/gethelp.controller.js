const GetHelp = require("../../models/UserModels/gethelp.model");

// ✅ Static help topics
const getHelpTopics = (req, res) => {
  try {
    const topics = {
      payment: [
        "My final fare was higher than the initial fare",
        "I was charged cancellation fee incorrectly",
        "I need a copy of my invoice",
        "My driver took extra money",
        "I did not get my offer discount",
        "I was not able to change the payment method during the ride",
        "Issue with Peak pricing",
        "I was charged twice on my credit card / debit card / UPI id / Wallet",
      ],
      safety: [
        "I didn't feel safe during the ride",
        "I met with an accident during the ride",
      ],
      ride: [
        "I had an issue with the cab quality",
        "Driver stopped the trip midway / vehicle broke down",
        "Left a belonging in the cab",
      ],
      driver: [
        "My driver did not arrive for pickup",
        "My driver took extra money",
        "I missed my train",
        "Driver was impolite",
        "Driver called too many times",
        "Driver was driving rashly",
        "Driver did not know the route",
      ],
    };

    res.status(200).json({
      success: true,
      message: "Help topics fetched successfully",
      topics,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// ✅ Static issue explanations
const getIssueDetails = (req, res) => {
  try {
    const { topic, issue } = req.query;

    const issueExplanations = {
      "My final fare was higher than the initial fare":
        "Allowing your drop-off location, adding stops, or taking a longer route can lead to higher charges...",
      "I was charged cancellation fee incorrectly":
        "Cancellation charges are applied based on the driver’s time and distance travelled before cancellation...",
      "I need a copy of my invoice":
        "You can download your invoice from the ride history in the app...",
      "My driver took extra money":
        "Please share details and we’ll investigate the fare discrepancy...",
      "I did not get my offer discount":
        "Sometimes promo codes are not applied due to terms or expiration...",
      "I was not able to change the payment method during the ride":
        "Payment method changes are allowed only before trip ends...",
      "Issue with Peak pricing":
        "Peak pricing applies during high demand. This adjusts fares dynamically...",
      "I was charged twice on my credit card / debit card / UPI id / Wallet":
        "Double charges can occur due to payment gateway errors. We’ll refund extra amounts if verified...",
      "I didn’t feel safe during the ride":
        "We take safety seriously. Please share what made you feel unsafe...",
      "I met with an accident during the ride":
        "We’re sorry to hear this. Please confirm if you’re safe and provide details...",
      "I had an issue with the cab quality":
        "We expect cabs to meet certain standards. Share your experience...",
      "Driver stopped the trip midway / vehicle broke down":
        "Unexpected breakdowns may happen. We’ll look into this incident...",
      "Left a belonging in the cab":
        "You can contact the driver from the ride history to retrieve items...",
      "My driver did not arrive for pickup":
        "Sorry for the inconvenience. We’ll review the trip details and act...",
      "I missed my train":
        "We regret the delay. Kindly explain if it was due to driver behavior or route...",
      "Driver was impolite":
        "We expect professionalism. Kindly describe the behavior...",
      "Driver called too many times":
        "Drivers should not over-call. We’ll take appropriate action...",
      "Driver was driving rashly":
        "We take rash driving seriously. Please share what occurred...",
      "Driver did not know the route":
        "Drivers should follow GPS routes. Share more so we can retrain...",
    };

    const explanation = issueExplanations[issue];

    if (!explanation) {
      return res
        .status(404)
        .json({ success: false, message: "Issue not found" });
    }

    res.status(200).json({
      success: true,
      message: "Issue details fetched successfully",
      issue,
      issueDetails: explanation,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

//Dropdown for valid issueType
const getValidIssueType = async (req, res) => {
    try {
        const validIssueType = [
            "payment",
            "safety",
            "ride",
            "driver"
        ]
        return res.status(200).json({
            success: true,
            message: "Valid issue types fetched successfully",
            validIssueType,
        })
    } catch (error) {
        console.error(error);
        return res.status(500).json({
            success: false,
            message: error.message,
        })
    }
}

// ✅ Custom issue submission (saves to DB)
const submitCustomIssue = async (req, res) => {
  try {
    const { issueType, issueDetails } = req.body;

    if (!issueDetails || !issueType) {
      return res.status(400).json({
        success: false,
        message: "issueType, and issueDetails are required",
      });
    }

    const issue = new GetHelp({ userId, issueType, issueDetails });
    await issue.save();

    res.status(200).json({
      success: true,
      message:
        "Your issue has been submitted. Our support team will contact you shortly.",
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// ✅ Mark if issue was helpful (optional route)
const markHelpfulness = async (req, res) => {
  try {
    const { id } = req.params;
    const { wasHelpful } = req.body;

    if (typeof wasHelpful !== "boolean") {
      return res
        .status(400)
        .json({ success: false, message: "wasHelpful must be true or false" });
    }

    const updated = await GetHelp.findByIdAndUpdate(
      id,
      { wasHelpful },
      { new: true }
    );
    if (!updated) {
      return res
        .status(404)
        .json({ success: false, message: "Issue not found" });
    }

    res.status(200).json({
      success: true,
      message: "Feedback recorded",
      data: updated,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: error.message });
  }
};
module.exports = {
  getHelpTopics,
  getIssueDetails,
  getValidIssueType,
  submitCustomIssue,
  markHelpfulness,
};
