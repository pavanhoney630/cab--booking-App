const express = require("express");
const router = express.Router();
const {
  addCab,
  getallCabs,
  getCabById,
  updateCabById,
  deletCabById
} = require("../../controllers/AdminControllers/cab.controller");
const { upload } = require("../../config/cloudinary");

router.post("/addCab", upload.single("image"), addCab);
router.get("/getallCabs", getallCabs);
router.get("/getCabById/:id", getCabById);
router.put("/updateCabById/:id", upload.single("image"), updateCabById);
router.put("/deleteCabById/:id", deletCabById);

module.exports = router;
