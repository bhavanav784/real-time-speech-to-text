export default function StatCard({ icon: Icon, label, value, hint }) {
  return (
    <section className="card stat">
      <span className="stat__icon">
        <Icon size={18} aria-hidden="true" />
      </span>
      <p className="stat__label">{label}</p>
      <p className="stat__value">{value}</p>
      {hint && <p className="stat__hint">{hint}</p>}
    </section>
  );
}
