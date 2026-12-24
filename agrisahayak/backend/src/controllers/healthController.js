const mongoose = require('mongoose');
const chatAdapter = require('../services/ai/chatAdapter');

async function mongoUp() {
  if (mongoose.connection.readyState !== 1) return false;
  try {
    await mongoose.connection.db.admin().command({ ping: 1 }, { maxTimeMS: 2000 });
    return true;
  } catch {
    return false;
  }
}

function reply(res, up, data) {
  if (up) return res.status(200).json({ success: true, message: 'ok', data });
  return res.status(503).json({ success: false, message: 'Dependency unavailable', errors: [data] });
}

// Liveness: the process can serve requests. Never checks dependencies.
exports.live = (req, res) => reply(res, true, { express: 'up' });

exports.mongodb = async (req, res) => {
  const up = await mongoUp();
  reply(res, up, { mongodb: up ? 'up' : 'down' });
};

exports.ai = async (req, res) => {
  const up = await chatAdapter.isReachable();
  reply(res, up, { aiService: up ? 'up' : 'down' });
};

exports.ready = async (req, res) => {
  const [db, ai] = await Promise.all([mongoUp(), chatAdapter.isReachable()]);
  reply(res, db && ai, { express: 'up', mongodb: db ? 'up' : 'down', aiService: ai ? 'up' : 'down' });
};
