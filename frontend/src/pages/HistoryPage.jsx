import { useMemo, useState } from 'react';
import { SearchX } from 'lucide-react';
import PageHeader from '../components/common/PageHeader.jsx';
import EmptyState from '../components/common/EmptyState.jsx';
import HistoryToolbar from '../components/history/HistoryToolbar.jsx';
import HistoryItem from '../components/history/HistoryItem.jsx';
import EditModal from '../components/history/EditModal.jsx';
import ConfirmDeleteModal from '../components/history/ConfirmDeleteModal.jsx';

export default function HistoryPage({ history, onUpdate, onRemove }) {
  const [query, setQuery] = useState('');
  const [language, setLanguage] = useState('all');
  const [editing, setEditing] = useState(null);
  const [deleting, setDeleting] = useState(null);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return history
      .filter((h) => (language === 'all' || h.language === language) && (!q || h.text.toLowerCase().includes(q)))
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  }, [history, query, language]);

  return (
    <>
      <PageHeader title="Transcription history" subtitle="Search, edit or delete past transcriptions. Sample data for now." />
      <HistoryToolbar query={query} onQuery={setQuery} language={language} onLanguage={setLanguage} count={visible.length} />

      {visible.length === 0 ? (
        <div className="card">
          <EmptyState icon={SearchX} title="No transcriptions found" hint="Try a different search or language filter." />
        </div>
      ) : (
        <ul className="history-list">
          {visible.map((item) => (
            <HistoryItem key={item.id} item={item} onEdit={setEditing} onDelete={setDeleting} />
          ))}
        </ul>
      )}

      {editing && (
        <EditModal
          item={editing}
          onClose={() => setEditing(null)}
          onSave={(id, text) => {
            onUpdate(id, text);
            setEditing(null);
          }}
        />
      )}
      {deleting && (
        <ConfirmDeleteModal
          item={deleting}
          onClose={() => setDeleting(null)}
          onConfirm={(id) => {
            onRemove(id);
            setDeleting(null);
          }}
        />
      )}
    </>
  );
}
