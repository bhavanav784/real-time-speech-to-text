import { useCallback, useEffect, useRef, useState } from 'react';
import useMicrophone from './useMicrophone.js';
import { openTranscriptionSocket } from '../services/transcriptionService.js';

const MAX_QUEUED_CHUNKS = 50; // ~5 s of audio kept while the connection is being set up
const STOP_TIMEOUT_MS = 20000;

/**
 * Live transcription = microphone (useMicrophone) + the backend WebSocket.
 *
 * status:    'idle' | 'connecting' | 'recording' | 'stopping'
 * micStatus: the microphone's own status ('idle' | 'requesting' | 'active' | 'denied' | 'unsupported' | 'error')
 * committed: confirmed text (only ever grows)   partial: tentative text that may still change
 * language:  { code, probability, locked } | null      processing: timing info of the latest request
 * error:     { code, message, fatal } | null           (microphone problems are reported through micStatus)
 */
export default function useLiveTranscription() {
  const { status: micStatus, level, start: micStart, stop: micStop } = useMicrophone();
  const [status, setStatus] = useState('idle');
  const [committed, setCommitted] = useState('');
  const [partial, setPartial] = useState('');
  const [language, setLanguage] = useState(null);
  const [processing, setProcessing] = useState(null);
  const [error, setError] = useState(null);

  const run = useRef(null); // everything belonging to the current recording
  const statusRef = useRef('idle');
  const setBoth = useCallback((value) => {
    statusRef.current = value;
    setStatus(value);
  }, []);

  const cleanup = useCallback(() => {
    const r = run.current;
    run.current = null;
    if (r) {
      clearTimeout(r.stopTimer);
      r.socket?.close();
    }
    micStop();
    setBoth('idle');
  }, [micStop, setBoth]);

  const fail = useCallback((err) => {
    setError(err);
    cleanup();
  }, [cleanup]);

  const start = useCallback(async (languageCode = 'auto') => {
    if (statusRef.current !== 'idle') return;
    setError(null);
    setCommitted('');
    setPartial('');
    setLanguage(null);
    setProcessing(null);
    setBoth('connecting');

    const r = { ready: false, queue: [], socket: null, stopTimer: null };
    run.current = r;

    const ok = await micStart({
      onAudio: (chunk) => {
        if (r.ready) r.socket?.sendAudio(chunk);
        else if (r.queue.length < MAX_QUEUED_CHUNKS) r.queue.push(chunk);
      },
    });
    if (run.current !== r) { // Stop was pressed while the microphone was starting
      if (ok) micStop();
      return;
    }
    if (!ok) { // permission denied / no microphone: useMicrophone already set micStatus
      run.current = null;
      setBoth('idle');
      return;
    }

    r.socket = openTranscriptionSocket({
      language: languageCode,
      onReady: () => {
        r.ready = true;
        r.queue.forEach((chunk) => r.socket.sendAudio(chunk));
        r.queue = [];
        setBoth('recording');
      },
      onUpdate: (u) => {
        setCommitted(u.committed || '');
        setPartial(u.partial || '');
        if (u.language) setLanguage({ code: u.language, probability: u.languageProbability, locked: u.languageLocked });
        if (u.processing) setProcessing(u.processing);
        setError((current) => (current && !current.fatal ? null : current)); // recovered from a temporary error
      },
      onError: (e) => {
        if (e.fatal) fail(e);
        else setError(e);
      },
      onStopped: () => { if (run.current === r) cleanup(); },
      onClose: ({ byUs }) => {
        if (byUs || run.current !== r) return;
        if (statusRef.current === 'stopping') cleanup();
        else if (!r.ready) fail({ code: 'CONNECTION_CLOSED', message: 'The connection to the backend closed before recording started.', fatal: true });
        else fail({ code: 'CONNECTION_LOST', message: 'The connection to the backend was lost. The text so far is kept.', fatal: true });
      },
    });
  }, [cleanup, fail, micStart, micStop, setBoth]);

  const stop = useCallback(async () => {
    const r = run.current;
    if (!r || statusRef.current === 'idle' || statusRef.current === 'stopping') return;
    if (!r.ready) { cleanup(); return; } // still connecting: just cancel
    setBoth('stopping');
    await micStop();                      // microphone off; the last audio chunk is sent first
    if (run.current !== r) return;
    r.socket?.stop();                     // server answers with the final text, then "stopped"
    r.stopTimer = setTimeout(cleanup, STOP_TIMEOUT_MS);
  }, [cleanup, micStop, setBoth]);

  // Close the connection if the component goes away mid-recording (useMicrophone releases the mic itself).
  useEffect(() => () => {
    const r = run.current;
    run.current = null;
    if (r) { clearTimeout(r.stopTimer); r.socket?.close(); }
  }, []);

  return { status, micStatus, level, committed, partial, language, processing, error, start, stop };
}
