const Cab = require("../../models/AdminModels/cab.model");
const AdminDriver = require("../../models/AdminModels/driver.model");
const DriverModel = require("../../models/DriverModels/driverauth.model");
const DefaultPrice = require("../../models/AdminModels/defaultPrice.model");
const mongoose = require("mongoose");

//✅ Format service type
const formatServiceType = (input) => {
  return {
    oneWay: !!input?.oneWay,
    rental: !!input?.rental,
    outStation: !!input?.outStation,
  };
};
 
//✅ Add Cab
const addCab = async (req, res) => {
  try {
    let {
      vehicleType,
      tagLine,
      vehicleNo,
      driverName,
      address,
      mobile,
      price,
      rateType,
      serviceType,
    } = req.body;
 
    // ✅ Validate required fields except price
    if (
      !vehicleType ||
      !tagLine ||
      !vehicleNo ||
      !driverName ||
      !address ||
      !mobile ||
      !rateType ||
      !serviceType
    ) {
      return res.status(400).json({
        success: false,
        message: "All fields except price are required",
      });
    }
 
    // ✅ Validate image (only for new cab creation)
    const image = req.file?.path;
    
    // ✅ Normalize vehicle number
    vehicleNo = vehicleNo.toUpperCase();
 
    // ✅ Check if vehicle already exists
    const existingCab = await Cab.findOne({ vehicleNo });
    
    if (existingCab) {
      // CASE: Existing cab - just add new price option
      
      // Check if price option already exists
      const existingPriceOption = existingCab.priceOptions.find(
        option => option.rateType === rateType
      );
 
      if (existingPriceOption) {
        return res.status(400).json({
          success: false,
          message: `Price option for ${rateType} already exists for this cab`,
        });
      }
 
      // Handle price and default price logic
      let finalPrice = price;
      const existingDefault = await DefaultPrice.findOne({ 
        vehicleType: existingCab.vehicleType, 
        rateType 
      });
 
      if (!existingDefault) {
        if (price === undefined || price === null) {
          return res.status(400).json({
            success: false,
            message: "Price is required for new vehicleType and rateType combination",
          });
        }
        await DefaultPrice.create({ vehicleType: existingCab.vehicleType, rateType, price });
      } else {
        if (price === undefined || price === null) {
          finalPrice = existingDefault.price;
        }
      }
 
      // Add the new price option
      existingCab.priceOptions.push({
        rateType,
        price: finalPrice,
      });
 
      await existingCab.save();
 
      return res.status(200).json({
        success: true,
        message: "New price option added to existing cab successfully",
        cab: existingCab,
      });
    }
    else {
      // CASE: New cab creation (original functionality)
      
   
      // ✅ Validate vehicle type
      const validTypes = Cab.schema.path("vehicleType").enumValues;
      if (!validTypes.includes(vehicleType)) {
        return res.status(400).json({
          success: false,
          message: "Invalid vehicle type",
        });
      }
 
      // ✅ First: try DriverAuth model
      let driver = await DriverModel.findOne({
        fullName: { $regex: `${driverName.trim()}$`, $options: "i" },
        registrationNo: vehicleNo,
      });
 
      // ✅ Fallback: try AdminDriver model
      if (!driver) {
        const adminDriver = await AdminDriver.findOne({
          driverName: { $regex: `${driverName.trim()}$`, $options: "i" },
        });
 
        if (!adminDriver) {
          return res.status(400).json({
            success: false,
            message: "Driver not found: Check if name and vehicle number match records in either AdminDriver or DriverAuth",
          });
        }
 
        driver = { driverName: adminDriver.driverName };
      } else {
        driver = { driverName: driver.fullName };
      }
 
      // ✅ Handle price and default price logic
      let finalPrice = price;
      const existingDefault = await DefaultPrice.findOne({ vehicleType, rateType });
 
      if (!existingDefault) {
        if (price === undefined || price === null) {
          return res.status(400).json({
            success: false,
            message: "Price is required for new vehicleType and rateType combination",
          });
        }
        await DefaultPrice.create({ vehicleType, rateType, price });
      } else {
        if (price === undefined || price === null) {
          finalPrice = existingDefault.price;
        }
      }
 
      // ✅ Create cab
      const cab = await Cab.create({
        vehicleType,
        tagLine,
        vehicleNo,
        driverName: driver.driverName,
        address,
        mobile,
        image,
        priceOptions: [
          {
            rateType,
            price: finalPrice,
          },
        ],
        serviceType: formatServiceType,
      });
 
      return res.status(201).json({
        success: true,
        message: "Cab added successfully",
        cab: {
          _id: cab._id,
          image: cab.image,
          vehicleType: cab.vehicleType,
          tagLine: cab.tagLine,
          vehicleNo: cab.vehicleNo,
          driverName: cab.driverName,
          address: cab.address,
          mobile: cab.mobile,
          priceOptions: cab.priceOptions,
          serviceType: cab.serviceType,
        },
      });
    }
  } catch (error) {
    console.error("Error in addCab:", error);
    return res.status(500).json({
      success: false,
      message: "Error in cab operation",
      error: error.message,
    });
  }
};


//✅ Vehicle Type With Image
const vehicleImages = {
  Auto: "https://res.cloudinary.com/dnp4lqlux/image/upload/v1749624068/istockphoto-1414019690-612x612_ae8spg.jpg",
  Bike: "https://res.cloudinary.com/dnp4lqlux/image/upload/v1749624125/raider-125-right-side-view-20_ei84nh.avif",
  HatchBack: "https://res.cloudinary.com/dnp4lqlux/image/upload/v1749624068/profile1744785602_qf98co.avif",
  Sedan: "https://res.cloudinary.com/dnp4lqlux/image/upload/v1749542283/Cab_Booking/1749542281832-honda_civic_type_r_limited_edition_2020_4k_8k.jpg.jpg",
  SUV: "https://res.cloudinary.com/dnp4lqlux/image/upload/v1749624068/xuv700-exterior-right-front-three-quarter-4_excwo0.avif",
  MPV: "https://res.cloudinary.com/dnp4lqlux/image/upload/v1749624068/BYD-eMax-7-081020241821_hmfp1f.avif",
 
};


const getVehicleTypeWithImage = async (req, res) => {
  try {
    const { vehicleType} = req.query;

    if (!vehicleType) {
      return res.status(400).json({
        success: false,
        message: "VehicleType is required",
      });
    }

    const defaultPrice = await DefaultPrice.find({ vehicleType });

    const imageUrl = vehicleImages[vehicleType] || null;

    return res.status(200).json({
      success: true,
      vehicleType,
      image: imageUrl,
    });
  } catch (error) {
    console.error("Error in getDefaultPrice:", error);
    return res.status(500).json({
      success: false,
      message: "Failed To Fetch Default Price,Image ",
      error: error.message,
    });
  }
};


//✅ Get All Cabs
const getAllCabs = async (req, res) => {
  try {
    let { page = 1, limit = 10, search = "", sortOrder = "" } = req.query;
    page = parseInt(page);
    limit = parseInt(limit);

    // Search filter (match against vehicleType, vehicleNo, tagLine)
    const searchFilter = {
      isDeleted: false,
      $or: [
        { vehicleType: { $regex: search, $options: "i" } },
        { vehicleNo: { $regex: search, $options: "i" } },
        { tagLine: { $regex: search, $options: "i" } },
      ],
    };

    // Total count and paginated fetch
    const [totalCabs, cabs] = await Promise.all([
      Cab.countDocuments(searchFilter),
      Cab.find(searchFilter)
        .populate("driverName", "driverName")
        .select("_id image vehicleType  rateType price driverName")
        .sort(
          sortOrder === "asc"
            ? { price: 1 }
            : sortOrder === "desc"
            ? { price: -1 }
            : {}
        )
        .skip((page - 1) * limit)
        .limit(limit),
    ]);

    // Format response
    const formattedCabs = cabs.map((cab) => ({
      id: cab._id,
      image: cab.image,
      vehicle: cab.vehicleType,
      driverName: cab.driverName,
      rate: `₹${cab.price} Rupees/` + (cab.rateType === "Per KM" ? "KM":"" ),
    }));

    const totalPages = Math.ceil(totalCabs / limit);
    const hasPrevious = page > 1;
    const hasNext = page < totalPages;

    return res.status(200).json({
      success: true,
      message: "All Cabs Fetched Successfully",
      totalCabs,
      totalPages,
      currentPage: page,
      previous: hasPrevious,
      next: hasNext,
      cabs: formattedCabs,
    });
  } catch (error) {
    console.error(error);
    return res.status(500).json({
      success: false,
      message: "Failed To Fetch All Cabs",
      error: error.message,
    });
  }
};

//✅ Get Cab By Id
const getCabById = async (req, res) => {
  try {
    const cab = await Cab.findById(req.params.id).populate(
      "driverName",
      "driverName"
    );
    if (!cab) {
      return res.status(404).json({
        success: false,
        message: "Cab not found",
      });
    }

    //✅ Filter ServiceType
    const filteredServiceType = {};
    for (const [key, value] of Object.entries(cab.serviceType)) {
      if (value === true && key !== "isDeleted") {
        filteredServiceType[key] = true;
      }
    }

    return res.status(200).json({
      success: true,
      message: "Cab fetched successfully",
      cab: {
        _id: cab._id,
        image: cab.image,
        vehicleType: cab.vehicleType,
        tagLine: cab.tagLine,
        vehicleNo: cab.vehicleNo,
        driverName: cab.driverName,
        address: cab.address,
        mobile: cab.mobile,
        price: `₹${cab.price} Rupees/` + (cab.rateType === "Per KM" ? "KM" : ""),
        serviceType: filteredServiceType,
      },
    });

    //Filter ServiceType
  } catch (error) {
    console.log(error);
    return res.status(500).json({
      success: false,
      message: "Failed To Fetch Cab By Id",
      error: error.message,
    });
  }
};

//✅ Update Cab by Id

const updateCabById = async (req, res) => {
  try {
    const { id } = req.params;
    const {
      vehicleType,
      tagLine,
      vehicleNo,
      driverName, // This can now be a driver name (string)
      address,
      mobile,
      price,
      rateType,
      serviceType,
    } = req.body;

    const image = req.file?.path;

    // Validate cab ID
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid Cab ID",
      });
    }

    // Find the cab
    let cab = await Cab.findById(id);
    if (!cab) {
      return res.status(404).json({
        success: false,
        message: "Cab not found",
      });
    }

    const updates = {};
    if (image) updates.image = image;
    if (vehicleType) updates.vehicleType = vehicleType;
    if (tagLine) updates.tagLine = tagLine;
    if (vehicleNo) updates.vehicleNo = vehicleNo;
    if (address) updates.address = address;
    if (mobile) updates.mobile = mobile;
    if (price) updates.price = price;
    if (rateType) updates.rateType = rateType;
    if (serviceType) updates.serviceType = serviceType;

    if (driverName) updates.driverName = driverName;

    // Update and populate driver name for response
    const updatedCab = await Cab.findByIdAndUpdate(
      id,
      { $set: updates },
      { new: true, runValidators: true }
    ).populate("driverName", "driverName");

    return res.status(200).json({
      success: true,
      message: "Cab updated successfully",
      cab: updatedCab,
    });
  } catch (error) {
    console.error("Update Cab Error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to update cab",
      error: error.message,
    });
  }
};

//✅ Delete Cab By id
const deletCabById = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid Cab Id",
      });
    }
    const cab = await Cab.findByIdAndUpdate(id, { isDeleted: true });
    if (!cab) {
      return res.status(404).json({
        success: false,
        message: "Cab not found",
      });
    }
    return res.status(200).json({
      success: true,
      message: "Cab deleted successfully",
    });
  } catch (error) {
    console.log(error);
    return res.status(500).json({
      success: false,
      message: "Failed To Delete Cab By Id",
      error: error.message,
    });
  }
};

//✅DropDown Api For Vehicle Type
const getVehicleTypeOptions = (req, res) => {
  try {
    const options = [
      "Auto",
      "Bike",
      "HatchBack",
      "Sedan",
      "SUV",
      "MPV"
    ];
    return res.status(200).json({ success: true, options });
  } catch (error) {
    console.log(error);
    return res.status(500).json({
      success: false,
      message: "Failed To Get Vehicle Type Options",
      error: error.message,
    });
  }
};

//✅DropDown Api For Rate Type
const getRateTypeOptions = (req, res) => {
  try {
    const options = ["Per KM", "Per Hour"];
    return res.status(200).json({ success: true, options });
  } catch (error) {
    console.log(error);
    return res.status(500).json({
      success: false,
      message: "Failed To Get Rate Type Options",
      error: error.message,
    });
  }
};

module.exports = {
  addCab,
  getVehicleTypeWithImage,
  getAllCabs,
  getCabById,
  updateCabById,
  deletCabById,
  getVehicleTypeOptions,
  getRateTypeOptions,
};
