const express = require("express");
const router = express.Router();
const { getCategories, submitCustomIssue, getSubcategories, getLearnMore, submitLearnMoreFeedback } = require("../../controllers/UserController/getHelp.controller");
const { userValidateToken } = require("../../middlewares/user.middleware");

router.get("/categories", getCategories);

// Submit custom issue (for "Other" category only)
router.post("/submitIssue", userValidateToken, submitCustomIssue);

// Fetch subcategories for a selected category
router.get("/subcategories", getSubcategories);

// Fetch detailed information for a subcategory
router.post("/learn-more", getLearnMore);

// Submit feedback (Yes/No)
router.post("/learn-more/feedback", submitLearnMoreFeedback);

module.exports = router;

