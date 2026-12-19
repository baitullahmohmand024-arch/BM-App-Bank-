import {
  AlertTriangle,
  CheckCircle2,
  Image as ImageIcon,
  Link2,
  Plus,
  ShieldCheck,
  Trash2,
  Upload,
} from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { AppIcon } from '../../components/AppIcon';
import { useToast } from '../../context/ToastContext';
import { formatBytes, isValidPackageId, sanitizeHref, slugify } from '../../lib/utils';
import { inspectApkInBrowser, type ClientApkInspectionResult } from '../../services/apkClientInspector';
import {
  createAppRecord,
  createVersionRecord,
  updateAppMetadata,
} from '../../services/appsService';
import {
  checkUploadBackendAvailable,
  syncPublicRelease,
  uploadApkWithProgress,
  uploadMediaAsset,
} from '../../services/uploadService';
import {
  APP_CATEGORIES,
  type AppCategory,
  type AppRecord,
  type AppStatus,
  type UploadedApkResponse,
} from '../../types';

interface AdminAppFormProps {
  existingApp: AppRecord | null;
  onSaved: () => Promise<void>;
  onCancel: () => void;
}

type ApkSourceMode = 'server' | 'external';

export function AdminAppForm({ existingApp, onSaved, onCancel }: AdminAppFormProps) {
  const { showToast } = useToast();
  const isEditing = Boolean(existingApp);

  const [name, setName] = useState(existingApp?.name || '');
  const [slug, setSlug] = useState(existingApp?.slug || '');
  const [slugTouched, setSlugTouched] = useState(isEditing);
  const [pastedUrlInSlug, setPastedUrlInSlug] = useState(false);
  const [packageId, setPackageId] = useState(existingApp?.packageId || '');
  const [category, setCategory] = useState<AppCategory>(existingApp?.category || 'Business');
  const [shortDescription, setShortDescription] = useState(existingApp?.shortDescription || '');
  const [fullDescription, setFullDescription] = useState(existingApp?.fullDescription || '');
  const [developerName, setDeveloperName] = useState(existingApp?.developerName || 'BM Apps Studio');
  const [developerEmail, setDeveloperEmail] = useState(existingApp?.developerEmail || 'support@bmapps.com');
  const [minAndroidVersion, setMinAndroidVersion] = useState(existingApp?.minAndroidVersion || 'Android 8.0+');
  const [privacyPolicyUrl, setPrivacyPolicyUrl] = useState(existingApp?.privacyPolicyUrl || '');
  const [iconUrl, setIconUrl] = useState(existingApp?.iconUrl || '');
  const [iconUrlDraft, setIconUrlDraft] = useState('');
  const [screenshots, setScreenshots] = useState<string[]>(existingApp?.screenshots || []);
  const [screenshotUrlDraft, setScreenshotUrlDraft] = useState('');
  const [featuresText, setFeaturesText] = useState((existingApp?.features || []).join('\n'));
  const [permissionsText, setPermissionsText] = useState((existingApp?.permissions || []).join('\n'));
  const [status, setStatus] = useState<AppStatus>(existingApp?.status || 'draft');
  const [featured, setFeatured] = useState<boolean>(existingApp?.featured ?? false);

  // Backend detection for automatic static-host (e.g. Vercel) support
  const [backendAvailable, setBackendAvailable] = useState<boolean | null>(null);
  const [apkMode, setApkMode] = useState<ApkSourceMode>('server');

  // Optional initial APK fields (create mode)
  const [versionName, setVersionName] = useState('1.0.0');
  const [versionCode, setVersionCode] = useState('1');
  const [releaseNotes, setReleaseNotes] = useState('');
  const [apkUploadProgress, setApkUploadProgress] = useState<number | null>(null);
  const [uploadedApk, setUploadedApk] = useState<UploadedApkResponse | null>(null);

  // External hosted APK mode fields
  const [externalApkUrl, setExternalApkUrl] = useState('');
  const [externalSha256, setExternalSha256] = useState('');
  const [externalSizeMb, setExternalSizeMb] = useState('');
  const [externalFileName, setExternalFileName] = useState('');
  const [clientInspect, setClientInspect] = useState<ClientApkInspectionResult | null>(null);
  const [inspectingLocal, setInspectingLocal] = useState(false);

  const [uploadingMedia, setUploadingMedia] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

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

  const handleNameChange = (val: string) => {
    setName(val);
    if (!isEditing && !slugTouched) {
      setSlug(slugify(val));
      setPastedUrlInSlug(false);
    }
  };

  const handleSlugChange = (val: string) => {
    setSlugTouched(true);
    const looksLikeUrl = /^https?:\/\//i.test(val.trim()) || val.includes('.vercel.app') || val.includes('.com/');
    setPastedUrlInSlug(looksLikeUrl);
    setSlug(slugify(val));
  };

  const handleIconFile = async (file: File | undefined) => {
    if (!file) return;
    setUploadingMedia(true);
    setError('');
    try {
      const res = await uploadMediaAsset(file);
      setIconUrl(res.url);
      showToast('App icon uploaded.', 'success');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Icon upload failed.');
    } finally {
      setUploadingMedia(false);
    }
  };

  const handleApplyIconUrl = () => {
    const safe = sanitizeHref(iconUrlDraft);
    if (!safe) {
      setError('Enter a valid https:// or http:// image URL for the app icon.');
      return;
    }
    setError('');
    setIconUrl(safe);
    setIconUrlDraft('');
    showToast('Icon URL updated.', 'success');
  };

  const handleScreenshotsFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const remaining = 8 - screenshots.length;
    if (remaining <= 0) {
      setError('Maximum of 8 screenshots allowed per application.');
      return;
    }
    setUploadingMedia(true);
    setError('');
    try {
      const next: string[] = [];
      for (const file of Array.from(files).slice(0, remaining)) {
        const res = await uploadMediaAsset(file);
        next.push(res.url);
      }
      setScreenshots((prev) => [...prev, ...next]);
      showToast(`Uploaded ${next.length} screenshot${next.length === 1 ? '' : 's'}.`, 'success');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Screenshot upload failed.');
    } finally {
      setUploadingMedia(false);
    }
  };

  const handleAddScreenshotUrl = () => {
    if (screenshots.length >= 8) {
      setError('Maximum of 8 screenshots allowed per application.');
      return;
    }
    const safe = sanitizeHref(screenshotUrlDraft);
    if (!safe) {
      setError('Enter a valid https:// or http:// image URL for the screenshot.');
      return;
    }
    setError('');
    setScreenshots((prev) => [...prev, safe]);
    setScreenshotUrlDraft('');
  };

  const handleApkFileServer = async (file: File | undefined) => {
    if (!file) return;
    setError('');
    setUploadedApk(null);
    setApkUploadProgress(0);
    try {
      const res = await uploadApkWithProgress(file, (pct) => setApkUploadProgress(pct));
      setUploadedApk(res);
      showToast(
        res.scanStatus === 'clean'
          ? 'APK validated and checksummed.'
          : 'APK placed in quarantine due to inspection warnings.',
        res.scanStatus === 'clean' ? 'success' : 'info'
      );
    } catch (err) {
      setApkUploadProgress(null);
      setError(err instanceof Error ? err.message : 'APK upload failed.');
      // Automatically offer hosted APK mode when backend isn't running
      const ok = await checkUploadBackendAvailable(true);
      setBackendAvailable(ok);
      if (!ok) setApkMode('external');
    }
  };

  const handleInspectLocalApk = async (file: File | undefined) => {
    if (!file) return;
    setError('');
    setInspectingLocal(true);
    try {
      const result = await inspectApkInBrowser(file);
      setClientInspect(result);
      setExternalSha256(result.sha256);
      setExternalSizeMb((result.sizeBytes / (1024 * 1024)).toFixed(2));
      setExternalFileName(result.originalFileName);
      showToast(
        result.scanStatus === 'clean'
          ? 'Local APK verified and SHA-256 computed in browser.'
          : 'Warning: local APK failed structural check.',
        result.scanStatus === 'clean' ? 'success' : 'info'
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to inspect local APK file.');
    } finally {
      setInspectingLocal(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');

    const cleanSlug = slugify(slug || name);
    if (!cleanSlug || cleanSlug.length < 2) {
      setError('Provide a valid short URL slug (e.g. hostel-friend).');
      return;
    }
    if (!isValidPackageId(packageId)) {
      setError('Package ID must look like com.bm.appname.');
      return;
    }
    if (shortDescription.trim().length < 4 || fullDescription.trim().length < 4) {
      setError('Short and full descriptions are required.');
      return;
    }

    const features = featuresText
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 15);
    const permissions = permissionsText
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 25);

    // Validate external APK link if provided in create mode
    const trimmedExternalUrl = externalApkUrl.trim();
    if (!isEditing && apkMode === 'external' && trimmedExternalUrl) {
      const safe = sanitizeHref(trimmedExternalUrl);
      if (!safe || (!safe.startsWith('https://') && !safe.startsWith('http://'))) {
        setError('Hosted APK URL must start with https:// or http://.');
        return;
      }
      const cleanHash = externalSha256.trim().toLowerCase();
      if (!/^[a-f0-9]{64}$/.test(cleanHash)) {
        setError(
          'Provide a valid 64-character SHA-256 checksum—or select your local .apk file below to calculate it automatically.'
        );
        return;
      }
    }

    setSaving(true);
    try {
      if (isEditing && existingApp) {
        await updateAppMetadata(existingApp.id, {
          slug: cleanSlug,
          name: name.trim(),
          packageId: packageId.trim(),
          category,
          shortDescription: shortDescription.trim(),
          fullDescription: fullDescription.trim(),
          developerName: developerName.trim(),
          developerEmail: developerEmail.trim(),
          minAndroidVersion: minAndroidVersion.trim(),
          privacyPolicyUrl: privacyPolicyUrl.trim(),
          iconUrl: iconUrl.trim(),
          screenshots,
          features,
          permissions,
          status,
          featured,
        });
        await syncPublicRelease({
          ...existingApp,
          slug: cleanSlug,
          name: name.trim(),
          packageId: packageId.trim(),
          category,
          minAndroidVersion: minAndroidVersion.trim(),
          status,
        });
        showToast(`Updated ${name.trim()}.`, 'success');
      } else {
        const hasServerApk = apkMode === 'server' && Boolean(uploadedApk);
        const hasExternalApk = apkMode === 'external' && Boolean(trimmedExternalUrl);
        const activeScanStatus = hasServerApk
          ? uploadedApk!.scanStatus
          : hasExternalApk
            ? clientInspect?.scanStatus || 'clean'
            : 'clean';

        const finalStatus: AppStatus =
          (hasServerApk || hasExternalApk) && activeScanStatus === 'quarantined' ? 'draft' : status;

        await createAppRecord({
          id: cleanSlug,
          slug: cleanSlug,
          name: name.trim(),
          packageId: packageId.trim(),
          category,
          shortDescription: shortDescription.trim(),
          fullDescription: fullDescription.trim(),
          developerName: developerName.trim(),
          developerEmail: developerEmail.trim(),
          minAndroidVersion: minAndroidVersion.trim(),
          privacyPolicyUrl: privacyPolicyUrl.trim(),
          iconUrl: iconUrl.trim(),
          screenshots,
          features,
          permissions,
          status: finalStatus,
          featured,
        });

        const parsedCode = Math.max(1, Number.parseInt(versionCode, 10) || 1);
        const shouldPublish = finalStatus === 'published' && activeScanStatus === 'clean';

        if (hasServerApk && uploadedApk) {
          await createVersionRecord({
            appId: cleanSlug,
            appSlug: cleanSlug,
            appName: name.trim(),
            versionName: versionName.trim() || '1.0.0',
            versionCode: parsedCode,
            minAndroidVersion: minAndroidVersion.trim(),
            releaseNotes: releaseNotes.trim(),
            apkId: uploadedApk.apkId,
            downloadUrl: '',
            originalFileName: uploadedApk.originalFileName,
            sizeBytes: uploadedApk.sizeBytes,
            sha256: uploadedApk.sha256,
            scanStatus: uploadedApk.scanStatus,
            scanFindings: uploadedApk.scanFindings,
            publishNow: shouldPublish,
          });
          if (shouldPublish) {
            await syncPublicRelease({
              slug: cleanSlug,
              name: name.trim(),
              packageId: packageId.trim(),
              category,
              latestVersionName: versionName.trim() || '1.0.0',
              latestVersionCode: parsedCode,
              minAndroidVersion: minAndroidVersion.trim(),
              latestSizeBytes: uploadedApk.sizeBytes,
              latestSha256: uploadedApk.sha256,
              latestApkId: uploadedApk.apkId,
              latestReleaseNotes: releaseNotes.trim(),
              status: 'published',
            });
          }
        } else if (hasExternalApk) {
          const parsedSizeBytes =
            clientInspect?.sizeBytes ||
            Math.max(1, Math.round((Number.parseFloat(externalSizeMb) || 1) * 1024 * 1024));
          const externalId = `ext-${parsedCode}-${Date.now()}`;
          await createVersionRecord({
            appId: cleanSlug,
            appSlug: cleanSlug,
            appName: name.trim(),
            versionName: versionName.trim() || '1.0.0',
            versionCode: parsedCode,
            minAndroidVersion: minAndroidVersion.trim(),
            releaseNotes: releaseNotes.trim(),
            apkId: externalId,
            downloadUrl: sanitizeHref(trimmedExternalUrl),
            originalFileName: externalFileName || `${cleanSlug}-v${versionName.trim() || '1.0.0'}.apk`,
            sizeBytes: parsedSizeBytes,
            sha256: externalSha256.trim().toLowerCase(),
            scanStatus: activeScanStatus,
            scanFindings:
              clientInspect?.scanFindings || [
                'Hosted APK registered with admin-provided HTTPS URL and SHA-256 checksum. Automated checks cannot guarantee complete safety.',
              ],
            publishNow: shouldPublish,
          });
        }

        showToast(`Created ${name.trim()}.`, 'success');
      }
      await onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save application.');
    } finally {
      setSaving(false);
    }
  };

  const suggestedSlugFromName = slugify(name);

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#071426] dark:text-white">
            {isEditing ? `Edit ${existingApp?.name}` : 'Upload New Application'}
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
            {isEditing
              ? 'Update metadata, icon, screenshots, features, and publication status.'
              : 'Create the application record, add visuals, and optionally attach its initial APK.'}
          </p>
        </div>
        <button
          type="button"
          onClick={onCancel}
          className="cursor-pointer rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-white/15 dark:text-slate-200 dark:hover:bg-white/5"
        >
          Cancel
        </button>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
          {error}
        </div>
      )}

      {/* Core Metadata */}
      <div className="grid gap-5 rounded-xl border border-slate-200 bg-white p-6 sm:grid-cols-2 dark:border-[#183052] dark:bg-[#10213B]">
        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
            Application Name
          </label>
          <input
            type="text"
            required
            maxLength={80}
            value={name}
            onChange={(e) => handleNameChange(e.target.value)}
            placeholder="e.g. Hostel Friend"
            className="mt-1.5 w-full rounded-lg border border-slate-200 bg-[#F5F7FA] px-3.5 py-2.5 text-sm text-[#152238] focus:border-[#2C5AA0] focus:bg-white focus:outline-none dark:border-[#243E63] dark:bg-[#071426] dark:text-white"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
            URL Slug
          </label>
          <input
            type="text"
            required
            disabled={isEditing}
            maxLength={64}
            value={slug}
            onChange={(e) => handleSlugChange(e.target.value)}
            placeholder="hostel-friend"
            className="mt-1.5 w-full rounded-lg border border-slate-200 bg-[#F5F7FA] px-3.5 py-2.5 font-mono text-sm text-[#152238] disabled:opacity-60 dark:border-[#243E63] dark:bg-[#071426] dark:text-white"
          />
          {!isEditing && pastedUrlInSlug ? (
            <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[11px] text-amber-700 dark:text-amber-300">
              <span>Use a short slug, not a full URL.</span>
              {suggestedSlugFromName && (
                <button
                  type="button"
                  onClick={() => {
                    setSlug(suggestedSlugFromName);
                    setPastedUrlInSlug(false);
                  }}
                  className="cursor-pointer font-semibold underline"
                >
                  Use &ldquo;{suggestedSlugFromName}&rdquo;
                </button>
              )}
            </div>
          ) : (
            <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
              Short path used at <span className="font-mono">/apps/{slug || 'your-app'}</span> (lowercase &amp; hyphens only).
            </p>
          )}
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
            Android Package ID
          </label>
          <input
            type="text"
            required
            maxLength={140}
            value={packageId}
            onChange={(e) => setPackageId(e.target.value)}
            placeholder="com.bm.hostelfriend"
            className="mt-1.5 w-full rounded-lg border border-slate-200 bg-[#F5F7FA] px-3.5 py-2.5 font-mono text-sm text-[#152238] focus:border-[#2C5AA0] focus:bg-white focus:outline-none dark:border-[#243E63] dark:bg-[#071426] dark:text-white"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
            Category
          </label>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value as AppCategory)}
            className="mt-1.5 w-full rounded-lg border border-slate-200 bg-[#F5F7FA] px-3.5 py-2.5 text-sm text-[#152238] dark:border-[#243E63] dark:bg-[#071426] dark:text-white"
          >
            {APP_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>

        <div className="sm:col-span-2">
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
            Short Description
          </label>
          <input
            type="text"
            required
            maxLength={220}
            value={shortDescription}
            onChange={(e) => setShortDescription(e.target.value)}
            placeholder="Concise summary displayed on cards and SEO previews."
            className="mt-1.5 w-full rounded-lg border border-slate-200 bg-[#F5F7FA] px-3.5 py-2.5 text-sm text-[#152238] dark:border-[#243E63] dark:bg-[#071426] dark:text-white"
          />
        </div>

        <div className="sm:col-span-2">
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
            Full Description
          </label>
          <textarea
            rows={4}
            required
            maxLength={5000}
            value={fullDescription}
            onChange={(e) => setFullDescription(e.target.value)}
            className="mt-1.5 w-full rounded-lg border border-slate-200 bg-[#F5F7FA] px-3.5 py-2.5 text-sm text-[#152238] dark:border-[#243E63] dark:bg-[#071426] dark:text-white"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
            Developer Name
          </label>
          <input
            type="text"
            maxLength={100}
            value={developerName}
            onChange={(e) => setDeveloperName(e.target.value)}
            className="mt-1.5 w-full rounded-lg border border-slate-200 bg-[#F5F7FA] px-3.5 py-2.5 text-sm text-[#152238] dark:border-[#243E63] dark:bg-[#071426] dark:text-white"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
            Developer Support Email
          </label>
          <input
            type="email"
            maxLength={160}
            value={developerEmail}
            onChange={(e) => setDeveloperEmail(e.target.value)}
            className="mt-1.5 w-full rounded-lg border border-slate-200 bg-[#F5F7FA] px-3.5 py-2.5 text-sm text-[#152238] dark:border-[#243E63] dark:bg-[#071426] dark:text-white"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
            Minimum Android Version
          </label>
          <input
            type="text"
            maxLength={40}
            value={minAndroidVersion}
            onChange={(e) => setMinAndroidVersion(e.target.value)}
            placeholder="Android 8.0+"
            className="mt-1.5 w-full rounded-lg border border-slate-200 bg-[#F5F7FA] px-3.5 py-2.5 text-sm text-[#152238] dark:border-[#243E63] dark:bg-[#071426] dark:text-white"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
            Privacy Policy URL (optional)
          </label>
          <input
            type="url"
            maxLength={500}
            value={privacyPolicyUrl}
            onChange={(e) => setPrivacyPolicyUrl(e.target.value)}
            placeholder="https://bmapps.com/privacy"
            className="mt-1.5 w-full rounded-lg border border-slate-200 bg-[#F5F7FA] px-3.5 py-2.5 text-sm text-[#152238] dark:border-[#243E63] dark:bg-[#071426] dark:text-white"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
            Key Features (one per line)
          </label>
          <textarea
            rows={4}
            value={featuresText}
            onChange={(e) => setFeaturesText(e.target.value)}
            placeholder="Offline support&#10;Automatic daily backups"
            className="mt-1.5 w-full rounded-lg border border-slate-200 bg-[#F5F7FA] px-3.5 py-2.5 text-xs text-[#152238] dark:border-[#243E63] dark:bg-[#071426] dark:text-white"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
            Android Permissions (one per line)
          </label>
          <textarea
            rows={4}
            value={permissionsText}
            onChange={(e) => setPermissionsText(e.target.value)}
            placeholder="INTERNET — Sync data and check updates"
            className="mt-1.5 w-full rounded-lg border border-slate-200 bg-[#F5F7FA] px-3.5 py-2.5 text-xs text-[#152238] dark:border-[#243E63] dark:bg-[#071426] dark:text-white"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
            Publication Status
          </label>
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value as AppStatus)}
            className="mt-1.5 w-full rounded-lg border border-slate-200 bg-[#F5F7FA] px-3.5 py-2.5 text-sm text-[#152238] dark:border-[#243E63] dark:bg-[#071426] dark:text-white"
          >
            <option value="draft">Draft (hidden from public)</option>
            <option value="published">Published (visible publicly)</option>
            <option value="unpublished">Unpublished (archived)</option>
          </select>
        </div>

        <label className="flex cursor-pointer items-center gap-3 self-end rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-700 dark:border-[#243E63] dark:text-slate-200">
          <input
            type="checkbox"
            checked={featured}
            onChange={(e) => setFeatured(e.target.checked)}
            className="h-4 w-4 accent-[#E9B84C]"
          />
          Feature on BM Apps homepage
        </label>
      </div>

      {/* Media Uploads or HTTPS URLs */}
      <div className="grid gap-6 rounded-xl border border-slate-200 bg-white p-6 md:grid-cols-2 dark:border-[#183052] dark:bg-[#10213B]">
        <div className="space-y-3">
          <h2 className="text-sm font-bold text-[#071426] dark:text-white">Application Icon</h2>
          <div className="flex items-center gap-4">
            <AppIcon name={name || 'BM'} src={iconUrl} size="lg" />
            <div className="flex-1 space-y-2">
              {backendAvailable !== false && (
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-semibold text-[#152238] hover:bg-slate-50 dark:border-white/15 dark:text-white dark:hover:bg-white/5">
                  <Upload className="h-3.5 w-3.5" />
                  {uploadingMedia ? 'Uploading...' : 'Upload Icon File'}
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    className="hidden"
                    onChange={(e) => void handleIconFile(e.target.files?.[0])}
                  />
                </label>
              )}
              <div className="flex gap-2">
                <input
                  type="url"
                  value={iconUrlDraft}
                  onChange={(e) => setIconUrlDraft(e.target.value)}
                  placeholder="Or paste https://... icon URL"
                  className="min-w-0 flex-1 rounded-lg border border-slate-200 bg-[#F5F7FA] px-3 py-1.5 text-xs text-[#152238] dark:border-[#243E63] dark:bg-[#071426] dark:text-white"
                />
                <button
                  type="button"
                  onClick={handleApplyIconUrl}
                  className="cursor-pointer rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-white/15 dark:text-slate-200"
                >
                  Apply
                </button>
              </div>
            </div>
          </div>
        </div>

        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-[#071426] dark:text-white">
              Screenshots ({screenshots.length}/8)
            </h2>
            {backendAvailable !== false && (
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-[#152238] hover:bg-slate-50 dark:border-white/15 dark:text-white dark:hover:bg-white/5">
                <Plus className="h-3.5 w-3.5" />
                Upload Files
                <input
                  type="file"
                  multiple
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                  onChange={(e) => void handleScreenshotsFiles(e.target.files)}
                />
              </label>
            )}
          </div>
          <div className="flex gap-2">
            <input
              type="url"
              value={screenshotUrlDraft}
              onChange={(e) => setScreenshotUrlDraft(e.target.value)}
              placeholder="Paste https://... screenshot URL"
              className="min-w-0 flex-1 rounded-lg border border-slate-200 bg-[#F5F7FA] px-3 py-1.5 text-xs text-[#152238] dark:border-[#243E63] dark:bg-[#071426] dark:text-white"
            />
            <button
              type="button"
              onClick={handleAddScreenshotUrl}
              className="cursor-pointer rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-white/15 dark:text-slate-200"
            >
              Add
            </button>
          </div>
          {screenshots.length === 0 ? (
            <div className="flex items-center gap-2 rounded-lg border border-dashed border-slate-300 p-3 text-xs text-slate-500 dark:border-white/15 dark:text-slate-400">
              <ImageIcon className="h-4 w-4 shrink-0" />
              <span>No screenshots attached yet.</span>
            </div>
          ) : (
            <div className="flex gap-2 overflow-x-auto pb-1">
              {screenshots.map((url, idx) => (
                <div
                  key={`${url}-${idx}`}
                  className="relative h-20 w-14 shrink-0 overflow-hidden rounded-lg border border-slate-200 dark:border-white/10"
                >
                  <img src={url} alt={`Screenshot ${idx + 1}`} className="h-full w-full object-cover" />
                  <button
                    type="button"
                    onClick={() => setScreenshots((prev) => prev.filter((_, i) => i !== idx))}
                    aria-label="Remove screenshot"
                    className="absolute top-0.5 right-0.5 rounded bg-black/70 p-0.5 text-white hover:bg-red-600"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Initial APK Attachment (Create Mode) */}
      {!isEditing && (
        <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 dark:border-[#183052] dark:bg-[#10213B]">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div>
              <h2 className="text-sm font-bold text-[#071426] dark:text-white">
                Initial APK Package (Optional)
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Attach a verified build now or publish later under Versions.
              </p>
            </div>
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
              This host is running as a static frontend (no Express upload server detected). Use{' '}
              <strong>Hosted APK Link</strong> with a direct HTTPS download URL (e.g., GitHub Releases,
              Cloudflare R2, or S3)—and select your local <code className="font-mono">.apk</code> to
              compute its real SHA-256 checksum right in the browser.
            </p>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                Version Name
              </label>
              <input
                type="text"
                value={versionName}
                onChange={(e) => setVersionName(e.target.value)}
                placeholder="1.0.0"
                className="mt-1 w-full rounded-lg border border-slate-200 bg-[#F5F7FA] px-3 py-2 font-mono text-sm text-[#152238] dark:border-[#243E63] dark:bg-[#071426] dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                Version Code (Integer)
              </label>
              <input
                type="number"
                min={1}
                value={versionCode}
                onChange={(e) => setVersionCode(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-200 bg-[#F5F7FA] px-3 py-2 font-mono text-sm tabular-nums text-[#152238] dark:border-[#243E63] dark:bg-[#071426] dark:text-white"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                Release Notes
              </label>
              <textarea
                rows={2}
                value={releaseNotes}
                onChange={(e) => setReleaseNotes(e.target.value)}
                placeholder="What's included in this release?"
                className="mt-1 w-full rounded-lg border border-slate-200 bg-[#F5F7FA] px-3 py-2 text-sm text-[#152238] dark:border-[#243E63] dark:bg-[#071426] dark:text-white"
              />
            </div>
          </div>

          {apkMode === 'server' ? (
            <div>
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-[#071426] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#10213B] dark:bg-[#183052] dark:hover:bg-[#224270]">
                <Upload className="h-4 w-4" />
                Select .APK File to Upload &amp; Scan
                <input
                  type="file"
                  accept=".apk,application/vnd.android.package-archive"
                  className="hidden"
                  onChange={(e) => void handleApkFileServer(e.target.files?.[0])}
                />
              </label>

              {apkUploadProgress !== null && (
                <div className="mt-3">
                  <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-300">
                    <span>
                      {apkUploadProgress < 100 ? 'Uploading APK...' : 'Upload & inspection complete'}
                    </span>
                    <span className="font-mono tabular-nums">{apkUploadProgress}%</span>
                  </div>
                  <div className="mt-1 h-2 overflow-hidden rounded-full bg-slate-200 dark:bg-[#071426]">
                    <div
                      className="h-full bg-[#E9B84C] transition-all duration-150"
                      style={{ width: `${apkUploadProgress}%` }}
                    />
                  </div>
                </div>
              )}

              {uploadedApk && (
                <div className="mt-4 rounded-lg border border-slate-200 bg-[#F5F7FA] p-4 text-xs dark:border-white/10 dark:bg-[#071426]">
                  <div className="flex items-center gap-2 font-semibold">
                    {uploadedApk.scanStatus === 'clean' ? (
                      <>
                        <ShieldCheck className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                        <span className="text-emerald-700 dark:text-emerald-300">
                          Automated structural inspection passed
                        </span>
                      </>
                    ) : (
                      <>
                        <AlertTriangle className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                        <span className="text-amber-700 dark:text-amber-300">
                          Quarantined — cannot be published automatically
                        </span>
                      </>
                    )}
                  </div>
                  <p className="mt-2 font-mono text-[11px] break-all text-slate-600 dark:text-slate-300">
                    SHA-256: {uploadedApk.sha256}
                  </p>
                  <p className="mt-1 text-slate-500 tabular-nums">
                    {uploadedApk.originalFileName} · {formatBytes(uploadedApk.sizeBytes)}
                  </p>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-4 rounded-xl border border-dashed border-slate-300 bg-[#F5F7FA] p-4 dark:border-[#243E63] dark:bg-[#071426]">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Direct HTTPS APK Download URL
                </label>
                <div className="relative mt-1">
                  <Link2 className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="url"
                    value={externalApkUrl}
                    onChange={(e) => setExternalApkUrl(e.target.value)}
                    placeholder="https://github.com/.../releases/download/v1.0.0/app.apk"
                    className="w-full rounded-lg border border-slate-200 bg-white py-2 pr-3 pl-9 text-xs text-[#152238] dark:border-[#243E63] dark:bg-[#10213B] dark:text-white"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-[#071426] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#10213B] dark:bg-[#E9B84C] dark:text-[#071426]">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  {inspectingLocal ? 'Inspecting APK…' : 'Verify Local .APK & Auto-Fill SHA-256'}
                  <input
                    type="file"
                    accept=".apk,application/vnd.android.package-archive"
                    className="hidden"
                    onChange={(e) => void handleInspectLocalApk(e.target.files?.[0])}
                  />
                </label>
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  Checks ZIP signature &amp; AndroidManifest.xml locally (no upload limit).
                </span>
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-200">
                    SHA-256 Checksum (64 hex chars)
                  </label>
                  <input
                    type="text"
                    maxLength={64}
                    value={externalSha256}
                    onChange={(e) => setExternalSha256(e.target.value)}
                    placeholder="Auto-filled when verifying local .apk"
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
                    placeholder="e.g. 24.5"
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-xs tabular-nums text-[#152238] dark:border-[#243E63] dark:bg-[#10213B] dark:text-white"
                  />
                </div>
              </div>

              {clientInspect && (
                <div className="rounded-lg border border-slate-200 bg-white p-3 text-xs dark:border-white/10 dark:bg-[#10213B]">
                  <p
                    className={`font-semibold ${
                      clientInspect.scanStatus === 'clean'
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : 'text-amber-700 dark:text-amber-400'
                    }`}
                  >
                    {clientInspect.scanStatus === 'clean'
                      ? 'Local APK container check passed'
                      : 'Local APK flagged — publication blocked until resolved'}
                  </p>
                  <p className="mt-1 text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
                    {clientInspect.originalFileName} · {formatBytes(clientInspect.sizeBytes)} ·{' '}
                    {clientInspect.manifestSummary.entryCount} entries · Manifest:{' '}
                    {clientInspect.manifestSummary.hasAndroidManifest ? 'Present' : 'Missing'}
                  </p>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      <div className="flex items-center justify-end gap-3">
        <button
          type="button"
          onClick={onCancel}
          className="cursor-pointer rounded-lg border border-slate-200 px-5 py-2.5 text-sm font-semibold text-slate-700 dark:border-white/15 dark:text-slate-200"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={saving || uploadingMedia || inspectingLocal}
          className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-[#E9B84C] px-6 py-2.5 text-sm font-bold text-[#071426] hover:bg-[#D4A236] disabled:opacity-60"
        >
          <CheckCircle2 className="h-4 w-4" />
          {saving ? 'Saving...' : isEditing ? 'Save Changes' : 'Create Application'}
        </button>
      </div>
    </form>
  );
}
