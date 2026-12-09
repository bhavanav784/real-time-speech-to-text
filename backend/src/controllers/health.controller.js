const { nodeEnv } = require('../config/env');

exports.getHealth = (req, res) => {
  res.json({
    status: 'ok',
    service: 'speechflow-backend',
    environment: nodeEnv,
    uptimeSeconds: Math.round(process.uptime()),
    timestamp: new Date().toISOString(),
  });
};
