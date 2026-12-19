import { AlertTriangle, CheckCircle2, Image as ImageIcon, Plus, ShieldCheck, Trash2, Upload } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { AppIcon } from '../../components/AppIcon';
import { useToast } from '../../context/ToastContext';
import { formatBytes, isValidPackageId, slugify } from '../../lib/utils';
import {
  createAppRecord,
  createVersionRecord,
  updateAppMetadata,
} from '../../services/appsService';
import {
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

export function AdminAppForm({ existingApp, onSaved, onCancel }: AdminAppFormProps) {
  const { showToast } = useToast();
  const isEditing = Boolean(existingApp);

  const [name, setName] = useState(existingApp?.name || '');
  const [slug, setSlug] = useState(existingApp?.slug || '');
  const [packageId, setPackageId] = useState(existingApp?.packageId || '');
  const [category, setCategory] = useState<AppCategory>(existingApp?.category || 'Business');
  const [shortDescription, setShortDescription] = useState(existingApp?.shortDescription || '');
  const [fullDescription, setFullDescription] = useState(existingApp?.fullDescription || '');
  const [developerName, setDeveloperName] = useState(existingApp?.developerName || 'BM Apps Studio');
  const [developerEmail, setDeveloperEmail] = useState(existingApp?.developerEmail || 'support@bmapps.com');
  const [minAndroidVersion, setMinAndroidVersion] = useState(existingApp?.minAndroidVersion || 'Android 8.0+');
  const [privacyPolicyUrl, setPrivacyPolicyUrl] = useState(existingApp?.privacyPolicyUrl || '');
  const [iconUrl, setIconUrl] = useState(existingApp?.iconUrl || '');
  const [screenshots, setScreenshots] = useState<string[]>(existingApp?.screenshots || []);
  const [featuresText, setFeaturesText] = useState((existingApp?.features || []).join('\n'));
  const [permissionsText, setPermissionsText] = useState((existingApp?.permissions || []).join('\n'));
  const [status, setStatus] = useState<AppStatus>(existingApp?.status || 'draft');
  const [featured, setFeatured] = useState<boolean>(existingApp?.featured ?? false);

  // Optional initial APK upload (when creating a brand new app)
  const [versionName, setVersionName] = useState('1.0.0');
  const [versionCode, setVersionCode] = useState('1');
  const [releaseNotes, setReleaseNotes] = useState('');
  const [apkUploadProgress, setApkUploadProgress] = useState<number | null>(null);
  const [uploadedApk, setUploadedApk] = useState<UploadedApkResponse | null>(null);

  const [uploadingMedia, setUploadingMedia] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const handleNameChange = (val: string) => {
    setName(val);
    if (!isEditing) {
      setSlug(slugify(val));
    }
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

  const handleApkFile = async (file: File | undefined) => {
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
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');

    const cleanSlug = slugify(slug || name);
    if (!cleanSlug || cleanSlug.length < 2) {
      setError('Provide a valid application name and URL slug.');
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
        const finalStatus: AppStatus =
          uploadedApk && uploadedApk.scanStatus === 'quarantined' ? 'draft' : status;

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

        if (uploadedApk) {
          const parsedCode = Math.max(1, Number.parseInt(versionCode, 10) || 1);
          const shouldPublish = finalStatus === 'published' && uploadedApk.scanStatus === 'clean';
          await createVersionRecord({
            appId: cleanSlug,
            appSlug: cleanSlug,
            appName: name.trim(),
            versionName: versionName.trim() || '1.0.0',
            versionCode: parsedCode,
            minAndroidVersion: minAndroidVersion.trim(),
            releaseNotes: releaseNotes.trim(),
            apkId: uploadedApk.apkId,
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
              : 'Create the application record, upload visuals, and optionally attach its initial APK.'}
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
            placeholder="e.g. TailorMate"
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
            onChange={(e) => setSlug(slugify(e.target.value))}
            placeholder="tailormate"
            className="mt-1.5 w-full rounded-lg border border-slate-200 bg-[#F5F7FA] px-3.5 py-2.5 font-mono text-sm text-[#152238] disabled:opacity-60 dark:border-[#243E63] dark:bg-[#071426] dark:text-white"
          />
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
            placeholder="com.bm.tailormate"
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
              <option key={c} value={c}>{c}</option>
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

      {/* Media Uploads */}
      <div className="grid gap-6 rounded-xl border border-slate-200 bg-white p-6 md:grid-cols-2 dark:border-[#183052] dark:bg-[#10213B]">
        <div>
          <h2 className="text-sm font-bold text-[#071426] dark:text-white">Application Icon</h2>
          <div className="mt-3 flex items-center gap-4">
            <AppIcon name={name || 'BM'} src={iconUrl} size="lg" />
            <div>
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-semibold text-[#152238] hover:bg-slate-50 dark:border-white/15 dark:text-white dark:hover:bg-white/5">
                <Upload className="h-3.5 w-3.5" />
                {uploadingMedia ? 'Uploading...' : 'Upload Icon'}
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                  onChange={(e) => void handleIconFile(e.target.files?.[0])}
                />
              </label>
              <p className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                PNG, JPEG, or WebP (max 5 MB). Square recommended.
              </p>
            </div>
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-[#071426] dark:text-white">
              Screenshots ({screenshots.length}/8)
            </h2>
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-[#152238] hover:bg-slate-50 dark:border-white/15 dark:text-white dark:hover:bg-white/5">
              <Plus className="h-3.5 w-3.5" />
              Add Images
              <input
                type="file"
                multiple
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={(e) => void handleScreenshotsFiles(e.target.files)}
              />
            </label>
          </div>
          {screenshots.length === 0 ? (
            <div className="mt-3 flex items-center gap-2 rounded-lg border border-dashed border-slate-300 p-4 text-xs text-slate-500 dark:border-white/15 dark:text-slate-400">
              <ImageIcon className="h-4 w-4 shrink-0" />
              <span>No screenshots uploaded yet.</span>
            </div>
          ) : (
            <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
              {screenshots.map((url, idx) => (
                <div key={`${url}-${idx}`} className="relative h-20 w-14 shrink-0 overflow-hidden rounded-lg border border-slate-200 dark:border-white/10">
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

      {/* Initial APK Upload (Create Mode) */}
      {!isEditing && (
        <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-[#183052] dark:bg-[#10213B]">
          <h2 className="text-sm font-bold text-[#071426] dark:text-white">
            Initial APK Binary (Optional)
          </h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Upload a real `.apk` file to validate its container signature, calculate SHA-256, and attach version metadata immediately.
          </p>

          <div className="mt-4 grid gap-4 sm:grid-cols-2">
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

          <div className="mt-4">
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-[#071426] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#10213B] dark:bg-[#183052] dark:hover:bg-[#224270]">
              <Upload className="h-4 w-4" />
              Select .APK File to Upload &amp; Scan
              <input
                type="file"
                accept=".apk,application/vnd.android.package-archive"
                className="hidden"
                onChange={(e) => void handleApkFile(e.target.files?.[0])}
              />
            </label>

            {apkUploadProgress !== null && (
              <div className="mt-3">
                <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-300">
                  <span>{apkUploadProgress < 100 ? 'Uploading APK...' : 'Upload & inspection complete'}</span>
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
          disabled={saving || uploadingMedia}
          className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-[#E9B84C] px-6 py-2.5 text-sm font-bold text-[#071426] hover:bg-[#D4A236] disabled:opacity-60"
        >
          <CheckCircle2 className="h-4 w-4" />
          {saving ? 'Saving...' : isEditing ? 'Save Changes' : 'Create Application'}
        </button>
      </div>
    </form>
  );
}
