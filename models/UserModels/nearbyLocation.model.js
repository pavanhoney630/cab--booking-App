const mongoose = require("mongoose");

const locationSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
  },
  image: {
    type: String, // URL
    required: true,
  },
  distanceInKm: {
    type: Number,
    required: true,
  },
  estimatedTimeInMin: {
    type: Number,
    required: true,
  },
  coordinates: {
    lat: Number,
    lng: Number,
  }
});

const Location = mongoose.model("Location", locationSchema);
module.exports = Location;
