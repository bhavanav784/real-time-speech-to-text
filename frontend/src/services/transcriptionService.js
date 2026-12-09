/**
 * Integration point for real-time transcription (PR 3 / PR 4).
 *
 * NO speech recognition happens in this PR. This module only documents the
 * contract the UI expects, so the backend can be plugged in without
 * touching the components.
 *
 * Planned contract:
 *   const session = startTranscriptionSession({
 *     stream,        // MediaStream from useMicrophone
 *     language,      // 'auto' | 'en' | 'hi' | 'kn'
 *     onPartial,     // (text) => void   interim text while speaking
 *     onFinal,       // (text) => void   confirmed text segment
 *     onError,       // (error) => void
 *   });
 *   session.stop();
 */
export const SPEECH_SERVICE_CONNECTED = false;

export function startTranscriptionSession() {
  return null; // Not implemented yet.
}
