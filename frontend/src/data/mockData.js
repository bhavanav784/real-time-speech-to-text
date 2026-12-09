// MOCK DATA ONLY. Replaced by API calls in the backend/database PRs.
const ago = (hours) => new Date(Date.now() - hours * 3600 * 1000).toISOString();

export const mockHistory = [
  { id: 1, text: 'आज weather बहुत अच्छा है, so let\'s go outside.', language: 'hi-en', duration: 8, createdAt: ago(1.5) },
  { id: 2, text: 'ನಾನು today college ಗೆ ಹೋಗಬೇಕು.', language: 'kn-en', duration: 6, createdAt: ago(5) },
  { id: 3, text: 'मुझे this project बहुत interesting लगता है.', language: 'hi-en', duration: 7, createdAt: ago(26) },
  { id: 4, text: 'The quarterly review meeting has been moved to Thursday afternoon.', language: 'en', duration: 12, createdAt: ago(30) },
  { id: 5, text: 'ನಾಳೆ meeting ಇದೆ, please send me the agenda before ten.', language: 'kn-en', duration: 14, createdAt: ago(52) },
  { id: 6, text: 'कल मैं office जाऊँगा और फिर client से मिलूँगा.', language: 'hi-en', duration: 11, createdAt: ago(75) },
  { id: 7, text: 'मैं कल सुबह जल्दी उठकर बाज़ार जाऊँगा.', language: 'hi', duration: 9, createdAt: ago(100) },
  { id: 8, text: 'ಇವತ್ತು ಮಳೆ ಬರುವ ಸಾಧ್ಯತೆ ಇದೆ, ಆದ್ದರಿಂದ ಛತ್ರಿ ತೆಗೆದುಕೊಳ್ಳಿ.', language: 'kn', duration: 10, createdAt: ago(130) },
  { id: 9, text: 'Let\'s record a short demo of the new dashboard for the team.', language: 'en', duration: 15, createdAt: ago(170) },
];

// Transcriptions per day for the last 7 days (oldest first).
export const mockWeeklyActivity = [3, 5, 2, 6, 4, 7, 4];
