import type { Timestamp } from 'firebase/firestore';

export function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return 'Not uploaded';
  const units = ['B', 'KB', 'MB', 'GB'];
  let idx = 0;
  let value = bytes;
  while (value >= 1024 && idx < units.length - 1) {
    value /= 1024;
    idx += 1;
  }
  return `${value.toFixed(value >= 100 || idx === 0 ? 0 : 1)} ${units[idx]}`;
}

export function formatTimestamp(ts?: Timestamp | null | string): string {
  if (!ts) return 'Pending release';
  let date: Date;
  if (typeof ts === 'string') {
    date = new Date(ts);
  } else if (typeof ts === 'object' && 'toDate' in ts && typeof ts.toDate === 'function') {
    date = ts.toDate();
  } else {
    return 'Pending release';
  }
  if (Number.isNaN(date.getTime())) return 'Pending release';
  return date.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export function getTodayDateKey(): string {
  const now = new Date();
  const y = now.getUTCFullYear();
  const m = String(now.getUTCMonth() + 1).padStart(2, '0');
  const d = String(now.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 64);
}

export function sanitizeHref(url?: string): string {
  if (!url) return '';
  const trimmed = url.trim();
  if (
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('/api/media/') ||
    trimmed.startsWith('/src/assets/images/')
  ) {
    return trimmed;
  }
  return '';
}

export function buildDownloadFileName(slug: string, versionName: string): string {
  const safeSlug = slug.replace(/[^a-z0-9-]/gi, '-') || 'bm-app';
  const safeVer = (versionName || 'latest').replace(/[^a-z0-9._-]/gi, '-');
  return `${safeSlug}-v${safeVer}.apk`;
}

export function isValidPackageId(pkg: string): boolean {
  return /^[a-zA-Z][a-zA-Z0-9_]*(\.[a-zA-Z][a-zA-Z0-9_]*)+$/.test(pkg.trim());
}

export function truncateHash(hash: string): string {
  if (!hash || hash.length < 16) return hash || 'Unavailable';
  return `${hash.slice(0, 12)}…${hash.slice(-10)}`;
}
