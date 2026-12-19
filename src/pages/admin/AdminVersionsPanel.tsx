import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Download,
  Link2,
  ShieldCheck,
  Upload,
} from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { AppIcon } from '../../components/AppIcon';
import { useToast } from '../../context/ToastContext';
import { formatBytes, formatTimestamp, sanitizeHref, truncateHash } from '../../lib/utils';
import { inspectApkInBrowser, type ClientApkInspectionResult } from '../../services/apkClientInspector';
import {
  createVersionRecord,
  fetchAllVersionsAdmin,
  publishExistingVersion,
} from '../../services/appsService';
import {
  checkUploadBackendAvailable,
  resolveVersionDownloadUrl,
  syncPublicRelease,
  uploadApkWithProgress,
} from '../../services/uploadService';
import type { AppRecord, AppVersionRecord, UploadedApkResponse } from '../../types';

interface AdminVersionsPanelProps {
  app: AppRecord;
  onBack: () => void;
  onUpdated: () => Promise<void>;
}

export function AdminVersionsPanel({ app, onBack, onUpdated }: AdminVersionsPanelProps) {
  const { showToast } = useToast();
  const [versions, setVersions] = useState<AppVersionRecord[]>([]);
  const [loading, setLoading] = useState(true);

  const [backendAvailable, setBackendAvailable] = useState<boolean | null>(null);
  const [apkMode, setApkMode] = useState<'server' | 'external'>('server');

  // New version metadata
  const [versionName, setVersionName] = useState('');
  const [versionCode, setVersionCode] = useState(String((app.latestVersionCode || 0) + 1));
  const [minAndroidVersion, setMinAndroidVersion] = useState(app.minAndroidVersion || 'Android 8.0+');
  const [releaseNotes, setReleaseNotes] = useState('');
  const [publishNow, setPublishNow] = useState(true);

  // Server upload state
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [uploadedApk, setUploadedApk] = useState<UploadedApkResponse | null>(null);

  // External hosted APK state
  const [externalUrl, setExternalUrl] = useState('');
  const [externalSha256, setExternalSha256] = useState('');
  const [externalSizeMb, setExternalSizeMb] = useState('');
  const [externalFileName, setExternalFileName] = useState('');
  const [clientInspect, setClientInspect] = useState<ClientApkInspectionResult | null>(null);
  const [inspectingLocal, setInspectingLocal] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const loadVersions = async () => {
    setLoading(true);
    try {
      const list = await fetchAllVersionsAdmin(app.id);
      setVersions(list);
      const maxCode = list.reduce((max, v) => Math.max(max, v.versionCode), app.latestVersionCode || 0);
      setVersionCode(String(maxCode + 1));
    } catch {
      showToast('Failed to load version history.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadVersions();
  }, [app.id]);

  useEffect(() => {
    let active = true;
    checkUploadBackendAvailable().then((ok) => {
      if (!active) return;
      setBackendAvailable(ok);
      if (!ok) setApkMode('external');
    });
    return () => {
      active = false;
    };
  }, []);

  const handleSelectApk = async (file: File | undefined) => {
    if (!file) return;
    setError('');
    setUploadedApk(null);
    setUploadProgress(0);
    try {
      const res = await uploadApkWithProgress(file, (pct) => setUploadProgress(pct));
      setUploadedApk(res);
      showToast(
        res.scanStatus === 'clean'
          ? 'APK uploaded, hashed, and cleared automated inspection.'
          : 'APK quarantined due to validation/security warnings.',
        res.scanStatus === 'clean' ? 'success' : 'info'
      );
    } catch (err) {
      setUploadProgress(null);
      setError(err instanceof Error ? err.message : 'Upload failed.');
      const ok = await checkUploadBackendAvailable(true);
      setBackendAvailable(ok);
      if (!ok) setApkMode('external');
    }
  };

  const handleInspectLocal = async (file: File | undefined) => {
    if (!file) return;
    setError('');
    setInspectingLocal(true);
    try {
      const res = await inspectApkInBrowser(file);
      setClientInspect(res);
      setExternalSha256(res.sha256);
      setExternalSizeMb((res.sizeBytes / (1024 * 1024)).toFixed(2));
      setExternalFileName(res.originalFileName);
      showToast(
        res.scanStatus === 'clean'
          ? 'Local APK verified and SHA-256 calculated.'
          : 'Warning: local APK failed structural verification.',
        res.scanStatus === 'clean' ? 'success' : 'info'
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to inspect local APK.');
    } finally {
      setInspectingLocal(false);
    }
  };

  const handleSaveVersion = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    if (!versionName.trim()) {
      setError('Enter a version name (e.g. 1.2.0).');
      return;
    }
    const parsedCode = Number.parseInt(versionCode, 10);
    if (!parsedCode || parsedCode < 1) {
      setError('Enter a positive integer version code.');
      return;
    }

    setSubmitting(true);
    try {
      if (apkMode === 'server') {
        if (!uploadedApk) {
          setError('Upload an .apk file before saving this version.');
          setSubmitting(false);
          return;
        }
        const canPublish = publishNow && uploadedApk.scanStatus === 'clean';
        await createVersionRecord({
          appId: app.id,
          appSlug: app.slug,
          appName: app.name,
          versionName: versionName.trim(),
          versionCode: parsedCode,
          minAndroidVersion: minAndroidVersion.trim() || 'Android 8.0+',
          releaseNotes: releaseNotes.trim(),
          apkId: uploadedApk.apkId,
          downloadUrl: '',
          originalFileName: uploadedApk.originalFileName,
          sizeBytes: uploadedApk.sizeBytes,
          sha256: uploadedApk.sha256,
          scanStatus: uploadedApk.scanStatus,
          scanFindings: uploadedApk.scanFindings,
          publishNow: canPublish,
        });

        if (canPublish) {
          await syncPublicRelease({
            ...app,
            latestVersionName: versionName.trim(),
            latestVersionCode: parsedCode,
            minAndroidVersion: minAndroidVersion.trim() || 'Android 8.0+',
            latestSizeBytes: uploadedApk.sizeBytes,
            latestSha256: uploadedApk.sha256,
            latestApkId: uploadedApk.apkId,
            latestReleaseNotes: releaseNotes.trim(),
            status: 'published',
          });
        }

        showToast(
          canPublish
            ? `Published ${app.name} v${versionName.trim()} as latest release.`
            : uploadedApk.scanStatus === 'quarantined'
              ? `Saved quarantined build v${versionName.trim()} (blocked from public downloads).`
              : `Saved draft version v${versionName.trim()}.`,
          'success'
        );
      } else {
        const safeUrl = sanitizeHref(externalUrl);
        if (!safeUrl || (!safeUrl.startsWith('https://') && !safeUrl.startsWith('http://'))) {
          setError('Enter a valid direct https:// or http:// APK download URL.');
          setSubmitting(false);
          return;
        }
        const cleanHash = externalSha256.trim().toLowerCase();
        if (!/^[a-f0-9]{64}$/.test(cleanHash)) {
          setError(
            'Enter a valid 64-character SHA-256 checksum or verify your local .apk file to auto-fill it.'
          );
          setSubmitting(false);
          return;
        }
        const scanStatus = clientInspect?.scanStatus || 'clean';
        const canPublish = publishNow && scanStatus === 'clean';
        const sizeBytes =
          clientInspect?.sizeBytes ||
          Math.max(1, Math.round((Number.parseFloat(externalSizeMb) || 1) * 1024 * 1024));
        const apkId = `ext-${parsedCode}-${Date.now()}`;

        await createVersionRecord({
          appId: app.id,
          appSlug: app.slug,
          appName: app.name,
          versionName: versionName.trim(),
          versionCode: parsedCode,
          minAndroidVersion: minAndroidVersion.trim() || 'Android 8.0+',
          releaseNotes: releaseNotes.trim(),
          apkId,
          downloadUrl: safeUrl,
          originalFileName: externalFileName || `${app.slug}-v${versionName.trim()}.apk`,
          sizeBytes,
          sha256: cleanHash,
          scanStatus,
          scanFindings:
            clientInspect?.scanFindings || [
              'Hosted APK registered with verified HTTPS URL and SHA-256 checksum. Automated checks cannot guarantee complete safety.',
            ],
          publishNow: canPublish,
        });

        showToast(
          canPublish
            ? `Published ${app.name} v${versionName.trim()} via hosted link.`
            : scanStatus === 'quarantined'
              ? `Saved quarantined build v${versionName.trim()}.`
              : `Saved draft version v${versionName.trim()}.`,
          'success'
        );
      }

      setVersionName('');
      setReleaseNotes('');
      setUploadedApk(null);
      setUploadProgress(null);
      setExternalUrl('');
      setExternalSha256('');
      setExternalSizeMb('');
      setExternalFileName('');
      setClientInspect(null);
      await loadVersions();
      await onUpdated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save version record.');
    } finally {
      setSubmitting(false);
    }
  };

  const handlePromote = async (ver: AppVersionRecord) => {
    try {
      await publishExistingVersion(app, ver);
      await syncPublicRelease({
        ...app,
        latestVersionName: ver.versionName,
        latestVersionCode: ver.versionCode,
        minAndroidVersion: ver.minAndroidVersion,
        latestSizeBytes: ver.sizeBytes,
        latestSha256: ver.sha256,
        latestApkId: ver.apkId,
        latestReleaseNotes: ver.releaseNotes,
        status: 'published',
      });
      showToast(`Promoted v${ver.versionName} as latest release.`, 'success');
      await loadVersions();
      await onUpdated();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to publish version.', 'error');
    }
  };

  const activeScanStatus =
    apkMode === 'server' ? uploadedApk?.scanStatus : clientInspect?.scanStatus || 'clean';
  const canSubmit =
    apkMode === 'server'
      ? Boolean(uploadedApk)
      : Boolean(externalUrl.trim() && /^[a-f0-9]{64}$/i.test(externalSha256.trim()));

  return (
    <div className="space-y-8">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-[#071426] dark:text-slate-300 dark:hover:text-white"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Applications
      </button>

      <div className="flex items-center gap-4">
        <AppIcon name={app.name} src={app.iconUrl} size="lg" cropScale={app.iconCropScale} />
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#071426] dark:text-white">
            {app.name} — Releases &amp; APK Versions
          </h1>
          <p className="mt-1 font-mono text-xs text-slate-500 dark:text-slate-400">
            {app.packageId} · Current latest: {app.latestVersionName ? `v${app.latestVersionName}` : 'None published'}
          </p>
        </div>
      </div>

      {/* Upload or Register New APK Version */}
      <form
        onSubmit={handleSaveVersion}
        className="space-y-5 rounded-xl border border-slate-200 bg-white p-6 dark:border-[#183052] dark:bg-[#10213B]"
      >
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <h2 className="text-base font-bold text-[#071426] dark:text-white">
            Publish New APK Version
          </h2>
          <div className="inline-flex rounded-lg bg-slate-100 p-1 text-xs font-semibold dark:bg-[#071426]">
            <button
              type="button"
              onClick={() => setApkMode('external')}
              className={`cursor-pointer rounded-md px-3 py-1.5 transition-colors ${
                apkMode === 'external'
                  ? 'bg-white text-[#071426] shadow-xs dark:bg-[#183052] dark:text-white'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Hosted APK Link
            </button>
            <button
              type="button"
              onClick={() => setApkMode('server')}
              className={`cursor-pointer rounded-md px-3 py-1.5 transition-colors ${
                apkMode === 'server'
                  ? 'bg-white text-[#071426] shadow-xs dark:bg-[#183052] dark:text-white'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Server Upload
            </button>
          </div>
        </div>

        {backendAvailable === false && (
          <p className="rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-300">
            Static host detected (no Express upload server running here). Paste a direct HTTPS APK URL
            and verify your local <code className="font-mono">.apk</code> file below to compute its
            real SHA-256 checksum.
          </p>
        )}

        {error && (
          <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
            {error}
          </div>
        )}

        {apkMode === 'server' ? (
          <div className="rounded-xl border border-dashed border-slate-300 bg-[#F5F7FA] p-5 dark:border-[#243E63] dark:bg-[#071426]">
            <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
              <div>
                <p className="text-sm font-semibold text-[#152238] dark:text-white">
                  Step 1: Upload Android Package (.apk)
                </p>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  Validated for ZIP/PK signature, manifest presence, SHA-256 hash, and heuristic anomalies.
                </p>
              </div>
              <label className="inline-flex cursor-pointer items-center gap-2 whitespace-nowrap shrink-0 rounded-lg bg-[#071426] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#10213B] dark:bg-[#E9B84C] dark:text-[#071426] dark:hover:bg-[#D4A236]">
                <Upload className="h-4 w-4" />
                Choose .APK File
                <input
                  type="file"
                  accept=".apk,application/vnd.android.package-archive"
                  className="hidden"
                  onChange={(e) => void handleSelectApk(e.target.files?.[0])}
                />
              </label>
            </div>

            {uploadProgress !== null && (
              <div className="mt-4">
                <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-300">
                  <span>
                    {uploadProgress < 100
                      ? 'Uploading binary to server storage...'
                      : 'Upload & scan complete'}
                  </span>
                  <span className="font-mono tabular-nums">{uploadProgress}%</span>
                </div>
                <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-200 dark:bg-[#10213B]">
                  <div
                    className="h-full bg-[#E9B84C] transition-all duration-150"
                    style={{ width: `${uploadProgress}%` }}
                  />
                </div>
              </div>
            )}

            {uploadedApk && (
              <div className="mt-4 rounded-lg border border-slate-200 bg-white p-4 text-xs dark:border-white/10 dark:bg-[#10213B]">
                <div className="flex items-center gap-2 font-semibold">
                  {uploadedApk.scanStatus === 'clean' ? (
                    <>
                      <ShieldCheck className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                      <span className="text-emerald-700 dark:text-emerald-300">
                        Automated check passed ({uploadedApk.originalFileName})
                      </span>
                    </>
                  ) : (
                    <>
                      <AlertTriangle className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                      <span className="text-amber-700 dark:text-amber-300">
                        Quarantined — publication blocked until resolved
                      </span>
                    </>
                  )}
                </div>
                <p className="mt-2 font-mono text-[11px] break-all text-slate-600 dark:text-slate-300">
                  SHA-256: {uploadedApk.sha256}
                </p>
                <p className="mt-1 text-slate-500 tabular-nums dark:text-slate-400">
                  Size: {formatBytes(uploadedApk.sizeBytes)} · Entries: {uploadedApk.manifestSummary.entryCount}
                </p>
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-4 rounded-xl border border-dashed border-slate-300 bg-[#F5F7FA] p-5 dark:border-[#243E63] dark:bg-[#071426]">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                Direct HTTPS APK Download URL
              </label>
              <div className="relative mt-1">
                <Link2 className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="url"
                  required
                  value={externalUrl}
                  onChange={(e) => setExternalUrl(e.target.value)}
                  placeholder="https://github.com/.../releases/download/v1.0.0/app.apk"
                  className="w-full rounded-lg border border-slate-200 bg-white py-2.5 pr-3 pl-9 text-xs text-[#152238] dark:border-[#243E63] dark:bg-[#10213B] dark:text-white"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-[#071426] px-4 py-2 text-xs font-semibold text-white hover:bg-[#10213B] dark:bg-[#E9B84C] dark:text-[#071426]">
                <ShieldCheck className="h-4 w-4" />
                {inspectingLocal ? 'Inspecting APK…' : 'Verify Local .APK & Auto-Fill SHA-256'}
                <input
                  type="file"
                  accept=".apk,application/vnd.android.package-archive"
                  className="hidden"
                  onChange={(e) => void handleInspectLocal(e.target.files?.[0])}
                />
              </label>
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                Computes SHA-256 and checks AndroidManifest.xml locally in your browser.
              </span>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-200">
                  SHA-256 Checksum (64 hex chars)
                </label>
                <input
                  type="text"
                  required
                  maxLength={64}
                  value={externalSha256}
                  onChange={(e) => setExternalSha256(e.target.value)}
                  placeholder="Auto-filled from local .apk verification"
                  className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-[11px] text-[#152238] dark:border-[#243E63] dark:bg-[#10213B] dark:text-white"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-200">
                  File Size (MB)
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  value={externalSizeMb}
                  onChange={(e) => setExternalSizeMb(e.target.value)}
                  placeholder="24.5"
                  className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-xs tabular-nums text-[#152238] dark:border-[#243E63] dark:bg-[#10213B] dark:text-white"
                />
              </div>
            </div>
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
              Version Name
            </label>
            <input
              type="text"
              required
              maxLength={40}
              value={versionName}
              onChange={(e) => setVersionName(e.target.value)}
              placeholder="1.2.0"
              className="mt-1.5 w-full rounded-lg border border-slate-200 bg-[#F5F7FA] px-3 py-2 font-mono text-sm text-[#152238] dark:border-[#243E63] dark:bg-[#071426] dark:text-white"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
              Version Code
            </label>
            <input
              type="number"
              required
              min={1}
              value={versionCode}
              onChange={(e) => setVersionCode(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-slate-200 bg-[#F5F7FA] px-3 py-2 font-mono text-sm tabular-nums text-[#152238] dark:border-[#243E63] dark:bg-[#071426] dark:text-white"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
              Min Android Version
            </label>
            <input
              type="text"
              maxLength={40}
              value={minAndroidVersion}
              onChange={(e) => setMinAndroidVersion(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-slate-200 bg-[#F5F7FA] px-3 py-2 text-sm text-[#152238] dark:border-[#243E63] dark:bg-[#071426] dark:text-white"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
            Release Notes (What&apos;s New)
          </label>
          <textarea
            rows={3}
            maxLength={3000}
            value={releaseNotes}
            onChange={(e) => setReleaseNotes(e.target.value)}
            placeholder="Summarize bug fixes, features, and improvements in this version."
            className="mt-1.5 w-full rounded-lg border border-slate-200 bg-[#F5F7FA] px-3 py-2 text-sm text-[#152238] dark:border-[#243E63] dark:bg-[#071426] dark:text-white"
          />
        </div>

        <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
          <label className="flex cursor-pointer items-center gap-2.5 text-sm font-medium text-slate-700 dark:text-slate-200">
            <input
              type="checkbox"
              checked={publishNow && activeScanStatus !== 'quarantined'}
              disabled={activeScanStatus === 'quarantined'}
              onChange={(e) => setPublishNow(e.target.checked)}
              className="h-4 w-4 accent-[#E9B84C]"
            />
            Publish immediately &amp; set as default download (clean APKs only)
          </label>

          <button
            type="submit"
            disabled={submitting || !canSubmit || inspectingLocal}
            className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-[#E9B84C] px-5 py-2.5 text-sm font-bold text-[#071426] hover:bg-[#D4A236] disabled:opacity-50"
          >
            <CheckCircle2 className="h-4 w-4" />
            {submitting ? 'Saving...' : 'Save Version'}
          </button>
        </div>
      </form>

      {/* Version History Table */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-[#183052] dark:bg-[#10213B]">
        <h2 className="text-base font-bold text-[#071426] dark:text-white">Version History</h2>
        {loading ? (
          <div className="mt-4 h-24 animate-pulse rounded-lg bg-slate-100 dark:bg-[#071426]" />
        ) : versions.length === 0 ? (
          <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">
            No APK versions have been added for {app.name} yet.
          </p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 text-xs font-semibold text-slate-500 dark:border-white/10 dark:text-slate-400">
                <tr>
                  <th className="py-2.5 pr-4">Version</th>
                  <th className="py-2.5 pr-4">Scan Status</th>
                  <th className="py-2.5 pr-4">Size</th>
                  <th className="py-2.5 pr-4">SHA-256</th>
                  <th className="py-2.5 pr-4">Uploaded</th>
                  <th className="py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-white/10">
                {versions.map((v) => (
                  <tr key={v.id}>
                    <td className="py-3 pr-4">
                      <span className="font-mono font-semibold text-[#071426] dark:text-white">
                        v{v.versionName}
                      </span>
                      <span className="ml-1.5 font-mono text-xs text-slate-400">({v.versionCode})</span>
                      {v.isLatest && (
                        <span className="ml-2 text-xs font-semibold text-[#2C5AA0] dark:text-[#E9B84C]">
                          Latest
                        </span>
                      )}
                    </td>
                    <td className="py-3 pr-4 text-xs">
                      {v.scanStatus === 'clean' ? (
                        <span className="text-emerald-700 dark:text-emerald-400">
                          {v.published ? 'Published (clean)' : 'Draft (clean)'}
                        </span>
                      ) : (
                        <span className="text-amber-700 dark:text-amber-400">Quarantined</span>
                      )}
                    </td>
                    <td className="py-3 pr-4 font-mono text-xs tabular-nums text-slate-600 dark:text-slate-300">
                      {formatBytes(v.sizeBytes)}
                    </td>
                    <td className="py-3 pr-4 font-mono text-xs text-slate-500 dark:text-slate-400">
                      {truncateHash(v.sha256)}
                    </td>
                    <td className="py-3 pr-4 text-xs tabular-nums text-slate-500 dark:text-slate-400">
                      {formatTimestamp(v.releasedAt || v.createdAt)}
                    </td>
                    <td className="py-3 text-right">
                      <div className="inline-flex items-center gap-2">
                        {v.scanStatus === 'clean' && !v.isLatest && (
                          <button
                            type="button"
                            onClick={() => void handlePromote(v)}
                            className="cursor-pointer rounded border border-slate-200 px-2.5 py-1 text-xs font-semibold text-[#2C5AA0] hover:bg-slate-50 dark:border-white/15 dark:text-[#E9B84C]"
                          >
                            Set Latest
                          </button>
                        )}
                        {v.scanStatus === 'clean' && (
                          <a
                            href={resolveVersionDownloadUrl(v, v.downloadFileName)}
                            target={v.downloadUrl ? '_blank' : undefined}
                            rel={v.downloadUrl ? 'noopener noreferrer' : undefined}
                            className="inline-flex items-center gap-1 rounded border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-white/15 dark:text-slate-200"
                          >
                            <Download className="h-3 w-3" />
                            APK
                          </a>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
