// TEST HELPERS ONLY. Not part of the app.
//
// We can't run real Whisper in unit tests, so the "audio" carries its own timestamps:
// every sample in a 0.1 s block holds that block's number. A fake recogniser can then read the
// first sample to learn where the audio window starts and return the scripted words that fall
// inside it, just like a real recogniser would for a sliding window.
const SR = 16000;
const BLOCK = SR / 10;

function makeAudio(startSeconds, durationSeconds) {
  const first = Math.round(startSeconds * 10);
  const out = new Int16Array(Math.round(durationSeconds * 10) * BLOCK);
  for (let i = 0; i < out.length; i += 1) out[i] = first + Math.floor(i / BLOCK) + 1;
  return out;
}

const START_OFFSET = 0.5;
const TEXT = ['आज', 'weather', 'बहुत', 'अच्छा', 'है', 'so', "let's", 'go', 'outside', 'very', 'very', 'nice', 'ನಾನು', 'today', 'college', 'ಗೆ', 'ಹೋಗಬೇಕು', 'and', 'then', 'we', 'return', 'home', 'safely', 'tonight'];
const SCRIPT = TEXT.map((t, i) => ({ word: ` ${t}`, start: START_OFFSET + i * 0.5, end: START_OFFSET + i * 0.5 + 0.3 }));
const EXPECTED = TEXT.join(' ');
const TOTAL_SECONDS = SCRIPT[SCRIPT.length - 1].end + 1;

/**
 * Behaves like a recogniser on a sliding window.
 * options.unstableTail: the last second of audio is "uncertain": on every other call
 *   the words there come back wrong, like real Whisper does near the end of a window.
 */
function hypothesisFor(pcmBuffer, options = {}, callNumber = 0) {
  const samples = new Int16Array(pcmBuffer.buffer.slice(pcmBuffer.byteOffset, pcmBuffer.byteOffset + pcmBuffer.length));
  const start = (samples[0] - 1) / 10;
  const end = start + samples.length / SR;
  const words = SCRIPT
    .filter((w) => w.start >= start - 1e-6 && w.end <= end - 0.4) // cut-off words at either edge are dropped
    .map((w) => {
      const wrong = options.unstableTail && callNumber % 2 === 1 && w.end > end - 1.2;
      return { word: wrong ? `${w.word}-WRONG` : w.word, start: w.start - start, end: w.end - start, probability: 0.9 };
    });
  return {
    text: words.map((w) => w.word).join('').trim(),
    language: options.language || 'hi',
    language_probability: 0.9,
    words,
    processing: { model: 'fake', device: 'cpu', compute_type: 'int8', audio_seconds: samples.length / SR, inference_ms: 1, realtime_factor: 0.01 },
  };
}

module.exports = { SR, makeAudio, hypothesisFor, EXPECTED, TOTAL_SECONDS, SCRIPT };
