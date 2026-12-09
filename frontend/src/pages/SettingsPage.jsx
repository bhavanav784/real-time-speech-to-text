import PageHeader from '../components/common/PageHeader.jsx';
import { LIVE_LANGUAGES } from '../constants/languages.js';
import { SPEECH_SERVICE_CONNECTED } from '../services/transcriptionService.js';

export default function SettingsPage({ defaultLanguage, onDefaultLanguage }) {
  return (
    <>
      <PageHeader title="Settings" subtitle="Preferences for live transcription." />

      <section className="card settings">
        <div className="settings__row">
          <div>
            <h2 className="card__title">Default language</h2>
            <p className="card__sub">Pre-selected when you open Live transcription. Auto Detect works best for mixed speech.</p>
          </div>
          <label className="select select--plain">
            <span className="sr-only">Default language</span>
            <select value={defaultLanguage} onChange={(e) => onDefaultLanguage(e.target.value)}>
              {LIVE_LANGUAGES.map((l) => (
                <option key={l.code} value={l.code}>{l.label}</option>
              ))}
            </select>
          </label>
        </div>

        <div className="settings__row">
          <div>
            <h2 className="card__title">Speech service</h2>
            <p className="card__sub">The engine that turns audio into text.</p>
          </div>
          <span className={`mic-status ${SPEECH_SERVICE_CONNECTED ? 'mic-status--live' : 'mic-status--idle'}`}>
            <span className="mic-status__dot" aria-hidden="true" />
            {SPEECH_SERVICE_CONNECTED ? 'Connected' : 'Not connected yet'}
          </span>
        </div>
      </section>
    </>
  );
}
