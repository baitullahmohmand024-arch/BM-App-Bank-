import { auth } from '../lib/firebase';
import type { AppRecord, UploadedApkResponse } from '../types';

async function getIdToken(): Promise<string> {
  const user = auth.currentUser;
  if (!user) throw new Error('Please sign in as an administrator first.');
  return user.getIdToken();
}

export function uploadApkWithProgress(
  file: File,
  onProgress: (percent: number) => void
): Promise<UploadedApkResponse> {
  return new Promise((resolve, reject) => {
    getIdToken()
      .then((token) => {
        const xhr = new XMLHttpRequest();
        xhr.open('POST', '/api/admin/upload-apk', true);
        xhr.setRequestHeader('Authorization', `Bearer ${token}`);

        xhr.upload.onprogress = (event) => {
          if (event.lengthComputable && event.total > 0) {
            onProgress(Math.min(100, Math.round((event.loaded / event.total) * 100)));
          }
        };

        xhr.onload = () => {
          try {
            const payload = JSON.parse(xhr.responseText || '{}');
            if (xhr.status >= 200 && xhr.status < 300) {
              onProgress(100);
              resolve(payload as UploadedApkResponse);
            } else {
              reject(new Error(payload.error || `Upload failed with status ${xhr.status}.`));
            }
          } catch {
            reject(new Error('Unexpected server response during APK upload.'));
          }
        };

        xhr.onerror = () => {
          reject(new Error('Network error while uploading APK. Please check your connection and retry.'));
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

  const res = await fetch('/api/admin/upload-media', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: formData,
  });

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
  const token = await getIdToken();
  const res = await fetch('/api/admin/apks', {
    headers: { Authorization: `Bearer ${token}` },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || 'Failed to fetch stored APK inventory.');
  }
  return data as { apks: UploadedApkResponse[]; maxApkMb: number };
}

export async function deleteStoredApkAdmin(apkId: string): Promise<void> {
  const token = await getIdToken();
  const res = await fetch(`/api/admin/apks/${encodeURIComponent(apkId)}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || 'Failed to delete APK binary.');
  }
}

export async function syncPublicRelease(app: Partial<AppRecord> & { slug: string }): Promise<void> {
  const token = await getIdToken();
  await fetch('/api/admin/sync-release', {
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
}

export function getApkDownloadUrl(apkId: string, downloadFileName: string): string {
  return `/api/apks/${encodeURIComponent(apkId)}/download?name=${encodeURIComponent(downloadFileName)}`;
}
