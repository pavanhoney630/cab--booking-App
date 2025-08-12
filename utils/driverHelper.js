const DriverAuth = require("../models/DriverModels/driverAuth.model");
const Cab = require("../models/AdminModels/cab.model");
const Driver = require("../models/AdminModels/driver.model");
 
// Get driver model type Helper Function
const getDriverModelType = async (driverId) => {
  try {
    const driverAuth = await DriverAuth.findById(driverId);
    console.log("driverAuth", driverAuth)
    if (driverAuth) return { model: "DriverAuth", doc: driverAuth };
 
    const driver = await Driver.findById(driverId);
    console.log("driver", driver)
    if (driver) return { model: "Driver", doc: driver };
 
    return null;
  } catch (error) {
    console.error("Error in getDriverModelType:", error);
    throw error;
  }
};

// Get driver details Helper Function
const getDriverDetails = async (driverId, driverModel) => {
  let driver;
  let name = "Unknown";
  let vehicleImage = null;
 
  if (driverModel === "Driver") {
    driver = await Driver.findById(driverId).lean();
    name = driver?.driverName || "Unknown";
  } else if (driverModel === "DriverAuth") {
    driver = await DriverAuth.findById(driverId).lean();
    name = driver?.fullName || "Unknown";
    vehicleImage = driver?.vehicleImage || null;
  }
 
  if (!driver) return { name, vehicleImage };
 
  // Try to find cab image by matching name from Driver model (not DriverAuth)
  if (driverModel === "Driver") {
    const cab = await Cab.findOne({ driverName: driver._id }).lean();
    vehicleImage = cab?.image || null;
  }
 
  return {
    name,
    vehicleImage,
  };
};

// Format date
function formatDate(date) {
  const d = new Date(date);
  let month = '' + (d.getMonth() + 1);
  let day = '' + d.getDate();
  const year = d.getFullYear();

  if (month.length < 2) month = '0' + month;
  if (day.length < 2) day = '0' + day;

  return [year, month, day].join('-');
}

// Date format function
function dateFormatFunc(date) {
  const d = new Date(date);
  let month = '' + (d.getMonth() + 1);
  let day = '' + d.getDate();
  const year = d.getFullYear();

  if (month.length < 2) month = '0' + month;
  if (day.length < 2) day = '0' + day;

  return [day, month, year].join('/');
}



// Export all functions in a single module.exports
module.exports = {
  getDriverModelType,
  getDriverDetails,
  formatDate,
  dateFormatFunc
};