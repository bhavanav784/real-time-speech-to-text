import { Search } from 'lucide-react';
import { HISTORY_LANGUAGES } from '../../constants/languages.js';

export default function HistoryToolbar({ query, onQuery, language, onLanguage, count }) {
  return (
    <div className="toolbar">
      <label className="search">
        <Search size={16} aria-hidden="true" />
        <span className="sr-only">Search transcriptions</span>
        <input type="search" value={query} onChange={(e) => onQuery(e.target.value)} placeholder="Search transcriptions" />
      </label>
      <label className="select select--plain">
        <span className="sr-only">Filter by language</span>
        <select value={language} onChange={(e) => onLanguage(e.target.value)}>
          <option value="all">All languages</option>
          {Object.entries(HISTORY_LANGUAGES).map(([code, label]) => (
            <option key={code} value={code}>{label}</option>
          ))}
        </select>
      </label>
      <span className="toolbar__count">{count} {count === 1 ? 'result' : 'results'}</span>
    </div>
  );
}
