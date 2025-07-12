const DriverAuth = require("../models/DriverModels/driverAuth.model");
const Cab = require("../models/AdminModels/cab.model");
const Driver = require("../models/AdminModels/driver.model");
 
// ✅ Get driver model type Helper Function
const getDriverModelType = async (driverId) => {
  try {
    const driverAuth = await DriverAuth.findById(driverId);
    if (driverAuth) return { model: "DriverAuth", doc: driverAuth };
 
    const driver = await Driver.findById(driverId);
    if (driver) return { model: "Driver", doc: driver };
 
    return null;
  } catch (error) {
    console.error("Error in getDriverModelType:", error);
    throw error;
  }
};

// ✅ Get driver details Helper Function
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
    vehicleImage = driver?.vehicleImage || null; // Use this directly if available
  }
 
  if (!driver) return { name, vehicleImage };
 
  // ✅ Try to find cab image by matching name from Driver model (not DriverAuth)
  if (driverModel === "Driver") {
    const cab = await Cab.findOne({ driverName: name }).lean();
    vehicleImage = cab?.image || null;
  }
 
  return {
    name,
    vehicleImage,
  };
}
 
module.exports = {
  getDriverModelType,
  getDriverDetails
};
 
 
 
 
// utils/dateFormat.js
 
function formatDate(date) {
  const d = new Date(date);
  const months = [
    "Jan",
    "Feb",
    "Mar",
    "Apr",
    "May",
    "Jun",
    "Jul",
    "Aug",
    "Sep",
    "Oct",
    "Nov",
    "Dec",
  ];
  const day = d.getDate();
  const month = months[d.getMonth()];
  const hours = d.getHours() % 12 || 12;
  const minutes = d.getMinutes().toString().padStart(2, "0");
  const ampm = d.getHours() >= 12 ? "PM" : "AM";
 
  return `${day} ${month} .${hours}:${minutes}${ampm}`;
}
 
 
function datFormatFunc(date) {
  if (!date) return '';
  
  const options = { 
    year: 'numeric',
    month: 'long', 
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true
  };
  
  return new Date(date).toLocaleDateString('en-US', options)
    .replace(/(\d+), (\d+)/, '$1 $2') // Remove comma after day
    .replace(/\s([AP]M)$/, '$1'); // Remove space before AM/PM
}
 
 
module.exports = { formatDate,datFormatFunc }