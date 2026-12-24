const Farm = require('../models/Farm');
const ChatHistory = require('../models/ChatHistory');
const LeafAnalysis = require('../models/LeafAnalysis');
const AppError = require('../utils/AppError');

// Every collection holding farm records must be listed here.
const RELATED_MODELS = [ChatHistory, LeafAnalysis];

/*
 * Single MongoDB server: no transactions, so deletion is ordered and retryable.
 * 1. The farm is marked "deleting", which blocks new records.
 * 2. Related records are removed, and the farm is removed last.
 * If a step fails the farm remains, and calling DELETE again finishes the job.
 */
const active = (farmId, ownerId) => ({ _id: farmId, ownerId, deleting: { $ne: true } });

async function createFarmRecord(Model, farmId, ownerId, data) {
  if (!(await Farm.exists(active(farmId, ownerId)))) throw new AppError(404, 'Farm not found');
  const record = await Model.create({ ...data, farmId, ownerId });
  // Re-check: a deletion may have started while the record was being inserted.
  if (!(await Farm.exists(active(farmId, ownerId)))) {
    await Model.deleteOne({ _id: record._id });
    throw new AppError(404, 'Farm not found');
  }
  return record;
}

async function deleteFarm(farmId, ownerId) {
  const farm = await Farm.findOneAndUpdate({ _id: farmId, ownerId }, { deleting: true });
  if (!farm) throw new AppError(404, 'Farm not found');
  for (const Model of RELATED_MODELS) await Model.deleteMany({ farmId });
  await Farm.deleteOne({ _id: farmId, ownerId });
}

function findCrop(farm, crop) {
  const wanted = crop.trim().toLowerCase();
  const match = farm.crops.find((item) => item.toLowerCase() === wanted);
  if (!match) {
    throw new AppError(422, 'This crop is not registered on the farm', [
      { field: 'crop', message: 'Add the crop to the farm first' },
    ]);
  }
  return match;
}

module.exports = { createFarmRecord, deleteFarm, findCrop };
