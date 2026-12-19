import {
  BarChart3,
  Edit3,
  Globe,
  History,
  LayoutDashboard,
  Lock,
  LogOut,
  Mail,
  Moon,
  Package,
  Plus,
  Settings,
  Shield,
  Star,
  Sun,
  Trash2,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { AppIcon } from '../../components/AppIcon';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { useToast } from '../../context/ToastContext';
import { INITIAL_CORE_APPS } from '../../data/catalog';
import { formatBytes } from '../../lib/utils';
import {
  createAppRecord,
  deleteAppRecord,
  fetchAllAppsAdmin,
  fetchAllVersionsAdmin,
  fetchAuditLogsAdmin,
  fetchContactMessagesAdmin,
  fetchDownloadEventsAdmin,
  fetchPlatformSettings,
  updateAppMetadata,
} from '../../services/appsService';
import { fetchStoredApksAdmin, syncPublicRelease } from '../../services/uploadService';
import type {
  AppRecord,
  AuditLogRecord,
  ContactMessageRecord,
  DownloadEventRecord,
  PlatformSettingsRecord,
  UploadedApkResponse,
} from '../../types';
import { AdminAnalyticsPanel } from './AdminAnalyticsPanel';
import { AdminAppForm } from './AdminAppForm';
import {
  AdminMessagesPanel,
  AdminSecurityPanel,
  AdminSettingsPanel,
} from './AdminInboxAndSecurity';
import { AdminOverview } from './AdminOverview';
import { AdminVersionsPanel } from './AdminVersionsPanel';

type AdminTab =
  | 'overview'
  | 'apps'
  | 'new-app'
  | 'edit-app'
  | 'versions'
  | 'analytics'
  | 'security'
  | 'messages'
  | 'settings';

interface AdminDashboardPageProps {
  onExitToStore: () => void;
  onDataChanged: () => Promise<void>;
}

export function AdminDashboardPage({ onExitToStore, onDataChanged }: AdminDashboardPageProps) {
  const { user, authReady, isAdmin, checkingRole, signInWithGoogle, signOutUser } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { showToast } = useToast();

  const [tab, setTab] = useState<AdminTab>('overview');
  const [selectedApp, setSelectedApp] = useState<AppRecord | null>(null);
  const [apps, setApps] = useState<AppRecord[]>([]);
  const [downloadEvents, setDownloadEvents] = useState<DownloadEventRecord[]>([]);
  const [messages, setMessages] = useState<ContactMessageRecord[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogRecord[]>([]);
  const [storedApks, setStoredApks] = useState<UploadedApkResponse[]>([]);
  const [maxApkMb, setMaxApkMb] = useState(250);
  const [settings, setSettings] = useState<PlatformSettingsRecord | null>(null);
  const [totalPublishedVersions, setTotalPublishedVersions] = useState(0);
  const [loadingData, setLoadingData] = useState(false);
  const [initializingCore, setInitializingCore] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [pendingDeleteApp, setPendingDeleteApp] = useState<AppRecord | null>(null);

  const loadAllAdminData = async () => {
    if (!isAdmin) return;
    setLoadingData(true);
    try {
      const [appsData, eventsData, msgData, logsData, settingsData, apkInventory] =
        await Promise.all([
          fetchAllAppsAdmin(),
          fetchDownloadEventsAdmin().catch(() => [] as DownloadEventRecord[]),
          fetchContactMessagesAdmin().catch(() => [] as ContactMessageRecord[]),
          fetchAuditLogsAdmin().catch(() => [] as AuditLogRecord[]),
          fetchPlatformSettings(),
          fetchStoredApksAdmin().catch(() => ({ apks: [] as UploadedApkResponse[], maxApkMb: 250 })),
        ]);
      setApps(appsData);
      setDownloadEvents(eventsData);
      setMessages(msgData);
      setAuditLogs(logsData);
      setSettings(settingsData);
      setStoredApks(apkInventory.apks);
      setMaxApkMb(apkInventory.maxApkMb);

      let publishedVersionsCount = 0;
      await Promise.all(
        appsData.map(async (app) => {
          try {
            const vers = await fetchAllVersionsAdmin(app.id);
            publishedVersionsCount += vers.filter((v) => v.published && v.scanStatus === 'clean').length;
          } catch {
            // ignore
          }
        })
      );
      setTotalPublishedVersions(publishedVersionsCount);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to load admin data.', 'error');
    } finally {
      setLoadingData(false);
    }
  };

  useEffect(() => {
    if (authReady && isAdmin) {
      void loadAllAdminData();
    }
  }, [authReady, isAdmin]);

  const handleSignIn = async () => {
    setSigningIn(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Sign-in cancelled or failed.', 'error');
    } finally {
      setSigningIn(false);
    }
  };

  const handleInitializeCoreApps = async () => {
    setInitializingCore(true);
    try {
      for (const app of INITIAL_CORE_APPS) {
        await createAppRecord({
          id: app.id,
          slug: app.slug,
          name: app.name,
          packageId: app.packageId,
          shortDescription: app.shortDescription,
          fullDescription: app.fullDescription,
          category: app.category,
          developerName: app.developerName,
          developerEmail: app.developerEmail,
          iconUrl: app.iconUrl,
          screenshots: app.screenshots,
          features: app.features,
          permissions: app.permissions,
          privacyPolicyUrl: app.privacyPolicyUrl,
          minAndroidVersion: app.minAndroidVersion,
          status: 'draft',
          featured: true,
        });
      }
      showToast('Initialized TailorMate, RestaurantOS, Hostel Friend, and BM News.', 'success');
      await loadAllAdminData();
      await onDataChanged();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to initialize core apps.', 'error');
    } finally {
      setInitializingCore(false);
    }
  };

  const handleToggleFeatured = async (app: AppRecord) => {
    try {
      await updateAppMetadata(app.id, { featured: !app.featured });
      showToast(
        `${app.name} ${!app.featured ? 'featured on homepage' : 'removed from featured'}.`,
        'success'
      );
      await loadAllAdminData();
      await onDataChanged();
    } catch {
      showToast('Failed to update featured flag.', 'error');
    }
  };

  const handleTogglePublish = async (app: AppRecord) => {
    const nextStatus = app.status === 'published' ? 'unpublished' : 'published';
    try {
      await updateAppMetadata(app.id, { status: nextStatus });
      await syncPublicRelease({ ...app, status: nextStatus });
      showToast(`${app.name} marked as ${nextStatus}.`, 'success');
      await loadAllAdminData();
      await onDataChanged();
    } catch {
      showToast('Failed to change publication status.', 'error');
    }
  };

  const handleDeleteApp = async (app: AppRecord) => {
    setPendingDeleteApp(app);
  };

  const confirmDeleteApp = async () => {
    if (!pendingDeleteApp) return;
    const app = pendingDeleteApp;
    setPendingDeleteApp(null);
    try {
      await deleteAppRecord(app.id, app.name);
      await syncPublicRelease({ slug: app.slug, status: 'unpublished' });
      showToast(`Deleted ${app.name}.`, 'success');
      await loadAllAdminData();
      await onDataChanged();
    } catch {
      showToast('Failed to delete application.', 'error');
    }
  };

  // Auth loading state
  if (!authReady || checkingRole) {
    return (
      <div className="flex min-h-[70vh] items-center justify-center p-6">
        <p className="text-sm font-medium text-slate-600 dark:text-slate-300">
          Verifying administrator session…
        </p>
      </div>
    );
  }

  // Unauthenticated gate
  if (!user) {
    return (
      <div className="mx-auto flex min-h-[72vh] max-w-md flex-col items-center justify-center px-4 py-16">
        <div className="w-full rounded-2xl border border-slate-200 bg-white p-8 text-center dark:border-[#183052] dark:bg-[#10213B]">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[#071426] text-[#E9B84C]">
            <Lock className="h-5 w-5" />
          </div>
          <h1 className="mt-5 text-2xl font-bold tracking-tight text-[#071426] dark:text-white">
            BM Apps Admin Console
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            Sign in with your verified administrator Google account to upload APKs, manage versions,
            review quarantined files, and view download analytics.
          </p>
          <button
            type="button"
            disabled={signingIn}
            onClick={() => void handleSignIn()}
            className="mt-6 w-full cursor-pointer rounded-xl bg-[#071426] px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#10213B] disabled:opacity-60 dark:bg-[#E9B84C] dark:text-[#071426] dark:hover:bg-[#D4A236]"
          >
            {signingIn ? 'Opening Sign-In…' : 'Sign in with Google'}
          </button>
          <button
            type="button"
            onClick={onExitToStore}
            className="mt-4 cursor-pointer text-xs font-medium text-slate-500 hover:underline dark:text-slate-400"
          >
            Return to BM Apps storefront
          </button>
        </div>
      </div>
    );
  }

  // Authenticated but not authorized as admin
  if (!isAdmin) {
    return (
      <div className="mx-auto flex min-h-[72vh] max-w-md flex-col items-center justify-center px-4 py-16">
        <div className="w-full rounded-2xl border border-red-200 bg-white p-8 text-center dark:border-red-900/50 dark:bg-[#10213B]">
          <Shield className="mx-auto h-8 w-8 text-red-600 dark:text-red-400" />
          <h1 className="mt-4 text-xl font-bold text-[#071426] dark:text-white">Access Restricted</h1>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
            Signed in as <span className="font-mono text-xs">{user.email}</span>. This account is not
            authorized to administer BM Apps.
          </p>
          <div className="mt-6 flex flex-col gap-2">
            <button
              type="button"
              onClick={() => void signOutUser()}
              className="cursor-pointer rounded-lg bg-[#071426] px-4 py-2.5 text-sm font-semibold text-white dark:bg-[#E9B84C] dark:text-[#071426]"
            >
              Sign out
            </button>
            <button
              type="button"
              onClick={onExitToStore}
              className="cursor-pointer py-2 text-xs font-medium text-slate-500 hover:underline"
            >
              Back to storefront
            </button>
          </div>
        </div>
      </div>
    );
  }

  const navItems: { id: AdminTab; label: string; icon: typeof LayoutDashboard }[] = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'apps', label: 'Applications', icon: Package },
    { id: 'new-app', label: 'Upload App', icon: Plus },
    { id: 'analytics', label: 'Analytics', icon: BarChart3 },
    { id: 'security', label: 'Security & APKs', icon: Shield },
    { id: 'messages', label: `Messages (${messages.filter((m) => m.status === 'new').length})`, icon: Mail },
    { id: 'settings', label: 'Settings', icon: Settings },
  ];

  return (
    <div className="mx-auto flex min-h-[calc(100vh-4rem)] max-w-[1440px] flex-col lg:flex-row">
      {/* Sidebar */}
      <aside className="w-full shrink-0 border-b border-slate-200 bg-white p-4 lg:w-64 lg:border-r lg:border-b-0 dark:border-[#183052] dark:bg-[#0B1B31]">
        <div className="mb-4 px-2">
          <p className="text-xs font-semibold text-[#2C5AA0] dark:text-[#E9B84C]">Administrator</p>
          <p className="mt-0.5 truncate font-mono text-[11px] text-slate-500 dark:text-slate-400">
            {user.email}
          </p>
        </div>

        <nav className="flex gap-1.5 overflow-x-auto pb-1 lg:flex-col lg:pb-0">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active =
              tab === item.id ||
              ((tab === 'edit-app' || tab === 'versions') && item.id === 'apps');
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  if (item.id === 'new-app') setSelectedApp(null);
                  setTab(item.id);
                }}
                className={`flex shrink-0 cursor-pointer items-center gap-2 whitespace-nowrap rounded-lg px-3 py-2 text-left text-sm font-medium transition-colors ${
                  active
                    ? 'bg-[#071426] text-white dark:bg-[#E9B84C] dark:text-[#071426]'
                    : 'text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-[#10213B]'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="mt-4 flex items-center gap-2 border-t border-slate-200 pt-4 lg:flex-col lg:items-stretch dark:border-white/10">
          <button
            type="button"
            onClick={toggleTheme}
            className="flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-white/15 dark:text-slate-200 dark:hover:bg-white/5"
          >
            {theme === 'light' ? <Moon className="h-3.5 w-3.5" /> : <Sun className="h-3.5 w-3.5" />}
            {theme === 'light' ? 'Dark Mode' : 'Light Mode'}
          </button>
          <button
            type="button"
            onClick={() => void signOutUser()}
            className="flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-white/15 dark:text-slate-200 dark:hover:bg-white/5"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign out
          </button>
        </div>
      </aside>

      {/* Main content */}
      <main className="flex-1 p-5 sm:p-8 lg:p-10">
        {loadingData && apps.length === 0 ? (
          <div className="space-y-4">
            <div className="h-28 animate-pulse rounded-xl bg-white dark:bg-[#10213B]" />
            <div className="h-64 animate-pulse rounded-xl bg-white dark:bg-[#10213B]" />
          </div>
        ) : tab === 'overview' ? (
          <AdminOverview
            apps={apps}
            auditLogs={auditLogs}
            storedApks={storedApks}
            totalPublishedVersions={totalPublishedVersions}
            initializingCore={initializingCore}
            onInitializeCoreApps={() => void handleInitializeCoreApps()}
            onCreateNewApp={() => {
              setSelectedApp(null);
              setTab('new-app');
            }}
            onOpenVersions={(app) => {
              setSelectedApp(app);
              setTab('versions');
            }}
            onOpenSecurity={() => setTab('security')}
          />
        ) : tab === 'apps' ? (
          <div className="space-y-6">
            <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
              <div>
                <h1 className="text-2xl font-bold tracking-tight text-[#071426] dark:text-white">
                  Application Management
                </h1>
                <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                  Edit metadata, publish/unpublish listings, feature apps, and manage APK releases.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setSelectedApp(null);
                  setTab('new-app');
                }}
                className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-[#071426] px-4 py-2.5 text-xs font-semibold text-white dark:bg-[#E9B84C] dark:text-[#071426]"
              >
                <Plus className="h-4 w-4" />
                Add Application
              </button>
            </div>

            {apps.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center dark:border-white/15 dark:bg-[#10213B]">
                <p className="text-sm font-semibold text-[#152238] dark:text-white">
                  No applications in Firestore yet.
                </p>
                <div className="mt-4 flex flex-wrap justify-center gap-3">
                  <button
                    type="button"
                    disabled={initializingCore}
                    onClick={() => void handleInitializeCoreApps()}
                    className="cursor-pointer rounded-lg bg-[#E9B84C] px-4 py-2 text-xs font-bold text-[#071426]"
                  >
                    Initialize Core 4 Apps
                  </button>
                  <button
                    type="button"
                    onClick={() => setTab('new-app')}
                    className="cursor-pointer rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold dark:border-white/15 dark:text-white"
                  >
                    Create Custom App
                  </button>
                </div>
              </div>
            ) : (
              <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white dark:border-[#183052] dark:bg-[#10213B]">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-200 text-xs font-semibold text-slate-500 dark:border-white/10 dark:text-slate-400">
                    <tr>
                      <th className="px-5 py-3">Application</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3">Latest APK</th>
                      <th className="px-4 py-3 text-right">Downloads</th>
                      <th className="px-5 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-white/10">
                    {apps.map((app) => (
                      <tr key={app.id}>
                        <td className="px-5 py-3.5">
                          <div className="flex items-center gap-3">
                            <AppIcon name={app.name} src={app.iconUrl} size="sm" cropScale={app.iconCropScale} />
                            <div>
                              <p className="font-semibold text-[#152238] dark:text-white">
                                {app.name}
                                {app.featured && (
                                  <span className="ml-1.5 text-[11px] font-medium text-[#E9B84C]">
                                    ★ Featured
                                  </span>
                                )}
                              </p>
                              <p className="font-mono text-[11px] text-slate-400">{app.packageId}</p>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3.5 text-xs capitalize text-slate-700 dark:text-slate-300">
                          {app.status}
                        </td>
                        <td className="px-4 py-3.5 font-mono text-xs tabular-nums text-slate-600 dark:text-slate-300">
                          {app.latestVersionName
                            ? `v${app.latestVersionName} (${formatBytes(app.latestSizeBytes)})`
                            : 'Pending upload'}
                        </td>
                        <td className="px-4 py-3.5 text-right font-mono text-xs font-semibold tabular-nums text-[#071426] dark:text-white">
                          {app.totalDownloads.toLocaleString()}
                        </td>
                        <td className="px-5 py-3.5 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedApp(app);
                                setTab('versions');
                              }}
                              title="Manage APK Versions"
                              className="cursor-pointer rounded border border-slate-200 p-1.5 text-[#2C5AA0] hover:bg-slate-50 dark:border-white/15 dark:text-[#E9B84C]"
                            >
                              <History className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedApp(app);
                                setTab('edit-app');
                              }}
                              title="Edit Metadata"
                              className="cursor-pointer rounded border border-slate-200 p-1.5 text-slate-700 hover:bg-slate-50 dark:border-white/15 dark:text-slate-200"
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleToggleFeatured(app)}
                              title="Toggle Featured"
                              className="cursor-pointer rounded border border-slate-200 p-1.5 text-amber-600 hover:bg-slate-50 dark:border-white/15 dark:text-[#E9B84C]"
                            >
                              <Star className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleTogglePublish(app)}
                              title={app.status === 'published' ? 'Unpublish' : 'Publish'}
                              className="cursor-pointer rounded border border-slate-200 p-1.5 text-slate-700 hover:bg-slate-50 dark:border-white/15 dark:text-slate-200"
                            >
                              <Globe className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleDeleteApp(app)}
                              title="Delete Application"
                              className="cursor-pointer rounded border border-red-200 p-1.5 text-red-600 hover:bg-red-50 dark:border-red-900/50 dark:text-red-400"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        ) : tab === 'new-app' || tab === 'edit-app' ? (
          <AdminAppForm
            existingApp={tab === 'edit-app' ? selectedApp : null}
            onCancel={() => setTab('apps')}
            onSaved={async () => {
              await loadAllAdminData();
              await onDataChanged();
              setTab('apps');
            }}
          />
        ) : tab === 'versions' && selectedApp ? (
          <AdminVersionsPanel
            app={apps.find((a) => a.id === selectedApp.id) || selectedApp}
            onBack={() => setTab('apps')}
            onUpdated={async () => {
              await loadAllAdminData();
              await onDataChanged();
            }}
          />
        ) : tab === 'analytics' ? (
          <AdminAnalyticsPanel apps={apps} events={downloadEvents} />
        ) : tab === 'security' ? (
          <AdminSecurityPanel
            storedApks={storedApks}
            auditLogs={auditLogs}
            maxApkMb={maxApkMb}
            onRefresh={loadAllAdminData}
          />
        ) : tab === 'messages' ? (
          <AdminMessagesPanel messages={messages} onRefresh={loadAllAdminData} />
        ) : (
          <AdminSettingsPanel initialSettings={settings} onSaved={loadAllAdminData} />
        )}
      </main>

      {pendingDeleteApp && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#071426]/70 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-app-title"
        >
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 dark:border-[#183052] dark:bg-[#10213B]">
            <h2 id="delete-app-title" className="text-lg font-bold text-[#071426] dark:text-white">
              Delete {pendingDeleteApp.name}?
            </h2>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
              This removes the application record and its version metadata from Firestore. Stored APK
              binaries can be deleted separately under Security &amp; APKs.
            </p>
            <div className="mt-6 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setPendingDeleteApp(null)}
                className="cursor-pointer rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-white/15 dark:text-slate-200 dark:hover:bg-white/5"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void confirmDeleteApp()}
                className="cursor-pointer rounded-lg bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-700"
              >
                Delete Application
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
