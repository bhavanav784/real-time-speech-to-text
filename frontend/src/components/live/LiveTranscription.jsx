import { useEffect, useRef, useState } from 'react';
import { Check, Copy, Eraser, Info, Mic, Square } from 'lucide-react';
import Button from '../common/Button.jsx';
import MicStatus from './MicStatus.jsx';
import LevelMeter from './LevelMeter.jsx';
import LanguageSelect from './LanguageSelect.jsx';
import LanguageBadge from '../common/LanguageBadge.jsx';
import useLiveTranscription from '../../hooks/useLiveTranscription.js';
import { formatClock } from '../../utils/format.js';

const MIC_MESSAGES = {
  denied: 'Microphone access is blocked. Allow it in your browser’s site settings, then try again.',
  unsupported: 'This browser can’t access a microphone. Try a recent version of Chrome, Edge or Firefox over HTTPS or localhost.',
  error: 'No working microphone was found. Check that one is connected and not in use by another app.',
};

export default function LiveTranscription({ defaultLanguage = 'auto' }) {
  const live = useLiveTranscription();
  const [language, setLanguage] = useState(defaultLanguage);
  const [text, setText] = useState('');
  const [copied, setCopied] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const baseText = useRef(''); // text that was already in the box when recording started
  const recording = live.status === 'recording';
  const busy = live.status !== 'idle';
  const canStop = live.status === 'connecting' || live.status === 'recording';

  useEffect(() => setLanguage(defaultLanguage), [defaultLanguage]);

  // Show what the speech service returns: earlier text + confirmed words + the tentative (partial) words.
  useEffect(() => {
    if (live.status === 'idle' && !live.committed && !live.partial) return;
    setText(baseText.current + live.committed + (live.partial ? ` ${live.partial}` : ''));
  }, [live.committed, live.partial]); // eslint-disable-line react-hooks/exhaustive-deps

  const startRecording = () => {
    const existing = text.replace(/\s+$/, '');
    baseText.current = existing ? `${existing} ` : '';
    live.start(language);
  };

  useEffect(() => {
    if (!recording) return undefined;
    setSeconds(0);
    const t = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [recording]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      /* clipboard unavailable; ignore */
    }
  };

  return (
    <section className="card live" aria-labelledby="live-title">
      <div className="card__row">
        <div>
          <h2 className="card__title" id="live-title">Live transcription</h2>
          <p className="card__sub">Speak in one language or mix them in the same sentence.</p>
        </div>
        <MicStatus status={live.micStatus} />
      </div>

      <div className="live__controls">
        <LanguageSelect value={language} onChange={setLanguage} disabled={busy} />
        <LevelMeter level={live.level} active={live.micStatus === 'active'} />
        <span className="live__timer" aria-label="Recording time">{formatClock(seconds)}</span>
        <div className="live__buttons">
          <Button variant="primary" icon={Mic} onClick={startRecording} disabled={busy || live.micStatus === 'requesting'}>
            Start recording
          </Button>
          <Button variant="danger" icon={Square} onClick={live.stop} disabled={!canStop}>
            Stop recording
          </Button>
        </div>
      </div>

      {MIC_MESSAGES[live.micStatus] && <p className="notice notice--error" role="alert">{MIC_MESSAGES[live.micStatus]}</p>}
      {live.error && <p className="notice notice--error" role="alert">{live.error.message}</p>}
      {live.status === 'connecting' && live.micStatus === 'active' && (
        <p className="notice">
          <Info size={16} aria-hidden="true" />
          Connecting to the speech service…
        </p>
      )}
      {live.status === 'stopping' && (
        <p className="notice">
          <Info size={16} aria-hidden="true" />
          Finishing the last words…
        </p>
      )}

      <label className="sr-only" htmlFor="transcript">Transcription text</label>
      <textarea
        id="transcript"
        className="transcript"
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="Transcribed text will appear here as you speak, in the language and script you used. When you stop recording you can edit it, copy it or clear it."
        readOnly={busy}
        spellCheck={false}
      />

      <div className="live__footer">
        <span className="live__count">
          {text.length} characters
          {live.language && (
            <> · Detected language: <LanguageBadge code={live.language.code} /></>
          )}
          {live.processing && <> · {live.processing.model} model, {live.processing.inference_ms} ms</>}
        </span>
        <div className="live__buttons">
          <Button icon={copied ? Check : Copy} onClick={copy} disabled={!text}>
            {copied ? 'Copied' : 'Copy transcription'}
          </Button>
          <Button icon={Eraser} onClick={() => setText('')} disabled={!text || busy}>
            Clear transcription
          </Button>
        </div>
      </div>
    </section>
  );
}
