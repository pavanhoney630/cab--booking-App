const Driver = require("../../models/AdminModels/driver.model");
const mongoose = require("mongoose");

//✅ create or add driver
const addDriver = async (req, res) => {
  try {
    const {
      driverName,
      mobileNo,
      city,
      address,
      email,
      aadharNumber,
      panCardNumber,
      // Flat guarantor fields from form-data
      guarantor1Name,
      guarantor1Mobile,
      guarantor1License,
      guarantor2Name,
      guarantor2Mobile,
      guarantor2License
    } = req.body;

    // Check required basic fields
    if (!driverName || !mobileNo || !city || !address || !email || !aadharNumber || !panCardNumber) {
      return res.status(400).json({
        success: false,
        message: "Required fields are missing: driverName, mobileNo, city, address, phone, email, aadharNumber, panCardNumber"
      });
    }
    

    // Validate guarantor fields
    if (!guarantor1Name || !guarantor1Mobile || !guarantor1License ||
        !guarantor2Name || !guarantor2Mobile || !guarantor2License) {
      return res.status(400).json({
        success: false,
        message: "All guarantor fields are required (guarantor1Name, guarantor1Mobile, guarantor1License, guarantor2Name, guarantor2Mobile, guarantor2License)"
      });
    }

    // Check if files are uploaded
    if (!req.files || Object.keys(req.files).length === 0) {
      return res.status(400).json({
        success: false,
        message: "No files were uploaded"
      });
    }

    const {
      image,
      aadharCardImage,
      panCardImage,
      licenceCardImage,
      vehicleRCImage,
      otherDocuments,
    } = req.files;
    // console.log(req.files);

    // Validate required files
    if (!image || !aadharCardImage || !licenceCardImage || !vehicleRCImage || !panCardImage) {
      return res.status(400).json({
        success: false,
        message: "Required files must be uploaded: image, aadharCardImage, panCardImage, licenceCardImage, vehicleRCImage"
      });
    }


    let otherDocumentsPaths = [];

    if (otherDocuments && Array.isArray(otherDocuments)) {
      otherDocumentsPaths = otherDocuments.map(doc => doc.path);
    } else if (otherDocuments) {
      otherDocumentsPaths = [otherDocuments.path];
    }
    
    // Create guarantor objects
    const guarantor1 = {
      name: guarantor1Name,
      mobile: guarantor1Mobile,
      licenseNo: guarantor1License
    };

    const guarantor2 = {
      name: guarantor2Name,
      mobile: guarantor2Mobile,
      licenseNo: guarantor2License
    };

    // Create new driver document
    const newDriver = new Driver({
      driverName,
      mobileNo,
      city,
      address, // ADD THIS
      email,
      image: image[0].path,
      aadharNumber,
      aadharCardImage: aadharCardImage[0].path,
      panCardNumber,
      panCardImage: panCardImage[0].path,
      licenceCardImage: licenceCardImage[0].path,
      vehicleRCImage: vehicleRCImage[0].path,
      otherDocuments: otherDocumentsPaths,
      guarantor1,
      guarantor2
    });
    
    // if(Error = 11000){
    //   return res.status(400).json({
    //     success: false,
    //     message: "Driver already exists"
    //   });
    // }

    // Save to database
    const savedDriver = await newDriver.save();

    res.status(201).json({
      success: true,
      message: "Driver added successfully",
      data: savedDriver
    });

  } catch (error) {
    console.error("Error adding driver:", error);
    
    // Handle mongoose validation errors
    if (error.name === 'ValidationError') {
      const validationErrors = Object.values(error.errors).map(err => err.message);
      return res.status(400).json({
        success: false,
        message: "Validation error",
        errors: validationErrors
      });
    }

    res.status(500).json({
      success: false,
      message: error.message || "Error adding driver"
    });
  }
};

//✅ get All Drivers
const getAllDrivers = async (req, res) => {
  try {
    let { page = 1, limit = 10, search = "", sortOrder = "" } = req.query;
    page = parseInt(page);
    limit = parseInt(limit);

    // Create a search filter
    const searchFilter = {
      isDeleted: false,
      $or: [
        { driverName: { $regex: search, $options: "i" } },
      ],
    };

    const [totalDrivers, drivers] = await Promise.all([
      Driver.countDocuments(searchFilter),
      Driver.find(searchFilter)
        .select("driverName mobileNo email city image")
        .sort(
          sortOrder === "asc"
            ? { driverName: 1 }
            : sortOrder === "desc"
            ? { driverName: -1 }
            : {}
        )
        .skip((page - 1) * limit)
        .limit(limit),
    ]);

    const formattedDrivers = drivers.map(driver => ({
      id: driver._id,
      image: driver.image,
      fullName: driver.driverName,
      phoneNumber: driver.mobileNo,
      email: driver.email,
   
    }));

    const totalPages = Math.ceil(totalDrivers / limit);
    const hasPrevious = page > 1;
    const hasNext = page < totalPages;

    return res.status(200).json({
      success: true,
      message: "Drivers fetched successfully",
      totalDrivers,
      totalPages,
      currentPage: page,
      previous: hasPrevious,
      next: hasNext,
      drivers: formattedDrivers,
    });
  } catch (error) {
    console.error("Get All Drivers Error:", error);
    res.status(500).json({
      success: false,
      message: "Something went wrong while fetching drivers",
      error: error.message,
    });
  }
};



//✅ Get Driver By id
const getDriverById = async(req, res) =>{
  try {
    const driver = await Driver.findById(req.params.id)
    res.status(200).json({
      message: "Driver fetched successfully",
      data: driver,
    })
  } catch (error) {
    console.error("Get Driver By Id Error:", error);
    res.status(500).json({
      message: "Something went wrong while fetching driver",
      error: error.message,
    })
  }
}


//✅update driver By Id
const updateDriverById = async (req, res) => {
  try {
    const { id } = req.params;
    const updateFields = req.body;
 
      //✅ Parse guarantor fields if sent as JSON strings (from form-data)
      if (typeof updateFields.guarantor1 === 'string') {
        updateFields.guarantor1 = JSON.parse(updateFields.guarantor1);
      }
      if (typeof updateFields.guarantor2 === 'string') {
        updateFields.guarantor2 = JSON.parse(updateFields.guarantor2);
      }
    
      //✅ Find existing driver
    const existingDriver = await Driver.findById(id);
    if (!existingDriver) {
      return res.status(404).json({ message: "Driver not found" });
    }
 
    
    const updatedData = {
      driverName: updateFields.driverName || existingDriver.driverName,
      city: updateFields.city || existingDriver.city,
      address: updateFields.address || existingDriver.address,
      email: updateFields.email || existingDriver.email,
      aadharNumber: updateFields.aadharNumber || existingDriver.aadharNumber,
      panCardNumber: updateFields.panCardNumber || existingDriver.panCardNumber,

      //✅ Preserve the existing guarantors by default
      guarantor1: existingDriver.guarantor1,
      guarantor2: existingDriver.guarantor2
    };
 
    
    if (updateFields.guarantor1) {
      updatedData.guarantor1 = {
        ...existingDriver.guarantor1.toObject(),
        ...updateFields.guarantor1
      };
    }

    if (updateFields.guarantor2) {
      updatedData.guarantor2 = {
        ...existingDriver.guarantor2.toObject(),
        ...updateFields.guarantor2
      };
    }
 
    //✅ Handle file updates if needed
    const image = req.files?.image?.[0]?.path;
    const aadharCardImage = req.files?.aadharCardImage?.[0]?.path;
    const panCardImage = req.files?.panCardImage?.[0]?.path;
    const licenceCardImage = req.files?.licenceCardImage?.[0]?.path;
    const vehicleRCImage = req.files?.vehicleRCImage?.[0]?.path;
    const otherDocuments = req.files?.otherDocuments?.map((file) => file.path);
 
    if (image) updatedData.image = image;
    if (aadharCardImage) updatedData.aadharCardImage = aadharCardImage;
    if (panCardImage) updatedData.panCardImage = panCardImage;
    if (licenceCardImage) updatedData.licenceCardImage = licenceCardImage;
    if (vehicleRCImage) updatedData.vehicleRCImage = vehicleRCImage;
    if (otherDocuments) updatedData.otherDocuments = otherDocuments;
 
    const updatedDriver = await Driver.findByIdAndUpdate(id, updatedData, {
      new: true,
      runValidators: true,
    });
 
    if (!updatedDriver) {
      return res.status(404).json({ message: "Driver not found" });
    }
 
    res.status(200).json({
      success:true,
      message: "Driver updated successfully",
      data: updatedDriver,
    });
  } catch (error) {
    console.error("Update Driver Error:", error);
 
    if (error.code === 11000) {
      const duplicateField = Object.keys(error.keyPattern)[0];
      return res.status(400).json({
        message: `${duplicateField} must be unique`,
        error: error.message,
      });
    }
 
    res.status(500).json({
      message: "Something went wrong while updating driver",
      error: error.message,
    });
  }
};

//✅ Delete Driver By id
const deleteDriverById = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid Driver Id",
      });
    }
    const driver = await Driver.findByIdAndUpdate(id, { isDeleted: true });
    if (!driver) {
      return res.status(404).json({
        success: false,
        message: "Driver not found",
      });
    }
    return res.status(200).json({
      success: true,
      message: "Driver deleted successfully",
    });
  } catch (error) {
    console.log(error);
    return res.status(500).json({
      success: false,
      message: "Failed To Delete Driver By Id",
      error: error.message,
    });
  }
};

module.exports = {
  addDriver,
  getAllDrivers,
  getDriverById,
  updateDriverById,
  deleteDriverById
};