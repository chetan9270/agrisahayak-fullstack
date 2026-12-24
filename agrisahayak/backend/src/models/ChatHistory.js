const mongoose = require('mongoose');
const { LANGUAGES } = require('../utils/constants');

const schema = new mongoose.Schema(
  {
    farmId: { type: mongoose.Schema.Types.ObjectId, ref: 'Farm', required: true, index: true },
    ownerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    channel: { type: String, enum: ['text', 'voice'], default: 'text' },
    crop: { type: String, required: true },
    growthStage: { type: String, required: true },
    language: { type: String, enum: LANGUAGES, required: true },
    question: { type: String, required: true },
    answer: { type: String, required: true },
  },
  { timestamps: true }
);

module.exports = mongoose.model('ChatHistory', schema);
