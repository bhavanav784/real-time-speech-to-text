// Loads variables from .env, then exports them in one place with safe defaults.
require('dotenv').config();

const port = Number(process.env.PORT) || 4000;

const num = (name, fallback) => {
  const value = Number(process.env[name]);
  return Number.isFinite(value) && process.env[name] !== '' ? value : fallback;
};

module.exports = {
  port,
  nodeEnv: process.env.NODE_ENV || 'development',
  isProduction: process.env.NODE_ENV === 'production',

  corsOrigins: (process.env.CORS_ORIGIN || 'http://localhost:5173')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),

  // Python speech service (Faster-Whisper)
  // Use 127.0.0.1 to avoid IPv6 localhost resolution issues on Windows.
  speechServiceUrl: (process.env.SPEECH_SERVICE_URL || 'http://127.0.0.1:8000')
    .replace(/\/+$/, ''),
  speechRequestTimeoutMs: num('SPEECH_REQUEST_TIMEOUT_MS', 60000),

  // Live streaming configuration
  stream: {
    stepSeconds: num('STREAM_STEP_SECONDS', 1),
    maxWindowSeconds: num('STREAM_MAX_WINDOW_SECONDS', 8),
    silenceRms: num('STREAM_SILENCE_RMS', 0.01),
  },
};