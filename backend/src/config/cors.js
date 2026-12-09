const { corsOrigins } = require('./env');

// Allows the React frontend (and tools without an Origin header, like curl).
module.exports = {
  origin(origin, callback) {
    if (!origin || corsOrigins.includes(origin)) return callback(null, true);
    return callback(null, false); // browser blocks it: no CORS headers are sent
  },
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
};
