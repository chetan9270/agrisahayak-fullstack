const multer = require('multer');
const AppError = require('../utils/AppError');
const logger = require('../utils/logger');
const config = require('../config/env');
const { removeUpload } = require('./upload');

function notFound(req, res) {
  res.status(404).json({ success: false, message: 'Route not found', errors: [] });
}

function normalize(error) {
  if (error instanceof AppError) return error;
  if (error instanceof multer.MulterError) {
    const status = error.code === 'LIMIT_FILE_SIZE' ? 413 : 400;
    return new AppError(status, status === 413 ? 'File is too large' : 'Invalid upload', [
      { field: error.field || 'file', message: error.message },
    ]);
  }
  if (error.type === 'entity.too.large') return new AppError(413, 'Request body is too large');
  if (error.type === 'entity.parse.failed') return new AppError(400, 'Malformed JSON body');
  if (error instanceof URIError) return new AppError(400, 'Malformed URL');
  if (error.name === 'ValidationError') {
    return new AppError(400, 'Validation failed', Object.values(error.errors).map((e) => ({
      field: e.path, message: e.message,
    })));
  }
  if (error.name === 'CastError') return new AppError(400, 'Invalid identifier or value');
  if (error.code === 11000) return new AppError(409, 'A record with these details already exists');
  if (/Unexpected end of form|Malformed part header|Multipart/i.test(error.message || '')) {
    return new AppError(400, 'Malformed multipart request');
  }
  return null;
}

// eslint-disable-next-line no-unused-vars
async function errorHandler(error, req, res, next) {
  await removeUpload(req);
  const known = normalize(error);
  const status = known ? known.statusCode : 500;

  if (status >= 500) {
    logger.error('request failed', {
      requestId: req.id,
      status,
      errorName: error.name,
      // Messages of unexpected errors may contain data, so keep them out of production logs.
      detail: known || config.nodeEnv !== 'production' ? error.message : undefined,
    });
  }
  if (res.headersSent) return res.end();

  let message = 'Something went wrong';
  if (known) message = known.message;
  else if (config.nodeEnv === 'development') message = error.message;

  return res.status(status).json({ success: false, message, errors: known?.errors || [] });
}

module.exports = { notFound, errorHandler };
