import { auth } from '../lib/firebase';
import { sanitizeHref } from '../lib/utils';
import type { AppRecord, AppVersionRecord, UploadedApkResponse } from '../types';

const API_BASE = ((import.meta.env.VITE_API_BASE_URL as string | undefined) || '').replace(/\/$/, '');

export function apiUrl(path: string): string {
  return `${API_BASE}${path}`;
}

async function getIdToken(): Promise<string> {
  const user = auth.currentUser;
  if (!user) throw new Error('Please sign in as an administrator first.');
  return user.getIdToken();
}

let cachedBackendStatus: boolean | null = null;

export async function checkUploadBackendAvailable(force = false): Promise<boolean> {
  if (cachedBackendStatus !== null && !force) return cachedBackendStatus;
  try {
    const res = await fetch(apiUrl('/api/health'), { method: 'GET' });
    const contentType = res.headers.get('content-type') || '';
    if (!res.ok || !contentType.includes('application/json')) {
      cachedBackendStatus = false;
      return false;
    }
    const data = await res.json().catch(() => null);
    cachedBackendStatus = Boolean(data && data.status === 'ok');
    return cachedBackendStatus;
  } catch {
    cachedBackendStatus = false;
    return false;
  }
}

function buildNonJsonErrorMessage(status: number, context: string): string {
  if (status === 413) {
    return `This host rejected the ${context} because it exceeded the server's maximum upload size limit. Switch to "Hosted APK Link (HTTPS)" below to attach a file hosted on GitHub Releases, Cloudflare R2, S3, or Firebase Storage.`;
  }
  if (status === 404 || status === 405 || status === 200) {
    return `No upload backend is running on this host (typical on static deployments like Vercel). Switch to "Hosted APK Link (HTTPS)" below—you can still verify the local .apk file and compute its real SHA-256 checksum right here.`;
  }
  return `Upload server returned an unexpected response (HTTP ${status}) during ${context}. Switch to "Hosted APK Link (HTTPS)" or run BM Apps with server.ts enabled.`;
}

export function uploadApkWithProgress(
  file: File,
  onProgress: (percent: number) => void
): Promise<UploadedApkResponse> {
  return new Promise((resolve, reject) => {
    getIdToken()
      .then((token) => {
        const xhr = new XMLHttpRequest();
        xhr.open('POST', apiUrl('/api/admin/upload-apk'), true);
        xhr.setRequestHeader('Authorization', `Bearer ${token}`);

        xhr.upload.onprogress = (event) => {
          if (event.lengthComputable && event.total > 0) {
            onProgress(Math.min(100, Math.round((event.loaded / event.total) * 100)));
          }
        };

        xhr.onload = () => {
          const contentType = (xhr.getResponseHeader('content-type') || '').toLowerCase();
          if (!contentType.includes('application/json')) {
            cachedBackendStatus = false;
            reject(new Error(buildNonJsonErrorMessage(xhr.status, 'APK upload')));
            return;
          }
          try {
            const payload = JSON.parse(xhr.responseText || '{}');
            if (xhr.status >= 200 && xhr.status < 300) {
              onProgress(100);
              resolve(payload as UploadedApkResponse);
            } else {
              reject(new Error(payload.error || `Upload failed with status ${xhr.status}.`));
            }
          } catch {
            cachedBackendStatus = false;
            reject(new Error(buildNonJsonErrorMessage(xhr.status, 'APK upload')));
          }
        };

        xhr.onerror = () => {
          reject(
            new Error(
              'Network error while uploading APK. Check your connection or switch to "Hosted APK Link (HTTPS)".'
            )
          );
        };

        const formData = new FormData();
        formData.append('apk', file);
        xhr.send(formData);
      })
      .catch(reject);
  });
}

export async function uploadMediaAsset(file: File): Promise<{ mediaId: string; url: string }> {
  const token = await getIdToken();
  const formData = new FormData();
  formData.append('file', file);

  const res = await fetch(apiUrl('/api/admin/upload-media'), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: formData,
  });

  const contentType = (res.headers.get('content-type') || '').toLowerCase();
  if (!contentType.includes('application/json')) {
    cachedBackendStatus = false;
    throw new Error(
      'Image upload backend is not running on this static host. Paste a direct HTTPS image URL instead.'
    );
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || 'Failed to upload image.');
  }
  return data as { mediaId: string; url: string };
}

export async function fetchStoredApksAdmin(): Promise<{
  apks: UploadedApkResponse[];
  maxApkMb: number;
}> {
  const available = await checkUploadBackendAvailable();
  if (!available) return { apks: [], maxApkMb: 250 };

  const token = await getIdToken();
  const res = await fetch(apiUrl('/api/admin/apks'), {
    headers: { Authorization: `Bearer ${token}` },
  });
  const contentType = (res.headers.get('content-type') || '').toLowerCase();
  if (!contentType.includes('application/json')) {
    return { apks: [], maxApkMb: 250 };
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || 'Failed to fetch stored APK inventory.');
  }
  return data as { apks: UploadedApkResponse[]; maxApkMb: number };
}

export async function deleteStoredApkAdmin(apkId: string): Promise<void> {
  const token = await getIdToken();
  const res = await fetch(apiUrl(`/api/admin/apks/${encodeURIComponent(apkId)}`), {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || 'Failed to delete APK binary.');
  }
}

export async function syncPublicRelease(app: Partial<AppRecord> & { slug: string }): Promise<void> {
  const available = await checkUploadBackendAvailable();
  if (!available) return;
  try {
    const token = await getIdToken();
    await fetch(apiUrl('/api/admin/sync-release'), {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        slug: app.slug,
        name: app.name,
        packageId: app.packageId,
        category: app.category,
        versionName: app.latestVersionName,
        versionCode: app.latestVersionCode,
        minAndroidVersion: app.minAndroidVersion,
        sizeBytes: app.latestSizeBytes,
        sha256: app.latestSha256,
        apkId: app.latestApkId,
        releaseNotes: app.latestReleaseNotes,
        releasedAt: new Date().toISOString(),
        status: app.status,
      }),
    });
  } catch {
    // Non-fatal on static hosts
  }
}

export function getApkDownloadUrl(apkId: string, downloadFileName: string): string {
  return apiUrl(
    `/api/apks/${encodeURIComponent(apkId)}/download?name=${encodeURIComponent(downloadFileName)}`
  );
}

export function resolveVersionDownloadUrl(
  ver: Pick<AppVersionRecord, 'apkId' | 'downloadFileName' | 'downloadUrl'>,
  fallbackName: string
): string {
  const direct = sanitizeHref(ver.downloadUrl);
  if (direct && (direct.startsWith('https://') || direct.startsWith('http://'))) {
    return direct;
  }
  return getApkDownloadUrl(ver.apkId, ver.downloadFileName || fallbackName);
}

export function resolveAppDownloadUrl(
  app: Pick<AppRecord, 'latestApkId' | 'latestDownloadUrl'>,
  downloadFileName: string
): string {
  const direct = sanitizeHref(app.latestDownloadUrl);
  if (direct && (direct.startsWith('https://') || direct.startsWith('http://'))) {
    return direct;
  }
  return getApkDownloadUrl(app.latestApkId, downloadFileName);
}
