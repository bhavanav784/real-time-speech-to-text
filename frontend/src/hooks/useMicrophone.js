import { useCallback, useEffect, useRef, useState } from 'react';

const TARGET_RATE = 16000; // Whisper works on 16 kHz mono audio
const CHUNK_SAMPLES = 1600; // 100 ms of audio per chunk
const FLUSH_MS = 150; // time the last partial chunk needs to arrive before the audio graph is closed
const EMPTY = { stream: null, ctx: null, raf: 0, node: null };

const closeAudio = (r) => {
  try { r.node?.disconnect(); } catch { /* ignore */ }
  r.ctx?.close().catch(() => {});
};

/**
 * Real microphone capture (permission + live input level).
 * status: 'idle' | 'requesting' | 'active' | 'denied' | 'unsupported' | 'error'
 * `stream` is the live MediaStream.
 *
 * start({ onAudio }) : when `onAudio` is given, 16 kHz mono 16-bit PCM chunks (ArrayBuffer, ~100 ms each)
 *                      are also delivered to it. This is what the speech service needs.
 * stop()             : releases the microphone. Returns a promise that resolves once the last chunk was delivered.
 */
export default function useMicrophone() {
  const [status, setStatus] = useState('idle');
  const [level, setLevel] = useState(0);
  const [stream, setStream] = useState(null);
  const resources = useRef(EMPTY);

  // Immediate teardown (used when the component goes away).
  const release = useCallback(() => {
    const r = resources.current;
    cancelAnimationFrame(r.raf);
    r.stream?.getTracks().forEach((t) => t.stop());
    closeAudio(r);
    resources.current = EMPTY;
  }, []);

  const stop = useCallback(() => {
    const r = resources.current;
    resources.current = EMPTY;
    cancelAnimationFrame(r.raf);
    r.stream?.getTracks().forEach((t) => t.stop()); // microphone is off right away
    setStream(null);
    setLevel(0);
    setStatus('idle');
    if (!r.node) {
      closeAudio(r);
      return Promise.resolve();
    }
    r.node.port.postMessage('flush'); // push out the last partial chunk, then close
    return new Promise((resolve) => {
      setTimeout(() => {
        closeAudio(r);
        resolve();
      }, FLUSH_MS);
    });
  }, []);

  const start = useCallback(async (options) => {
    const onAudio = typeof options?.onAudio === 'function' ? options.onAudio : null;
    if (!navigator.mediaDevices?.getUserMedia) {
      setStatus('unsupported');
      return false;
    }
    setStatus('requesting');
    let media = null;
    let ctx = null;
    try {
      media = await navigator.mediaDevices.getUserMedia({
        audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      });
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (onAudio && !(AudioCtx && window.AudioWorkletNode)) {
        media.getTracks().forEach((t) => t.stop());
        setStatus('unsupported');
        return false;
      }
      ctx = new AudioCtx();
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      const source = ctx.createMediaStreamSource(media);
      source.connect(analyser);
      const data = new Uint8Array(analyser.fftSize);

      let node = null;
      if (onAudio) {
        await ctx.audioWorklet.addModule(`${import.meta.env.BASE_URL}pcm-recorder-worklet.js`);
        node = new AudioWorkletNode(ctx, 'pcm-recorder', {
          numberOfInputs: 1,
          numberOfOutputs: 0,
          processorOptions: { targetRate: TARGET_RATE, chunkSamples: CHUNK_SAMPLES },
        });
        node.port.onmessage = (event) => onAudio(event.data);
        source.connect(node);
      }

      const tick = () => {
        analyser.getByteTimeDomainData(data);
        let sum = 0;
        for (const v of data) {
          const x = (v - 128) / 128;
          sum += x * x;
        }
        setLevel(Math.min(1, Math.sqrt(sum / data.length) * 4));
        resources.current.raf = requestAnimationFrame(tick);
      };

      resources.current = { stream: media, ctx, raf: 0, node };
      tick();
      setStream(media);
      setStatus('active');
      return true;
    } catch (err) {
      media?.getTracks().forEach((t) => t.stop()); // do not leave the microphone on after a failure
      ctx?.close().catch(() => {});
      const denied = err?.name === 'NotAllowedError' || err?.name === 'PermissionDeniedError';
      setStatus(denied ? 'denied' : 'error');
      return false;
    }
  }, []);

  useEffect(() => release, [release]);

  return { status, level, stream, start, stop };
}
