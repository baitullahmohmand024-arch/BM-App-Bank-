import { Moon, Sun } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import type { RouteView } from '../types';

interface FooterProps {
  onNavigate: (route: RouteView) => void;
}

export function Footer({ onNavigate }: FooterProps) {
  const { theme, toggleTheme } = useTheme();
  const year = new Date().getFullYear();

  return (
    <footer className="border-t border-slate-200 bg-[#071426] text-slate-300 dark:border-[#183052]">
      <div className="mx-auto max-w-[1200px] px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid gap-10 md:grid-cols-4">
          <div className="md:col-span-2">
            <button
              type="button"
              onClick={() => onNavigate({ page: 'home' })}
              className="cursor-pointer text-xl font-bold tracking-tight text-white"
            >
              BM Apps
            </button>
            <p className="mt-2 text-sm font-medium text-[#E9B84C]">Discover. Download. Experience.</p>
            <p className="mt-4 max-w-md text-sm leading-relaxed text-slate-300">
              An independent Android application distribution platform built for direct APK downloads,
              clear version histories, SHA-256 verification, and reliable software publishing.
            </p>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-white">Platform</h3>
            <ul className="mt-4 space-y-2.5 text-sm">
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate({ page: 'apps' })}
                  className="cursor-pointer transition-colors hover:text-[#E9B84C]"
                >
                  Applications Directory
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate({ page: 'releases' })}
                  className="cursor-pointer transition-colors hover:text-[#E9B84C]"
                >
                  Latest Releases
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate({ page: 'about' })}
                  className="cursor-pointer transition-colors hover:text-[#E9B84C]"
                >
                  About BM Apps
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate({ page: 'contact' })}
                  className="cursor-pointer transition-colors hover:text-[#E9B84C]"
                >
                  Contact &amp; Support
                </button>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-white">Policies &amp; Access</h3>
            <ul className="mt-4 space-y-2.5 text-sm">
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate({ page: 'privacy' })}
                  className="cursor-pointer transition-colors hover:text-[#E9B84C]"
                >
                  Privacy Policy
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate({ page: 'terms' })}
                  className="cursor-pointer transition-colors hover:text-[#E9B84C]"
                >
                  Terms of Distribution
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate({ page: 'admin' })}
                  className="cursor-pointer transition-colors hover:text-[#E9B84C]"
                >
                  Administrator Console
                </button>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-12 flex flex-col items-start justify-between gap-4 border-t border-white/10 pt-8 sm:flex-row sm:items-center">
          <p className="text-xs text-slate-400">
            © {year} BM Apps. Direct Android distribution without third-party ad redirects.
          </p>

          <button
            type="button"
            onClick={toggleTheme}
            className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-white/15 bg-[#10213B] px-3.5 py-2 text-xs font-medium text-slate-200 transition-colors hover:border-[#E9B84C]/60 hover:text-white"
          >
            {theme === 'light' ? <Moon className="h-3.5 w-3.5" /> : <Sun className="h-3.5 w-3.5" />}
            <span>{theme === 'light' ? 'Switch to Dark Theme' : 'Switch to Light Theme'}</span>
          </button>
        </div>
      </div>
    </footer>
  );
}
