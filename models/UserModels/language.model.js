const mongoose = require('mongoose');

const LanguagePreferenceSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User', // or 'Driver' if it's for drivers
    required: true,
    unique: true
  },
  language: {
    type: String,
    enum: ['English', 'Hindi', 'Marathi', 'Gujrati', 'Bengali', 'Punjabi', 'Tamil', 'Telugu', 'Urdu'],
    required: true
  }
}, {
  timestamps: true
});

module.exports = mongoose.model('LanguagePreference', LanguagePreferenceSchema);
