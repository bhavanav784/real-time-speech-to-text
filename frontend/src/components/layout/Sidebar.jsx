import { AudioLines, History, LayoutDashboard, Settings } from 'lucide-react';
import { NAV_ITEMS } from '../../constants/languages.js';

const ICONS = { dashboard: LayoutDashboard, history: History, settings: Settings };

export default function Sidebar({ active, onNavigate, open, onClose }) {
  return (
    <>
      {open && <div className="scrim" onClick={onClose} aria-hidden="true" />}
      <aside className={`sidebar ${open ? 'sidebar--open' : ''}`}>
        <div className="brand">
          <span className="brand__mark">
            <AudioLines size={20} aria-hidden="true" />
          </span>
          <span className="brand__name">SpeechFlow</span>
        </div>

        <nav aria-label="Main">
          {NAV_ITEMS.map(({ id, label }) => {
            const Icon = ICONS[id];
            return (
              <button
                key={id}
                type="button"
                className={`nav-item ${active === id ? 'nav-item--active' : ''}`}
                aria-current={active === id ? 'page' : undefined}
                onClick={() => onNavigate(id)}
              >
                <Icon size={18} aria-hidden="true" />
                {label}
              </button>
            );
          })}
        </nav>

        <p className="sidebar__note">Hindi, Kannada and English, including mixed sentences. Your words stay in the language you spoke.</p>
      </aside>
    </>
  );
}
