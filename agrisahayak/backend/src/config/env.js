require('dotenv').config({ quiet: true });

const errors = [];

function str(name, fallback) {
  const value = (process.env[name] || '').trim();
  if (value) return value;
  if (fallback === undefined) errors.push(`${name} is required`);
  return fallback || '';
}

function int(name, fallback, min = 0) {
  const raw = str(name, String(fallback));
  const value = Number(raw);
  if (!Number.isInteger(value) || value < min) errors.push(`${name} must be an integer >= ${min}`);
  return value;
}

function url(name, fallback) {
  const value = str(name, fallback);
  if (value) {
    try {
      const parsed = new URL(value);
      if (!['http:', 'https:'].includes(parsed.protocol)) throw new Error('protocol');
    } catch {
      errors.push(`${name} must be a valid http(s) URL`);
    }
  }
  return value;
}

const config = {
  nodeEnv: str('NODE_ENV', 'development'),
  port: int('PORT', 5000),
  trustProxy: int('TRUST_PROXY', 0),
  corsOrigins: str('CORS_ORIGINS', '').split(',').map((s) => s.trim()).filter(Boolean),
  mongoUri: str('MONGODB_URI'),
  jwtSecret: str('JWT_SECRET'),
  jwtExpiresIn: str('JWT_EXPIRES_IN', '7d'),
  twilio: {
    accountSid: str('TWILIO_ACCOUNT_SID'),
    authToken: str('TWILIO_AUTH_TOKEN'),
    verifyServiceSid: str('TWILIO_VERIFY_SERVICE_SID'),
  },
  defaultCountryCode: str('DEFAULT_COUNTRY_CODE', '91'),
  aiServiceUrl: url('AI_SERVICE_URL', 'http://localhost:8000').replace(/\/+$/, ''),
  aiTimeoutMs: int('AI_TIMEOUT_MS', 30000, 1),
  aiHealthPath: str('AI_HEALTH_PATH', '/'),
  imageAnalysisUrl: url('IMAGE_ANALYSIS_URL', ''),
  leafConfidenceThreshold: Number(str('LEAF_CONFIDENCE_THRESHOLD', '0.6')),
  sttUrl: url('STT_URL', ''),
  ttsUrl: url('TTS_URL', ''),
  speechApiKey: str('SPEECH_API_KEY', ''),
  speechLanguages: str('SPEECH_SUPPORTED_LANGUAGES', 'en,hi,mr').split(',').map((s) => s.trim()),
  maxImageBytes: int('MAX_IMAGE_BYTES', 5 * 1024 * 1024, 1),
  maxAudioBytes: int('MAX_AUDIO_BYTES', 10 * 1024 * 1024, 1),
};

if (config.jwtSecret && config.jwtSecret.length < 32) errors.push('JWT_SECRET must be at least 32 characters');
if (config.nodeEnv === 'production' && config.jwtSecret.startsWith('replace-')) {
  errors.push('JWT_SECRET still has the example value');
}
if (!(config.leafConfidenceThreshold >= 0 && config.leafConfidenceThreshold <= 1)) {
  errors.push('LEAF_CONFIDENCE_THRESHOLD must be between 0 and 1');
}

// Fail fast. Only variable names are reported, never their values.
if (errors.length) throw new Error(`Invalid environment configuration:\n- ${errors.join('\n- ')}`);

module.exports = config;
