// FICTIONAL data. Not real government schemes or rules. ".invalid" URLs never resolve.
module.exports = [
  {
    name: '[FICTIONAL] Demo Drip Support',
    description: 'Fictional scheme used only for testing.',
    region: { scope: 'state', state: 'Maharashtra' },
    officialSourceUrl: 'https://example.invalid/fictional-drip',
    lastVerifiedDate: new Date('2026-01-01'),
    isFictional: true,
    eligibilityRules: [
      { id: 'area', field: 'landAreaHectares', operator: 'lte', value: 2, description: 'Land area up to 2 hectares (fictional)' },
      { id: 'irrigation', field: 'irrigationType', operator: 'in', value: ['drip'], description: 'Uses drip irrigation (fictional)' },
    ],
  },
  {
    name: '[FICTIONAL] Demo Vegetable Grant',
    description: 'Fictional national scheme used only for testing.',
    region: { scope: 'national' },
    officialSourceUrl: 'https://example.invalid/fictional-vegetable',
    lastVerifiedDate: new Date('2026-01-01'),
    isFictional: true,
    eligibilityRules: [
      { id: 'crop', field: 'crops', operator: 'contains_any', value: ['Tomato', 'Onion'], description: 'Grows tomato or onion (fictional)' },
    ],
  },
];
