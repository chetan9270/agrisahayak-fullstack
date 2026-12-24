const AppError = require('../../utils/AppError');

// Converts axios failures into safe client errors. Upstream bodies are never forwarded.
function toAppError(error, label) {
  if (error instanceof AppError) return error;
  if (error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT') {
    return new AppError(504, `${label} timed out`);
  }
  if (!error.response || [404, 501, 502, 503, 504].includes(error.response.status)) {
    return new AppError(503, `${label} is unavailable`);
  }
  return new AppError(502, `${label} returned an error`);
}

const notConfigured = (label) => new AppError(503, `${label} is not configured on this server`);
const badResponse = (label) => new AppError(502, `${label} returned an invalid response`);

module.exports = { toAppError, notConfigured, badResponse };
