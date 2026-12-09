// AudioWorklet: runs on the audio thread. Converts microphone audio (usually 44.1 or 48 kHz float)
// into 16 kHz mono 16-bit PCM, which is what Whisper needs, and posts it in ~100 ms pieces.
class PcmRecorder extends AudioWorkletProcessor {
  constructor(options) {
    super();
    const { targetRate = 16000, chunkSamples = 1600 } = options.processorOptions || {};
    this.ratio = sampleRate / targetRate; // `sampleRate` is a global inside AudioWorklet
    this.chunkSamples = chunkSamples;
    this.out = new Int16Array(chunkSamples);
    this.filled = 0;
    this.phase = 0;
    this.sum = 0;
    this.count = 0;
    this.port.onmessage = (event) => {
      if (event.data === 'flush') this.emit(true);
    };
  }

  emit(partial) {
    if (!this.filled) return;
    const piece = partial ? this.out.slice(0, this.filled) : this.out;
    this.port.postMessage(piece.buffer, [piece.buffer]);
    this.out = new Int16Array(this.chunkSamples);
    this.filled = 0;
  }

  process(inputs) {
    const channel = inputs[0] && inputs[0][0];
    if (!channel) return true;
    for (let i = 0; i < channel.length; i += 1) {
      // Averaging the input samples that fall into each output sample acts as a simple low-pass filter.
      this.sum += channel[i];
      this.count += 1;
      this.phase += 1;
      if (this.phase >= this.ratio) {
        this.phase -= this.ratio;
        const v = Math.max(-1, Math.min(1, this.sum / this.count));
        this.sum = 0;
        this.count = 0;
        this.out[this.filled] = v < 0 ? v * 32768 : v * 32767;
        this.filled += 1;
        if (this.filled === this.chunkSamples) this.emit(false);
      }
    }
    return true;
  }
}

registerProcessor('pcm-recorder', PcmRecorder);
