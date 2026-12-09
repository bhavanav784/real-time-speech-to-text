// Languages offered for live transcription. `code` values are what the
// backend (PR 3) will receive; 'auto' means "let the model detect".
export const LIVE_LANGUAGES = [
  { code: 'auto', label: 'Auto Detect' },
  { code: 'en', label: 'English' },
  { code: 'hi', label: 'Hindi' },
  { code: 'kn', label: 'Kannada' },
];

// Labels for languages stored on history records (includes code-switched pairs).
export const HISTORY_LANGUAGES = {
  en: 'English',
  hi: 'Hindi',
  kn: 'Kannada',
  'hi-en': 'Hindi + English',
  'kn-en': 'Kannada + English',
};

export const NAV_ITEMS = [
  { id: 'dashboard', label: 'Dashboard' },
  { id: 'history', label: 'Transcription History' },
  { id: 'settings', label: 'Settings' },
];
