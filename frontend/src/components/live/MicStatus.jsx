const COPY = {
  idle: ['Microphone off', 'idle'],
  requesting: ['Waiting for permission', 'wait'],
  active: ['Microphone on', 'live'],
  denied: ['Access blocked', 'error'],
  unsupported: ['Not supported', 'error'],
  error: ['Microphone unavailable', 'error'],
};

export default function MicStatus({ status }) {
  const [label, tone] = COPY[status] ?? COPY.idle;
  return (
    <span className={`mic-status mic-status--${tone}`} role="status">
      <span className="mic-status__dot" aria-hidden="true" />
      {label}
    </span>
  );
}
