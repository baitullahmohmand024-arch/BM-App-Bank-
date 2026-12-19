import type { Timestamp } from 'firebase/firestore';

export const APP_CATEGORIES = [
  'Productivity',
  'Business',
  'Education',
  'Technology',
  'Utilities',
  'Lifestyle',
  'Finance',
  'Communication',
  'Other',
] as const;

export type AppCategory = (typeof APP_CATEGORIES)[number];

export type AppStatus = 'draft' | 'published' | 'unpublished';
export type ScanStatus = 'clean' | 'quarantined' | 'pending';

export interface AppRecord {
  id: string;
  slug: string;
  name: string;
  packageId: string;
  shortDescription: string;
  fullDescription: string;
  category: AppCategory;
  developerName: string;
  developerEmail: string;
  iconUrl: string;
  screenshots: string[];
  features: string[];
  permissions: string[];
  privacyPolicyUrl: string;
  minAndroidVersion: string;
  status: AppStatus;
  featured: boolean;
  latestVersionId: string;
  latestVersionName: string;
  latestVersionCode: number;
  latestSizeBytes: number;
  latestSha256: string;
  latestApkId: string;
  latestDownloadUrl?: string;
  latestReleaseNotes: string;
  totalDownloads: number;
  createdBy: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
  latestReleasedAt?: Timestamp | null;
  isCatalogPlaceholder?: boolean;
  iconCropScale?: boolean;
}

export interface AppVersionRecord {
  id: string;
  appId: string;
  versionName: string;
  versionCode: number;
  minAndroidVersion: string;
  releaseNotes: string;
  apkId: string;
  downloadUrl?: string;
  originalFileName: string;
  downloadFileName: string;
  sizeBytes: number;
  sha256: string;
  scanStatus: ScanStatus;
  scanFindings: string[];
  published: boolean;
  isLatest: boolean;
  uploadedBy: string;
  createdAt?: Timestamp | null;
  releasedAt?: Timestamp | null;
}

export interface DownloadEventRecord {
  id: string;
  appId: string;
  appName: string;
  versionId: string;
  versionName: string;
  dateKey: string;
  createdAt?: Timestamp | null;
}

export interface ContactMessageRecord {
  id: string;
  name: string;
  email: string;
  subject: string;
  inquiryType: 'general' | 'support' | 'security' | 'developer';
  message: string;
  status: 'new' | 'reviewed' | 'resolved';
  createdAt?: Timestamp | null;
}

export interface AuditLogRecord {
  id: string;
  action: string;
  targetType: string;
  targetId: string;
  summary: string;
  actorUid: string;
  actorEmail: string;
  createdAt?: Timestamp | null;
}

export interface PlatformSettingsRecord {
  platformName: string;
  supportEmail: string;
  maxApkSizeMb: number;
  quarantineOnWarning: boolean;
  updatedAt?: Timestamp | null;
}

export interface UploadedApkResponse {
  apkId: string;
  originalFileName: string;
  storedFileName: string;
  sizeBytes: number;
  sha256: string;
  scanStatus: 'clean' | 'quarantined';
  scanFindings: string[];
  manifestSummary: {
    hasAndroidManifest: boolean;
    hasClassesDex: boolean;
    hasResourcesArsc: boolean;
    hasMetaInfSignature: boolean;
    entryCount: number;
    uncompressedBytes: number;
  };
  uploadedByUid: string;
  uploadedByEmail: string;
  uploadedAt: string;
}

export type RouteView =
  | { page: 'home' }
  | { page: 'apps'; category?: string; query?: string }
  | { page: 'app-detail'; slug: string }
  | { page: 'releases' }
  | { page: 'about' }
  | { page: 'contact' }
  | { page: 'privacy' }
  | { page: 'terms' }
  | { page: 'admin' };
