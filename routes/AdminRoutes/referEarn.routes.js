const express = require("express");
const router = express.Router()
const { createReferEarn, getAllReferEarn, updateReferEarn,  getReferEarnById  } = require("../../controllers/AdminControllers/referEarnController")
const {upload} = require('../../config/cloudinary')

router.post("/createReferEarn",upload.single("image"), createReferEarn)
router.get("/getAllReferEarn", getAllReferEarn)
router.get("/getReferEarnById/:id", getReferEarnById )
router.put("/updateReferEarn/:id",upload.single("image"), updateReferEarn)

module.exports = router