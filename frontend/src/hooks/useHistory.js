import { useCallback, useState } from 'react';
import { mockHistory } from '../data/mockData.js';

/**
 * History state. Currently backed by mock data in memory.
 * The CRUD API-call swap happens in the backend/database PRs;
 * components only use the returned functions.
 */
export default function useHistory() {
  const [items, setItems] = useState(mockHistory);

  const updateItem = useCallback((id, text) => {
    setItems((prev) => prev.map((it) => (it.id === id ? { ...it, text } : it)));
  }, []);

  const removeItem = useCallback((id) => {
    setItems((prev) => prev.filter((it) => it.id !== id));
  }, []);

  return { items, updateItem, removeItem };
}
