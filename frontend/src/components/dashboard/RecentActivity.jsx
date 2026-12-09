import { Clock } from 'lucide-react';
import LanguageBadge from '../common/LanguageBadge.jsx';
import EmptyState from '../common/EmptyState.jsx';
import { formatDateTime, formatClock } from '../../utils/format.js';

export default function RecentActivity({ items, onViewAll }) {
  return (
    <section className="card">
      <div className="card__row">
        <h2 className="card__title">Recent activity</h2>
        <button type="button" className="link-btn" onClick={onViewAll}>
          View all
        </button>
      </div>
      {items.length === 0 ? (
        <EmptyState icon={Clock} title="No transcriptions yet" hint="Recordings you save will show up here." />
      ) : (
        <ul className="activity">
          {items.map((it) => (
            <li key={it.id}>
              <p className="activity__text" lang={it.language.split('-')[0]}>{it.text}</p>
              <div className="activity__meta">
                <LanguageBadge code={it.language} />
                <span>{formatDateTime(it.createdAt)}</span>
                <span>{formatClock(it.duration)}</span>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
