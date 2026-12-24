const fs = require('fs/promises');
const os = require('os');
const { randomUUID } = require('crypto');
const multer = require('multer');
const config = require('../config/env');
const AppError = require('../utils/AppError');

const IMAGE_MIMES = ['image/jpeg', 'image/png', 'image/webp'];
const AUDIO_MIMES = [
  'audio/wav', 'audio/x-wav', 'audio/wave', 'audio/mpeg', 'audio/mp3',
  'audio/ogg', 'audio/webm', 'audio/mp4', 'audio/x-m4a', 'audio/m4a',
];

async function removeUpload(req) {
  if (req.file?.path) await fs.rm(req.file.path, { force: true }).catch(() => {});
}

function uploadSingle(field, mimes, maxBytes) {
  const handler = multer({
    storage: multer.diskStorage({
      destination: os.tmpdir(),
      // Never reuse the client's filename.
      filename: (req, file, cb) => cb(null, `agri-${randomUUID()}`),
    }),
    limits: { fileSize: maxBytes, files: 1, fields: 8, fieldSize: 2048, parts: 10 },
    fileFilter: (req, file, cb) => {
      if (!mimes.includes(file.mimetype)) return cb(new AppError(415, 'Unsupported file type'));
      return cb(null, true);
    },
  }).single(field);

  return (req, res, next) => {
    if (!req.is('multipart/form-data')) return next(new AppError(415, 'Use multipart/form-data'));
    // Backstop cleanup for aborted requests.
    res.once('close', () => removeUpload(req));
    return handler(req, res, next);
  };
}

const imageUpload = (req, res, next) => uploadSingle('image', IMAGE_MIMES, config.maxImageBytes)(req, res, next);
const audioUpload = (req, res, next) => uploadSingle('audio', AUDIO_MIMES, config.maxAudioBytes)(req, res, next);

module.exports = { imageUpload, audioUpload, removeUpload };
