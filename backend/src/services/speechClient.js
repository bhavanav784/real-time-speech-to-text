// Talks to the Python speech service over HTTP.
const HttpError = require('../utils/httpError');
const { speechServiceUrl, speechRequestTimeoutMs } = require('../config/env');

const unreachable = () =>
  new HttpError(
    503,
    `The speech service is not reachable at ${speechServiceUrl}. Start it with "python run.py" in the speech-service folder.`,
    'SPEECH_SERVICE_UNAVAILABLE'
  );

async function call(path, options = {}) {
  try {
    return await fetch(`${speechServiceUrl}${path}`, {
      ...options,
      signal: AbortSignal.timeout(speechRequestTimeoutMs),
    });
  } catch (err) {
    if (err.name === 'TimeoutError') {
      throw new HttpError(504, 'The speech service took too long to respond.', 'SPEECH_SERVICE_TIMEOUT');
    }
    throw unreachable();
  }
}

// Never throws. Returns { reachable, ready, status, model, device, error, ... }
async function getStatus() {
  try {
    const res = await fetch(`${speechServiceUrl}/health`, { signal: AbortSignal.timeout(3000) });
    const info = await res.json();
    return {
      reachable: true,
      ready: Boolean(info.ready),
      status: info.status,
      model: info.model,
      device: info.device,
      computeType: info.compute_type,
      autoLanguages: info.auto_languages,
      error: info.error || null,
    };
  } catch {
    return { reachable: false, ready: false, status: 'unreachable', error: `Not reachable at ${speechServiceUrl}` };
  }
}

// pcm: Buffer of 16 kHz, mono, 16-bit little-endian samples.
async function transcribe(pcm, { language = 'auto', context = '' } = {}) {
  const query = new URLSearchParams({ language });
  if (context) query.set('context', context);

  const res = await call(`/transcribe?${query}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/octet-stream' },
    body: pcm,
  });

  const payload = await res.json().catch(() => null);
  if (!res.ok) {
    const detail = payload?.error;
    throw new HttpError(
      res.status >= 500 ? 502 : res.status,
      detail?.message || `The speech service returned HTTP ${res.status}.`,
      detail?.code || 'SPEECH_SERVICE_ERROR'
    );
  }
  return payload;
}

module.exports = { getStatus, transcribe };
