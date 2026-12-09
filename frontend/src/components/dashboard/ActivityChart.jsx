export default function ActivityChart({ data }) {
  const max = Math.max(...data, 1);
  const labels = data.map((_, i) => {
    const back = data.length - 1 - i;
    if (back === 0) return 'Today';
    return new Date(Date.now() - back * 86400000).toLocaleDateString('en-US', { weekday: 'short' });
  });

  return (
    <section className="card">
      <h2 className="card__title">Last 7 days</h2>
      <p className="card__sub">Transcriptions per day (sample data)</p>
      <div className="chart" role="img" aria-label="Bar chart of transcriptions per day over the last seven days">
        {data.map((v, i) => (
          <div className="chart__col" key={i}>
            <span className="chart__val">{v}</span>
            <div className="chart__bar" style={{ height: `${(v / max) * 100}%` }} />
            <span className="chart__lbl">{labels[i]}</span>
          </div>
        ))}
      </div>
    </section>
  );
}
