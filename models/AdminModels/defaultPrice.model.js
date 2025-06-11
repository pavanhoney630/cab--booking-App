const mongoose = require("mongoose");

const defaultPriceSchema = new mongoose.Schema({
  vehicleType: {
    type: String,
    required: true,
    enum: ["Auto", "Bike", "HatchBack", "Sedan", "SUV", "MPV", "Taxi"],
  },
  rateType: {
    type: String,
    required: true,
    enum: ["Per KM", "Per Hour"],
  },
  price: {
    type: Number,
    required: true,
  },
});


module.exports = mongoose.model("DefaultPrice", defaultPriceSchema);