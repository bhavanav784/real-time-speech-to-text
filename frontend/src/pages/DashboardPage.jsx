import { useMemo } from 'react';
import { FileText, Clock, Languages } from 'lucide-react';
import PageHeader from '../components/common/PageHeader.jsx';
import StatCard from '../components/dashboard/StatCard.jsx';
import ActivityChart from '../components/dashboard/ActivityChart.jsx';
import RecentActivity from '../components/dashboard/RecentActivity.jsx';
import LiveTranscription from '../components/live/LiveTranscription.jsx';
import { mockWeeklyActivity } from '../data/mockData.js';
import { formatDuration } from '../utils/format.js';

export default function DashboardPage({ history, defaultLanguage, onNavigate }) {
  const stats = useMemo(() => {
    const seconds = history.reduce((sum, h) => sum + h.duration, 0);
    const mixed = history.filter((h) => h.language.includes('-')).length;
    return { total: history.length, time: formatDuration(seconds), mixed };
  }, [history]);

  const recent = useMemo(
    () => [...history].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)).slice(0, 5),
    [history]
  );

  return (
    <>
      <PageHeader title="Dashboard" subtitle="Your transcription activity at a glance." />

      <div className="grid grid--stats">
        <StatCard icon={FileText} label="Total transcriptions" value={stats.total} hint="Sample data" />
        <StatCard icon={Clock} label="Total recording time" value={stats.time} hint="Sample data" />
        <StatCard icon={Languages} label="Mixed-language recordings" value={stats.mixed} hint="Sample data" />
      </div>

      <LiveTranscription defaultLanguage={defaultLanguage} />

      <div className="grid grid--two">
        <RecentActivity items={recent} onViewAll={() => onNavigate('history')} />
        <ActivityChart data={mockWeeklyActivity} />
      </div>
    </>
  );
}
