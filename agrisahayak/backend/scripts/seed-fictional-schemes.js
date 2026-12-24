// Development and test data only. These schemes do NOT exist.
const mongoose = require('mongoose');
const config = require('../src/config/env');
const Scheme = require('../src/models/Scheme');
const schemes = require('../tests/helpers/fictionalSchemes');

(async () => {
  if (config.nodeEnv === 'production') throw new Error('Refusing to seed fictional data in production');
  await mongoose.connect(config.mongoUri);
  for (const scheme of schemes) {
    await Scheme.updateOne({ name: scheme.name }, { $set: scheme }, { upsert: true, runValidators: true });
  }
  console.log(`Seeded ${schemes.length} FICTIONAL schemes.`);
})()
  .catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
