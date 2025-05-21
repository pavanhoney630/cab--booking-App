const express = require("express");
const { getHelpTopics, getIssueDetails, submitCustomIssue, markHelpfulness, getValidIssueType } = require("../../controllers/UserController/gethelp.controller");
const router = express.Router();

//✅ Get Help Routes
router.post("/submit-custom-issue", submitCustomIssue);
router.get("/get-help-topics", getHelpTopics);
router.get("/get-issue-details/:topic/:issue", getIssueDetails);
router.put("/mark-helpfulness/:id", markHelpfulness);
router.get("/getValidIssueType", getValidIssueType);

module.exports=router
