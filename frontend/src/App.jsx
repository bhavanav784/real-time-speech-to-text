import { useState } from 'react';
import { Menu } from 'lucide-react';
import Sidebar from './components/layout/Sidebar.jsx';
import DashboardPage from './pages/DashboardPage.jsx';
import HistoryPage from './pages/HistoryPage.jsx';
import SettingsPage from './pages/SettingsPage.jsx';
import useHistory from './hooks/useHistory.js';

export default function App() {
  const [page, setPage] = useState('dashboard');
  const [menuOpen, setMenuOpen] = useState(false);
  const [defaultLanguage, setDefaultLanguage] = useState('auto');
  const { items, updateItem, removeItem } = useHistory();

  const navigate = (id) => {
    setPage(id);
    setMenuOpen(false);
    window.scrollTo({ top: 0 });
  };

  return (
    <div className="app">
      <Sidebar active={page} onNavigate={navigate} open={menuOpen} onClose={() => setMenuOpen(false)} />
      <div className="main">
        <header className="topbar">
          <button type="button" className="icon-btn" onClick={() => setMenuOpen(true)} aria-label="Open menu">
            <Menu size={20} />
          </button>
          <strong>SpeechFlow</strong>
        </header>
        <main className="content">
          {page === 'dashboard' && <DashboardPage history={items} defaultLanguage={defaultLanguage} onNavigate={navigate} />}
          {page === 'history' && <HistoryPage history={items} onUpdate={updateItem} onRemove={removeItem} />}
          {page === 'settings' && <SettingsPage defaultLanguage={defaultLanguage} onDefaultLanguage={setDefaultLanguage} />}
        </main>
      </div>
    </div>
  );
}
