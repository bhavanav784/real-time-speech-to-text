import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Real microphone capture (permission + live input level).
 * status: 'idle' | 'requesting' | 'active' | 'denied' | 'unsupported' | 'error'
 * `stream` is the live MediaStream, ready to be sent to the backend in a later PR.
 */
export default function useMicrophone() {
  const [status, setStatus] = useState('idle');
  const [level, setLevel] = useState(0);
  const [stream, setStream] = useState(null);
  const resources = useRef({ stream: null, ctx: null, raf: 0 });

  const release = useCallback(() => {
    const r = resources.current;
    cancelAnimationFrame(r.raf);
    r.stream?.getTracks().forEach((t) => t.stop());
    r.ctx?.close().catch(() => {});
    resources.current = { stream: null, ctx: null, raf: 0 };
  }, []);

  const stop = useCallback(() => {
    release();
    setStream(null);
    setLevel(0);
    setStatus('idle');
  }, [release]);

  const start = useCallback(async () => {
    if (!navigator.mediaDevices?.getUserMedia) {
      setStatus('unsupported');
      return false;
    }
    setStatus('requesting');
    try {
      const media = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true },
      });
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      const ctx = new AudioCtx();
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      ctx.createMediaStreamSource(media).connect(analyser);
      const data = new Uint8Array(analyser.fftSize);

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

      resources.current = { stream: media, ctx, raf: 0 };
      tick();
      setStream(media);
      setStatus('active');
      return true;
    } catch (err) {
      const denied = err?.name === 'NotAllowedError' || err?.name === 'PermissionDeniedError';
      setStatus(denied ? 'denied' : 'error');
      return false;
    }
  }, []);

  useEffect(() => release, [release]);

  return { status, level, stream, start, stop };
}
