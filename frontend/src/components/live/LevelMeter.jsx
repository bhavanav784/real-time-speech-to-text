const SHAPE = [0.35, 0.6, 0.45, 0.8, 0.55, 1, 0.7, 0.9, 0.5, 0.75, 0.4, 0.85, 0.6, 0.95, 0.5, 0.7, 0.4, 0.65, 0.35, 0.5];

// Shows the real microphone input level (0..1).
export default function LevelMeter({ level, active }) {
  return (
    <div className={`meter ${active ? 'meter--on' : ''}`} aria-hidden="true">
      {SHAPE.map((s, i) => (
        <span key={i} style={{ height: `${active ? 12 + level * s * 88 : 12}%` }} />
      ))}
    </div>
  );
}
