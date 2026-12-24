const mongoose = require('mongoose');

async function connectDatabase(uri, options = {}) {
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 10000, ...options });

  // Create collections and unique/TTL indexes before serving traffic.
  await Promise.all(Object.values(mongoose.models).map((model) => model.init()));
}

module.exports = { connectDatabase };
