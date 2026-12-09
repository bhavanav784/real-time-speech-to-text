import { Languages } from 'lucide-react';
import { LIVE_LANGUAGES } from '../../constants/languages.js';

export default function LanguageSelect({ value, onChange, disabled }) {
  return (
    <label className="select">
      <Languages size={16} aria-hidden="true" />
      <span className="sr-only">Transcription language</span>
      <select value={value} onChange={(e) => onChange(e.target.value)} disabled={disabled}>
        {LIVE_LANGUAGES.map((l) => (
          <option key={l.code} value={l.code}>
            {l.label}
          </option>
        ))}
      </select>
    </label>
  );
}
