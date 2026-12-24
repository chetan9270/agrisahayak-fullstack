const Farm = require('../models/Farm');
const AppError = require('../utils/AppError');

// Same 404 for "does not exist" and "belongs to someone else".
async function loadOwnedFarm(req, res, next) {
  const farm = await Farm.findOne({ _id: req.params.id, ownerId: req.user._id });
  if (!farm) throw new AppError(404, 'Farm not found');
  req.farm = farm;
  next();
}

module.exports = { loadOwnedFarm };
