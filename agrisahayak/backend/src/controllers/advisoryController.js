const advisoryService = require('../services/advisoryService');
const { findCrop } = require('../services/farmService');
const { sendSuccess } = require('../utils/response');

exports.create = async (req, res) => {
  const { growthStage, question } = req.validated;
  const crop = findCrop(req.farm, req.validated.crop);
  const language = req.validated.language || req.farm.language;

  const answer = await advisoryService.getAnswer({ farm: req.farm, crop, growthStage, question, language });
  const record = await advisoryService.saveHistory({
    farm: req.farm, ownerId: req.user._id, crop, growthStage, question, answer, language, channel: 'text',
  });

  sendSuccess(res, 200, 'Advisory generated', {
    answer,
    ...advisoryService.describeSources(),
    request: {
      id: record._id,
      farmId: req.farm._id,
      crop,
      growthStage,
      question,
      requestedLanguage: language,
      district: req.farm.district,
      state: req.farm.state,
      createdAt: record.createdAt,
    },
  });
};
