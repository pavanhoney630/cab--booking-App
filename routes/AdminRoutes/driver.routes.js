const express = require("express");
const router = express.Router();
const { addDriver, getAllDrivers, getDriverById, updateDriverById, deleteDriverById, blockDriverByAdmin } = require("../../controllers/AdminControllers/driver.controller");
const { upload } = require("../../config/cloudinary");

//✅ Driver Routes
router.post(
    "/add-driver",
    upload.fields([
      { name: 'image', maxCount: 1 },
      { name: 'aadharCardImage', maxCount: 1 },
      { name: 'panCardImage', maxCount: 1 },
      { name: 'licenceCardImage', maxCount: 1 },
      { name: 'vehicleRCImage', maxCount: 1 },
      { name: 'otherDocuments', maxCount: 5 },
    ]),
    addDriver
  );
router.get("/getAllDrivers", getAllDrivers);
router.get("/getDriverById/:id", getDriverById);
router.put("/updateDriverById/:id",
    upload.fields([
      { name: 'image', maxCount: 1 },
      { name: 'aadharCardImage', maxCount: 1 },
      { name: 'panCardImage', maxCount: 1 },
      { name: 'licenceCardImage', maxCount: 1 },
      { name: 'vehicleRCImage', maxCount: 1 },
      { name: 'otherDocuments', maxCount: 5 },
    ]),
   updateDriverById);
router.put("/deleteDriverById/:id", deleteDriverById);
router.put("/blockDriverById/:id", blockDriverByAdmin);
module.exports = router;
