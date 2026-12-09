/**
 * Talks to the SpeechFlow backend for real-time transcription (PR 3).
 *
 *   getSpeechStatus()            GET  {API}/api/speech/status      -> state of the Python speech service
 *   openTranscriptionSocket()    WS   {API}/ws/transcribe          -> live audio in, text out
 *
 * Protocol of the socket (JSON text messages; audio is sent as binary 16 kHz mono 16-bit PCM):
 *   browser -> server  {"type":"start","language":"auto"|"en"|"hi"|"kn"|...}, <audio>..., {"type":"stop"}
 *   server  -> browser {"type":"ready"} {"type":"update","committed","partial","language",...}
 *                      {"type":"error","code","message","fatal"} {"type":"stopped"}
 */
const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:4000').replace(/\/+$/, '');
const WS_URL = import.meta.env.VITE_WS_URL || `${API_URL.replace(/^http/, 'ws')}/ws/transcribe`;
export const SPEECH_SERVICE_CONNECTED = false;
/** Never throws. { reachable, ready, status, model, ... } or { reachable:false, status:'backend-unreachable' }. */
export async function getSpeechStatus() {
  try {
    const res = await fetch(`${API_URL}/api/speech/status`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return (await res.json()).speechService;
  } catch {
    return { reachable: false, ready: false, status: 'backend-unreachable' };
  }
}

/**
 * Callbacks: onReady(info) | onUpdate(update) | onError({code,message,fatal}) | onStopped() | onClose({opened,byUs})
 * Returns { sendAudio(arrayBuffer), stop(), close() }.
 */
export function openTranscriptionSocket({ language, onReady, onUpdate, onError, onStopped, onClose }) {
  const ws = new WebSocket(WS_URL);
  ws.binaryType = 'arraybuffer';
  let opened = false;
  let closedByUs = false;

  ws.onopen = () => {
    opened = true;
    ws.send(JSON.stringify({ type: 'start', language }));
  };
  ws.onmessage = (event) => {
    if (typeof event.data !== 'string') return;
    let message;
    try {
      message = JSON.parse(event.data);
    } catch {
      return;
    }
    if (message.type === 'ready') onReady?.(message);
    else if (message.type === 'update') onUpdate?.(message);
    else if (message.type === 'error') onError?.({ code: message.code, message: message.message, fatal: message.fatal !== false });
    else if (message.type === 'stopped') onStopped?.();
  };
  ws.onerror = () => {
    if (!opened) {
      onError?.({
        code: 'BACKEND_UNREACHABLE',
        message: `Cannot connect to the SpeechFlow backend at ${WS_URL}. Make sure it is running (npm run dev in the backend folder).`,
        fatal: true,
      });
    }
  };
  ws.onclose = () => onClose?.({ opened, byUs: closedByUs });

  return {
    sendAudio(buffer) {
      if (ws.readyState === WebSocket.OPEN) ws.send(buffer);
    },
    stop() {
      if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify({ type: 'stop' }));
    },
    close() {
      closedByUs = true;
      if (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING) ws.close();
    },
  };
}
