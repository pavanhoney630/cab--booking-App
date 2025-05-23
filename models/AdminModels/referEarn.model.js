const mongoose = require('mongoose');
 
const referEarnSchema = new mongoose.Schema({
  couponCode: { type: String,unique:true, required: true },
  discount: { type: String, required: true },
  policy: { type: String, required: true },
  image: { type: String, default: '' },
});
 
module.exports = mongoose.model('ReferEarn', referEarnSchema);
 
 