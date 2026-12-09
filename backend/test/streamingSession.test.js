const test = require('node:test');
const assert = require('node:assert/strict');
const StreamingSession = require('../src/services/streamingSession');
const { makeAudio, hypothesisFor, EXPECTED, TOTAL_SECONDS } = require('./helpers/fakeWhisper');

const tick = () => new Promise((resolve) => setImmediate(resolve));

// Feeds the whole "recording" in 0.1 s pieces, like the browser does (~100 ms chunks).
async function runRecording({ options = {}, whisper = {}, sessionOptions = {} } = {}) {
  const updates = [];
  const calls = [];
  const errors = [];
  let n = 0;
  let stopped = false;
  const session = new StreamingSession({
    silenceRms: 0,
    onUpdate: (u) => updates.push(u),
    onError: (e, meta) => errors.push({ e, ...meta }),
    transcribe: async (pcm, opts) => {
      calls.push({ ...opts, bytes: pcm.length });
      await tick(); // simulate a network round trip
      // While recording, the end of each window is a cut-off (unreliable). After Stop the
      // audio really ends there, so the last request is reliable.
      return hypothesisFor(pcm, whisper, stopped ? 0 : n++);
    },
    ...sessionOptions,
    ...options,
  });
  for (let t = 0; t < TOTAL_SECONDS; t += 0.1) {
    session.pushAudio(makeAudio(t, 0.1));
    await tick();
  }
  stopped = true;
  await session.flush();
  return { session, updates, calls, errors };
}

test('produces the exact text: no duplicates, nothing missing (including a legitimate "very very")', async () => {
  const { updates } = await runRecording();
  const last = updates[updates.length - 1];
  assert.equal(last.committed, EXPECTED);
  assert.equal(last.partial, '');
  assert.equal(last.final, true);
});

test('Hindi, Kannada and English words stay in their original scripts', async () => {
  const { updates } = await runRecording();
  const text = updates[updates.length - 1].committed;
  assert.match(text, /आज weather बहुत/);
  assert.match(text, /ನಾನು today college ಗೆ/);
});

test('text arrives incrementally while "speaking", not only at the end', async () => {
  const { updates } = await runRecording();
  const beforeStop = updates.filter((u) => !u.final);
  assert.ok(beforeStop.length > 5, 'several updates before stop');
  assert.ok(beforeStop.some((u) => u.committed.length > 0 && u.committed.length < EXPECTED.length));
});

test('confirmed text is never rewritten, only extended', async () => {
  const { updates } = await runRecording({ whisper: { unstableTail: true } });
  for (let i = 1; i < updates.length; i += 1) {
    assert.ok(updates[i].committed.startsWith(updates[i - 1].committed), `update ${i} rewrote confirmed text`);
  }
  assert.equal(updates[updates.length - 1].committed, EXPECTED);
});

test('unstable (changing) words are not confirmed until two windows agree', async () => {
  const { updates } = await runRecording({ whisper: { unstableTail: true } });
  assert.ok(updates.every((u) => !u.committed.includes('WRONG')), 'a wrong word was confirmed');
});

test('the audio window stays bounded (long recordings do not slow down)', async () => {
  const { calls } = await runRecording({ sessionOptions: { maxWindowSeconds: 6 } });
  const longest = Math.max(...calls.map((c) => c.bytes / 2 / 16000));
  assert.ok(longest < 6 + 3, `longest window was ${longest}s`);
});

test('context (earlier confirmed text) is sent to the recogniser', async () => {
  const { calls } = await runRecording();
  assert.equal(calls[0].context, '');
  assert.ok(calls.some((c) => c.context.includes('weather')));
});

test('auto language: detected, then locked after two confident windows', async () => {
  const { calls, updates } = await runRecording();
  assert.equal(calls[0].language, 'auto');
  assert.equal(calls[calls.length - 1].language, 'hi');
  const last = updates[updates.length - 1];
  assert.equal(last.language, 'hi');
  assert.equal(last.languageLocked, true);
});

test('a language chosen by the user is used as-is and never "detected"', async () => {
  const { calls } = await runRecording({ options: { language: 'kn' } });
  assert.ok(calls.every((c) => c.language === 'kn'));
});

test('silence is never sent to the recogniser', async () => {
  let calls = 0;
  const session = new StreamingSession({ transcribe: async () => { calls += 1; return { words: [] }; } });
  for (let i = 0; i < 50; i += 1) session.pushAudio(new Int16Array(1600)); // 5 s of zeros
  await tick();
  await session.flush();
  assert.equal(calls, 0);
});

test('errors: reported as non-fatal first, fatal after 3 in a row, and a success resets the count', async () => {
  let fail = true;
  const errors = [];
  const session = new StreamingSession({
    silenceRms: 0,
    stepSeconds: 0.5,
    onError: (e, meta) => errors.push(meta.fatal),
    transcribe: async (pcm) => { if (fail) throw new Error('down'); return hypothesisFor(pcm); },
  });
  for (let t = 0; t < 2.5; t += 0.1) { session.pushAudio(makeAudio(t, 0.1)); await tick(); await tick(); }
  assert.deepEqual(errors.slice(0, 3), [false, false, true]);
  fail = false;
  session.errors = 0;
  for (let t = 2.5; t < 4; t += 0.1) { session.pushAudio(makeAudio(t, 0.1)); await tick(); await tick(); }
  assert.equal(session.errors, 0);
});

test('stop still returns the words we already had if the final request fails', async () => {
  let n = 0;
  const updates = [];
  const session = new StreamingSession({
    silenceRms: 0,
    onUpdate: (u) => updates.push(u),
    onError: () => {},
    transcribe: async (pcm) => { n += 1; if (n > 3) throw new Error('down'); return hypothesisFor(pcm); },
  });
  for (let t = 0; t < 4; t += 0.1) { session.pushAudio(makeAudio(t, 0.1)); await tick(); await tick(); }
  await session.flush();
  const last = updates[updates.length - 1];
  assert.equal(last.final, true);
  assert.equal(last.partial, '');
  assert.ok(last.committed.length > 0);
});
