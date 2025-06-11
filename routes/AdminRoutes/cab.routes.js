const express = require("express");
const router = express.Router();
const {
  addCab,
  getAllCabs,
  getCabById,
  updateCabById,
  deletCabById,
  getVehicleTypeOptions,
  getRateTypeOptions,
  getVehicleTypeWithImage,
} = require("../../controllers/AdminControllers/cab.controller");
const { upload } = require("../../config/cloudinary");

router.post("/addCab", upload.single("image"), addCab);
router.get("/getVehicleTypeWithImage", getVehicleTypeWithImage);
router.get("/getAllCabs", getAllCabs);
router.get("/getCabById/:id", getCabById);
router.put("/updateCabById/:id", upload.single("image"), updateCabById);
router.put("/deleteCabById/:id", deletCabById);
router.get("/getAllVehicleType", getVehicleTypeOptions);
router.get("/getAllRateType", getRateTypeOptions);

module.exports = router;
