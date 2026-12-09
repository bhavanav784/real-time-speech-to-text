// End-to-end test of the Node side: Express routes + WebSocket + streaming logic, talking to a
// FAKE Python service over real HTTP. (Whisper itself is covered by the Python tests.)
const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const WebSocket = require('ws');
const { makeAudio, hypothesisFor, EXPECTED, TOTAL_SECONDS } = require('./helpers/fakeWhisper');

let fake;            // the pretend Python service
let fakeUp = true;
let server;          // our Express + WebSocket server
let base;
let wsUrl;

function readBody(req) {
  return new Promise((resolve) => {
    const parts = [];
    req.on('data', (c) => parts.push(c));
    req.on('end', () => resolve(Buffer.concat(parts)));
  });
}

test.before(async () => {
  fake = http.createServer(async (req, res) => {
    const url = new URL(req.url, 'http://x');
    res.setHeader('Content-Type', 'application/json');
    if (url.pathname === '/health') {
      res.end(JSON.stringify({ status: 'ok', ready: true, model: 'fake', device: 'cpu', compute_type: 'int8', auto_languages: ['en', 'hi', 'kn'] }));
    } else if (url.pathname === '/transcribe') {
      const body = await readBody(req);
      res.end(JSON.stringify(hypothesisFor(body, {}, 0)));
    } else {
      res.statusCode = 404;
      res.end('{}');
    }
  });
  await new Promise((r) => fake.listen(0, '127.0.0.1', r));
  // env.js reads these when it is first loaded, so set them before requiring the app code.
  process.env.SPEECH_SERVICE_URL = `http://127.0.0.1:${fake.address().port}`;
  process.env.STREAM_SILENCE_RMS = '0';
  process.env.CORS_ORIGIN = 'http://localhost:5173';

  const attachTranscriptionSocket = require('../src/sockets/transcriptionSocket');
  const app = require('../src/app'); // the project's real Express app (all routes + error handler)
  server = http.createServer(app);
  attachTranscriptionSocket(server);
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const { port } = server.address();
  base = `http://127.0.0.1:${port}`;
  wsUrl = `ws://127.0.0.1:${port}/ws/transcribe`;
});

test.after(async () => {
  server.closeAllConnections?.();
  await new Promise((r) => server.close(r));
  if (fakeUp) await new Promise((r) => fake.close(r));
});

const pcmBytes = (seconds) => Buffer.from(makeAudio(0, seconds).buffer);

test('existing health and settings routes still work next to the new routes', async () => {
  const health = await (await fetch(`${base}/api/health`)).json();
  assert.equal(health.status, 'ok');
  const settings = await (await fetch(`${base}/api/settings`)).json();
  assert.equal(settings.data.defaultLanguage, 'auto');
});

test('the reserved /api/transcriptions (database) routes are untouched: still 501', async () => {
  const res = await fetch(`${base}/api/transcriptions`);
  assert.equal(res.status, 501);
});

test('GET /api/speech/status reports the speech service', async () => {
  const body = await (await fetch(`${base}/api/speech/status`)).json();
  assert.equal(body.speechService.reachable, true);
  assert.equal(body.speechService.ready, true);
  assert.equal(body.speechService.model, 'fake');
});

test('POST /api/speech/transcribe returns text, language and processing info', async () => {
  const res = await fetch(`${base}/api/speech/transcribe?language=hi`, {
    method: 'POST', headers: { 'Content-Type': 'application/octet-stream' }, body: pcmBytes(3),
  });
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.language, 'hi');
  assert.match(body.text, /आज weather/);
  assert.ok(body.processing.inference_ms >= 0);
});

test('POST /api/speech/transcribe validates language and body', async () => {
  const badLang = await fetch(`${base}/api/speech/transcribe?language=%3Cscript%3E`, {
    method: 'POST', headers: { 'Content-Type': 'application/octet-stream' }, body: pcmBytes(1),
  });
  assert.equal(badLang.status, 400);
  assert.equal((await badLang.json()).error.code, 'INVALID_LANGUAGE');

  const empty = await fetch(`${base}/api/speech/transcribe`, {
    method: 'POST', headers: { 'Content-Type': 'application/octet-stream' }, body: Buffer.alloc(0),
  });
  assert.equal(empty.status, 400);
  assert.equal((await empty.json()).error.code, 'INVALID_AUDIO');

  const odd = await fetch(`${base}/api/speech/transcribe`, {
    method: 'POST', headers: { 'Content-Type': 'application/octet-stream' }, body: Buffer.alloc(3),
  });
  assert.equal(odd.status, 400);
});

function openSocket(origin = 'http://localhost:5173') {
  const ws = new WebSocket(wsUrl, { origin });
  const messages = [];
  const waiters = [];
  ws.on('message', (data, isBinary) => {
    if (isBinary) return;
    const m = JSON.parse(data.toString());
    messages.push(m);
    waiters.splice(0).forEach((w) => w());
  });
  const waitFor = async (predicate, ms = 8000) => {
    const deadline = Date.now() + ms;
    for (;;) {
      const hit = messages.find(predicate);
      if (hit) return hit;
      if (Date.now() > deadline) throw new Error(`timed out; got ${JSON.stringify(messages.map((m) => m.type))}`);
      await new Promise((r) => { waiters.push(r); setTimeout(r, 50); });
    }
  };
  const opened = new Promise((resolve, reject) => { ws.on('open', resolve); ws.on('error', reject); });
  return { ws, messages, waitFor, opened };
}

test('WebSocket: live session streams incremental text and ends with the exact transcript', async () => {
  const { ws, messages, waitFor, opened } = openSocket();
  await opened;
  ws.send(JSON.stringify({ type: 'start', language: 'auto' }));
  const ready = await waitFor((m) => m.type === 'ready');
  assert.equal(ready.model, 'fake');

  for (let t = 0; t < TOTAL_SECONDS; t += 0.1) {
    ws.send(Buffer.from(makeAudio(t, 0.1).buffer));
    await new Promise((r) => setTimeout(r, 5));
  }
  ws.send(JSON.stringify({ type: 'stop' }));
  await waitFor((m) => m.type === 'stopped');

  const updates = messages.filter((m) => m.type === 'update');
  const last = updates[updates.length - 1];
  assert.equal(last.final, true);
  assert.equal(last.committed, EXPECTED);          // no duplicated or missing words
  assert.equal(last.language, 'hi');
  assert.ok(updates.some((u) => !u.final && u.committed.length > 0), 'text arrived before Stop');
  ws.close();
});

test('WebSocket: invalid language is rejected with a clear error', async () => {
  const { ws, waitFor, opened } = openSocket();
  await opened;
  ws.send(JSON.stringify({ type: 'start', language: '12345' }));
  const err = await waitFor((m) => m.type === 'error');
  assert.equal(err.code, 'INVALID_LANGUAGE');
  ws.close();
});

test('WebSocket: connections from other origins are refused', async () => {
  const { ws } = openSocket('http://evil.example');
  const code = await new Promise((resolve) => ws.on('close', resolve));
  assert.equal(code, 1008);
});

test('WebSocket: a stopped Python service gives a SPEECH_SERVICE_UNAVAILABLE error', async () => {
  fake.closeAllConnections?.();
  await new Promise((r) => fake.close(r));
  fakeUp = false;
  const { ws, waitFor, opened } = openSocket();
  await opened;
  ws.send(JSON.stringify({ type: 'start', language: 'auto' }));
  const err = await waitFor((m) => m.type === 'error');
  assert.equal(err.code, 'SPEECH_SERVICE_UNAVAILABLE');
  assert.match(err.message, /python run\.py/);
  ws.close();
});
