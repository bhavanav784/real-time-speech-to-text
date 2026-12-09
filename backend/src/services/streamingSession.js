/**
 * StreamingSession: turns a continuous stream of audio into incremental text
 * WITHOUT duplicated or flickering words.
 *
 * How it works (a simplified "local agreement" strategy):
 *   1. Audio is kept in a rolling buffer. Every `stepSeconds` of new audio, the whole
 *      buffer (at most `maxWindowSeconds`) is sent to Whisper. Consecutive windows overlap
 *      heavily, which gives Whisper context, so words are not cut in half.
 *   2. Whisper returns words with timestamps. A word is only CONFIRMED once two
 *      consecutive windows agree on it (same words in the same order). Until then
 *      it is shown as "partial" text that may still change.
 *   3. Confirmed words are final. We remember where they end (`committedEnd`) and ignore
 *      any word that overlaps that point in later windows, so nothing is repeated.
 *      As a second safety net, repeated words at the seam are removed by text comparison.
 *   4. When the buffer gets long, audio before `committedEnd` is dropped.
 *   5. flush() (when the user presses Stop) confirms everything that is left.
 *
 * The session never talks to the network itself: `transcribe(pcmBuffer, {language, context})`
 * is injected, which also makes it easy to test.
 */
const SAMPLE_RATE = 16000;

const noop = () => {};
const norm = (text) => text.toLowerCase().replace(/[\p{P}\p{S}\s]/gu, '');
const joinWords = (words) => words.map((w) => w.text).join('').trim();

function rms(samples) {
  if (!samples.length) return 0;
  let sum = 0;
  for (let i = 0; i < samples.length; i += 1) sum += samples[i] * samples[i];
  return Math.sqrt(sum / samples.length) / 32768;
}

function commonPrefixLength(a, b) {
  let i = 0;
  while (i < a.length && i < b.length && norm(a[i].text) === norm(b[i].text)) i += 1;
  return i;
}

class StreamingSession {
  constructor({
    transcribe,
    language = 'auto',
    onUpdate = noop,
    onError = noop,
    stepSeconds = 1,
    maxWindowSeconds = 8,
    hardWindowSeconds = 20,
    silenceRms = 0.01,
    contextChars = 120,
    languageLockProbability = 0.6,
    maxConsecutiveErrors = 3,
  }) {
    this.transcribe = transcribe;
    this.requestedLanguage = language;
    this.onUpdate = onUpdate;
    this.onError = onError;
    this.stepSamples = Math.round(stepSeconds * SAMPLE_RATE);
    this.minSamples = Math.round(0.3 * SAMPLE_RATE);
    this.maxWindow = maxWindowSeconds;
    this.hardWindow = hardWindowSeconds;
    this.silenceRms = silenceRms;
    this.contextChars = contextChars;
    this.lockProbability = languageLockProbability;
    this.maxConsecutiveErrors = maxConsecutiveErrors;

    this.chunks = [];          // Int16Array pieces of the rolling buffer
    this.bufferStart = 0;      // absolute time (s) of the first sample in the buffer
    this.samplesSinceRun = 0;
    this.committed = [];       // confirmed words
    this.committedText = '';
    this.committedEnd = 0;     // absolute time (s) up to which text is confirmed
    this.prev = [];            // unconfirmed words from the previous window
    this.partialText = '';

    this.lockedLanguage = null;
    this.detected = this.requestedLanguage === 'auto' ? null : { code: this.requestedLanguage, probability: 1, locked: true };
    this.streakLanguage = null;
    this.streak = 0;

    this.lastProcessing = null;
    this.errors = 0;
    this.current = null;       // promise of the window being transcribed right now
    this.finishing = false;
    this.disposed = false;
  }

  /** Add audio: Int16Array, 16 kHz mono. */
  pushAudio(samples) {
    if (this.disposed || this.finishing || !samples.length) return;
    this.chunks.push(samples);
    this.samplesSinceRun += samples.length;
    this._kick();
  }

  /** Confirm everything that is left. Call when the user stops recording. */
  async flush() {
    this.finishing = true;
    while (this.current) await this.current;
    if (!this.disposed) await this._process(true);
    this.prev = [];
    this.partialText = '';
    this._emit(true);
  }

  dispose() {
    this.disposed = true;
    this.chunks = [];
  }

  // ------------------------------------------------------------------ internals
  _kick() {
    if (this.current || this.finishing || this.disposed) return;
    if (this.samplesSinceRun < this.stepSamples) return;
    this.current = this._process(false)
      .catch((err) => this.onError(err, { fatal: false }))
      .finally(() => {
        this.current = null;
        this._kick(); // audio that arrived during the request may already be enough for another run
      });
  }

  _joinBuffer() {
    if (this.chunks.length > 1) {
      const total = this.chunks.reduce((n, c) => n + c.length, 0);
      const joined = new Int16Array(total);
      let offset = 0;
      for (const c of this.chunks) {
        joined.set(c, offset);
        offset += c.length;
      }
      this.chunks = [joined];
    }
    return this.chunks[0] || new Int16Array(0);
  }

  _trimTo(absoluteSeconds) {
    const joined = this._joinBuffer();
    const drop = Math.max(0, Math.min(joined.length, Math.round((absoluteSeconds - this.bufferStart) * SAMPLE_RATE)));
    if (!drop) return;
    this.chunks = [joined.slice(drop)];
    this.bufferStart += drop / SAMPLE_RATE;
  }

  async _process(final) {
    this.samplesSinceRun = 0;
    const pcm = this._joinBuffer();
    const windowStart = this.bufferStart;
    const duration = pcm.length / SAMPLE_RATE;

    // Silence (or almost nothing): don't bother Whisper. Keep a short lead-in so the
    // beginning of the next word isn't clipped.
    if (pcm.length < this.minSamples || rms(pcm) < this.silenceRms) {
      if (final) this._confirm(this.prev);
      else if (duration > 1) this._trimTo(windowStart + duration - 0.5);
      return;
    }

    let result;
    try {
      result = await this.transcribe(Buffer.from(pcm.buffer, pcm.byteOffset, pcm.byteLength), {
        language: this.lockedLanguage || this.requestedLanguage,
        context: this.committedText.slice(-this.contextChars),
      });
      this.errors = 0;
    } catch (err) {
      this.errors += 1;
      this.onError(err, { fatal: this.errors >= this.maxConsecutiveErrors });
      if (final) this._confirm(this.prev); // best effort: keep what we had
      return;
    }
    if (this.disposed) return;

    // Whisper words -> absolute time. Drop words that overlap text we already confirmed.
    const hypothesis = (result.words || [])
      .map((w) => ({ text: w.word, start: windowStart + w.start, end: windowStart + w.end }))
      .filter((w) => w.text.trim() && (w.start + w.end) / 2 > this.committedEnd);

    this._trackLanguage(result, hypothesis.length > 0, duration);

    const agreed = final ? hypothesis.length : commonPrefixLength(this.prev, hypothesis);
    this._confirm(hypothesis.slice(0, agreed));
    this.prev = final ? [] : hypothesis.slice(agreed);
    this.partialText = joinWords(this.prev);
    this.lastProcessing = { ...result.processing, windowSeconds: Number(duration.toFixed(2)) };

    // Keep the window short. Normally cut at the confirmed point; if nothing has been
    // confirmed for a very long time, force the older words through.
    if (!final) {
      if (duration > this.hardWindow) {
        const cutAt = windowStart + duration - 2;
        const forced = this.prev.filter((w) => w.end <= cutAt);
        this._confirm(forced);
        this.prev = this.prev.slice(forced.length);
        this.partialText = joinWords(this.prev);
        this._trimTo(Math.max(this.committedEnd, cutAt));
      } else if (duration > this.maxWindow && this.committedEnd > windowStart) {
        this._trimTo(this.committedEnd);
      }
    }

    this._emit(final);
  }

  _confirm(words) {
    if (!words.length) return;
    const fresh = this._withoutRepeats(words);
    this.committedEnd = Math.max(this.committedEnd, ...words.map((w) => w.end));
    if (fresh.length) {
      this.committed.push(...fresh);
      this.committedText = joinWords(this.committed);
    }
  }

  // Second safety net against duplicates at the seam between two windows.
  _withoutRepeats(words) {
    const last = this.committed[this.committed.length - 1];
    if (!last) return words;
    const maxK = Math.min(5, this.committed.length, words.length);
    for (let k = maxK; k >= 1; k -= 1) {
      const tail = this.committed.slice(-k).map((w) => norm(w.text));
      const head = words.slice(0, k).map((w) => norm(w.text));
      const same = tail.every((t, i) => t === head[i]);
      // A single repeated word is only a duplicate if it overlaps in time ("very very" is legitimate).
      const overlaps = k === 1 ? words[0].start < last.end : words[0].start < last.end + 0.5;
      if (same && overlaps) return words.slice(k);
    }
    return words;
  }

  _trackLanguage(result, hasWords, duration) {
    if (this.requestedLanguage !== 'auto' || this.lockedLanguage || !result.language) return;
    const probability = result.language_probability ?? 0;
    this.detected = { code: result.language, probability, locked: false };
    if (!hasWords || duration < 1.5 || probability < this.lockProbability) {
      this.streak = 0;
      return;
    }
    this.streak = result.language === this.streakLanguage ? this.streak + 1 : 1;
    this.streakLanguage = result.language;
    // Two confident windows in a row -> keep this language for the rest of the session.
    if (this.streak >= 2) {
      this.lockedLanguage = result.language;
      this.detected.locked = true;
    }
  }

  _emit(final) {
    if (this.disposed) return;
    this.onUpdate({
      committed: this.committedText,
      partial: this.partialText,
      language: this.detected?.code ?? null,
      languageProbability: this.detected?.probability ?? null,
      languageLocked: Boolean(this.detected?.locked),
      processing: this.lastProcessing,
      final,
    });
  }
}

module.exports = StreamingSession;
