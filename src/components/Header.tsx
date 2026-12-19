import { Menu, Moon, Sun, X } from 'lucide-react';
import { useState } from 'react';
import { useTheme } from '../context/ThemeContext';
import type { RouteView } from '../types';

interface HeaderProps {
  currentPage: RouteView['page'];
  onNavigate: (route: RouteView) => void;
}

const NAV_ITEMS: { label: string; route: RouteView }[] = [
  { label: 'Home', route: { page: 'home' } },
  { label: 'Apps', route: { page: 'apps' } },
  { label: 'Releases', route: { page: 'releases' } },
  { label: 'About', route: { page: 'about' } },
  { label: 'Contact', route: { page: 'contact' } },
];

export function Header({ currentPage, onNavigate }: HeaderProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { theme, toggleTheme } = useTheme();

  const handleNav = (route: RouteView) => {
    setMobileOpen(false);
    onNavigate(route);
  };

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/95 backdrop-blur-md dark:border-[#183052] dark:bg-[#071426]/95">
      <div className="mx-auto flex h-16 max-w-[1200px] items-center justify-between gap-8 px-4 sm:px-6 lg:px-8">
        {/* Zone 1: Single-element brand wordmark */}
        <button
          type="button"
          onClick={() => handleNav({ page: 'home' })}
          className="cursor-pointer whitespace-nowrap shrink-0 text-xl font-bold tracking-tight text-[#071426] transition-opacity hover:opacity-80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E9B84C] dark:text-white"
        >
          BM Apps
        </button>

        {/* Zone 2: 5 concise single-line navigation links */}
        <nav aria-label="Primary navigation" className="hidden items-center gap-7 md:flex">
          {NAV_ITEMS.map((item) => {
            const active =
              currentPage === item.route.page ||
              (item.route.page === 'apps' && currentPage === 'app-detail');
            return (
              <button
                key={item.label}
                type="button"
                onClick={() => handleNav(item.route)}
                className={`relative cursor-pointer whitespace-nowrap shrink-0 py-1 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E9B84C] ${
                  active
                    ? 'text-[#071426] dark:text-white'
                    : 'text-slate-600 hover:text-[#071426] dark:text-slate-300 dark:hover:text-white'
                }`}
              >
                {item.label}
                <span
                  aria-hidden="true"
                  className={`absolute right-0 -bottom-[21px] left-0 h-[2px] transition-opacity ${
                    active ? 'bg-[#E9B84C] opacity-100' : 'opacity-0'
                  }`}
                />
              </button>
            );
          })}
        </nav>

        {/* Zone 3: 1 primary action */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => handleNav({ page: 'admin' })}
            className="hidden cursor-pointer whitespace-nowrap shrink-0 rounded-lg bg-[#071426] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#10213B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E9B84C] md:inline-flex dark:bg-[#E9B84C] dark:text-[#071426] dark:hover:bg-[#D4A236]"
          >
            Admin Console
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 text-[#152238] md:hidden dark:border-[#183052] dark:text-white"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile navigation drawer */}
      {mobileOpen && (
        <div className="border-t border-slate-200 bg-white px-4 py-4 md:hidden dark:border-[#183052] dark:bg-[#071426]">
          <nav className="flex flex-col gap-1">
            {NAV_ITEMS.map((item) => {
              const active =
                currentPage === item.route.page ||
                (item.route.page === 'apps' && currentPage === 'app-detail');
              return (
                <button
                  key={item.label}
                  type="button"
                  onClick={() => handleNav(item.route)}
                  className={`flex min-h-[44px] w-full items-center rounded-lg px-3 text-left text-sm font-medium transition-colors ${
                    active
                      ? 'bg-[#F5F7FA] text-[#071426] dark:bg-[#10213B] dark:text-[#E9B84C]'
                      : 'text-slate-700 hover:bg-[#F5F7FA] dark:text-slate-200 dark:hover:bg-[#10213B]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => handleNav({ page: 'admin' })}
              className="mt-2 flex min-h-[44px] w-full items-center justify-center rounded-lg bg-[#071426] px-4 text-sm font-semibold text-white dark:bg-[#E9B84C] dark:text-[#071426]"
            >
              Admin Console
            </button>
            <button
              type="button"
              onClick={toggleTheme}
              className="mt-2 flex min-h-[44px] w-full items-center justify-between rounded-lg border border-slate-200 px-3 text-sm font-medium text-slate-700 dark:border-[#183052] dark:text-slate-200"
            >
              <span>Appearance</span>
              <span className="inline-flex items-center gap-1.5 text-xs">
                {theme === 'light' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
                {theme === 'light' ? 'Light' : 'Dark'}
              </span>
            </button>
          </nav>
        </div>
      )}
    </header>
  );
}
