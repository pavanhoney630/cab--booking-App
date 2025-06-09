const { mongoose, Schema } = require("mongoose");

const favoritePlaceSchema = new Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User", // Direct user reference
    required: true
  },
  savedPlace: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "SavePlaces", // Reference to SavePlaces model
    required: true
  },
  addedAt: {
    type: Date,
    default: Date.now
  }
});

module.exports = mongoose.model("FavoritePlace", favoritePlaceSchema);
