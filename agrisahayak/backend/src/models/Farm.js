const mongoose = require('mongoose');
const { LANGUAGES, AREA_UNITS, IRRIGATION_TYPES, SOIL_TYPES } = require('../utils/constants');

const farmSchema = new mongoose.Schema(
  {
    ownerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    farmerName: { type: String, required: true, trim: true, maxlength: 100 },
    district: { type: String, required: true, trim: true, maxlength: 80 },
    state: { type: String, required: true, trim: true, maxlength: 80 },
    crops: {
      type: [{ type: String, trim: true, maxlength: 60 }],
      validate: [(v) => v.length > 0, 'At least one crop is required'],
    },
    language: { type: String, enum: LANGUAGES, default: 'English' },
    landArea: { type: Number, min: 0 },
    landAreaUnit: { type: String, enum: AREA_UNITS },
    irrigationType: { type: String, enum: IRRIGATION_TYPES },
    soilType: { type: String, enum: SOIL_TYPES },
    // Set while the farm and its records are being removed.
    deleting: { type: Boolean, default: false, select: false },
  },
  { timestamps: true }
);

farmSchema.set('toJSON', {
  transform: (doc, ret) => {
    delete ret.__v;
    delete ret.deleting;
    return ret;
  },
});

module.exports = mongoose.model('Farm', farmSchema);
