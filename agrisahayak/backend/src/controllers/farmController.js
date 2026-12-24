const Farm = require('../models/Farm');
const AppError = require('../utils/AppError');
const farmService = require('../services/farmService');
const { sendSuccess } = require('../utils/response');

exports.create = async (req, res) => {
  const farm = await Farm.create({ ...req.validated, ownerId: req.user._id });
  sendSuccess(res, 201, 'Farm created', { farm });
};

exports.list = async (req, res) => {
  const farms = await Farm.find({ ownerId: req.user._id }).sort({ createdAt: -1 });
  sendSuccess(res, 200, 'Farms', { farms });
};

exports.get = async (req, res) => sendSuccess(res, 200, 'Farm', { farm: req.farm });

exports.update = async (req, res) => {
  const farm = await Farm.findOneAndUpdate(
    { _id: req.params.id, ownerId: req.user._id },
    { $set: req.validated },
    { returnDocument: 'after', runValidators: true }
  );
  if (!farm) throw new AppError(404, 'Farm not found');
  sendSuccess(res, 200, 'Farm updated', { farm });
};

exports.remove = async (req, res) => {
  await farmService.deleteFarm(req.params.id, req.user._id);
  sendSuccess(res, 200, 'Farm and related records deleted');
};
