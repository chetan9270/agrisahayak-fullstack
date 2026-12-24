// Returns an E.164 number (+<country><subscriber>) or null.
function toE164(input, defaultCountryCode = '91') {
  if (typeof input !== 'string') return null;
  const compact = input.trim().replace(/[\s()-]/g, '');
  let candidate;
  if (compact.startsWith('+')) candidate = compact;
  else if (compact.startsWith('00')) candidate = `+${compact.slice(2)}`;
  else if (/^0?\d{10}$/.test(compact)) candidate = `+${defaultCountryCode}${compact.slice(-10)}`;
  else return null;
  return /^\+[1-9]\d{7,14}$/.test(candidate) ? candidate : null;
}

module.exports = { toE164 };
