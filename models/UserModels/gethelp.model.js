const mongoose = require('mongoose');
 
const getHelpSchema = new mongoose.Schema({
    userId: {
        type: String,
        required: true,
    },
    issueType: {
        type: String,
        enum: ["payment", "safety", "ride", "driver"],
        required: true,
    },
    issueDetails: {
        type: String,
        required: true,
    },
    wasHelpful: {
        type: Boolean,
        default: "",
    }
  
}, {timestamps:true});
 
module.exports = mongoose.model('GetHelp', getHelpSchema);