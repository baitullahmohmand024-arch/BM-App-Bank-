import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { auth, db } from '../lib/firebase';
import { handleFirestoreError, OperationType } from '../lib/firestoreErrors';
import { buildDownloadFileName, getTodayDateKey } from '../lib/utils';
import type {
  AppCategory,
  AppRecord,
  AppStatus,
  AppVersionRecord,
  AuditLogRecord,
  ContactMessageRecord,
  DownloadEventRecord,
  PlatformSettingsRecord,
  ScanStatus,
} from '../types';

export async function fetchPublishedApps(): Promise<AppRecord[]> {
  const path = 'apps';
  try {
    const q = query(
      collection(db, path),
      where('status', '==', 'published'),
      limit(100)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AppRecord, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchAllAppsAdmin(): Promise<AppRecord[]> {
  const path = 'apps';
  try {
    const q = query(collection(db, path), limit(200));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AppRecord, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchPublicVersionsForApp(appId: string): Promise<AppVersionRecord[]> {
  const path = `apps/${appId}/versions`;
  try {
    const q = query(
      collection(db, path),
      where('published', '==', true),
      where('scanStatus', '==', 'clean'),
      limit(50)
    );
    const snap = await getDocs(q);
    const list = snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<AppVersionRecord, 'id'>),
    }));
    return list.sort((a, b) => b.versionCode - a.versionCode);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchAllVersionsAdmin(appId: string): Promise<AppVersionRecord[]> {
  const path = `apps/${appId}/versions`;
  try {
    const q = query(collection(db, path), limit(100));
    const snap = await getDocs(q);
    const list = snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<AppVersionRecord, 'id'>),
    }));
    return list.sort((a, b) => b.versionCode - a.versionCode);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export interface UpsertAppInput {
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
}

export async function createAppRecord(input: UpsertAppInput): Promise<void> {
  const uid = auth.currentUser?.uid;
  const email = auth.currentUser?.email || '';
  if (!uid) throw new Error('Administrator sign-in required.');

  const path = `apps/${input.id}`;
  try {
    await setDoc(doc(db, 'apps', input.id), {
      slug: input.slug,
      name: input.name,
      packageId: input.packageId,
      shortDescription: input.shortDescription,
      fullDescription: input.fullDescription,
      category: input.category,
      developerName: input.developerName,
      developerEmail: input.developerEmail,
      iconUrl: input.iconUrl,
      screenshots: input.screenshots.slice(0, 8),
      features: input.features.slice(0, 15),
      permissions: input.permissions.slice(0, 25),
      privacyPolicyUrl: input.privacyPolicyUrl,
      minAndroidVersion: input.minAndroidVersion,
      status: input.status,
      featured: input.featured,
      latestVersionId: '',
      latestVersionName: '',
      latestVersionCode: 0,
      latestSizeBytes: 0,
      latestSha256: '',
      latestApkId: '',
      latestDownloadUrl: '',
      latestReleaseNotes: '',
      totalDownloads: 0,
      createdBy: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await writeAuditLog('app.create', 'app', input.id, `Created application ${input.name}`, uid, email);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateAppMetadata(
  appId: string,
  updates: Partial<Omit<UpsertAppInput, 'id'>>
): Promise<void> {
  const uid = auth.currentUser?.uid;
  const email = auth.currentUser?.email || '';
  if (!uid) throw new Error('Administrator sign-in required.');

  const path = `apps/${appId}`;
  try {
    await updateDoc(doc(db, 'apps', appId), {
      ...updates,
      updatedAt: serverTimestamp(),
    });
    await writeAuditLog('app.update', 'app', appId, `Updated metadata for ${updates.name || appId}`, uid, email);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteAppRecord(appId: string, appName: string): Promise<void> {
  const uid = auth.currentUser?.uid;
  const email = auth.currentUser?.email || '';
  if (!uid) throw new Error('Administrator sign-in required.');

  const path = `apps/${appId}`;
  try {
    const versionsSnap = await getDocs(query(collection(db, `apps/${appId}/versions`), limit(100)));
    const batch = writeBatch(db);
    versionsSnap.docs.forEach((v) => batch.delete(v.ref));
    batch.delete(doc(db, 'apps', appId));
    await batch.commit();
    await writeAuditLog('app.delete', 'app', appId, `Deleted application ${appName}`, uid, email);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export interface CreateVersionInput {
  appId: string;
  appSlug: string;
  appName: string;
  versionName: string;
  versionCode: number;
  minAndroidVersion: string;
  releaseNotes: string;
  apkId: string;
  downloadUrl?: string;
  originalFileName: string;
  sizeBytes: number;
  sha256: string;
  scanStatus: ScanStatus;
  scanFindings: string[];
  publishNow: boolean;
}

export async function createVersionRecord(input: CreateVersionInput): Promise<string> {
  const uid = auth.currentUser?.uid;
  const email = auth.currentUser?.email || '';
  if (!uid) throw new Error('Administrator sign-in required.');

  const canPublish = input.publishNow && input.scanStatus === 'clean';
  const versionId = `v${input.versionCode}-${Date.now()}`;
  const downloadFileName = buildDownloadFileName(input.appSlug, input.versionName);

  const versionsPath = `apps/${input.appId}/versions`;
  try {
    const batch = writeBatch(db);

    if (canPublish) {
      const existingSnap = await getDocs(query(collection(db, versionsPath), limit(100)));
      existingSnap.docs.forEach((d) => {
        if (d.data().isLatest) {
          batch.update(d.ref, { isLatest: false });
        }
      });
    }

    const versionRef = doc(db, versionsPath, versionId);
    batch.set(versionRef, {
      appId: input.appId,
      versionName: input.versionName,
      versionCode: input.versionCode,
      minAndroidVersion: input.minAndroidVersion,
      releaseNotes: input.releaseNotes,
      apkId: input.apkId,
      downloadUrl: input.downloadUrl || '',
      originalFileName: input.originalFileName.slice(0, 180),
      downloadFileName: downloadFileName.slice(0, 180),
      sizeBytes: input.sizeBytes,
      sha256: input.sha256,
      scanStatus: input.scanStatus,
      scanFindings: input.scanFindings.slice(0, 20),
      published: canPublish,
      isLatest: canPublish,
      uploadedBy: uid,
      createdAt: serverTimestamp(),
      releasedAt: canPublish ? serverTimestamp() : null,
    });

    if (canPublish) {
      batch.update(doc(db, 'apps', input.appId), {
        latestVersionId: versionId,
        latestVersionName: input.versionName,
        latestVersionCode: input.versionCode,
        latestSizeBytes: input.sizeBytes,
        latestSha256: input.sha256,
        latestApkId: input.apkId,
        latestDownloadUrl: input.downloadUrl || '',
        latestReleaseNotes: input.releaseNotes,
        minAndroidVersion: input.minAndroidVersion,
        latestReleasedAt: serverTimestamp(),
        status: 'published',
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();

    const action = canPublish
      ? 'version.publish'
      : input.scanStatus === 'quarantined'
        ? 'version.quarantine'
        : 'version.draft';
    await writeAuditLog(
      action,
      'version',
      versionId,
      `${canPublish ? 'Published' : input.scanStatus === 'quarantined' ? 'Quarantined' : 'Saved draft'} ${input.appName} v${input.versionName} (${input.versionCode})`,
      uid,
      email
    );

    return versionId;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, versionsPath);
  }
}

export async function publishExistingVersion(
  app: AppRecord,
  version: AppVersionRecord
): Promise<void> {
  const uid = auth.currentUser?.uid;
  const email = auth.currentUser?.email || '';
  if (!uid) throw new Error('Administrator sign-in required.');
  if (version.scanStatus !== 'clean') {
    throw new Error('Quarantined or unverified APK versions cannot be published.');
  }

  const versionsPath = `apps/${app.id}/versions`;
  try {
    const batch = writeBatch(db);
    const snap = await getDocs(query(collection(db, versionsPath), limit(100)));
    snap.docs.forEach((d) => {
      batch.update(d.ref, { isLatest: d.id === version.id });
    });

    batch.update(doc(db, versionsPath, version.id), {
      published: true,
      isLatest: true,
      releasedAt: serverTimestamp(),
    });

    batch.update(doc(db, 'apps', app.id), {
      latestVersionId: version.id,
      latestVersionName: version.versionName,
      latestVersionCode: version.versionCode,
      latestSizeBytes: version.sizeBytes,
      latestSha256: version.sha256,
      latestApkId: version.apkId,
      latestDownloadUrl: version.downloadUrl || '',
      latestReleaseNotes: version.releaseNotes,
      minAndroidVersion: version.minAndroidVersion,
      latestReleasedAt: serverTimestamp(),
      status: 'published',
      updatedAt: serverTimestamp(),
    });

    await batch.commit();
    await writeAuditLog(
      'version.promote',
      'version',
      version.id,
      `Set ${app.name} v${version.versionName} as latest release`,
      uid,
      email
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, versionsPath);
  }
}

export async function recordApkDownloadEvent(
  app: AppRecord,
  versionId: string,
  versionName: string
): Promise<void> {
  if (app.isCatalogPlaceholder) return;
  try {
    await addDoc(collection(db, 'downloadEvents'), {
      appId: app.id,
      appName: app.name.slice(0, 80),
      versionId: versionId || 'latest',
      versionName: versionName || app.latestVersionName || 'latest',
      dateKey: getTodayDateKey(),
      createdAt: serverTimestamp(),
    });
    await updateDoc(doc(db, 'apps', app.id), {
      totalDownloads: increment(1),
    });
  } catch (error) {
    // Non-blocking analytics log — never obstruct the user's real APK file download
    console.warn('Download event logging skipped:', error);
  }
}

export async function submitContactMessage(input: {
  name: string;
  email: string;
  subject: string;
  inquiryType: 'general' | 'support' | 'security' | 'developer';
  message: string;
}): Promise<void> {
  const path = 'contactMessages';
  try {
    await addDoc(collection(db, path), {
      name: input.name.trim().slice(0, 100),
      email: input.email.trim().slice(0, 160),
      subject: input.subject.trim().slice(0, 140),
      inquiryType: input.inquiryType,
      message: input.message.trim().slice(0, 3000),
      status: 'new',
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function fetchDownloadEventsAdmin(): Promise<DownloadEventRecord[]> {
  const path = 'downloadEvents';
  try {
    const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(500));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<DownloadEventRecord, 'id'>),
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchContactMessagesAdmin(): Promise<ContactMessageRecord[]> {
  const path = 'contactMessages';
  try {
    const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<ContactMessageRecord, 'id'>),
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function updateContactMessageStatus(
  id: string,
  status: 'new' | 'reviewed' | 'resolved'
): Promise<void> {
  const path = `contactMessages/${id}`;
  try {
    await updateDoc(doc(db, 'contactMessages', id), { status });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function fetchAuditLogsAdmin(): Promise<AuditLogRecord[]> {
  const path = 'auditLogs';
  try {
    const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<AuditLogRecord, 'id'>),
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function writeAuditLog(
  action: string,
  targetType: string,
  targetId: string,
  summary: string,
  actorUid: string,
  actorEmail: string
): Promise<void> {
  try {
    await addDoc(collection(db, 'auditLogs'), {
      action: action.slice(0, 80),
      targetType: targetType.slice(0, 40),
      targetId: targetId.slice(0, 128),
      summary: summary.slice(0, 300),
      actorUid,
      actorEmail: actorEmail.slice(0, 160),
      createdAt: serverTimestamp(),
    });
  } catch {
    // Non-fatal audit log write warning
  }
}

export async function fetchPlatformSettings(): Promise<PlatformSettingsRecord | null> {
  try {
    const snap = await getDoc(doc(db, 'settings', 'platform'));
    if (!snap.exists()) return null;
    return snap.data() as PlatformSettingsRecord;
  } catch {
    return null;
  }
}

export async function savePlatformSettings(settings: Omit<PlatformSettingsRecord, 'updatedAt'>): Promise<void> {
  const path = 'settings/platform';
  try {
    await setDoc(doc(db, 'settings', 'platform'), {
      platformName: settings.platformName.slice(0, 60),
      supportEmail: settings.supportEmail.slice(0, 160),
      maxApkSizeMb: Math.min(Math.max(Math.round(settings.maxApkSizeMb), 10), 1024),
      quarantineOnWarning: Boolean(settings.quarantineOnWarning),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}
