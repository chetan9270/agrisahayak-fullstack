// Usage: node scripts/promote-admin.js +919876543210
const mongoose = require('mongoose');
const config = require('../src/config/env');
const User = require('../src/models/User');
const { toE164 } = require('../src/utils/phone');

(async () => {
  const mobile = toE164(process.argv[2] || '', config.defaultCountryCode);
  if (!mobile) throw new Error('Provide a valid mobile number');
  await mongoose.connect(config.mongoUri);
  const result = await User.updateOne(
    { mobile, isMobileVerified: true },
    { $set: { role: 'admin' }, $inc: { tokenVersion: 1 } }
  );
  if (!result.matchedCount) throw new Error('No verified user with that number. Register first.');
  console.log('User promoted to admin. They must log in again.');
})()
  .catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
