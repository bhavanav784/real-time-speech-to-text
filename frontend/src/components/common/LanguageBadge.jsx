import { HISTORY_LANGUAGES } from '../../constants/languages.js';

export default function LanguageBadge({ code }) {
  const mixed = code.includes('-');
  return <span className={`badge ${mixed ? 'badge--mixed' : ''}`}>{HISTORY_LANGUAGES[code] ?? code}</span>;
}
