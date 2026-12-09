import { useEffect, useState } from 'react';
import { Check, Copy, Eraser, Info, Mic, Square } from 'lucide-react';
import Button from '../common/Button.jsx';
import MicStatus from './MicStatus.jsx';
import LevelMeter from './LevelMeter.jsx';
import LanguageSelect from './LanguageSelect.jsx';
import useMicrophone from '../../hooks/useMicrophone.js';
import { SPEECH_SERVICE_CONNECTED } from '../../services/transcriptionService.js';
import { formatClock } from '../../utils/format.js';

const MIC_MESSAGES = {
  denied: 'Microphone access is blocked. Allow it in your browser’s site settings, then try again.',
  unsupported: 'This browser can’t access a microphone. Try a recent version of Chrome, Edge or Firefox over HTTPS or localhost.',
  error: 'No working microphone was found. Check that one is connected and not in use by another app.',
};

export default function LiveTranscription({ defaultLanguage = 'auto' }) {
  const mic = useMicrophone();
  const [language, setLanguage] = useState(defaultLanguage);
  const [text, setText] = useState('');
  const [copied, setCopied] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const recording = mic.status === 'active';

  useEffect(() => setLanguage(defaultLanguage), [defaultLanguage]);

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
        <MicStatus status={mic.status} />
      </div>

      <div className="live__controls">
        <LanguageSelect value={language} onChange={setLanguage} disabled={recording} />
        <LevelMeter level={mic.level} active={recording} />
        <span className="live__timer" aria-label="Recording time">{formatClock(seconds)}</span>
        <div className="live__buttons">
          <Button variant="primary" icon={Mic} onClick={mic.start} disabled={recording || mic.status === 'requesting'}>
            Start recording
          </Button>
          <Button variant="danger" icon={Square} onClick={mic.stop} disabled={!recording}>
            Stop recording
          </Button>
        </div>
      </div>

      {MIC_MESSAGES[mic.status] && <p className="notice notice--error" role="alert">{MIC_MESSAGES[mic.status]}</p>}
      {recording && !SPEECH_SERVICE_CONNECTED && (
        <p className="notice">
          <Info size={16} aria-hidden="true" />
          The microphone is capturing audio, but the speech service isn’t connected yet, so nothing is transcribed.
        </p>
      )}

      <label className="sr-only" htmlFor="transcript">Transcription text</label>
      <textarea
        id="transcript"
        className="transcript"
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="Transcribed text will appear here as you speak, in the language and script you used. Until the speech service is connected, you can type or paste here to try Copy and Clear."
        spellCheck={false}
      />

      <div className="live__footer">
        <span className="live__count">{text.length} characters</span>
        <div className="live__buttons">
          <Button icon={copied ? Check : Copy} onClick={copy} disabled={!text}>
            {copied ? 'Copied' : 'Copy transcription'}
          </Button>
          <Button icon={Eraser} onClick={() => setText('')} disabled={!text}>
            Clear transcription
          </Button>
        </div>
      </div>
    </section>
  );
}
