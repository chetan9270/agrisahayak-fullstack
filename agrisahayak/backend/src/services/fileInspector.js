const fs = require('fs/promises');
const sharp = require('sharp');
const AppError = require('../utils/AppError');

// Avoid keeping temp files open (matters on Windows).
sharp.cache(false);

const IMAGE_TYPES = {
  jpeg: { mimeType: 'image/jpeg', extension: 'jpg' },
  png: { mimeType: 'image/png', extension: 'png' },
  webp: { mimeType: 'image/webp', extension: 'webp' },
};

// Decodes the whole image, so renamed or truncated files are rejected.
async function inspectImage(filePath) {
  try {
    const options = { limitInputPixels: 40_000_000, failOn: 'error' };
    const { format } = await sharp(filePath, options).metadata();
    if (!IMAGE_TYPES[format]) throw new Error('format');
    await sharp(filePath, options).stats();
    return IMAGE_TYPES[format];
  } catch {
    throw new AppError(415, 'File is not a valid JPEG, PNG or WEBP image');
  }
}

// Checks the container signature. The speech provider performs the actual decoding.
function detectAudio(head) {
  const ascii = (from, to) => head.subarray(from, to).toString('latin1');
  if (ascii(0, 4) === 'RIFF' && ascii(8, 12) === 'WAVE') return { mimeType: 'audio/wav', extension: 'wav' };
  if (ascii(0, 4) === 'OggS') return { mimeType: 'audio/ogg', extension: 'ogg' };
  if (ascii(0, 3) === 'ID3' || (head[0] === 0xff && [0xfb, 0xf3, 0xf2].includes(head[1]))) {
    return { mimeType: 'audio/mpeg', extension: 'mp3' };
  }
  if (head.subarray(0, 4).equals(Buffer.from([0x1a, 0x45, 0xdf, 0xa3]))) {
    return { mimeType: 'audio/webm', extension: 'webm' };
  }
  if (ascii(4, 8) === 'ftyp' && /^(M4A |mp42|isom|iso[0-9]|3gp)/.test(ascii(8, 12))) {
    return { mimeType: 'audio/mp4', extension: 'm4a' };
  }
  return null;
}

async function inspectAudio(filePath) {
  const handle = await fs.open(filePath, 'r');
  try {
    const head = Buffer.alloc(16);
    const { bytesRead } = await handle.read(head, 0, 16, 0);
    const type = bytesRead >= 12 && detectAudio(head);
    if (!type) throw new AppError(415, 'File is not a supported audio recording');
    return type;
  } finally {
    await handle.close();
  }
}

module.exports = { inspectImage, inspectAudio };
