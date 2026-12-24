module.exports = {
  ROLES: ['farmer', 'admin'],
  LANGUAGES: ['English', 'Hindi', 'Marathi'],
  LANGUAGE_CODES: { English: 'en', Hindi: 'hi', Marathi: 'mr' },
  AREA_UNITS: ['hectare', 'acre', 'guntha'],
  HECTARES_PER_UNIT: { hectare: 1, acre: 0.40468564, guntha: 0.01011714 },
  IRRIGATION_TYPES: ['rainfed', 'drip', 'sprinkler', 'canal', 'borewell', 'well', 'other'],
  SOIL_TYPES: ['black', 'red', 'alluvial', 'laterite', 'sandy', 'loamy', 'clay', 'other'],
  REGION_SCOPES: ['national', 'state', 'district'],
  RULE_FIELDS: ['state', 'district', 'crops', 'landAreaHectares', 'irrigationType', 'soilType'],
  RULE_OPERATORS: ['eq', 'neq', 'in', 'not_in', 'gte', 'lte', 'between', 'contains_any'],
};
