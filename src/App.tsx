import { useCallback, useEffect, useMemo, useState } from 'react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Footer } from './components/Footer';
import { Header } from './components/Header';
import { AuthProvider } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { ToastProvider } from './context/ToastContext';
import { mergeWithCatalog } from './data/catalog';
import { AboutPage } from './pages/AboutPage';
import { AdminDashboardPage } from './pages/admin/AdminDashboardPage';
import { AppDetailPage } from './pages/AppDetailPage';
import { AppsDirectoryPage } from './pages/AppsDirectoryPage';
import { ContactPage } from './pages/ContactPage';
import { HomePage } from './pages/HomePage';
import { LegalPage } from './pages/LegalPage';
import { ReleasesPage } from './pages/ReleasesPage';
import { fetchPublishedApps } from './services/appsService';
import type { AppRecord, RouteView } from './types';

function parseRouteFromPath(pathname: string, search: string): RouteView {
  const clean = pathname.replace(/\/+$/, '') || '/';
  const params = new URLSearchParams(search);

  if (clean === '/') return { page: 'home' };
  if (clean === '/apps') {
    return {
      page: 'apps',
      category: params.get('category') || undefined,
      query: params.get('q') || undefined,
    };
  }
  if (clean.startsWith('/apps/')) {
    const slug = decodeURIComponent(clean.slice(6)).toLowerCase();
    if (/^[a-z0-9-]+$/.test(slug)) {
      return { page: 'app-detail', slug };
    }
  }
  if (clean === '/releases') return { page: 'releases' };
  if (clean === '/about') return { page: 'about' };
  if (clean === '/contact') return { page: 'contact' };
  if (clean === '/privacy') return { page: 'privacy' };
  if (clean === '/terms') return { page: 'terms' };
  if (clean === '/admin') return { page: 'admin' };
  return { page: 'home' };
}

function buildUrlFromRoute(route: RouteView): string {
  switch (route.page) {
    case 'home':
      return '/';
    case 'apps': {
      const qs = new URLSearchParams();
      if (route.category && route.category !== 'All') qs.set('category', route.category);
      if (route.query) qs.set('q', route.query);
      const q = qs.toString();
      return q ? `/apps?${q}` : '/apps';
    }
    case 'app-detail':
      return `/apps/${encodeURIComponent(route.slug)}`;
    case 'releases':
      return '/releases';
    case 'about':
      return '/about';
    case 'contact':
      return '/contact';
    case 'privacy':
      return '/privacy';
    case 'terms':
      return '/terms';
    case 'admin':
      return '/admin';
  }
}

function BmAppsShell() {
  const [route, setRoute] = useState<RouteView>(() =>
    parseRouteFromPath(window.location.pathname, window.location.search)
  );
  const [firestoreApps, setFirestoreApps] = useState<AppRecord[]>([]);
  const [loadingApps, setLoadingApps] = useState(true);

  const loadPublicApps = useCallback(async () => {
    setLoadingApps(true);
    try {
      const data = await fetchPublishedApps();
      setFirestoreApps(data);
    } catch {
      setFirestoreApps([]);
    } finally {
      setLoadingApps(false);
    }
  }, []);

  useEffect(() => {
    void loadPublicApps();
  }, [loadPublicApps]);

  useEffect(() => {
    const onPopState = () => {
      setRoute(parseRouteFromPath(window.location.pathname, window.location.search));
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigate = useCallback((nextRoute: RouteView) => {
    const nextUrl = buildUrlFromRoute(nextRoute);
    if (window.location.pathname + window.location.search !== nextUrl) {
      window.history.pushState({}, '', nextUrl);
    }
    setRoute(nextRoute);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const apps = useMemo(
    () => mergeWithCatalog(firestoreApps, true),
    [firestoreApps]
  );

  const handleDownloaded = useCallback((appId: string) => {
    setFirestoreApps((prev) =>
      prev.map((item) =>
        item.id === appId ? { ...item, totalDownloads: item.totalDownloads + 1 } : item
      )
    );
  }, []);

  const activeDetailApp =
    route.page === 'app-detail'
      ? apps.find((a) => a.slug === route.slug) || null
      : null;

  return (
    <div className="flex min-h-screen flex-col bg-[#F5F7FA] text-[#152238] dark:bg-[#071426] dark:text-[#F5F7FA]">
      <Header currentPage={route.page} onNavigate={navigate} />

      <main className="flex-1">
        {route.page === 'home' && (
          <HomePage apps={apps} loading={loadingApps} onNavigate={navigate} />
        )}
        {route.page === 'apps' && (
          <AppsDirectoryPage
            apps={apps}
            loading={loadingApps}
            initialCategory={route.category}
            initialQuery={route.query}
            onNavigate={navigate}
          />
        )}
        {route.page === 'app-detail' && (
          <AppDetailPage
            app={activeDetailApp}
            loading={loadingApps}
            onNavigate={navigate}
            onDownloaded={handleDownloaded}
          />
        )}
        {route.page === 'releases' && <ReleasesPage apps={apps} onNavigate={navigate} />}
        {route.page === 'about' && <AboutPage onNavigate={navigate} />}
        {route.page === 'contact' && <ContactPage />}
        {route.page === 'privacy' && <LegalPage mode="privacy" />}
        {route.page === 'terms' && <LegalPage mode="terms" />}
        {route.page === 'admin' && (
          <AdminDashboardPage
            onExitToStore={() => navigate({ page: 'home' })}
            onDataChanged={loadPublicApps}
          />
        )}
      </main>

      {route.page !== 'admin' && <Footer onNavigate={navigate} />}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider>
        <AuthProvider>
          <ToastProvider>
            <BmAppsShell />
          </ToastProvider>
        </AuthProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}
