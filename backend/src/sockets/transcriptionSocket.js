/**
 * WebSocket endpoint:  ws://localhost:4000/ws/transcribe
 *
 * Browser -> server
 *   {"type":"start","language":"auto"|"en"|"hi"|"kn"|...}   begin a session
 *   <binary>  16 kHz mono 16-bit little-endian PCM audio     any number of times
 *   {"type":"stop"}                                          finish and flush
 *
 * Server -> browser
 *   {"type":"ready","model":"small","device":"cpu"}
 *   {"type":"update","committed":"...","partial":"...","language":"hi",...}
 *   {"type":"error","code":"...","message":"...","fatal":true|false}
 *   {"type":"stopped"}
 */
const { WebSocketServer } = require('ws');
const speechClient = require('../services/speechClient');
const StreamingSession = require('../services/streamingSession');
const { corsOrigins, stream, speechServiceUrl } = require('../config/env');

const LANGUAGE_PATTERN = /^(auto|[a-z]{2,3})$/;

function describeUnavailable(status) {
  if (!status.reachable) {
    return ['SPEECH_SERVICE_UNAVAILABLE', `The speech service is not running at ${speechServiceUrl}. Start it with "python run.py" in the speech-service folder.`];
  }
  if (status.status === 'loading') {
    return ['MODEL_LOADING', 'The speech model is still loading (the first start downloads it). Wait a moment and try again.'];
  }
  return ['MODEL_LOAD_FAILED', `The speech model could not be loaded: ${status.error || 'unknown error'}`];
}

function attachTranscriptionSocket(httpServer) {
  const wss = new WebSocketServer({ server: httpServer, path: '/ws/transcribe', maxPayload: 512 * 1024 });

  wss.on('connection', (ws, req) => {
    const origin = req.headers.origin;
    if (origin && !corsOrigins.includes(origin)) {
      ws.close(1008, 'Origin not allowed');
      return;
    }

    let session = null;
    let starting = false;
    const send = (message) => ws.readyState === ws.OPEN && ws.send(JSON.stringify(message));
    const fail = (code, message, fatal = true) => {
      send({ type: 'error', code, message, fatal });
      if (fatal) ws.close(1011, code);
    };

    async function onStart(message) {
      if (session || starting) return fail('ALREADY_STARTED', 'A session is already running.', false);
      const language = String(message.language || 'auto').toLowerCase();
      if (!LANGUAGE_PATTERN.test(language)) return fail('INVALID_LANGUAGE', `Invalid language "${message.language}".`);

      starting = true;
      const status = await speechClient.getStatus();
      starting = false;
      if (!status.ready) return fail(...describeUnavailable(status));
      if (ws.readyState !== ws.OPEN) return undefined;

      session = new StreamingSession({
        language,
        transcribe: speechClient.transcribe,
        stepSeconds: stream.stepSeconds,
        maxWindowSeconds: stream.maxWindowSeconds,
        silenceRms: stream.silenceRms,
        onUpdate: (update) => send({ type: 'update', ...update }),
        onError: (err, { fatal }) => {
          console.error('Transcription error:', err.message);
          if (fatal) session?.dispose();
          fail(err.code || 'TRANSCRIPTION_FAILED', err.message, fatal);
        },
      });
      send({ type: 'ready', model: status.model, device: status.device, language });
      return undefined;
    }

    async function onStop() {
      if (session) {
        const finishing = session;
        session = null;
        await finishing.flush();
        finishing.dispose();
      }
      send({ type: 'stopped' });
    }

    ws.on('message', async (data, isBinary) => {
      try {
        if (isBinary) {
          if (!session || data.length < 2) return;
          // Copy into an aligned buffer: Buffers from ws can start at an odd byte offset.
          const aligned = data.buffer.slice(data.byteOffset, data.byteOffset + data.length - (data.length % 2));
          session.pushAudio(new Int16Array(aligned));
          return;
        }
        const message = JSON.parse(data.toString());
        if (message.type === 'start') await onStart(message);
        else if (message.type === 'stop') await onStop();
        else fail('BAD_MESSAGE', `Unknown message type "${message.type}".`, false);
      } catch (err) {
        if (err instanceof SyntaxError) fail('BAD_MESSAGE', 'Text messages must be valid JSON.', false);
        else {
          console.error(err);
          fail('INTERNAL_ERROR', 'Unexpected error while handling the message.');
        }
      }
    });

    ws.on('close', () => session?.dispose());
    ws.on('error', (err) => console.error('WebSocket error:', err.message));
  });

  return wss;
}

module.exports = attachTranscriptionSocket;
