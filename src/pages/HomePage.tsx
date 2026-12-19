import { ArrowRight, Download, Search, ShieldCheck } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { AppCard } from '../components/AppCard';
import { AppIcon } from '../components/AppIcon';
import { HERO_IMAGE_URL } from '../data/catalog';
import { formatBytes, formatTimestamp } from '../lib/utils';
import { APP_CATEGORIES, type AppRecord, type RouteView } from '../types';

interface HomePageProps {
  apps: AppRecord[];
  loading: boolean;
  onNavigate: (route: RouteView) => void;
}

const VALUE_PILLARS = [
  {
    index: '01.',
    title: 'Direct APK Delivery',
    body: 'Every release downloads straight from BM Apps over HTTPS with clean filenames—never wrapped in ad networks, download managers, or pop-up redirects.',
  },
  {
    index: '02.',
    title: 'Verified File Integrity',
    body: 'Each uploaded APK receives a SHA-256 checksum calculated server-side so you can confirm the package matches the exact published build.',
  },
  {
    index: '03.',
    title: 'Complete Version History',
    body: 'Previous stable releases remain archived alongside clear changelogs and minimum Android compatibility notes whenever new versions roll out.',
  },
  {
    index: '04.',
    title: 'Zero Forced Accounts',
    body: 'Visitors browse, inspect permissions, verify checksums, and download published Android applications freely without creating an account.',
  },
];

export function HomePage({ apps, loading, onNavigate }: HomePageProps) {
  const [searchTerm, setSearchTerm] = useState('');

  const featuredApps = apps.filter((a) => a.featured).slice(0, 4);
  const displayFeatured = featuredApps.length > 0 ? featuredApps : apps.slice(0, 4);

  const publishedWithApk = apps.filter((a) => Boolean(a.latestApkId && a.latestVersionName));
  const recentlyUpdated = [...publishedWithApk]
    .sort((a, b) => {
      const ta = a.latestReleasedAt?.toMillis?.() || a.updatedAt?.toMillis?.() || 0;
      const tb = b.latestReleasedAt?.toMillis?.() || b.updatedAt?.toMillis?.() || 0;
      return tb - ta;
    })
    .slice(0, 4);

  const popularApps = [...apps]
    .sort((a, b) => b.totalDownloads - a.totalDownloads)
    .slice(0, 4);

  const handleSearchSubmit = (e: FormEvent) => {
    e.preventDefault();
    onNavigate({ page: 'apps', query: searchTerm.trim() });
  };

  const countByCategory = (category: string) =>
    apps.filter((a) => a.category === category).length;

  return (
    <div>
      {/* Hero Section */}
      <section className="relative overflow-hidden bg-[#071426] text-white">
        <div className="mx-auto grid max-w-[1200px] items-stretch gap-10 px-4 py-16 sm:px-6 lg:grid-cols-12 lg:gap-12 lg:px-8 lg:py-24">
          <div className="flex flex-col justify-center lg:col-span-6">
            <p className="text-xs font-semibold tracking-wide text-[#E9B84C]">
              BM Apps · Independent Android Distribution
            </p>
            <h1 className="mt-4 text-balance text-4xl font-extrabold leading-[1.12] tracking-tight text-white sm:text-5xl lg:text-[3.25rem]">
              Discover Apps That Make Life Better.
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-300 sm:text-lg">
              Explore official Android applications built under the BM brand. Review features,
              inspect permissions, verify SHA-256 checksums, and download genuine APKs directly.
            </p>

            {/* Search bar */}
            <form
              onSubmit={handleSearchSubmit}
              className="mt-8 flex max-w-lg items-center rounded-xl border border-white/15 bg-[#10213B] p-1.5 transition-colors focus-within:border-[#E9B84C]"
            >
              <Search className="ml-3 h-4 w-4 shrink-0 text-slate-400" />
              <input
                type="search"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search TailorMate, RestaurantOS, Hostel Friend..."
                aria-label="Search Android applications"
                className="w-full bg-transparent px-3 py-2 text-sm text-white placeholder:text-slate-400 focus:outline-none"
              />
              <button
                type="submit"
                className="cursor-pointer whitespace-nowrap shrink-0 rounded-lg bg-[#E9B84C] px-4 py-2 text-xs font-bold text-[#071426] transition-colors hover:bg-[#D4A236]"
              >
                Search Apps
              </button>
            </form>

            <div className="mt-6 flex flex-wrap items-center gap-6 text-xs text-slate-300">
              <button
                type="button"
                onClick={() => onNavigate({ page: 'apps' })}
                className="inline-flex cursor-pointer items-center gap-1.5 font-semibold text-white transition-colors hover:text-[#E9B84C]"
              >
                Browse full directory
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate({ page: 'releases' })}
                className="inline-flex cursor-pointer items-center gap-1.5 font-medium text-slate-300 transition-colors hover:text-white"
              >
                View latest releases
              </button>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="relative h-64 overflow-hidden rounded-2xl border border-white/10 bg-[#10213B] sm:h-80 lg:h-full lg:min-h-[380px]">
              <img
                src={HERO_IMAGE_URL}
                alt="Precision dark navy and brushed gold Android device monoliths"
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-t from-[#071426]/65 via-transparent to-transparent"
              />
              <div className="absolute right-5 bottom-5 left-5 flex items-center justify-between text-xs text-slate-200">
                <span>Direct HTTPS APK delivery</span>
                <span className="font-mono tabular-nums text-[#E9B84C]">SHA-256 Verified</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Featured Applications */}
      <section className="mx-auto max-w-[1200px] px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
        <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <h2 className="text-2xl font-bold tracking-tight text-[#071426] sm:text-3xl dark:text-white">
              Featured Applications
            </h2>
            <p className="mt-2 max-w-2xl text-sm text-slate-600 sm:text-base dark:text-slate-300">
              Core Android software designed for tailoring studios, restaurants, student hostels, and daily news readers.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate({ page: 'apps' })}
            className="inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap shrink-0 text-sm font-semibold text-[#2C5AA0] transition-colors hover:text-[#071426] dark:text-[#E9B84C] dark:hover:text-white"
          >
            All applications
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>

        {loading ? (
          <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {[0, 1, 2, 3].map((i) => (
              <div
                key={i}
                className="h-56 animate-pulse rounded-xl border border-slate-200 bg-white dark:border-[#183052] dark:bg-[#10213B]"
              />
            ))}
          </div>
        ) : (
          <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {displayFeatured.map((app) => (
              <AppCard
                key={app.slug}
                app={app}
                onSelect={(slug) => onNavigate({ page: 'app-detail', slug })}
              />
            ))}
          </div>
        )}
      </section>

      {/* Recently Updated & Newly Released */}
      <section className="border-y border-slate-200 bg-white dark:border-[#183052] dark:bg-[#0B1B31]">
        <div className="mx-auto max-w-[1200px] px-4 py-16 sm:px-6 lg:px-8">
          <div className="grid gap-12 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <div className="flex items-end justify-between gap-4">
                <div>
                  <h2 className="text-2xl font-bold tracking-tight text-[#071426] dark:text-white">
                    Recently Updated Releases
                  </h2>
                  <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300">
                    Automatically updated whenever a verified APK version is published.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate({ page: 'releases' })}
                  className="cursor-pointer whitespace-nowrap shrink-0 text-sm font-semibold text-[#2C5AA0] hover:underline dark:text-[#E9B84C]"
                >
                  Release log
                </button>
              </div>

              {recentlyUpdated.length === 0 ? (
                <div className="mt-6 rounded-xl border border-dashed border-slate-300 bg-[#F5F7FA] p-8 dark:border-[#243E63] dark:bg-[#10213B]">
                  <p className="text-sm font-semibold text-[#152238] dark:text-white">
                    No APK builds have been published yet.
                  </p>
                  <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                    The four flagship BM applications are listed as upcoming profiles. Once an administrator
                    uploads and validates an APK binary in the Admin Console, live releases and direct
                    downloads appear here automatically.
                  </p>
                  <button
                    type="button"
                    onClick={() => onNavigate({ page: 'admin' })}
                    className="mt-4 inline-flex cursor-pointer items-center gap-1.5 text-xs font-semibold text-[#2C5AA0] hover:underline dark:text-[#E9B84C]"
                  >
                    Open Admin Console to upload the first APK
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              ) : (
                <div className="mt-6 divide-y divide-slate-200 border-t border-slate-200 dark:divide-white/10 dark:border-white/10">
                  {recentlyUpdated.map((app) => (
                    <button
                      key={app.slug}
                      type="button"
                      onClick={() => onNavigate({ page: 'app-detail', slug: app.slug })}
                      className="flex w-full cursor-pointer items-center gap-4 py-4 text-left transition-colors hover:bg-slate-50/70 dark:hover:bg-white/5"
                    >
                      <AppIcon name={app.name} src={app.iconUrl} size="sm" cropScale={app.iconCropScale} />
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-semibold text-[#152238] dark:text-white">{app.name}</p>
                        <p className="mt-0.5 truncate text-xs text-slate-500 dark:text-slate-400">
                          <span className="font-mono tabular-nums text-[#2C5AA0] dark:text-[#E9B84C]">
                            v{app.latestVersionName}
                          </span>
                          <span aria-hidden="true" className="mx-1.5">·</span>
                          <span className="tabular-nums">{formatBytes(app.latestSizeBytes)}</span>
                          <span aria-hidden="true" className="mx-1.5">·</span>
                          <span>{formatTimestamp(app.latestReleasedAt || app.updatedAt)}</span>
                        </p>
                      </div>
                      <Download className="h-4 w-4 shrink-0 text-slate-400" />
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Popular Applications */}
            <div className="lg:col-span-5">
              <h2 className="text-2xl font-bold tracking-tight text-[#071426] dark:text-white">
                Popular in Catalog
              </h2>
              <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300">
                Ranked strictly by recorded download events.
              </p>

              <div className="mt-6 divide-y divide-slate-200 border-t border-slate-200 dark:divide-white/10 dark:border-white/10">
                {popularApps.map((app, index) => (
                  <button
                    key={app.slug}
                    type="button"
                    onClick={() => onNavigate({ page: 'app-detail', slug: app.slug })}
                    className="flex w-full cursor-pointer items-center gap-4 py-4 text-left transition-colors hover:bg-slate-50/70 dark:hover:bg-white/5"
                  >
                    <span className="w-6 shrink-0 font-mono text-xs font-semibold tabular-nums text-slate-400">
                      {String(index + 1).padStart(2, '0')}
                    </span>
                    <AppIcon name={app.name} src={app.iconUrl} size="sm" cropScale={app.iconCropScale} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold text-[#152238] dark:text-white">{app.name}</p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">{app.category}</p>
                    </div>
                    <span className="shrink-0 font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
                      {app.latestApkId ? `${app.totalDownloads.toLocaleString()} dl` : 'Pending'}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Categories Browse */}
      <section className="mx-auto max-w-[1200px] px-4 py-16 sm:px-6 lg:px-8">
        <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <h2 className="text-2xl font-bold tracking-tight text-[#071426] dark:text-white">
              Browse by Category
            </h2>
            <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300">
              Filter the BM Apps catalog by purpose and workflow.
            </p>
          </div>
        </div>

        <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {APP_CATEGORIES.map((category) => {
            const count = countByCategory(category);
            return (
              <button
                key={category}
                type="button"
                onClick={() => onNavigate({ page: 'apps', category })}
                className="flex cursor-pointer items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-3.5 text-left transition-colors hover:border-[#2C5AA0]/50 hover:bg-slate-50 dark:border-[#183052] dark:bg-[#10213B] dark:hover:border-[#E9B84C]/50"
              >
                <span className="text-sm font-semibold text-[#152238] dark:text-white">{category}</span>
                <span className="font-mono text-xs tabular-nums text-slate-400">{count}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Why Choose BM Apps */}
      <section className="border-t border-slate-200 bg-white dark:border-[#183052] dark:bg-[#0B1B31]">
        <div className="mx-auto max-w-[1200px] px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
          <div className="max-w-2xl">
            <h2 className="text-2xl font-bold tracking-tight text-[#071426] sm:text-3xl dark:text-white">
              Why Choose BM Apps
            </h2>
            <p className="mt-2 text-sm text-slate-600 sm:text-base dark:text-slate-300">
              Engineered as a dependable software distribution platform—transparent, fast, and built to scale cleanly.
            </p>
          </div>

          <div className="mt-10 grid gap-8 md:grid-cols-2">
            {VALUE_PILLARS.map((item) => (
              <div
                key={item.index}
                className="border-t border-slate-200 pt-6 dark:border-white/10"
              >
                <h3 className="text-lg font-bold tracking-tight text-[#071426] dark:text-white">
                  <span className="mr-2 font-mono text-sm font-semibold text-[#2C5AA0] dark:text-[#E9B84C]">
                    {item.index}
                  </span>
                  {item.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                  {item.body}
                </p>
              </div>
            ))}
          </div>

          {/* Security & Download Integrity Strip */}
          <div className="mt-14 flex flex-col gap-6 rounded-2xl bg-[#071426] p-8 text-white sm:p-10 lg:flex-row lg:items-center lg:justify-between">
            <div className="max-w-2xl">
              <div className="flex items-center gap-2.5 text-[#E9B84C]">
                <ShieldCheck className="h-5 w-5 shrink-0" />
                <span className="text-sm font-semibold">Security &amp; Checksum Transparency</span>
              </div>
              <h3 className="mt-3 text-xl font-bold tracking-tight sm:text-2xl">
                Every APK is structurally inspected and checksummed before release.
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-300">
                Uploaded packages are checked for valid APK container signatures, manifest structure,
                suspicious embedded executables, and expansion anomalies—then quarantined automatically
                if warnings trigger. Automated checks improve hygiene but cannot guarantee complete safety;
                always review requested permissions before installing.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate({ page: 'about' })}
              className="cursor-pointer whitespace-nowrap shrink-0 self-start rounded-lg bg-[#E9B84C] px-5 py-3 text-sm font-bold text-[#071426] transition-colors hover:bg-[#D4A236] lg:self-center"
            >
              Security Standards
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
