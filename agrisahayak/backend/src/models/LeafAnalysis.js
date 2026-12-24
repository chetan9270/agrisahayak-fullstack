const mongoose = require('mongoose');

const schema = new mongoose.Schema(
  {
    farmId: { type: mongoose.Schema.Types.ObjectId, ref: 'Farm', required: true, index: true },
    ownerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    crop: { type: String, required: true },
    predictions: [{ _id: false, disease: String, score: Number }],
    lowConfidence: { type: Boolean, required: true },
    unsupportedCrop: { type: Boolean, required: true },
    modelVersion: { type: String },
    disclaimer: { type: String, required: true },
  },
  { timestamps: true }
);

module.exports = mongoose.model('LeafAnalysis', schema);
