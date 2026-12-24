const jwt = require('jsonwebtoken');
const config = require('../config/env');

const ISSUER = 'agrisahayak';

const signToken = (user) =>
  jwt.sign({ tv: user.tokenVersion }, config.jwtSecret, {
    subject: String(user._id),
    expiresIn: config.jwtExpiresIn,
    issuer: ISSUER,
    algorithm: 'HS256',
  });

const verifyToken = (token) =>
  jwt.verify(token, config.jwtSecret, { issuer: ISSUER, algorithms: ['HS256'] });

module.exports = { signToken, verifyToken };
