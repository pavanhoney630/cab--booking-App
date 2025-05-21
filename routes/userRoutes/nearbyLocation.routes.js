const express = require("express");
const { addLocation, getLocation } = require("../../controllers/UserController/nerbyLocation.controller");
const router = express.Router();
const { userValidateToken } = require("../../middlewares/user.middleware");
const{upload} = require("../../config/cloudinary");

//✅ Nearby Location Routes
router.post("/addLocation", userValidateToken, upload.single("image"), addLocation);
router.get("/getLocation", userValidateToken, getLocation);

module.exports = router;
