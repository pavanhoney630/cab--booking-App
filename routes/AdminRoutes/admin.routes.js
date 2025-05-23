const express = require("express");
const { register, login, UpdateProfile, getProfile } = require("../../controllers/AdminControllers/admin.controller");
const {authToken} = require("../../middlewares/admin.middleware")
const { upload } = require("../../config/cloudinary");
const router = express.Router();

router.post("/register", upload.single("profileImage"), register)
router.post("/login", login)
router.get("/getProfile",authToken, getProfile)
router.put("/update-profile", authToken, upload.single("profileImage"), UpdateProfile)

module.exports = router
