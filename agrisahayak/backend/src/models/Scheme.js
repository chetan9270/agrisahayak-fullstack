const mongoose = require('mongoose');
const { REGION_SCOPES, RULE_FIELDS, RULE_OPERATORS } = require('../utils/constants');

const ruleSchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    field: { type: String, enum: RULE_FIELDS, required: true },
    operator: { type: String, enum: RULE_OPERATORS, required: true },
    value: { type: mongoose.Schema.Types.Mixed, required: true },
    description: { type: String, required: true },
  },
  { _id: false }
);

const schema = new mongoose.Schema(
  {
    name: { type: String, required: true, unique: true, trim: true },
    description: { type: String, required: true },
    region: {
      scope: { type: String, enum: REGION_SCOPES, required: true },
      state: { type: String, trim: true },
      districts: [{ type: String, trim: true }],
    },
    officialSourceUrl: { type: String, required: true },
    applicationStartDate: { type: Date },
    applicationEndDate: { type: Date },
    isActive: { type: Boolean, default: true, index: true },
    lastVerifiedDate: { type: Date, required: true },
    eligibilityRules: {
      type: [ruleSchema],
      validate: [(v) => v.length > 0, 'At least one eligibility rule is required'],
    },
    isFictional: { type: Boolean, default: false },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Scheme', schema);
