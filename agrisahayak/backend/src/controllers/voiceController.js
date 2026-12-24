const AppError = require('../utils/AppError');
const config = require('../config/env');
const speech = require('../services/ai/speechAdapter');
const advisoryService = require('../services/advisoryService');
const { inspectAudio } = require('../services/fileInspector');
const { findCrop } = require('../services/farmService');
const { removeUpload } = require('../middleware/upload');
const { LANGUAGE_CODES } = require('../utils/constants');
const { sendSuccess } = require('../utils/response');

exports.ensureAvailable = (req, res, next) => {
  speech.assertConfigured();
  next();
};

exports.create = async (req, res) => {
  try {
    if (!req.file) throw new AppError(400, 'Validation failed', [{ field: 'audio', message: 'audio file is required' }]);
    const { growthStage, includeAudio = true } = req.validated;
    const crop = findCrop(req.farm, req.validated.crop);
    const language = req.validated.language || req.farm.language;
    const code = LANGUAGE_CODES[language];
    if (!config.speechLanguages.includes(code)) {
      throw new AppError(422, `${language} is not supported by the configured speech provider`);
    }

    const type = await inspectAudio(req.file.path);
    const transcript = await speech.transcribe({ filePath: req.file.path, language: code, ...type });
    const answer = await advisoryService.getAnswer({
      farm: req.farm, crop, growthStage, question: transcript, language,
    });

    let audio = null;
    let audioStatus = 'not_requested';
    if (includeAudio) {
      if (speech.isTtsConfigured()) {
        audio = await speech.synthesize({ text: answer, language: code });
        audioStatus = 'generated';
      } else audioStatus = 'not_configured';
    }

    const record = await advisoryService.saveHistory({
      farm: req.farm, ownerId: req.user._id, crop, growthStage,
      question: transcript, answer, language, channel: 'voice',
    });

    await removeUpload(req);
    sendSuccess(res, 200, 'Voice advisory generated', {
      transcript,
      answer,
      audio,
      audioStatus,
      ...advisoryService.describeSources(),
      request: { id: record._id, farmId: req.farm._id, crop, growthStage, requestedLanguage: language },
    });
  } finally {
    await removeUpload(req);
  }
};
