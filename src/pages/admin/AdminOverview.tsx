import { ArrowUpRight, Plus, Rocket } from 'lucide-react';
import { AppIcon } from '../../components/AppIcon';
import { formatTimestamp } from '../../lib/utils';
import type { AppRecord, AuditLogRecord, UploadedApkResponse } from '../../types';

interface AdminOverviewProps {
  apps: AppRecord[];
  auditLogs: AuditLogRecord[];
  storedApks: UploadedApkResponse[];
  totalPublishedVersions: number;
  initializingCore: boolean;
  onInitializeCoreApps: () => void;
  onCreateNewApp: () => void;
  onOpenVersions: (app: AppRecord) => void;
  onOpenSecurity: () => void;
}

export function AdminOverview({
  apps,
  auditLogs,
  storedApks,
  totalPublishedVersions,
  initializingCore,
  onInitializeCoreApps,
  onCreateNewApp,
  onOpenVersions,
  onOpenSecurity,
}: AdminOverviewProps) {
  const totalDownloads = apps.reduce((sum, app) => sum + (app.totalDownloads || 0), 0);
  const quarantinedCount = storedApks.filter((a) => a.scanStatus === 'quarantined').length;

  const mostDownloaded = [...apps]
    .sort((a, b) => b.totalDownloads - a.totalDownloads)
    .slice(0, 5);

  const recentApps = [...apps]
    .sort((a, b) => (b.updatedAt?.toMillis?.() || 0) - (a.updatedAt?.toMillis?.() || 0))
    .slice(0, 5);

  return (
    <div className="space-y-8">
      <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#071426] dark:text-white">
            Dashboard Overview
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
            Manage BM Apps listings, APK releases, verification status, and download analytics.
          </p>
        </div>
        <button
          type="button"
          onClick={onCreateNewApp}
          className="inline-flex cursor-pointer items-center gap-2 whitespace-nowrap shrink-0 rounded-lg bg-[#071426] px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#10213B] dark:bg-[#E9B84C] dark:text-[#071426] dark:hover:bg-[#D4A236]"
        >
          <Plus className="h-4 w-4" />
          Add New Application
        </button>
      </div>

      {/* Explicit one-time bootstrap banner when Firestore has no apps yet */}
      {apps.length === 0 && (
        <div className="flex flex-col items-start justify-between gap-4 rounded-xl border border-[#E9B84C]/50 bg-[#071426] p-6 text-white sm:flex-row sm:items-center">
          <div className="max-w-xl">
            <h2 className="text-base font-bold">Initialize flagship BM Apps records</h2>
            <p className="mt-1 text-sm text-slate-300">
              Your database currently has no application records. Seed TailorMate, RestaurantOS,
              Hostel Friend, and BM News as unpublished drafts ready for real APK uploads.
            </p>
          </div>
          <button
            type="button"
            disabled={initializingCore}
            onClick={onInitializeCoreApps}
            className="inline-flex cursor-pointer items-center gap-2 whitespace-nowrap shrink-0 rounded-lg bg-[#E9B84C] px-4 py-2.5 text-xs font-bold text-[#071426] hover:bg-[#D4A236] disabled:opacity-60"
          >
            <Rocket className="h-4 w-4" />
            {initializingCore ? 'Initializing...' : 'Initialize Core 4 Apps'}
          </button>
        </div>
      )}

      {/* KPI Metrics Grid */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-[#183052] dark:bg-[#10213B]">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Total Applications</p>
          <p className="mt-2 font-mono text-3xl font-bold tabular-nums text-[#071426] dark:text-white">
            {apps.length}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {apps.filter((a) => a.status === 'published').length} published
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-[#183052] dark:bg-[#10213B]">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Total Downloads</p>
          <p className="mt-2 font-mono text-3xl font-bold tabular-nums text-[#071426] dark:text-white">
            {totalDownloads.toLocaleString()}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Recorded across all APKs</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-[#183052] dark:bg-[#10213B]">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Published Versions</p>
          <p className="mt-2 font-mono text-3xl font-bold tabular-nums text-[#071426] dark:text-white">
            {totalPublishedVersions}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {storedApks.filter((a) => a.scanStatus === 'clean').length} clean binaries stored
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenSecurity}
          className="cursor-pointer rounded-xl border border-slate-200 bg-white p-5 text-left transition-colors hover:border-[#2C5AA0]/50 dark:border-[#183052] dark:bg-[#10213B] dark:hover:border-[#E9B84C]/50"
        >
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Quarantined Files</p>
          <p
            className={`mt-2 font-mono text-3xl font-bold tabular-nums ${
              quarantinedCount > 0
                ? 'text-amber-600 dark:text-amber-400'
                : 'text-[#071426] dark:text-white'
            }`}
          >
            {quarantinedCount}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {quarantinedCount > 0 ? 'Review required' : 'All uploaded APKs clear'}
          </p>
        </button>
      </div>

      {/* Split tables */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-[#183052] dark:bg-[#10213B]">
          <h2 className="text-base font-bold text-[#071426] dark:text-white">
            Recently Managed Applications
          </h2>
          {recentApps.length === 0 ? (
            <p className="mt-4 text-sm text-slate-500 dark:text-slate-400">
              No applications stored yet.
            </p>
          ) : (
            <div className="mt-4 divide-y divide-slate-100 dark:divide-white/10">
              {recentApps.map((app) => (
                <div key={app.id} className="flex items-center gap-3 py-3">
                  <AppIcon name={app.name} src={app.iconUrl} size="sm" cropScale={app.iconCropScale} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-[#152238] dark:text-white">
                      {app.name}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {app.status}
                      <span aria-hidden="true" className="mx-1.5">·</span>
                      {app.latestVersionName ? `v${app.latestVersionName}` : 'No APK'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenVersions(app)}
                    className="inline-flex cursor-pointer items-center gap-1 text-xs font-semibold text-[#2C5AA0] hover:underline dark:text-[#E9B84C]"
                  >
                    Versions
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-[#183052] dark:bg-[#10213B]">
          <h2 className="text-base font-bold text-[#071426] dark:text-white">
            Most Downloaded Applications
          </h2>
          {mostDownloaded.length === 0 ? (
            <p className="mt-4 text-sm text-slate-500 dark:text-slate-400">
              Download counts appear after apps are created and downloaded.
            </p>
          ) : (
            <div className="mt-4 divide-y divide-slate-100 dark:divide-white/10">
              {mostDownloaded.map((app) => (
                <div key={app.id} className="flex items-center justify-between gap-3 py-3 text-sm">
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-[#152238] dark:text-white">{app.name}</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">{app.category}</p>
                  </div>
                  <span className="font-mono text-xs font-semibold tabular-nums text-[#071426] dark:text-[#E9B84C]">
                    {app.totalDownloads.toLocaleString()}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Recent Publishing Activity */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-[#183052] dark:bg-[#10213B]">
        <h2 className="text-base font-bold text-[#071426] dark:text-white">
          Recent Publishing Activity
        </h2>
        {auditLogs.length === 0 ? (
          <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">
            Actions such as creating apps, uploading APKs, and publishing releases will appear here.
          </p>
        ) : (
          <div className="mt-4 divide-y divide-slate-100 dark:divide-white/10">
            {auditLogs.slice(0, 8).map((log) => (
              <div key={log.id} className="flex flex-col justify-between gap-1 py-3 sm:flex-row sm:items-center">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-[#152238] dark:text-white">{log.summary}</p>
                  <p className="font-mono text-[11px] text-slate-400">
                    {log.action} · {log.actorEmail}
                  </p>
                </div>
                <span className="shrink-0 text-xs text-slate-500 tabular-nums dark:text-slate-400">
                  {formatTimestamp(log.createdAt)}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
