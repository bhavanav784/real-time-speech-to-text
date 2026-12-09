// HTTP endpoints for the speech service. The real-time path is the WebSocket in
// src/sockets/transcriptionSocket.js; these endpoints are for status checks and one-off requests.
const speechClient = require('../services/speechClient');
const HttpError = require('../utils/httpError');

const LANGUAGE_PATTERN = /^(auto|[a-z]{2,3})$/;
const MAX_CONTEXT_CHARS = 500;

// GET /api/speech/status  -> always 200; tells the UI whether the speech service is usable.
async function getStatus(req, res, next) {
  try {
    res.json({ speechService: await speechClient.getStatus() });
  } catch (err) {
    next(err);
  }
}

// POST /api/speech/transcribe?language=auto|hi|en|kn|...&context=earlier+text
// Body: raw 16 kHz mono 16-bit little-endian PCM (Content-Type: application/octet-stream).
async function transcribe(req, res, next) {
  try {
    const language = String(req.query.language || 'auto').toLowerCase();
    if (!LANGUAGE_PATTERN.test(language)) {
      throw new HttpError(400, `Invalid language "${req.query.language}". Use "auto" or a Whisper code such as "hi".`, 'INVALID_LANGUAGE');
    }
    const pcm = req.body;
    if (!Buffer.isBuffer(pcm) || pcm.length === 0) {
      throw new HttpError(400, 'Send raw 16 kHz mono 16-bit PCM audio as the request body (Content-Type: application/octet-stream).', 'INVALID_AUDIO');
    }
    if (pcm.length % 2 !== 0) {
      throw new HttpError(400, 'Audio must be 16-bit PCM (an even number of bytes).', 'INVALID_AUDIO');
    }
    const context = String(req.query.context || '').slice(-MAX_CONTEXT_CHARS);
    res.json(await speechClient.transcribe(pcm, { language, context }));
  } catch (err) {
    next(err);
  }
}

module.exports = { getStatus, transcribe };
