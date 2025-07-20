const express = require("express");
const router = express.Router();
const { addNewVehicleType, getAllVehicleType, deleteVehicleType } = require("../../controllers/AdminControllers/vehicleType.controller");
const { upload } = require("../../config/cloudinary");

router.post("/addVehicleType", upload.single("image"), addNewVehicleType);
router.get("/getAllVehicleType", getAllVehicleType);
router.delete("/deleteVehicle/:id", deleteVehicleType)


module.exports = router;