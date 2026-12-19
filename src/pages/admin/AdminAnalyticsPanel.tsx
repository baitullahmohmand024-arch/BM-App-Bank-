import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatTimestamp } from '../../lib/utils';
import type { AppRecord, DownloadEventRecord } from '../../types';

interface AdminAnalyticsPanelProps {
  apps: AppRecord[];
  events: DownloadEventRecord[];
}

export function AdminAnalyticsPanel({ apps, events }: AdminAnalyticsPanelProps) {
  const totalDownloads = apps.reduce((sum, a) => sum + (a.totalDownloads || 0), 0);

  // Aggregate downloads by app
  const byAppMap = new Map<string, number>();
  for (const app of apps) {
    byAppMap.set(app.name, app.totalDownloads || 0);
  }
  const byAppData = Array.from(byAppMap.entries())
    .map(([name, downloads]) => ({ name, downloads }))
    .sort((a, b) => b.downloads - a.downloads)
    .slice(0, 8);

  // Aggregate downloads over the last 14 UTC dates
  const byDateMap = new Map<string, number>();
  for (let i = 13; i >= 0; i -= 1) {
    const d = new Date(Date.now() - i * 86_400_000);
    const key = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(
      d.getUTCDate()
    ).padStart(2, '0')}`;
    byDateMap.set(key, 0);
  }
  for (const ev of events) {
    if (byDateMap.has(ev.dateKey)) {
      byDateMap.set(ev.dateKey, (byDateMap.get(ev.dateKey) || 0) + 1);
    }
  }
  const byDateData = Array.from(byDateMap.entries()).map(([date, count]) => ({
    date: date.slice(5),
    downloads: count,
  }));

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#071426] dark:text-white">
          Download Analytics
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
          Real anonymized download counts collected directly from APK download clicks.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-[#183052] dark:bg-[#10213B]">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Cumulative Downloads</p>
          <p className="mt-2 font-mono text-3xl font-bold tabular-nums text-[#071426] dark:text-white">
            {totalDownloads.toLocaleString()}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-[#183052] dark:bg-[#10213B]">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Logged Events (Last 500)</p>
          <p className="mt-2 font-mono text-3xl font-bold tabular-nums text-[#071426] dark:text-white">
            {events.length.toLocaleString()}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-[#183052] dark:bg-[#10213B]">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Top Application</p>
          <p className="mt-2 truncate text-xl font-bold text-[#071426] dark:text-white">
            {byAppData[0]?.downloads ? byAppData[0].name : 'No downloads yet'}
          </p>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-[#183052] dark:bg-[#10213B]">
          <h2 className="text-base font-bold text-[#071426] dark:text-white">
            Downloads by Date (14 Days)
          </h2>
          <div className="mt-4 h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={byDateData}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.25)" />
                <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#64748b' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} />
                <Tooltip />
                <Area
                  type="monotone"
                  dataKey="downloads"
                  stroke="#2C5AA0"
                  fill="#E9B84C"
                  fillOpacity={0.28}
                  strokeWidth={2}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-[#183052] dark:bg-[#10213B]">
          <h2 className="text-base font-bold text-[#071426] dark:text-white">
            Downloads by Application
          </h2>
          <div className="mt-4 h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={byAppData}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.25)" />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#64748b' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} />
                <Tooltip />
                <Bar dataKey="downloads" fill="#071426" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Recent Download Activity */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-[#183052] dark:bg-[#10213B]">
        <h2 className="text-base font-bold text-[#071426] dark:text-white">
          Recent Download Activity
        </h2>
        {events.length === 0 ? (
          <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">
            No APK downloads have been recorded yet. Counters and charts populate strictly from real visitor downloads.
          </p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 text-xs font-semibold text-slate-500 dark:border-white/10 dark:text-slate-400">
                <tr>
                  <th className="py-2 pr-4">Application</th>
                  <th className="py-2 pr-4">Version</th>
                  <th className="py-2 pr-4">Date Key</th>
                  <th className="py-2 text-right">Recorded</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-white/10">
                {events.slice(0, 25).map((ev) => (
                  <tr key={ev.id}>
                    <td className="py-2.5 pr-4 font-semibold text-[#152238] dark:text-white">
                      {ev.appName}
                    </td>
                    <td className="py-2.5 pr-4 font-mono text-xs text-[#2C5AA0] dark:text-[#E9B84C]">
                      v{ev.versionName}
                    </td>
                    <td className="py-2.5 pr-4 font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
                      {ev.dateKey}
                    </td>
                    <td className="py-2.5 text-right text-xs tabular-nums text-slate-500 dark:text-slate-400">
                      {formatTimestamp(ev.createdAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
