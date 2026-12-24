/*
 * Optional speech providers. Auth: "Authorization: Bearer SPEECH_API_KEY" when set.
 *
 * STT: POST STT_URL (multipart/form-data): audio=<file>, language=en|hi|mr
 *      200: { "transcript": string }
 * TTS: POST TTS_URL (application/json): { "text": string, "language": "en"|"hi"|"mr" }
 *      200: { "audioBase64": string, "contentType": "audio/..." }
 */
const fs = require('fs');
const axios = require('axios');
const FormData = require('form-data');
const config = require('../../config/env');
const { toAppError, notConfigured, badResponse } = require('./httpError');

const STT = 'Speech-to-text service';
const TTS = 'Text-to-speech service';
const MAX_AUDIO_RESPONSE = 15 * 1024 * 1024;

const auth = () => (config.speechApiKey ? { Authorization: `Bearer ${config.speechApiKey}` } : {});

function assertConfigured() {
  if (!config.sttUrl) throw notConfigured(STT);
}

const isTtsConfigured = () => Boolean(config.ttsUrl);

async function transcribe({ filePath, mimeType, extension, language }) {
  assertConfigured();
  const stream = fs.createReadStream(filePath);
  try {
    const form = new FormData();
    form.append('audio', stream, { filename: `question.${extension}`, contentType: mimeType });
    form.append('language', language);
    const { data } = await axios.post(config.sttUrl, form, {
      headers: { ...form.getHeaders(), ...auth() },
      timeout: config.aiTimeoutMs,
      maxContentLength: 1024 * 1024,
    });
    if (typeof data?.transcript !== 'string' || !data.transcript.trim()) throw badResponse(STT);
    return data.transcript.trim().slice(0, 1000);
  } catch (error) {
    throw toAppError(error, STT);
  } finally {
    stream.destroy();
  }
}

async function synthesize({ text, language }) {
  if (!isTtsConfigured()) throw notConfigured(TTS);
  try {
    const { data } = await axios.post(config.ttsUrl, { text, language }, {
      headers: auth(),
      timeout: config.aiTimeoutMs,
      maxContentLength: MAX_AUDIO_RESPONSE,
    });
    if (typeof data?.audioBase64 !== 'string' || !data.audioBase64
      || !/^audio\//.test(data.contentType || '')) throw badResponse(TTS);
    return { audioBase64: data.audioBase64, contentType: data.contentType };
  } catch (error) {
    throw toAppError(error, TTS);
  }
}

module.exports = { assertConfigured, isTtsConfigured, transcribe, synthesize };
