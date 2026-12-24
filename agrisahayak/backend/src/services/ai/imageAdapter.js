/*
 * Optional. POST IMAGE_ANALYSIS_URL (multipart/form-data): image=<file>, crop=<string>
 * 200: { "supported": boolean,
 *        "predictions": [{ "disease": string, "score": number 0..1 }],
 *        "modelVersion"?: string }
 */
const fs = require('fs');
const axios = require('axios');
const FormData = require('form-data');
const config = require('../../config/env');
const { toAppError, notConfigured, badResponse } = require('./httpError');

const LABEL = 'Image analysis service';

function assertConfigured() {
  if (!config.imageAnalysisUrl) throw notConfigured(LABEL);
}

function isValid(data) {
  return typeof data?.supported === 'boolean'
    && Array.isArray(data.predictions)
    && data.predictions.every((p) => typeof p?.disease === 'string'
      && typeof p.score === 'number' && p.score >= 0 && p.score <= 1)
    && (data.modelVersion === undefined || typeof data.modelVersion === 'string');
}

async function analyze({ filePath, mimeType, extension, crop }) {
  assertConfigured();
  const stream = fs.createReadStream(filePath);
  try {
    const form = new FormData();
    form.append('image', stream, { filename: `leaf.${extension}`, contentType: mimeType });
    form.append('crop', crop);
    const { data } = await axios.post(config.imageAnalysisUrl, form, {
      headers: form.getHeaders(),
      timeout: config.aiTimeoutMs,
      maxContentLength: 1024 * 1024,
    });
    if (!isValid(data)) throw badResponse(LABEL);
    return data;
  } catch (error) {
    throw toAppError(error, LABEL);
  } finally {
    stream.destroy();
  }
}

module.exports = { assertConfigured, analyze };
