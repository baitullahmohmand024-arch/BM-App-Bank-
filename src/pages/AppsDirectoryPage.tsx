import { Search, SlidersHorizontal, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { AppCard } from '../components/AppCard';
import { APP_CATEGORIES, type AppRecord, type RouteView } from '../types';

interface AppsDirectoryPageProps {
  apps: AppRecord[];
  loading: boolean;
  initialCategory?: string;
  initialQuery?: string;
  onNavigate: (route: RouteView) => void;
}

type SortOption = 'updated' | 'newest' | 'popular' | 'name';

export function AppsDirectoryPage({
  apps,
  loading,
  initialCategory,
  initialQuery,
  onNavigate,
}: AppsDirectoryPageProps) {
  const [query, setQuery] = useState(initialQuery || '');
  const [selectedCategory, setSelectedCategory] = useState<string>(initialCategory || 'All');
  const [sortBy, setSortBy] = useState<SortOption>('updated');

  const filteredApps = useMemo(() => {
    const q = query.trim().toLowerCase();
    let list = apps.filter((app) => {
      const matchCat = selectedCategory === 'All' || app.category === selectedCategory;
      const matchQuery =
        !q ||
        app.name.toLowerCase().includes(q) ||
        app.shortDescription.toLowerCase().includes(q) ||
        app.packageId.toLowerCase().includes(q) ||
        app.category.toLowerCase().includes(q);
      return matchCat && matchQuery;
    });

    list = [...list].sort((a, b) => {
      if (sortBy === 'name') return a.name.localeCompare(b.name);
      if (sortBy === 'popular') return b.totalDownloads - a.totalDownloads;
      if (sortBy === 'newest') {
        const ta = a.createdAt?.toMillis?.() || 0;
        const tb = b.createdAt?.toMillis?.() || 0;
        return tb - ta || a.name.localeCompare(b.name);
      }
      const ta = a.latestReleasedAt?.toMillis?.() || a.updatedAt?.toMillis?.() || 0;
      const tb = b.latestReleasedAt?.toMillis?.() || b.updatedAt?.toMillis?.() || 0;
      return tb - ta || (b.latestApkId ? 1 : 0) - (a.latestApkId ? 1 : 0);
    });

    return list;
  }, [apps, query, selectedCategory, sortBy]);

  const clearFilters = () => {
    setQuery('');
    setSelectedCategory('All');
    setSortBy('updated');
  };

  return (
    <div className="mx-auto max-w-[1200px] px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
      <div className="border-b border-slate-200 pb-8 dark:border-[#183052]">
        <h1 className="text-3xl font-extrabold tracking-tight text-[#071426] sm:text-4xl dark:text-white">
          Applications Directory
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-slate-600 sm:text-base dark:text-slate-300">
          Browse every published BM Apps Android listing, filter by category, and inspect version availability before downloading.
        </p>

        {/* Search and Sort toolbar */}
        <div className="mt-8 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="relative flex-1 max-w-md">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search by name, package ID, or description..."
              aria-label="Filter applications"
              className="w-full rounded-lg border border-slate-200 bg-white py-2.5 pr-9 pl-10 text-sm text-[#152238] placeholder:text-slate-400 focus:border-[#2C5AA0] focus:outline-none dark:border-[#183052] dark:bg-[#10213B] dark:text-white dark:focus:border-[#E9B84C]"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Clear search"
                className="absolute top-1/2 right-2.5 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <SlidersHorizontal className="h-4 w-4 text-slate-400" />
            <label htmlFor="sort-select" className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Sort by
            </label>
            <select
              id="sort-select"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-[#152238] focus:border-[#2C5AA0] focus:outline-none dark:border-[#183052] dark:bg-[#10213B] dark:text-white"
            >
              <option value="updated">Recently Updated</option>
              <option value="newest">Newest Added</option>
              <option value="popular">Most Downloaded</option>
              <option value="name">Name (A–Z)</option>
            </select>
          </div>
        </div>

        {/* Category filter tabs */}
        <div className="mt-5 flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter by category">
          {['All', ...APP_CATEGORIES].map((cat) => {
            const active = selectedCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`cursor-pointer whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  active
                    ? 'bg-[#071426] text-white dark:bg-[#E9B84C] dark:text-[#071426]'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-[#10213B] dark:text-slate-300 dark:hover:bg-[#183052]'
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>
      </div>

      {/* Results count */}
      <div className="mt-6 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
        <span className="tabular-nums">
          Showing {filteredApps.length} {filteredApps.length === 1 ? 'application' : 'applications'}
          {selectedCategory !== 'All' ? ` in ${selectedCategory}` : ''}
        </span>
        {(query || selectedCategory !== 'All') && (
          <button
            type="button"
            onClick={clearFilters}
            className="cursor-pointer font-semibold text-[#2C5AA0] hover:underline dark:text-[#E9B84C]"
          >
            Reset filters
          </button>
        )}
      </div>

      {loading ? (
        <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className="h-56 animate-pulse rounded-xl border border-slate-200 bg-white dark:border-[#183052] dark:bg-[#10213B]"
            />
          ))}
        </div>
      ) : filteredApps.length === 0 ? (
        <div className="mt-8 rounded-xl border border-dashed border-slate-300 bg-white p-12 text-center dark:border-[#243E63] dark:bg-[#10213B]">
          <h2 className="text-lg font-bold text-[#152238] dark:text-white">No matching applications</h2>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
            Try clearing your search term or selecting a different category filter.
          </p>
          <button
            type="button"
            onClick={clearFilters}
            className="mt-5 cursor-pointer rounded-lg bg-[#071426] px-4 py-2 text-xs font-semibold text-white dark:bg-[#E9B84C] dark:text-[#071426]"
          >
            Show All Applications
          </button>
        </div>
      ) : (
        <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {filteredApps.map((app) => (
            <AppCard
              key={app.slug}
              app={app}
              onSelect={(slug) => onNavigate({ page: 'app-detail', slug })}
            />
          ))}
        </div>
      )}
    </div>
  );
}
