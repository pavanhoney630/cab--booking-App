const Cab = require("../../models/AdminModels/cab.model");
const AdminDriver = require("../../models/AdminModels/driver.model");
const DriverModel = require("../../models/DriverModels/driverauth.model");

const mongoose = require("mongoose");

//✅ Format service type
const formatServiceType = (input) => {
  return {
    oneWay: !!input?.oneWay,
    rental: !!input?.rental,
    outStation: !!input?.outStation,
  };
};

// ✅ Add Cab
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

    if (
      !vehicleType ||
      !tagLine ||
      !vehicleNo ||
      !driverName ||
      !address ||
      !mobile ||
      !price ||
      !rateType ||
      !serviceType
    ) {
      return res.status(400).json({
        success: false,
        message: "All fields including price and rateType are required",
      });
    }

    vehicleNo = vehicleNo.toUpperCase();

    const existingCab = await Cab.findOne({ vehicleNo });

    if (existingCab) {
      if (existingCab.priceOptions.length > 0) {
        return res.status(400).json({
          success: false,
          message: `This cab already has a price set. To add more, please update the cab instead.`,
        });
      }

      existingCab.priceOptions.push({ rateType, price });
      await existingCab.save();

      return res.status(200).json({
        success: true,
        message: "New price option added to existing cab successfully",
        cab: existingCab,
      });
    }

    const validTypes = Cab.schema.path("vehicleType").enumValues;
    if (!validTypes.includes(vehicleType)) {
      return res.status(400).json({
        success: false,
        message: "Invalid vehicle type",
      });
    }

    let driver = await DriverModel.findOne({
      fullName: { $regex: new RegExp(`^${driverName.trim()}$`, "i") },
      registrationNo: vehicleNo,
      mobileNo: parseInt(mobile),
      driverAddress:address
    });

    if (!driver) {
      const selfRegisteredDriver = await DriverModel.findOne({
        registrationNo: vehicleNo,
      });

      if (selfRegisteredDriver) {
        const adminDriver = await AdminDriver.findOne({
          driverName: { $regex: new RegExp(`^${driverName.trim()}$`, "i") },
          mobileNo: parseInt(mobile),
        });

        if (adminDriver) {

          return res.status(400).json({
            success: false,
            message: `Vehicle number is already registered by driver: ${selfRegisteredDriver.fullName}`,
          });
        }
      }

      const adminDriver = await AdminDriver.findOne({
        driverName: { $regex: new RegExp(`^${driverName.trim()}$`, "i") },
        mobileNo: parseInt(mobile),
        address:address
      });

      if (!adminDriver) {
        return res.status(400).json({
          success: false,
          message: "Driver not found with matching name and mobile number and address",
        });
      }

      driver = { driverName: adminDriver.driverName };
    } else {
      driver = { driverName: driver.fullName };
    }

    const cab = await Cab.create({
      vehicleType,
      tagLine,
      vehicleNo,
      driverName: driver.driverName,
      address,
      mobile,
      image: req.file?.path || vehicleImages[vehicleType] || "",
      priceOptions: [{ rateType, price }],
      serviceType: formatServiceType(serviceType),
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
        { driverName: { $regex: search, $options: "i" } },
      ],
    };

    // Total count and paginated fetch
    const [totalCabs, cabs] = await Promise.all([
      Cab.countDocuments(searchFilter),
      Cab.find(searchFilter)
        .populate("driverName", "driverName")
        .select("_id image vehicleType  priceOptions driverName")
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
      rate: cab.priceOptions && cab.priceOptions.length > 0 
    ? cab.priceOptions.map((option) => ({
        rateType: option.rateType,
        price: `₹${option.price} Rupees/${option.rateType === "Per KM" ? "KM" : "Hour"}`
      }))
    : [{ price: "Price not set" }],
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
        prices: cab.priceOptions && cab.priceOptions.length > 0
        ? cab.priceOptions.map((option) => ({
            rateType: option.rateType,
            price: `₹${option.price} Rupees/${option.rateType === "Per KM" ? "KM" : "Hour"}`,
          }))
        : [{ price: "Price not set" }],
      
        serviceType: filteredServiceType,
      },
      createdAt: cab.createdAt,
    updatedAt: cab.updatedAt,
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
      driverName,
      address,
      mobile,
      priceOptions,
      serviceType,
    } = req.body;

    const image = req.file?.path;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid Cab ID",
      });
    }

    const cab = await Cab.findById(id);
    if (!cab) {
      return res.status(404).json({
        success: false,
        message: "Cab not found",
      });
    }

    const updates = {};

    if (image) {
      updates.image = image;
    } else if (vehicleType && vehicleImages[vehicleType]) {
      updates.image = vehicleImages[vehicleType];
    }

    if (vehicleType) updates.vehicleType = vehicleType;
    if (tagLine) updates.tagLine = tagLine;
    if (vehicleNo) updates.vehicleNo = vehicleNo.toUpperCase().trim();
    if (driverName) updates.driverName = driverName.trim();
    if (address) updates.address = address.trim();
    if (mobile) updates.mobile = mobile;

    // 🔁 Merge priceOptions
    if (Array.isArray(priceOptions) && priceOptions.length > 0) {
      const existingOptions = [...(cab.priceOptions || [])];

      for (const incoming of priceOptions) {
        const index = existingOptions.findIndex(
          (opt) => opt.rateType === incoming.rateType
        );
        if (index !== -1) {
          // Update existing
          existingOptions[index].price = incoming.price;
        } else {
          // Add new
          existingOptions.push(incoming);
        }
      }

      updates.priceOptions = existingOptions;
    }

    if (serviceType) updates.serviceType = serviceType;

    const updatedCab = await Cab.findByIdAndUpdate(
      id,
      { $set: updates },
      { new: true, runValidators: true }
    );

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
