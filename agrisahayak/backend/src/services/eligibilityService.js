// Deterministic rule engine. No eval, no LLM.
const { HECTARES_PER_UNIT } = require('../utils/constants');

const norm = (v) => (typeof v === 'string' ? v.trim().toLowerCase() : v);

const OPERATORS = {
  eq: (actual, expected) => norm(actual) === norm(expected),
  neq: (actual, expected) => norm(actual) !== norm(expected),
  in: (actual, expected) => expected.map(norm).includes(norm(actual)),
  not_in: (actual, expected) => !expected.map(norm).includes(norm(actual)),
  gte: (actual, expected) => actual >= expected,
  lte: (actual, expected) => actual <= expected,
  between: (actual, [min, max]) => actual >= min && actual <= max,
  contains_any: (actual, expected) => actual.map(norm).some((item) => expected.map(norm).includes(item)),
};

function farmFacts(farm) {
  const hasArea = typeof farm.landArea === 'number' && farm.landAreaUnit;
  return {
    state: farm.state,
    district: farm.district,
    crops: farm.crops,
    irrigationType: farm.irrigationType,
    soilType: farm.soilType,
    landAreaHectares: hasArea
      ? Number((farm.landArea * HECTARES_PER_UNIT[farm.landAreaUnit]).toFixed(4))
      : undefined,
  };
}

const isMissing = (v) => v === undefined || v === null || v === '' || (Array.isArray(v) && !v.length);

function regionRules(region) {
  const rules = [];
  if (region.scope !== 'national') {
    rules.push({ id: 'region-state', field: 'state', operator: 'eq', value: region.state,
      description: `Farm must be in ${region.state}` });
  }
  if (region.scope === 'district') {
    rules.push({ id: 'region-district', field: 'district', operator: 'in', value: [...region.districts],
      description: `Farm must be in: ${region.districts.join(', ')}` });
  }
  return rules;
}

function applicationWindow(scheme, now = new Date()) {
  if (scheme.applicationStartDate && now < scheme.applicationStartDate) return 'not_yet_open';
  if (scheme.applicationEndDate) {
    // The end date is inclusive (compared in UTC).
    const end = new Date(scheme.applicationEndDate);
    end.setUTCHours(23, 59, 59, 999);
    if (now > end) return 'closed';
  }
  return 'open';
}

function evaluateScheme(farm, scheme) {
  const facts = farmFacts(farm);
  const passedRules = [];
  const failedRules = [];
  const unevaluatedRules = [];
  const missingFields = new Set();

  for (const rule of [...regionRules(scheme.region), ...scheme.eligibilityRules]) {
    const summary = { id: rule.id, field: rule.field, description: rule.description };
    const actual = facts[rule.field];
    if (isMissing(actual)) {
      unevaluatedRules.push(summary);
      if (rule.field === 'landAreaHectares') {
        if (isMissing(farm.landArea)) missingFields.add('landArea');
        if (isMissing(farm.landAreaUnit)) missingFields.add('landAreaUnit');
      } else missingFields.add(rule.field);
    } else if (!Object.hasOwn(OPERATORS, rule.operator)) {
      throw new Error('Unsupported eligibility operator');
    } else {
      (OPERATORS[rule.operator](actual, rule.value) ? passedRules : failedRules).push(summary);
    }
  }

  let status = 'eligible';
  if (failedRules.length) status = 'ineligible';
  else if (missingFields.size) status = 'needs_information';

  return {
    schemeId: scheme._id,
    schemeName: scheme.name,
    status,
    passedRules,
    failedRules,
    unevaluatedRules,
    missingFields: [...missingFields],
    applicationWindow: applicationWindow(scheme),
    officialSourceUrl: scheme.officialSourceUrl,
    lastVerifiedDate: scheme.lastVerifiedDate,
    isFictional: scheme.isFictional,
    preliminary: true,
    disclaimer: 'Preliminary automated check, not government approval. Confirm with the official source.',
  };
}

module.exports = { evaluateScheme, applicationWindow, farmFacts };
