const ChatHistory = require('../models/ChatHistory');
const chatAdapter = require('./ai/chatAdapter');
const { createFarmRecord } = require('./farmService');

// Only farm context needed for advice is sent. No names, phone numbers or IDs.
function buildQuestion({ farm, crop, growthStage, question, language }) {
  const context = [
    `Location: ${farm.district}, ${farm.state}.`,
    `Crop: ${crop}. Growth stage: ${growthStage}.`,
    farm.irrigationType && `Irrigation: ${farm.irrigationType}.`,
    farm.soilType && `Soil: ${farm.soilType}.`,
  ].filter(Boolean).join(' ');
  return `${context}\nQuestion: ${question}\nPlease answer in ${language}.`;
}

async function getAnswer(params) {
  return chatAdapter.ask(buildQuestion(params));
}

function saveHistory({ farm, ownerId, crop, growthStage, question, answer, language, channel }) {
  return createFarmRecord(ChatHistory, farm._id, ownerId, {
    crop, growthStage, question, answer, language, channel,
  });
}

// The /chat contract returns no sources, so none are ever claimed.
const describeSources = () => ({
  sourceBacked: false,
  sources: [],
  notice: 'AI-generated guidance without cited sources. Confirm important decisions with a local agriculture expert.',
});

module.exports = { buildQuestion, getAnswer, saveHistory, describeSources };
