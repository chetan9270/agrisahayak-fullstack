const Scheme = require('../models/Scheme');
const AppError = require('../utils/AppError');
const { evaluateScheme, applicationWindow } = require('../services/eligibilityService');
const { sendSuccess } = require('../utils/response');

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const withWindow = (scheme) => ({ ...scheme.toObject(), applicationWindow: applicationWindow(scheme) });

function assertDateOrder({ applicationStartDate: start, applicationEndDate: end }) {
  if (start && end && new Date(end) < new Date(start)) {
    throw new AppError(400, 'Validation failed', [
      { field: 'applicationEndDate', message: 'Must not be before applicationStartDate' },
    ]);
  }
}

exports.list = async (req, res) => {
  const schemes = await Scheme.find({ isActive: true }).sort({ name: 1 });
  sendSuccess(res, 200, 'Active schemes', { schemes: schemes.map(withWindow) });
};

exports.get = async (req, res) => {
  const filter = { _id: req.params.id };
  if (req.user.role !== 'admin') filter.isActive = true;
  const scheme = await Scheme.findOne(filter);
  if (!scheme) throw new AppError(404, 'Scheme not found');
  sendSuccess(res, 200, 'Scheme', { scheme: withWindow(scheme) });
};

// Without schemeId: every active scheme that is national or in the farm's state.
exports.check = async (req, res) => {
  const filter = { isActive: true };
  const { schemeId } = req.validated;
  if (schemeId) filter._id = schemeId;
  else {
    filter.$or = [
      { 'region.scope': 'national' },
      { 'region.state': new RegExp(`^${escapeRegex(req.farm.state.trim())}$`, 'i') },
    ];
  }
  const schemes = await Scheme.find(filter).sort({ name: 1 });
  if (schemeId && !schemes.length) throw new AppError(404, 'Scheme not found');

  sendSuccess(res, 200, 'Preliminary eligibility results', {
    farmId: req.farm._id,
    results: schemes.map((scheme) => evaluateScheme(req.farm, scheme)),
  });
};

exports.create = async (req, res) => {
  assertDateOrder(req.validated);
  const scheme = await Scheme.create(req.validated);
  sendSuccess(res, 201, 'Scheme created', { scheme });
};

exports.update = async (req, res) => {
  const scheme = await Scheme.findById(req.params.id);
  if (!scheme) throw new AppError(404, 'Scheme not found');
  // req.body is safe to read for explicit nulls: unknown fields were already rejected.
  scheme.set(req.validated);
  for (const field of ['applicationStartDate', 'applicationEndDate']) {
    if (req.body[field] === null) scheme.set(field, undefined);
  }
  assertDateOrder(scheme);
  await scheme.save();
  sendSuccess(res, 200, 'Scheme updated', { scheme });
};

exports.deactivate = async (req, res) => {
  const scheme = await Scheme.findByIdAndUpdate(
    req.params.id, { isActive: false }, { returnDocument: 'after' }
  );
  if (!scheme) throw new AppError(404, 'Scheme not found');
  sendSuccess(res, 200, 'Scheme deactivated', { scheme });
};
