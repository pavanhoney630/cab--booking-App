const GetHelp = require("../../models/UserModels/getHelp.model");
 
//✅ Get Categories
const getCategories = (req, res) => {
  try {
    const categories = ["Payment", "Safety", "Ride", "Driver"];
    return res.status(200).json({ success: true, message: "All Categories fetched successfully", categories });
  } catch (error) {
    return res.status(500).json({ success: false, message: "Failed to fetch categories.", error });
  }
};
 
//✅ Submit Custom Issue
const submitCustomIssue = async (req, res) => {
  try {
    const { category, description } = req.body;
    const userId = req.user.id;

    const allowedCategories = ["Payment", "Safety", "Ride", "Driver"];

    // ✅ Check if the category is one of the predefined ones
    if (!allowedCategories.includes(category)) {
      return res.status(400).json({
        success: false,
        message: "Invalid category. Please select a valid category.",
      });
    }

    const helpRequest = new GetHelp({
      userId,
      category,
      subCategory: description,
    });

    await helpRequest.save();
    return res.status(200).json({
      success: true,
      message: "Custom issue submitted successfully.",
      helpRequest,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to submit custom issue.",
      error,
    });
  }
};

//✅ Get Subcategories
const getSubcategories = async (req, res) => {
  const { category } = req.query;

  try {
    let filter = { subCategory: { $ne: null } };
    if (category) {
      filter.category = category;
    }

    // Fetch all subcategory entries with ObjectId
    const results = await GetHelp.find(filter, {
      _id: 1,
      category: 1,
      subCategory: 1,
    });

    return res.status(200).json({
      success: true,
      message: "Subcategories fetched successfully",
      subcategories: results,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to fetch subcategories.",
      error,
    });
  }
};


 
//✅ Get Learn More
const getLearnMore = (req, res) => {
  const { category, subCategory } = req.body;
 
  if (!category || !subCategory) {
    return res.status(400).json({ success: false, message: "Category and SubCategory are required." });
  }
 
  const topicDetails = {
    "My final fare was higher than the initial fare":
      "Altering your drop-off location, adding stops, or taking a longer route can lead to higher charges. The fare adjusts based on actual distance and time traveled...",
    "I didn't feel safe during the ride":
      "Your safety is our top priority. If you felt unsafe during the ride, please provide the details...",
    "Driver was impolite":
      "We take complaints about driver behavior seriously. Please share the incident details...",
  };
 
  const detail = topicDetails[subCategory];
  if (detail) {
    res.status(200).json({success: true, message: "Details fetched successfully", category, subCategory, detail });
  } else {
    res.status(404).json({ success: false, message: "Details not found for the selected subcategory." });
  }
};
 

const submitLearnMoreFeedback = async (req, res) => {
  try {
    const { category, subCategory, feedback } = req.body;
 
    // Validate input
    if (!category || !subCategory || !["Yes", "No"].includes(feedback)) {
      return res
        .status(400)
        .json({ message: "Category, SubCategory, and valid feedback ('Yes' or 'No') are required." });
    }
 
    // Save or process feedback (this example logs it; replace with database logic as needed)
    console.log(`Feedback for '${category} - ${subCategory}': ${feedback}`);
 
    res.status(200).json({ message: "Feedback submitted successfully." });
  } catch (error) {
    res.status(500).json({ message: "Failed to submit feedback.", error });
  }
};
 module.exports = {
  getCategories,
  submitCustomIssue,
  getSubcategories,
  getLearnMore,
  submitLearnMoreFeedback,
 };