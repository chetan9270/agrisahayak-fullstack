const { body, param, validationResult, matchedData } = require('express-validator');
const AppError = require('../utils/AppError');
const config = require('../config/env');
const { toE164 } = require('../utils/phone');
const c = require('../utils/constants');

// Runs after the rules. req.validated holds ONLY allowlisted, sanitised body fields.
function validate(req, res, next) {
  const result = validationResult(req);
  if (!result.isEmpty()) {
    const errors = result.array().map((e) => ({ field: e.path || 'body', message: e.msg }));
    return next(new AppError(400, 'Validation failed', errors));
  }
  req.validated = matchedData(req, { locations: ['body'], includeOptionals: false });
  return next();
}

// Rejects unexpected fields such as role or ownerId.
function onlyFields(...allowed) {
  return body().custom((value, { req }) => {
    const payload = req.body || {};
    if (typeof payload !== 'object' || Array.isArray(payload)) throw new Error('Body must be an object');
    const unknown = Object.keys(payload).filter((key) => !allowed.includes(key));
    if (unknown.length) throw new Error(`Unknown or forbidden field(s): ${unknown.join(', ')}`);
    return true;
  });
}

function requireOneOf(fields) {
  return body().custom((value, { req }) => {
    if (!fields.some((f) => req.body && req.body[f] !== undefined)) {
      throw new Error('Provide at least one editable field');
    }
    return true;
  });
}

const text = (field, max, { optional = false, min = 1 } = {}) => {
  const chain = body(field);
  if (optional) chain.optional();
  return chain
    .isString().withMessage(`${field} must be a string`).bail()
    .trim()
    .isLength({ min, max }).withMessage(`${field} must be ${min}-${max} characters`);
};

const oneOf = (field, values, { optional = false } = {}) => {
  const chain = body(field);
  if (optional) chain.optional();
  return chain.isIn(values).withMessage(`${field} must be one of: ${values.join(', ')}`);
};

const mongoId = (name) => param(name).isMongoId().withMessage(`${name} must be a valid ID`);

const mobile = body('mobile')
  .isString().withMessage('mobile is required').bail()
  .customSanitizer((v) => toE164(v, config.defaultCountryCode) || '')
  .notEmpty().withMessage('mobile must be a valid phone number');

// ---- Auth ----
const register = [
  onlyFields('name', 'email', 'mobile'),
  text('name', 100, { min: 2 }),
  body('email')
    .isString().withMessage('email is required').bail()
    .trim().isEmail().withMessage('email must be valid').bail()
    .isLength({ max: 254 }).toLowerCase(),
  mobile,
];
const requestOtp = [onlyFields('mobile'), mobile];
const verifyOtp = [
  onlyFields('mobile', 'code', 'registrationId'),
  mobile,
  body('code').isString().withMessage('code is required').bail()
    .matches(/^\d{4,10}$/).withMessage('code must be 4-10 digits'),
  body('registrationId').optional().isUUID().withMessage('registrationId is invalid'),
];

// ---- Farms ----
const FARM_FIELDS = [
  'farmerName', 'district', 'state', 'crops', 'language',
  'landArea', 'landAreaUnit', 'irrigationType', 'soilType',
];

function farmRules(partial) {
  const o = { optional: partial };
  const crops = body('crops');
  if (partial) crops.optional();
  return [
    onlyFields(...FARM_FIELDS),
    text('farmerName', 100, o),
    text('district', 80, o),
    text('state', 80, o),
    crops.isArray({ min: 1, max: 30 }).withMessage('crops must be an array of 1-30 names'),
    text('crops.*', 60),
    oneOf('language', c.LANGUAGES, { optional: true }),
    body('landArea').optional().isFloat({ min: 0, max: 100000 })
      .withMessage('landArea must be a number from 0 to 100000').bail().toFloat(),
    oneOf('landAreaUnit', c.AREA_UNITS, { optional: true }),
    oneOf('irrigationType', c.IRRIGATION_TYPES, { optional: true }),
    oneOf('soilType', c.SOIL_TYPES, { optional: true }),
  ];
}

const farmId = [mongoId('id')];
const createFarm = farmRules(false);
const updateFarm = [mongoId('id'), requireOneOf(FARM_FIELDS), ...farmRules(true)];

// ---- Advisory, leaf analysis, voice ----
const advisory = [
  onlyFields('crop', 'growthStage', 'question', 'language'),
  text('crop', 60),
  text('growthStage', 60),
  text('question', 1000, { min: 3 }),
  oneOf('language', c.LANGUAGES, { optional: true }),
];
const leafAnalysis = [onlyFields('crop'), text('crop', 60)];
const analysisId = [mongoId('id'), mongoId('analysisId')];
const voiceAdvisory = [
  onlyFields('crop', 'growthStage', 'language', 'includeAudio'),
  text('crop', 60),
  text('growthStage', 60),
  oneOf('language', c.LANGUAGES, { optional: true }),
  body('includeAudio').optional().isBoolean().withMessage('includeAudio must be true or false')
    .bail().toBoolean(true),
];

// ---- Schemes ----
const schemeId = [mongoId('id')];
const schemeCheck = [mongoId('id'), onlyFields('schemeId'),
  body('schemeId').optional().isMongoId().withMessage('schemeId must be a valid ID')];

const SCHEME_FIELDS = [
  'name', 'description', 'region', 'officialSourceUrl', 'applicationStartDate',
  'applicationEndDate', 'isActive', 'lastVerifiedDate', 'eligibilityRules', 'isFictional',
];

const isText = (v) => typeof v === 'string' && v.trim().length > 0 && v.length <= 80;
const isTextList = (v) => Array.isArray(v) && v.length > 0 && v.length <= 100 && v.every(isText);
const isNum = (v) => typeof v === 'number' && Number.isFinite(v);

function checkRule(rule) {
  if (!rule || typeof rule !== 'object') throw new Error('Each rule must be an object');
  const { id, field, operator, value, description } = rule;
  if (!isText(id)) throw new Error('Each rule needs an id');
  if (typeof description !== 'string' || !description.trim()) throw new Error(`Rule ${id}: description is required`);
  if (!c.RULE_FIELDS.includes(field)) throw new Error(`Rule ${id}: unsupported field`);
  if (!c.RULE_OPERATORS.includes(operator)) throw new Error(`Rule ${id}: unsupported operator`);

  const numeric = field === 'landAreaHectares';
  const list = field === 'crops';
  const allowed = numeric ? ['gte', 'lte', 'between', 'eq']
    : list ? ['contains_any'] : ['eq', 'neq', 'in', 'not_in'];
  if (!allowed.includes(operator)) throw new Error(`Rule ${id}: ${field} supports only ${allowed.join(', ')}`);

  let valid;
  if (operator === 'between') valid = Array.isArray(value) && value.length === 2 && value.every(isNum) && value[0] <= value[1];
  else if (numeric) valid = isNum(value);
  else if (['in', 'not_in', 'contains_any'].includes(operator)) valid = isTextList(value);
  else valid = isText(value);
  if (!valid) throw new Error(`Rule ${id}: value does not match the operator`);
}

function schemeRules(partial) {
  const o = { optional: partial };
  const opt = (chain) => (partial ? chain.optional() : chain);
  const date = (field, optional) => {
    const chain = body(field);
    if (optional) chain.optional({ values: 'null' });
    return chain.isISO8601({ strict: true }).withMessage(`${field} must be an ISO 8601 date`);
  };
  return [
    onlyFields(...SCHEME_FIELDS),
    text('name', 200, o),
    text('description', 2000, o),
    opt(body('region')).custom((region) => {
      if (!region || !c.REGION_SCOPES.includes(region.scope)) {
        throw new Error(`region.scope must be one of: ${c.REGION_SCOPES.join(', ')}`);
      }
      if (region.scope !== 'national' && !isText(region.state)) throw new Error('region.state is required');
      if (region.scope === 'district' && !isTextList(region.districts)) throw new Error('region.districts is required');
      return true;
    }),
    opt(body('officialSourceUrl'))
      .isURL({ protocols: ['https'], require_protocol: true })
      .withMessage('officialSourceUrl must be an https URL'),
    date('applicationStartDate', true),
    date('applicationEndDate', true),
    date('lastVerifiedDate', partial),
    body('isActive').optional().isBoolean({ strict: true }).withMessage('isActive must be a boolean'),
    body('isFictional').optional().isBoolean({ strict: true }).withMessage('isFictional must be a boolean'),
    opt(body('eligibilityRules'))
      .isArray({ min: 1, max: 30 }).withMessage('eligibilityRules must have 1-30 rules').bail()
      .custom((rules) => {
        rules.forEach(checkRule);
        if (new Set(rules.map((r) => r.id)).size !== rules.length) throw new Error('Rule ids must be unique');
        return true;
      }),
  ];
}

const createScheme = schemeRules(false);
const updateScheme = [mongoId('id'), requireOneOf(SCHEME_FIELDS), ...schemeRules(true)];

module.exports = {
  validate,
  register, requestOtp, verifyOtp,
  farmId, createFarm, updateFarm,
  advisory, leafAnalysis, analysisId, voiceAdvisory,
  schemeId, schemeCheck, createScheme, updateScheme,
};
