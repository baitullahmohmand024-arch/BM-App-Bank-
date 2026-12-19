import { ArrowRight, Download } from 'lucide-react';
import { AppIcon } from '../components/AppIcon';
import { formatBytes, formatTimestamp } from '../lib/utils';
import type { AppRecord, RouteView } from '../types';

interface ReleasesPageProps {
  apps: AppRecord[];
  onNavigate: (route: RouteView) => void;
}

export function ReleasesPage({ apps, onNavigate }: ReleasesPageProps) {
  const released = apps
    .filter((a) => Boolean(a.latestApkId && a.latestVersionName))
    .sort((a, b) => {
      const ta = a.latestReleasedAt?.toMillis?.() || a.updatedAt?.toMillis?.() || 0;
      const tb = b.latestReleasedAt?.toMillis?.() || b.updatedAt?.toMillis?.() || 0;
      return tb - ta;
    });

  const upcoming = apps.filter((a) => !a.latestApkId || !a.latestVersionName);

  return (
    <div className="mx-auto max-w-[1200px] px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
      <div className="border-b border-slate-200 pb-8 dark:border-[#183052]">
        <h1 className="text-3xl font-extrabold tracking-tight text-[#071426] sm:text-4xl dark:text-white">
          Latest Releases
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-slate-600 sm:text-base dark:text-slate-300">
          Track newly published Android APKs, release notes, file sizes, and direct download pages.
        </p>
      </div>

      <section className="mt-10">
        <h2 className="text-xl font-bold tracking-tight text-[#071426] dark:text-white">
          Published APK Builds
        </h2>

        {released.length === 0 ? (
          <div className="mt-4 rounded-xl border border-dashed border-slate-300 bg-white p-8 dark:border-[#243E63] dark:bg-[#10213B]">
            <p className="text-sm font-semibold text-[#152238] dark:text-white">
              No APK releases are live yet.
            </p>
            <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300">
              Publish your first Android package from the Admin Console. Once validated, every release appears here automatically with its changelog and direct download link.
            </p>
            <button
              type="button"
              onClick={() => onNavigate({ page: 'admin' })}
              className="mt-4 inline-flex cursor-pointer items-center gap-1.5 text-xs font-semibold text-[#2C5AA0] hover:underline dark:text-[#E9B84C]"
            >
              Go to Admin Console
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        ) : (
          <div className="mt-4 divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white dark:divide-white/10 dark:border-[#183052] dark:bg-[#10213B]">
            {released.map((app) => (
              <div
                key={app.slug}
                className="flex flex-col gap-4 p-6 sm:flex-row sm:items-start sm:justify-between"
              >
                <div className="flex items-start gap-4">
                  <AppIcon name={app.name} src={app.iconUrl} size="md" cropScale={app.iconCropScale} />
                  <div>
                    <h3 className="text-lg font-bold text-[#071426] dark:text-white">
                      {app.name}
                      <span className="ml-2 font-mono text-sm font-semibold text-[#2C5AA0] dark:text-[#E9B84C]">
                        v{app.latestVersionName}
                      </span>
                    </h3>
                    <p className="mt-0.5 text-xs text-slate-500 tabular-nums dark:text-slate-400">
                      Released {formatTimestamp(app.latestReleasedAt || app.updatedAt)}
                      <span aria-hidden="true" className="mx-1.5">·</span>
                      {formatBytes(app.latestSizeBytes)}
                      <span aria-hidden="true" className="mx-1.5">·</span>
                      {app.minAndroidVersion}
                    </p>
                    <p className="mt-3 max-w-2xl text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                      {app.latestReleaseNotes || 'Initial verified Android release.'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate({ page: 'app-detail', slug: app.slug })}
                  className="inline-flex cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg bg-[#071426] px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#10213B] dark:bg-[#E9B84C] dark:text-[#071426] dark:hover:bg-[#D4A236]"
                >
                  <Download className="h-3.5 w-3.5" />
                  View &amp; Download
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {upcoming.length > 0 && (
        <section className="mt-12">
          <h2 className="text-xl font-bold tracking-tight text-[#071426] dark:text-white">
            Upcoming Applications
          </h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
            Profiles prepared in BM Apps awaiting their initial signed APK upload.
          </p>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            {upcoming.map((app) => (
              <button
                key={app.slug}
                type="button"
                onClick={() => onNavigate({ page: 'app-detail', slug: app.slug })}
                className="flex cursor-pointer items-center gap-4 rounded-xl border border-slate-200 bg-white p-5 text-left transition-colors hover:border-[#2C5AA0]/50 dark:border-[#183052] dark:bg-[#10213B]"
              >
                <AppIcon name={app.name} src={app.iconUrl} size="md" cropScale={app.iconCropScale} />
                <div className="min-w-0 flex-1">
                  <p className="font-bold text-[#071426] dark:text-white">{app.name}</p>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    {app.category} · Pending first APK
                  </p>
                </div>
                <ArrowRight className="h-4 w-4 shrink-0 text-slate-400" />
              </button>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
