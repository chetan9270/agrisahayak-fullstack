const LeafAnalysis = require('../models/LeafAnalysis');
const AppError = require('../utils/AppError');
const config = require('../config/env');
const imageAdapter = require('../services/ai/imageAdapter');
const { inspectImage } = require('../services/fileInspector');
const { createFarmRecord, findCrop } = require('../services/farmService');
const { removeUpload } = require('../middleware/upload');
const { sendSuccess } = require('../utils/response');

const DISCLAIMER = 'These are possible conditions with model scores, not a confirmed diagnosis. '
  + 'Consult a local agriculture expert before treating the crop.';

// Runs before multer so nothing is written when the feature is unavailable.
exports.ensureAvailable = (req, res, next) => {
  imageAdapter.assertConfigured();
  next();
};

exports.create = async (req, res) => {
  try {
    if (!req.file) throw new AppError(400, 'Validation failed', [{ field: 'image', message: 'image file is required' }]);
    const crop = findCrop(req.farm, req.validated.crop);
    const type = await inspectImage(req.file.path);
    const result = await imageAdapter.analyze({ filePath: req.file.path, crop, ...type });

    const unsupportedCrop = !result.supported;
    const predictions = unsupportedCrop
      ? []
      : result.predictions
        .map(({ disease, score }) => ({ disease, score }))
        .sort((a, b) => b.score - a.score);
    const lowConfidence = !predictions.length || predictions[0].score < config.leafConfidenceThreshold;

    const analysis = await createFarmRecord(LeafAnalysis, req.farm._id, req.user._id, {
      crop, predictions, unsupportedCrop, lowConfidence,
      modelVersion: result.modelVersion, disclaimer: DISCLAIMER,
    });

    let message = 'Leaf analysis completed';
    if (unsupportedCrop) message = 'The model does not support this crop';
    else if (lowConfidence) message = 'Low-confidence result: retake a clear photo or consult an expert';
    await removeUpload(req);
    sendSuccess(res, 201, message, { analysis });
  } finally {
    await removeUpload(req);
  }
};

exports.list = async (req, res) => {
  const analyses = await LeafAnalysis.find({ farmId: req.farm._id, ownerId: req.user._id })
    .sort({ createdAt: -1 }).limit(100);
  sendSuccess(res, 200, 'Leaf analyses', { analyses });
};

exports.get = async (req, res) => {
  const analysis = await LeafAnalysis.findOne({
    _id: req.params.analysisId, farmId: req.farm._id, ownerId: req.user._id,
  });
  if (!analysis) throw new AppError(404, 'Analysis not found');
  sendSuccess(res, 200, 'Leaf analysis', { analysis });
};
