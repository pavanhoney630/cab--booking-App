const express = require("express");
const router = express.Router()
const { createReferEarn, getReferAndEarn, updateReferEarn } = require("../../controllers/AdminControllers/referEarnController")
const {upload} = require('../../config/cloudinary')

router.post("/createReferEarn",upload.single("image"), createReferEarn)
router.get("/getReferAndEarn", getReferAndEarn)
router.put("/updateReferEarn/:id",upload.single("image"), updateReferEarn)

module.exports = router