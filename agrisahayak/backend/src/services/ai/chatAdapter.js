// Existing RAG service. Contract: POST /chat {question} -> {answer}
const axios = require('axios');
const config = require('../../config/env');
const { toAppError, badResponse } = require('./httpError');

const LABEL = 'AI advisory service';

async function ask(question) {
  try {
    const { data } = await axios.post(
      `${config.aiServiceUrl}/chat`,
      { question },
      { timeout: config.aiTimeoutMs, maxContentLength: 1024 * 1024 }
    );
    if (typeof data?.answer !== 'string' || !data.answer.trim()) throw badResponse(LABEL);
    return data.answer.trim();
  } catch (error) {
    throw toAppError(error, LABEL);
  }
}

// Reachability only: the existing service is not known to expose a health route.
async function isReachable() {
  try {
    await axios.get(`${config.aiServiceUrl}${config.aiHealthPath}`, {
      timeout: 3000,
      validateStatus: (status) => status < 500,
    });
    return true;
  } catch {
    return false;
  }
}

module.exports = { ask, isReachable };
