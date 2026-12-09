import { useEffect, useState } from 'react';
import { getSpeechStatus } from '../services/transcriptionService.js';

/** Checks the backend + Python speech service now and every `intervalMs` while the component is shown. */
export default function useSpeechStatus(intervalMs = 10000) {
  const [info, setInfo] = useState(null); // null = still checking

  useEffect(() => {
    let cancelled = false;
    const check = async () => {
      const result = await getSpeechStatus();
      if (!cancelled) setInfo(result);
    };
    check();
    const timer = setInterval(check, intervalMs);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [intervalMs]);

  return info;
}
