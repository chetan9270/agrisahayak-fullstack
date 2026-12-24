const c = require('../utils/constants');

const json = (properties, required = []) => ({
  required: true,
  content: { 'application/json': { schema: { type: 'object', properties, required } } },
});
const multipart = (properties, required) => ({
  required: true,
  content: { 'multipart/form-data': { schema: { type: 'object', properties, required } } },
});
const str = { type: 'string' };
const file = { type: 'string', format: 'binary' };
const pick = (values) => ({ type: 'string', enum: values });

const DESCRIPTIONS = {
  200: 'Success', 201: 'Created', 202: 'Accepted', 400: 'Validation failed', 401: 'Unauthenticated',
  403: 'Forbidden', 404: 'Not found', 409: 'Conflict', 413: 'Too large', 415: 'Unsupported media',
  422: 'Unprocessable', 429: 'Rate limited', 502: 'Bad upstream response',
  503: 'Dependency unavailable', 504: 'Upstream timeout',
};

function op(tag, summary, codes, { body, secure = true, ids = [] } = {}) {
  return {
    tags: [tag],
    summary,
    ...(secure && { security: [{ bearerAuth: [] }] }),
    ...(ids.length && {
      parameters: ids.map((name) => ({ name, in: 'path', required: true, schema: str })),
    }),
    ...(body && { requestBody: body }),
    responses: Object.fromEntries(codes.map((code) => [code, { description: DESCRIPTIONS[code] }])),
  };
}

const farmProps = {
  farmerName: str, district: str, state: str, crops: { type: 'array', items: str },
  language: pick(c.LANGUAGES), landArea: { type: 'number' }, landAreaUnit: pick(c.AREA_UNITS),
  irrigationType: pick(c.IRRIGATION_TYPES), soilType: pick(c.SOIL_TYPES),
};
const schemeProps = {
  name: str,
  description: str,
  region: {
    type: 'object',
    properties: { scope: pick(c.REGION_SCOPES), state: str, districts: { type: 'array', items: str } },
  },
  officialSourceUrl: str,
  applicationStartDate: { type: 'string', format: 'date' },
  applicationEndDate: { type: 'string', format: 'date' },
  lastVerifiedDate: { type: 'string', format: 'date' },
  isActive: { type: 'boolean' },
  isFictional: { type: 'boolean' },
  eligibilityRules: {
    type: 'array',
    items: {
      type: 'object',
      properties: {
        id: str, field: pick(c.RULE_FIELDS), operator: pick(c.RULE_OPERATORS), value: {}, description: str,
      },
    },
  },
};
const ID = { ids: ['id'] };

module.exports = {
  openapi: '3.0.3',
  info: { title: 'AgriSahayak AI Backend', version: '1.0.0' },
  components: { securitySchemes: { bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' } } },
  paths: {
    '/api/auth/register': { post: op('Auth', 'Register and send OTP', [202, 400, 429, 503], {
      secure: false, body: json({ name: str, email: str, mobile: str }, ['name', 'email', 'mobile']) }) },
    '/api/auth/otp/request': { post: op('Auth', 'Send login OTP', [202, 400, 429, 503], {
      secure: false, body: json({ mobile: str }, ['mobile']) }) },
    '/api/auth/otp/verify': { post: op('Auth', 'Verify OTP and get a JWT', [200, 201, 400, 401, 409, 429, 503], {
      secure: false, body: json({ mobile: str, code: str, registrationId: str }, ['mobile', 'code']) }) },
    '/api/auth/me': { get: op('Auth', 'Current user', [200, 401]) },
    '/api/auth/logout': { post: op('Auth', 'Log out on all devices', [200, 401]) },
    '/api/farms': {
      post: op('Farms', 'Create farm', [201, 400, 401], {
        body: json(farmProps, ['farmerName', 'district', 'state', 'crops']) }),
      get: op('Farms', 'List own farms', [200, 401]),
    },
    '/api/farms/{id}': {
      get: op('Farms', 'Get farm', [200, 400, 401, 404], ID),
      patch: op('Farms', 'Update farm', [200, 400, 401, 404], { ...ID, body: json(farmProps) }),
      delete: op('Farms', 'Delete farm and records', [200, 400, 401, 404], ID),
    },
    '/api/farms/{id}/advisory': { post: op('Advisory', 'Ask a crop question', [200, 400, 401, 404, 422, 429, 502, 503, 504], {
      ...ID, body: json({ crop: str, growthStage: str, question: str, language: pick(c.LANGUAGES) },
        ['crop', 'growthStage', 'question']) }) },
    '/api/farms/{id}/schemes/check': { post: op('Schemes', 'Check eligibility', [200, 400, 401, 404], {
      ...ID, body: { ...json({ schemeId: str }), required: false } }) },
    '/api/farms/{id}/leaf-analysis': { post: op('Leaf analysis', 'Analyse a leaf image',
      [201, 400, 401, 404, 413, 415, 422, 429, 502, 503, 504],
      { ...ID, body: multipart({ image: file, crop: str }, ['image', 'crop']) }) },
    '/api/farms/{id}/leaf-analyses': { get: op('Leaf analysis', 'List analyses', [200, 401, 404], ID) },
    '/api/farms/{id}/leaf-analyses/{analysisId}': { get: op('Leaf analysis', 'Get analysis', [200, 401, 404],
      { ids: ['id', 'analysisId'] }) },
    '/api/farms/{id}/voice-advisory': { post: op('Voice', 'Ask by voice',
      [200, 400, 401, 404, 413, 415, 422, 429, 502, 503, 504],
      { ...ID, body: multipart({ audio: file, crop: str, growthStage: str, language: pick(c.LANGUAGES),
        includeAudio: { type: 'boolean' } }, ['audio', 'crop', 'growthStage']) }) },
    '/api/schemes': { get: op('Schemes', 'List active schemes', [200, 401]) },
    '/api/schemes/{id}': { get: op('Schemes', 'Scheme details', [200, 401, 404], ID) },
    '/api/admin/schemes': { post: op('Admin', 'Create scheme', [201, 400, 401, 403, 409], {
      body: json(schemeProps, ['name', 'description', 'region', 'officialSourceUrl', 'lastVerifiedDate', 'eligibilityRules']) }) },
    '/api/admin/schemes/{id}': { patch: op('Admin', 'Update scheme', [200, 400, 401, 403, 404, 409],
      { ...ID, body: json(schemeProps) }) },
    '/api/admin/schemes/{id}/deactivate': { post: op('Admin', 'Deactivate scheme', [200, 401, 403, 404], ID) },
    '/health/live': { get: op('Health', 'Liveness', [200], { secure: false }) },
    '/health/express': { get: op('Health', 'Express', [200], { secure: false }) },
    '/health/ready': { get: op('Health', 'Readiness', [200, 503], { secure: false }) },
    '/health/mongodb': { get: op('Health', 'MongoDB', [200, 503], { secure: false }) },
    '/health/ai': { get: op('Health', 'AI service reachability', [200, 503], { secure: false }) },
  },
};
