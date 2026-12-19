import {
  ArrowLeft,
  Check,
  Copy,
  Download,
  ExternalLink,
  History,
  Image as ImageIcon,
  Lock,
  ShieldAlert,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { AppIcon } from '../components/AppIcon';
import { useToast } from '../context/ToastContext';
import {
  buildDownloadFileName,
  formatBytes,
  formatTimestamp,
  sanitizeHref,
  truncateHash,
} from '../lib/utils';
import {
  fetchPublicVersionsForApp,
  recordApkDownloadEvent,
} from '../services/appsService';
import { resolveAppDownloadUrl, resolveVersionDownloadUrl } from '../services/uploadService';
import type { AppRecord, AppVersionRecord, RouteView } from '../types';

interface AppDetailPageProps {
  app: AppRecord | null;
  loading: boolean;
  onNavigate: (route: RouteView) => void;
  onDownloaded: (appId: string) => void;
}

export function AppDetailPage({ app, loading, onNavigate, onDownloaded }: AppDetailPageProps) {
  const { showToast } = useToast();
  const [versions, setVersions] = useState<AppVersionRecord[]>([]);
  const [versionsLoading, setVersionsLoading] = useState(false);
  const [copiedHash, setCopiedHash] = useState(false);
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);
  const [downloading, setDownloading] = useState(false);

  // Sync dynamic page title, meta description & JSON-LD for SEO
  useEffect(() => {
    if (!app) return;
    const prevTitle = document.title;
    document.title = `${app.name} — Download Android APK | BM Apps`;
    const metaDesc = document.querySelector('meta[name="description"]');
    const prevDesc = metaDesc?.getAttribute('content') || '';
    if (metaDesc) metaDesc.setAttribute('content', app.shortDescription);

    const scriptId = 'bm-app-jsonld';
    let script = document.getElementById(scriptId) as HTMLScriptElement | null;
    if (!script) {
      script = document.createElement('script');
      script.id = scriptId;
      script.type = 'application/ld+json';
      document.head.appendChild(script);
    }
    script.textContent = JSON.stringify({
      '@context': 'https://schema.org',
      '@type': 'SoftwareApplication',
      name: app.name,
      operatingSystem: app.minAndroidVersion || 'Android',
      applicationCategory: app.category,
      description: app.shortDescription,
      softwareVersion: app.latestVersionName || undefined,
      fileSize: app.latestSizeBytes > 0 ? formatBytes(app.latestSizeBytes) : undefined,
      offers: {
        '@type': 'Offer',
        price: '0',
        priceCurrency: 'USD',
      },
    });

    return () => {
      document.title = prevTitle;
      if (metaDesc && prevDesc) metaDesc.setAttribute('content', prevDesc);
      document.getElementById(scriptId)?.remove();
    };
  }, [app]);

  useEffect(() => {
    if (!app || app.isCatalogPlaceholder) {
      setVersions([]);
      return;
    }
    let active = true;
    setVersionsLoading(true);
    fetchPublicVersionsForApp(app.id)
      .then((list) => {
        if (active) setVersions(list);
      })
      .catch(() => {
        if (active) setVersions([]);
      })
      .finally(() => {
        if (active) setVersionsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [app?.id, app?.isCatalogPlaceholder]);

  if (loading) {
    return (
      <div className="mx-auto max-w-[1200px] px-4 py-12 sm:px-6 lg:px-8">
        <div className="h-48 animate-pulse rounded-2xl border border-slate-200 bg-white dark:border-[#183052] dark:bg-[#10213B]" />
      </div>
    );
  }

  if (!app) {
    return (
      <div className="mx-auto max-w-[1200px] px-4 py-20 text-center sm:px-6 lg:px-8">
        <h1 className="text-2xl font-bold text-[#071426] dark:text-white">Application not found</h1>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
          This application may have been unpublished or removed.
        </p>
        <button
          type="button"
          onClick={() => onNavigate({ page: 'apps' })}
          className="mt-6 cursor-pointer rounded-lg bg-[#071426] px-5 py-2.5 text-sm font-semibold text-white dark:bg-[#E9B84C] dark:text-[#071426]"
        >
          Back to Directory
        </button>
      </div>
    );
  }

  const hasApk = Boolean(app.latestApkId && app.latestVersionName);
  const safePrivacyUrl = sanitizeHref(app.privacyPolicyUrl);

  const handleCopyChecksum = async (hash: string) => {
    try {
      await navigator.clipboard.writeText(hash);
      setCopiedHash(true);
      showToast('SHA-256 checksum copied to clipboard.', 'success');
      window.setTimeout(() => setCopiedHash(false), 2000);
    } catch {
      showToast('Could not copy automatically. Select the hash text to copy.', 'error');
    }
  };

  const triggerDownload = async (
    apkId: string,
    versionId: string,
    versionName: string,
    directUrl?: string
  ) => {
    if ((!apkId && !directUrl) || downloading) return;
    setDownloading(true);
    const fileName = buildDownloadFileName(app.slug, versionName);
    const url = directUrl
      ? resolveVersionDownloadUrl({ apkId, downloadFileName: fileName, downloadUrl: directUrl }, fileName)
      : resolveAppDownloadUrl({ latestApkId: apkId, latestDownloadUrl: app.latestDownloadUrl }, fileName);

    try {
      const link = document.createElement('a');
      link.href = url;
      link.download = fileName;
      if (url.startsWith('http://') || url.startsWith('https://')) {
        link.rel = 'noopener noreferrer';
      }
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      await recordApkDownloadEvent(app, versionId, versionName);
      onDownloaded(app.id);
      showToast(`Download started: ${fileName}`, 'success');
    } finally {
      window.setTimeout(() => setDownloading(false), 600);
    }
  };

  return (
    <div className="mx-auto max-w-[1200px] px-4 py-10 sm:px-6 lg:px-8 lg:py-14">
      <button
        type="button"
        onClick={() => onNavigate({ page: 'apps' })}
        className="inline-flex cursor-pointer items-center gap-1.5 text-sm font-medium text-slate-600 transition-colors hover:text-[#071426] dark:text-slate-300 dark:hover:text-white"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Applications
      </button>

      {/* Primary Header Card */}
      <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 lg:p-10 dark:border-[#183052] dark:bg-[#10213B]">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
            <AppIcon name={app.name} src={app.iconUrl} size="xl" cropScale={app.iconCropScale} />
            <div className="min-w-0">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                {app.category}
                <span aria-hidden="true" className="mx-1.5">·</span>
                <span>{app.developerName}</span>
                {hasApk && (
                  <>
                    <span aria-hidden="true" className="mx-1.5">·</span>
                    <span className="font-mono tabular-nums text-[#2C5AA0] dark:text-[#E9B84C]">
                      v{app.latestVersionName}
                    </span>
                  </>
                )}
              </p>
              <h1 className="mt-1.5 text-3xl font-extrabold tracking-tight text-[#071426] sm:text-4xl dark:text-white">
                {app.name}
              </h1>
              <p className="mt-1 font-mono text-xs text-slate-500 dark:text-slate-400">
                {app.packageId}
              </p>
              <p className="mt-3 max-w-2xl text-sm leading-relaxed text-slate-600 sm:text-base dark:text-slate-300">
                {app.shortDescription}
              </p>
            </div>
          </div>

          <div className="flex w-full flex-col gap-3 sm:w-auto sm:min-w-[240px] lg:items-end">
            {hasApk ? (
              <button
                type="button"
                onClick={() =>
                  void triggerDownload(
                    app.latestApkId,
                    app.latestVersionId,
                    app.latestVersionName,
                    app.latestDownloadUrl
                  )
                }
                disabled={downloading}
                className="inline-flex min-h-[52px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#E9B84C] px-7 py-3.5 text-sm font-extrabold tracking-wide text-[#071426] transition-colors hover:bg-[#D4A236] disabled:opacity-70"
              >
                <Download className="h-4 w-4" />
                {downloading ? 'STARTING DOWNLOAD…' : 'DOWNLOAD APK'}
              </button>
            ) : (
              <div className="w-full rounded-xl border border-slate-200 bg-[#F5F7FA] px-5 py-3.5 text-center dark:border-white/10 dark:bg-[#071426]">
                <p className="text-xs font-bold tracking-wide text-slate-600 dark:text-slate-300">
                  APK PENDING PUBLICATION
                </p>
                <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                  No APK binary has been uploaded yet.
                </p>
              </div>
            )}

            <p className="text-center text-xs text-slate-500 lg:text-right dark:text-slate-400">
              {hasApk
                ? `${formatBytes(app.latestSizeBytes)} · Direct HTTPS · No ads`
                : 'Placeholder profile awaiting first verified build'}
            </p>
          </div>
        </div>

        {/* Metadata strip */}
        <dl className="mt-8 grid grid-cols-2 gap-6 border-t border-slate-200 pt-6 sm:grid-cols-4 dark:border-white/10">
          <div>
            <dt className="text-xs font-medium text-slate-500 dark:text-slate-400">Latest Version</dt>
            <dd className="mt-1 font-mono text-sm font-semibold tabular-nums text-[#071426] dark:text-white">
              {hasApk ? `${app.latestVersionName} (${app.latestVersionCode})` : 'Not released'}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-medium text-slate-500 dark:text-slate-400">File Size</dt>
            <dd className="mt-1 font-mono text-sm font-semibold tabular-nums text-[#071426] dark:text-white">
              {hasApk ? formatBytes(app.latestSizeBytes) : '—'}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-medium text-slate-500 dark:text-slate-400">Compatibility</dt>
            <dd className="mt-1 text-sm font-semibold text-[#071426] dark:text-white">
              {app.minAndroidVersion || 'Android 8.0+'}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-medium text-slate-500 dark:text-slate-400">Last Updated</dt>
            <dd className="mt-1 text-sm font-semibold text-[#071426] dark:text-white">
              {hasApk ? formatTimestamp(app.latestReleasedAt || app.updatedAt) : 'Pending'}
            </dd>
          </div>
        </dl>
      </section>

      <div className="mt-10 grid gap-10 lg:grid-cols-12">
        {/* Main Column */}
        <div className="space-y-10 lg:col-span-8">
          {/* Screenshots Gallery */}
          <section>
            <h2 className="text-xl font-bold tracking-tight text-[#071426] dark:text-white">
              Screenshots
            </h2>
            {app.screenshots && app.screenshots.length > 0 ? (
              <div className="mt-4 flex gap-4 overflow-x-auto pb-2">
                {app.screenshots.map((shot, idx) => {
                  const safeShot = sanitizeHref(shot);
                  if (!safeShot) return null;
                  return (
                    <button
                      key={`${safeShot}-${idx}`}
                      type="button"
                      onClick={() => setLightboxUrl(safeShot)}
                      className="h-72 w-40 shrink-0 cursor-pointer overflow-hidden rounded-xl border border-slate-200 bg-slate-100 transition-transform hover:scale-[1.02] dark:border-[#183052] dark:bg-[#10213B]"
                    >
                      <img
                        src={safeShot}
                        alt={`${app.name} screenshot ${idx + 1}`}
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover"
                      />
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="mt-4 flex items-center gap-4 rounded-xl border border-dashed border-slate-300 bg-white p-6 dark:border-[#243E63] dark:bg-[#10213B]">
                <ImageIcon className="h-6 w-6 shrink-0 text-slate-400" />
                <p className="text-sm text-slate-600 dark:text-slate-300">
                  No screenshots have been uploaded for {app.name} yet. Upload PNG, JPEG, or WebP screenshots in the Admin Console.
                </p>
              </div>
            )}
          </section>

          {/* Description */}
          <section>
            <h2 className="text-xl font-bold tracking-tight text-[#071426] dark:text-white">
              About {app.name}
            </h2>
            <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-slate-700 sm:text-base dark:text-slate-300">
              {app.fullDescription}
            </p>
          </section>

          {/* Features */}
          {app.features && app.features.length > 0 && (
            <section>
              <h2 className="text-xl font-bold tracking-tight text-[#071426] dark:text-white">
                Key Features
              </h2>
              <ul className="mt-4 grid gap-3 sm:grid-cols-2">
                {app.features.map((feat, idx) => (
                  <li
                    key={idx}
                    className="flex items-start gap-2.5 rounded-lg border border-slate-200 bg-white p-4 text-sm text-slate-700 dark:border-[#183052] dark:bg-[#10213B] dark:text-slate-200"
                  >
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#2C5AA0] dark:text-[#E9B84C]" />
                    <span>{feat}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* What's New */}
          <section>
            <h2 className="text-xl font-bold tracking-tight text-[#071426] dark:text-white">
              What&apos;s New
            </h2>
            <div className="mt-3 rounded-xl border border-slate-200 bg-white p-6 text-sm leading-relaxed text-slate-700 dark:border-[#183052] dark:bg-[#10213B] dark:text-slate-300">
              {hasApk && app.latestReleaseNotes
                ? app.latestReleaseNotes
                : 'Release notes will be displayed here as soon as the first APK build is published.'}
            </div>
          </section>

          {/* Version History */}
          <section>
            <div className="flex items-center gap-2">
              <History className="h-5 w-5 text-[#2C5AA0] dark:text-[#E9B84C]" />
              <h2 className="text-xl font-bold tracking-tight text-[#071426] dark:text-white">
                Version History
              </h2>
            </div>

            {versionsLoading ? (
              <div className="mt-4 h-24 animate-pulse rounded-xl bg-white dark:bg-[#10213B]" />
            ) : versions.length === 0 ? (
              <p className="mt-3 rounded-xl border border-dashed border-slate-300 bg-white p-6 text-sm text-slate-600 dark:border-[#243E63] dark:bg-[#10213B] dark:text-slate-300">
                No published versions recorded yet.
              </p>
            ) : (
              <div className="mt-4 divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white dark:divide-white/10 dark:border-[#183052] dark:bg-[#10213B]">
                {versions.map((ver) => (
                  <div
                    key={ver.id}
                    className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-[#071426] dark:text-white">
                        Version {ver.versionName}
                        <span className="ml-2 font-mono text-xs font-normal text-slate-500">
                          {ver.isLatest ? 'Latest release' : 'Previous release'}
                        </span>
                      </p>
                      <p className="mt-1 text-xs text-slate-500 tabular-nums dark:text-slate-400">
                        {formatTimestamp(ver.releasedAt || ver.createdAt)}
                        <span aria-hidden="true" className="mx-1.5">·</span>
                        {formatBytes(ver.sizeBytes)}
                        <span aria-hidden="true" className="mx-1.5">·</span>
                        {ver.minAndroidVersion}
                      </p>
                      {ver.releaseNotes && (
                        <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                          {ver.releaseNotes}
                        </p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        void triggerDownload(ver.apkId, ver.id, ver.versionName, ver.downloadUrl)
                      }
                      className="inline-flex cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-semibold text-[#152238] transition-colors hover:border-[#2C5AA0] hover:text-[#2C5AA0] dark:border-white/15 dark:text-white dark:hover:border-[#E9B84C] dark:hover:text-[#E9B84C]"
                    >
                      <Download className="h-3.5 w-3.5" />
                      Download
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Sidebar Column */}
        <aside className="space-y-6 lg:col-span-4">
          {/* SHA-256 Checksum & Verification */}
          <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-[#183052] dark:bg-[#10213B]">
            <div className="flex items-center gap-2 text-sm font-bold text-[#071426] dark:text-white">
              {hasApk ? (
                <ShieldCheck className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
              ) : (
                <ShieldAlert className="h-4 w-4 text-slate-400" />
              )}
              <span>SHA-256 File Checksum</span>
            </div>

            {hasApk && app.latestSha256 ? (
              <>
                <div className="mt-3 rounded-lg bg-[#F5F7FA] p-3 font-mono text-[11px] break-all text-slate-700 dark:bg-[#071426] dark:text-slate-300">
                  {app.latestSha256}
                </div>
                <button
                  type="button"
                  onClick={() => void handleCopyChecksum(app.latestSha256)}
                  className="mt-3 inline-flex cursor-pointer items-center gap-1.5 text-xs font-semibold text-[#2C5AA0] hover:underline dark:text-[#E9B84C]"
                >
                  {copiedHash ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  {copiedHash ? 'Copied checksum' : `Copy ${truncateHash(app.latestSha256)}`}
                </button>
                <p className="mt-3 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
                  This package passed automated container and heuristic inspection. Automated scanning cannot guarantee complete safety.
                </p>
              </>
            ) : (
              <p className="mt-3 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                A SHA-256 checksum will be generated and displayed automatically once the APK binary is uploaded.
              </p>
            )}
          </div>

          {/* Permissions */}
          <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-[#183052] dark:bg-[#10213B]">
            <div className="flex items-center gap-2 text-sm font-bold text-[#071426] dark:text-white">
              <Lock className="h-4 w-4 text-[#2C5AA0] dark:text-[#E9B84C]" />
              <span>App Permissions</span>
            </div>
            {app.permissions && app.permissions.length > 0 ? (
              <ul className="mt-3 space-y-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                {app.permissions.map((perm, idx) => (
                  <li key={idx} className="border-t border-slate-100 pt-2 first:border-0 first:pt-0 dark:border-white/10">
                    {perm}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
                No special permissions documented yet.
              </p>
            )}
          </div>

          {/* Developer & Links */}
          <div className="rounded-xl border border-slate-200 bg-white p-6 text-xs dark:border-[#183052] dark:bg-[#10213B]">
            <h3 className="text-sm font-bold text-[#071426] dark:text-white">Developer &amp; Links</h3>
            <dl className="mt-3 space-y-2.5 text-slate-600 dark:text-slate-300">
              <div>
                <dt className="text-slate-400">Developer</dt>
                <dd className="mt-0.5 font-medium text-[#152238] dark:text-white">{app.developerName}</dd>
              </div>
              {app.developerEmail && (
                <div>
                  <dt className="text-slate-400">Support Contact</dt>
                  <dd className="mt-0.5 font-medium">{app.developerEmail}</dd>
                </div>
              )}
              <div>
                <dt className="text-slate-400">Recorded Downloads</dt>
                <dd className="mt-0.5 font-mono tabular-nums font-medium text-[#152238] dark:text-white">
                  {hasApk ? app.totalDownloads.toLocaleString() : '0'}
                </dd>
              </div>
              <div>
                <dt className="text-slate-400">Privacy Policy</dt>
                <dd className="mt-0.5">
                  {safePrivacyUrl ? (
                    <a
                      href={safePrivacyUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-semibold text-[#2C5AA0] hover:underline dark:text-[#E9B84C]"
                    >
                      View policy
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onNavigate({ page: 'privacy' })}
                      className="cursor-pointer font-semibold text-[#2C5AA0] hover:underline dark:text-[#E9B84C]"
                    >
                      BM Apps Privacy Policy
                    </button>
                  )}
                </dd>
              </div>
              {hasApk && (
                <div className="border-t border-slate-100 pt-2.5 dark:border-white/10">
                  <dt className="text-slate-400">Update-Check API</dt>
                  <dd className="mt-1 rounded bg-[#F5F7FA] px-2 py-1.5 font-mono text-[10px] break-all text-slate-600 dark:bg-[#071426] dark:text-slate-300">
                    /api/v1/apps/{app.slug}/latest
                  </dd>
                </div>
              )}
            </dl>
          </div>
        </aside>
      </div>

      {/* Screenshot Lightbox */}
      {lightboxUrl && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#071426]/90 p-6"
          onClick={() => setLightboxUrl(null)}
        >
          <button
            type="button"
            onClick={() => setLightboxUrl(null)}
            aria-label="Close preview"
            className="absolute top-5 right-5 rounded-full bg-white/10 p-2 text-white hover:bg-white/20"
          >
            <X className="h-5 w-5" />
          </button>
          <img
            src={lightboxUrl}
            alt="Screenshot preview"
            referrerPolicy="no-referrer"
            className="max-h-[85vh] max-w-full rounded-xl object-contain"
          />
        </div>
      )}
    </div>
  );
}
