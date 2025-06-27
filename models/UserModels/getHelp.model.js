const mongoose = require("mongoose");
 
const getHelpSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  category: { type: String, required: true },
  subCategory: { type: String },
  description: { type: String }, // For custom issues or additional details
  submittedAt: { type: Date, default: Date.now },
  feedback: { type: String, enum: ["Yes", "No"] } // To capture user feedback
});
 
module.exports = mongoose.model("GetHelp", getHelpSchema);