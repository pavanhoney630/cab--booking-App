const express = require("express");
const router = express.Router();
const { addVehicleVariant, getAllVehicleVariant, deleteVehicleVariant } = require("../../controllers/AdminControllers/vehcileVariant.controller");

router.post("/addVariant", addVehicleVariant);
router.get("/getAllVariant", getAllVehicleVariant);
router.delete("/deleteVariant/:id", deleteVehicleVariant)

module.exports = router;