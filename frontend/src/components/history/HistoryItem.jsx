import { Clock, Pencil, Trash2 } from 'lucide-react';
import LanguageBadge from '../common/LanguageBadge.jsx';
import { formatClock, formatDateTime } from '../../utils/format.js';

export default function HistoryItem({ item, onEdit, onDelete }) {
  return (
    <li className="card history-item">
      <div className="history-item__main">
        <p className="history-item__text" lang={item.language.split('-')[0]}>{item.text}</p>
        <div className="activity__meta">
          <LanguageBadge code={item.language} />
          <span>{formatDateTime(item.createdAt)}</span>
          <span className="with-icon"><Clock size={13} aria-hidden="true" />{formatClock(item.duration)}</span>
        </div>
      </div>
      <div className="history-item__actions">
        <button type="button" className="icon-btn" onClick={() => onEdit(item)} aria-label="Edit transcription">
          <Pencil size={17} />
        </button>
        <button type="button" className="icon-btn icon-btn--danger" onClick={() => onDelete(item)} aria-label="Delete transcription">
          <Trash2 size={17} />
        </button>
      </div>
    </li>
  );
}
