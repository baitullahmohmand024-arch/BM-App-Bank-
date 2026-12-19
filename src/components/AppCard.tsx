import { ArrowRight } from 'lucide-react';
import { formatBytes, formatTimestamp } from '../lib/utils';
import type { AppRecord } from '../types';
import { AppIcon } from './AppIcon';

interface AppCardProps {
  app: AppRecord;
  onSelect: (slug: string) => void;
}

export function AppCard({ app, onSelect }: AppCardProps) {
  const hasApk = Boolean(app.latestApkId && app.latestVersionName);

  return (
    <article
      onClick={() => onSelect(app.slug)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelect(app.slug);
        }
      }}
      role="button"
      tabIndex={0}
      className="group flex h-full cursor-pointer flex-col rounded-xl border border-slate-200 bg-white p-6 transition-all duration-200 hover:-translate-y-0.5 hover:border-[#2C5AA0]/40 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E9B84C] dark:border-[#183052] dark:bg-[#10213B] dark:hover:border-[#E9B84C]/50"
    >
      <div className="flex items-start gap-4">
        <AppIcon
          name={app.name}
          src={app.iconUrl}
          size="md"
          cropScale={app.iconCropScale}
        />
        <div className="min-w-0 flex-1">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {app.category}
            <span aria-hidden="true" className="mx-1.5">·</span>
            <span className={hasApk ? 'font-mono tabular-nums text-[#2C5AA0] dark:text-[#E9B84C]' : ''}>
              {hasApk ? `v${app.latestVersionName}` : 'Pending APK'}
            </span>
          </p>
          <h3 className="mt-1 truncate text-lg font-bold tracking-tight text-[#152238] transition-colors group-hover:text-[#2C5AA0] dark:text-white dark:group-hover:text-[#E9B84C]">
            {app.name}
          </h3>
          <p className="mt-0.5 truncate font-mono text-[11px] text-slate-400 dark:text-slate-500">
            {app.packageId}
          </p>
        </div>
      </div>

      <p className="mt-4 flex-1 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
        {app.shortDescription}
      </p>

      <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4 text-xs text-slate-500 dark:border-white/10 dark:text-slate-400">
        <div className="flex items-center gap-2 tabular-nums">
          <span>{hasApk ? formatBytes(app.latestSizeBytes) : 'No file yet'}</span>
          {hasApk && (
            <>
              <span aria-hidden="true">·</span>
              <span>{formatTimestamp(app.latestReleasedAt || app.updatedAt)}</span>
            </>
          )}
        </div>
        <span className="inline-flex items-center gap-1 font-semibold text-[#071426] transition-transform group-hover:translate-x-0.5 dark:text-[#E9B84C]">
          Details
          <ArrowRight className="h-3.5 w-3.5" />
        </span>
      </div>
    </article>
  );
}
