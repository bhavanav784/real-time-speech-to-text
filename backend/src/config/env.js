// Loads variables from .env, then exports them in one place with safe defaults.
require('dotenv').config();

const port = Number(process.env.PORT) || 4000;

module.exports = {
  port,
  nodeEnv: process.env.NODE_ENV || 'development',
  isProduction: process.env.NODE_ENV === 'production',
  corsOrigins: (process.env.CORS_ORIGIN || 'http://localhost:5173')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
};
