const Cab = require("../../models/AdminModels/cab.model");
const Driver = require("../../models/AdminModels/driver.model");
const mongoose = require("mongoose");

//✅ Format service type
const formatServiceType = (input = {}) => {
  const result = {};
  if (input.oneWay === "true" || input.oneWay === true) result.oneWay = true;
  if (input.rental === "true" || input.rental === true) result.rental = true;
  if (input.outStation === "true" || input.outStation === true)
    result.outStation = true;
  return result;
};

//✅ Add Cab
const addCab = async (req, res) => {
  try {
    const {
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

    // ✅ Validate required fields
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
        message: "All fields are required",
      });
    }

    // ✅ Validate image
    const image = req.file?.path;
    if (!image) {
      return res.status(400).json({
        success: false,
        message: "Image is required",
      });
    }

    // ✅ Validate vehicle type
    const validTypes = Cab.schema.path("vehicleType").enumValues;
    if (!validTypes.includes(vehicleType)) {
      return res.status(400).json({
        success: false,
        message: "Invalid vehicle type",
      });
    }

    // ✅ Check if vehicle number already exists
    const existingCab = await Cab.findOne({
      vehicleNo: vehicleNo.toUpperCase(),
    });
    if (existingCab) {
      return res.status(400).json({
        success: false,
        message: "Vehicle number already exists",
      });
    }

    // ✅ Check if driver exists by name
    const driver = await Driver.findOne({
      driverName: driverName, 
    })

    if (!driver) {
      return res.status(400).json({
        success: false,
        message: "Driver not found by this name",
      });
    }

    // ✅ Format the serviceType dynamically
    const formattedServiceType = formatServiceType(serviceType);

    // ✅ Create the cab
    let cab = await Cab.create({
      vehicleType,
      tagLine,
      vehicleNo: vehicleNo.toUpperCase(),
      driverName: driver._id,
      address,
      mobile,
      price,
      rateType,
      serviceType: formattedServiceType,
      image,
    });

    cab = await Cab.findById(cab._id).populate("driverName", "driverName");

    const cabObj = cab.toObject();
    const filterServiceType = {};
    for (const key in cabObj.serviceType) {
      if (cabObj.serviceType[key]) {
        filterServiceType[key] = true;
      }
    }
    cab.serviceType = filterServiceType;
    return res.status(201).json({
      success: true,
      message: "Cab added successfully",
      cab:{
        _id:cab._id,
        image:cab.image,
        vehicleType:cab.vehicleType,
        tagLine:cab.tagLine,
        vehicleNo:cab.vehicleNo,
        driverName:{
          _id:cab.driverName,
          name:driver.driverName
        },
        address:cab.address,
        mobile:cab.mobile,
        price:cab.price,
        rateType:cab.rateType,
        serviceType:cab.serviceType,
      },
    });
  } catch (error) {
    console.log(error);
    return res.status(500).json({
      success: false,
      message: "Error adding cab",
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
      rate: `₹${cab.price}/` + (cab.rateType === "Per KM" ? "Km" : "Hour"),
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
        driverName: cab.driverName.driverName,
        address: cab.address,
        mobile: cab.mobile,
        price: `₹${cab.price}/` + (cab.rateType === "Per KM" ? "Km" : "Hour"),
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

    // 👇 Convert driverName (string) to driver's _id
    if (driverName) {
      const driver = await Driver.findOne({ driverName: driverName.trim() });
      if (!driver) {
        return res.status(404).json({
          success: false,
          message: "Driver not found by this name",
        });
      }
      updates.driverName = driver._id;
    }

    // Update and populate driver name for response
    const updatedCab = await Cab.findByIdAndUpdate(
      id,
      { $set: updates },
      { new: true, runValidators: true }
    ).populate('driverName', 'driverName');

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
      "Hatchback",
      "Sedan",
      "SUV",
      "MPV",
      "Taxi",
      "Luxury",
      "Electric",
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
  getAllCabs,
  getCabById,
  updateCabById,
  deletCabById,
  getVehicleTypeOptions,
  getRateTypeOptions,
};
