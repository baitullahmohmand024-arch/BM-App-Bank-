import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import AdmZip from 'adm-zip';
import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import { getApp, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import multer from 'multer';
import firebaseConfig from './firebase-applet-config.json' with { type: 'json' };

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const MAX_APK_MB = Math.min(Math.max(Number(process.env.MAX_APK_MB || 250), 10), 1024);
const MAX_APK_BYTES = MAX_APK_MB * 1024 * 1024;
const MAX_MEDIA_BYTES = 5 * 1024 * 1024;

const DEFAULT_ADMIN_EMAILS = ['baitullahmohmand024@gmail.com'];
const ADMIN_EMAILS = new Set(
  (process.env.ADMIN_EMAILS || DEFAULT_ADMIN_EMAILS.join(','))
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean)
);

// Dedicated binary storage outside the database
const STORAGE_ROOT = path.resolve(__dirname, process.env.APK_STORAGE_DIR || './storage');
const APK_DIR = path.join(STORAGE_ROOT, 'apks');
const QUARANTINE_DIR = path.join(STORAGE_ROOT, 'quarantine');
const TMP_DIR = path.join(STORAGE_ROOT, 'tmp');
const MEDIA_DIR = path.join(STORAGE_ROOT, 'media');
const MANIFEST_PATH = path.join(STORAGE_ROOT, 'manifest.json');
const RELEASES_PATH = path.join(STORAGE_ROOT, 'releases.json');

for (const dir of [STORAGE_ROOT, APK_DIR, QUARANTINE_DIR, TMP_DIR, MEDIA_DIR]) {
  fs.mkdirSync(dir, { recursive: true });
}

interface StoredApkRecord {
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

interface PublicReleaseRecord {
  slug: string;
  name: string;
  packageId: string;
  category: string;
  versionName: string;
  versionCode: number;
  minAndroidVersion: string;
  sizeBytes: number;
  sha256: string;
  apkId: string;
  releaseNotes: string;
  releasedAt: string;
  status: 'published' | 'unpublished' | 'draft';
}

interface AuthenticatedRequest extends Request {
  adminUser?: {
    uid: string;
    email: string;
  };
}

// Initialize Firebase Admin SDK for token verification only (zero IAM required)
let adminReady = false;
if (
  firebaseConfig?.projectId &&
  firebaseConfig.projectId !== 'remixed-project-id'
) {
  const adminApp = getApps().length
    ? getApp()
    : initializeApp({ projectId: firebaseConfig.projectId });
  if (adminApp) {
    adminReady = true;
  }
}

function readJsonFile<T>(filePath: string, fallback: T): T {
  try {
    if (!fs.existsSync(filePath)) return fallback;
    const raw = fs.readFileSync(filePath, 'utf-8');
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJsonAtomic(filePath: string, data: unknown): void {
  const tmpPath = `${filePath}.${crypto.randomUUID()}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf-8');
  fs.renameSync(tmpPath, filePath);
}

function safeResolveWithin(baseDir: string, fileName: string): string | null {
  if (!fileName || fileName.includes('\0') || fileName.includes('..') || path.isAbsolute(fileName)) {
    return null;
  }
  const resolved = path.resolve(baseDir, path.basename(fileName));
  if (!resolved.startsWith(path.resolve(baseDir) + path.sep)) {
    return null;
  }
  return resolved;
}

function sanitizeDownloadFilename(name: string): string {
  const cleaned = name
    .replace(/[^a-zA-Z0-9._-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^[-.]+|[-.]+$/g, '')
    .slice(0, 120);
  if (!cleaned) return 'bm-app.apk';
  return cleaned.toLowerCase().endsWith('.apk') ? cleaned : `${cleaned}.apk`;
}

function computeFileSha256(filePath: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const hash = crypto.createHash('sha256');
    const stream = fs.createReadStream(filePath);
    stream.on('data', (chunk) => hash.update(chunk));
    stream.on('end', () => resolve(hash.digest('hex')));
    stream.on('error', reject);
  });
}

function hasZipMagicBytes(filePath: string): boolean {
  const fd = fs.openSync(filePath, 'r');
  try {
    const buffer = Buffer.alloc(4);
    const bytesRead = fs.readSync(fd, buffer, 0, 4, 0);
    if (bytesRead < 4) return false;
    return buffer[0] === 0x50 && buffer[1] === 0x4b && (buffer[2] === 0x03 || buffer[2] === 0x05);
  } finally {
    fs.closeSync(fd);
  }
}

function detectImageExtension(filePath: string): { ext: string; mime: string } | null {
  const fd = fs.openSync(filePath, 'r');
  try {
    const buffer = Buffer.alloc(12);
    const bytesRead = fs.readSync(fd, buffer, 0, 12, 0);
    if (bytesRead < 4) return null;
    // PNG: 89 50 4E 47
    if (buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47) {
      return { ext: '.png', mime: 'image/png' };
    }
    // JPEG: FF D8 FF
    if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
      return { ext: '.jpg', mime: 'image/jpeg' };
    }
    // WebP: RIFF....WEBP
    if (
      bytesRead >= 12 &&
      buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buffer.subarray(8, 12).toString('ascii') === 'WEBP'
    ) {
      return { ext: '.webp', mime: 'image/webp' };
    }
    return null;
  } finally {
    fs.closeSync(fd);
  }
}

function inspectApkArchive(filePath: string, sizeBytes: number): {
  scanStatus: 'clean' | 'quarantined';
  scanFindings: string[];
  manifestSummary: StoredApkRecord['manifestSummary'];
} {
  const findings: string[] = [];
  let scanStatus: 'clean' | 'quarantined' = 'clean';

  const summary: StoredApkRecord['manifestSummary'] = {
    hasAndroidManifest: false,
    hasClassesDex: false,
    hasResourcesArsc: false,
    hasMetaInfSignature: false,
    entryCount: 0,
    uncompressedBytes: 0,
  };

  if (!hasZipMagicBytes(filePath)) {
    return {
      scanStatus: 'quarantined',
      scanFindings: ['File signature does not match a valid ZIP/APK container (missing PK header).'],
      manifestSummary: summary,
    };
  }

  try {
    const zip = new AdmZip(filePath);
    const entries = zip.getEntries();
    summary.entryCount = entries.length;

    const eicarMarker = 'X5O!P%@AP[4\\PZX54(P^)7CC)7}$EICAR-STANDARD-ANTIVIRUS-TEST-FILE!$H+H*';
    const suspiciousExts = ['.exe', '.bat', '.cmd', '.ps1', '.vbs', '.msi', '.scr'];
    let suspiciousFilesFound = 0;
    let eicarDetected = false;

    for (const entry of entries) {
      const name = entry.entryName;
      const lower = name.toLowerCase();
      summary.uncompressedBytes += Math.max(0, entry.header.size || 0);

      if (name === 'AndroidManifest.xml') summary.hasAndroidManifest = true;
      if (/^classes\d*\.dex$/i.test(name)) summary.hasClassesDex = true;
      if (name === 'resources.arsc') summary.hasResourcesArsc = true;
      if (lower.startsWith('meta-inf/') && /\.(rsa|dsa|ec|sf|mf)$/i.test(lower)) {
        summary.hasMetaInfSignature = true;
      }

      if (name.includes('..') || path.isAbsolute(name)) {
        findings.push(`Archive contains unsafe path entry: ${name.slice(0, 80)}`);
        scanStatus = 'quarantined';
      }

      if (suspiciousExts.some((ext) => lower.endsWith(ext))) {
        suspiciousFilesFound += 1;
        if (suspiciousFilesFound <= 3) {
          findings.push(`Suspicious executable entry detected: ${name.slice(0, 80)}`);
        }
        scanStatus = 'quarantined';
      }

      if (!entry.isDirectory && entry.header.size > 0 && entry.header.size <= 4096) {
        try {
          const text = entry.getData().toString('utf8');
          if (text.includes(eicarMarker)) {
            eicarDetected = true;
          }
        } catch {
          // Ignore unreadable entry during heuristic check
        }
      }
    }

    if (eicarDetected) {
      findings.push('Standard antivirus test signature (EICAR) detected inside archive.');
      scanStatus = 'quarantined';
    }

    if (!summary.hasAndroidManifest) {
      findings.push('Missing AndroidManifest.xml — archive is not a valid installable Android APK.');
      scanStatus = 'quarantined';
    }

    if (!summary.hasClassesDex) {
      findings.push('No classes.dex bytecode entry found (warning: may be an empty or resource-only package).');
    }

    if (!summary.hasMetaInfSignature) {
      findings.push('No META-INF v1 signature files detected (APK may use v2/v3 signing or be unsigned).');
    }

    const ratio = sizeBytes > 0 ? summary.uncompressedBytes / sizeBytes : 0;
    if (ratio > 120 || summary.entryCount > 60000) {
      findings.push(
        `High archive expansion ratio (${ratio.toFixed(1)}x) or excessive entry count (${summary.entryCount}).`
      );
      scanStatus = 'quarantined';
    }

    if (findings.length === 0) {
      findings.push(
        'Automated container, manifest, and heuristic checks passed. Automated scanning cannot guarantee complete safety.'
      );
    } else if (scanStatus === 'clean') {
      findings.push(
        'Automated container and manifest checks passed with informational notices. Automated scanning cannot guarantee complete safety.'
      );
    }
  } catch (err) {
    scanStatus = 'quarantined';
    findings.push(
      `Failed to parse APK archive structure: ${err instanceof Error ? err.message : 'Corrupted ZIP'}.`
    );
  }

  return { scanStatus, scanFindings: findings.slice(0, 20), manifestSummary: summary };
}

// Lightweight in-memory rate limiter
const rateBuckets = new Map<string, { count: number; resetAt: number }>();
function createRateLimiter(maxRequests: number, windowMs: number) {
  return (req: Request, res: Response, next: NextFunction) => {
    const ip = (req.headers['x-forwarded-for']?.toString().split(',')[0] || req.ip || 'unknown').trim();
    const key = `${req.path}:${ip}`;
    const now = Date.now();
    const existing = rateBuckets.get(key);
    if (!existing || existing.resetAt <= now) {
      rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
      return next();
    }
    if (existing.count >= maxRequests) {
      res.status(429).json({ error: 'Too many requests. Please try again shortly.' });
      return;
    }
    existing.count += 1;
    next();
  };
}

// Periodically prune stale rate-limit entries
setInterval(() => {
  const now = Date.now();
  for (const [key, bucket] of rateBuckets.entries()) {
    if (bucket.resetAt <= now) rateBuckets.delete(key);
  }
}, 60_000).unref();

async function requireAdmin(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    if (!adminReady) {
      res.status(503).json({ error: 'Authentication verifier is not configured.' });
      return;
    }
    const authHeader = req.headers.authorization || '';
    if (!authHeader.startsWith('Bearer ')) {
      res.status(401).json({ error: 'Authentication token required.' });
      return;
    }
    const idToken = authHeader.slice(7).trim();
    if (!idToken) {
      res.status(401).json({ error: 'Empty authentication token.' });
      return;
    }

    const decoded = await getAuth().verifyIdToken(idToken);
    const email = (decoded.email || '').toLowerCase();
    if (!decoded.email_verified || !email || !ADMIN_EMAILS.has(email)) {
      res.status(403).json({ error: 'Administrator privileges required.' });
      return;
    }

    req.adminUser = { uid: decoded.uid, email };
    next();
  } catch {
    res.status(401).json({ error: 'Invalid or expired authentication token.' });
  }
}

const apkUpload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, TMP_DIR),
    filename: (_req, _file, cb) => cb(null, `${crypto.randomUUID()}.upload`),
  }),
  limits: {
    fileSize: MAX_APK_BYTES,
    files: 1,
  },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    if (ext !== '.apk') {
      cb(new Error('Only .apk Android package files are allowed.'));
      return;
    }
    cb(null, true);
  },
});

const mediaUpload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, TMP_DIR),
    filename: (_req, _file, cb) => cb(null, `${crypto.randomUUID()}.media`),
  }),
  limits: {
    fileSize: MAX_MEDIA_BYTES,
    files: 1,
  },
  fileFilter: (_req, file, cb) => {
    const allowed = ['image/png', 'image/jpeg', 'image/webp'];
    if (!allowed.includes(file.mimetype)) {
      cb(new Error('Only PNG, JPEG, and WebP images are allowed.'));
      return;
    }
    cb(null, true);
  },
});

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);

  // Baseline security headers (no X-Frame-Options so iframe preview works cleanly)
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    next();
  });

  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  // Public SEO endpoints
  app.get('/robots.txt', (req, res) => {
    const baseUrl = (process.env.APP_URL || `${req.protocol}://${req.get('host')}`).replace(/\/$/, '');
    res.type('text/plain').send(
      `User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /api/admin/\nSitemap: ${baseUrl}/sitemap.xml\n`
    );
  });

  app.get('/sitemap.xml', (req, res) => {
    const baseUrl = (process.env.APP_URL || `${req.protocol}://${req.get('host')}`).replace(/\/$/, '');
    const releases = readJsonFile<Record<string, PublicReleaseRecord>>(RELEASES_PATH, {});
    const staticPaths = ['', '/apps', '/releases', '/about', '/contact', '/privacy', '/terms'];
    const appPaths = Object.values(releases)
      .filter((r) => r.status === 'published')
      .map((r) => `/apps/${encodeURIComponent(r.slug)}`);
    const urls = [...staticPaths, ...appPaths]
      .map(
        (p) =>
          `  <url><loc>${baseUrl}${p}</loc><changefreq>${p.startsWith('/apps/') ? 'weekly' : 'daily'}</changefreq></url>`
      )
      .join('\n');
    res
      .type('application/xml')
      .send(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>`);
  });

  // Public API: list published apps & latest-version update check
  app.get('/api/v1/apps', createRateLimiter(60, 60_000), (_req, res) => {
    const releases = readJsonFile<Record<string, PublicReleaseRecord>>(RELEASES_PATH, {});
    const published = Object.values(releases).filter((r) => r.status === 'published');
    res.json({ apps: published });
  });

  app.get('/api/v1/apps/:slug/latest', createRateLimiter(120, 60_000), (req, res) => {
    const slug = String(req.params.slug || '').toLowerCase();
    if (!/^[a-z0-9-]+$/.test(slug)) {
      res.status(400).json({ error: 'Invalid application slug.' });
      return;
    }
    const releases = readJsonFile<Record<string, PublicReleaseRecord>>(RELEASES_PATH, {});
    const record = releases[slug];
    if (!record || record.status !== 'published' || !record.apkId) {
      res.status(404).json({ error: 'No published APK version found for this application.' });
      return;
    }
    const baseUrl = (process.env.APP_URL || `${req.protocol}://${req.get('host')}`).replace(/\/$/, '');
    const safeName = sanitizeDownloadFilename(`${record.slug}-v${record.versionName}.apk`);
    res.json({
      slug: record.slug,
      name: record.name,
      packageId: record.packageId,
      versionName: record.versionName,
      versionCode: record.versionCode,
      minAndroidVersion: record.minAndroidVersion,
      sizeBytes: record.sizeBytes,
      sha256: record.sha256,
      releaseNotes: record.releaseNotes,
      releasedAt: record.releasedAt,
      downloadUrl: `${baseUrl}/api/apks/${encodeURIComponent(record.apkId)}/download?name=${encodeURIComponent(safeName)}`,
    });
  });

  // Direct HTTPS APK download endpoint (only serves clean, non-quarantined binaries)
  app.get('/api/apks/:apkId/download', createRateLimiter(30, 60_000), (req, res) => {
    const apkId = String(req.params.apkId || '');
    if (!/^[a-f0-9-]{8,64}$/i.test(apkId)) {
      res.status(400).json({ error: 'Invalid APK identifier.' });
      return;
    }
    const manifest = readJsonFile<Record<string, StoredApkRecord>>(MANIFEST_PATH, {});
    const record = manifest[apkId];
    if (!record) {
      res.status(404).json({ error: 'APK file not found.' });
      return;
    }
    if (record.scanStatus !== 'clean') {
      res.status(403).json({ error: 'This APK is quarantined and unavailable for download.' });
      return;
    }
    const filePath = safeResolveWithin(APK_DIR, record.storedFileName);
    if (!filePath || !fs.existsSync(filePath)) {
      res.status(404).json({ error: 'APK binary missing from storage.' });
      return;
    }

    const requestedName = typeof req.query.name === 'string' ? req.query.name : record.originalFileName;
    const downloadName = sanitizeDownloadFilename(requestedName);

    res.setHeader('Content-Type', 'application/vnd.android.package-archive');
    res.setHeader('Content-Disposition', `attachment; filename="${downloadName}"`);
    res.setHeader('Content-Length', String(record.sizeBytes));
    res.setHeader('X-Checksum-SHA256', record.sha256);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'private, max-age=300');

    const stream = fs.createReadStream(filePath);
    stream.on('error', () => {
      if (!res.headersSent) res.status(500).json({ error: 'Failed to stream APK file.' });
    });
    stream.pipe(res);
  });

  // Safe media serving endpoint
  app.get('/api/media/:mediaFile', (req, res) => {
    const mediaFile = String(req.params.mediaFile || '');
    if (!/^[a-f0-9-]{8,64}\.(png|jpg|webp)$/i.test(mediaFile)) {
      res.status(400).json({ error: 'Invalid media identifier.' });
      return;
    }
    const resolved = safeResolveWithin(MEDIA_DIR, mediaFile);
    if (!resolved || !fs.existsSync(resolved)) {
      res.status(404).json({ error: 'Media asset not found.' });
      return;
    }
    const ext = path.extname(resolved).toLowerCase();
    const mimeMap: Record<string, string> = {
      '.png': 'image/png',
      '.jpg': 'image/jpeg',
      '.webp': 'image/webp',
    };
    res.setHeader('Content-Type', mimeMap[ext] || 'application/octet-stream');
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    fs.createReadStream(resolved).pipe(res);
  });

  // Admin: upload APK binary with validation, SHA-256 hashing, heuristic inspection & quarantine
  app.post(
    '/api/admin/upload-apk',
    createRateLimiter(20, 60_000),
    requireAdmin,
    (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
      apkUpload.single('apk')(req, res, (err: unknown) => {
        if (err) {
          const message = err instanceof Error ? err.message : 'Upload failed.';
          res.status(400).json({ error: message });
          return;
        }
        next();
      });
    },
    async (req: AuthenticatedRequest, res: Response) => {
      const file = req.file;
      if (!file) {
        res.status(400).json({ error: 'No APK file uploaded.' });
        return;
      }

      const tmpPath = file.path;
      const apkId = crypto.randomUUID();
      const storedFileName = `${apkId}.apk`;

      try {
        const stats = fs.statSync(tmpPath);
        if (stats.size === 0) {
          fs.unlinkSync(tmpPath);
          res.status(400).json({ error: 'Uploaded file is empty.' });
          return;
        }

        const sha256 = await computeFileSha256(tmpPath);
        const inspection = inspectApkArchive(tmpPath, stats.size);

        const targetDir = inspection.scanStatus === 'clean' ? APK_DIR : QUARANTINE_DIR;
        const targetPath = safeResolveWithin(targetDir, storedFileName);
        if (!targetPath) {
          fs.unlinkSync(tmpPath);
          res.status(400).json({ error: 'Invalid storage target path.' });
          return;
        }

        fs.renameSync(tmpPath, targetPath);

        const record: StoredApkRecord = {
          apkId,
          originalFileName: path.basename(file.originalname || storedFileName).slice(0, 180),
          storedFileName,
          sizeBytes: stats.size,
          sha256,
          scanStatus: inspection.scanStatus,
          scanFindings: inspection.scanFindings,
          manifestSummary: inspection.manifestSummary,
          uploadedByUid: req.adminUser!.uid,
          uploadedByEmail: req.adminUser!.email,
          uploadedAt: new Date().toISOString(),
        };

        const manifest = readJsonFile<Record<string, StoredApkRecord>>(MANIFEST_PATH, {});
        manifest[apkId] = record;
        writeJsonAtomic(MANIFEST_PATH, manifest);

        res.status(201).json(record);
      } catch (err) {
        if (fs.existsSync(tmpPath)) {
          try {
            fs.unlinkSync(tmpPath);
          } catch {
            // ignore cleanup error
          }
        }
        console.error('APK upload processing error:', err);
        res.status(500).json({ error: 'Failed to validate and store uploaded APK.' });
      }
    }
  );

  // Admin: upload app icon or screenshot
  app.post(
    '/api/admin/upload-media',
    createRateLimiter(40, 60_000),
    requireAdmin,
    (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
      mediaUpload.single('file')(req, res, (err: unknown) => {
        if (err) {
          const message = err instanceof Error ? err.message : 'Media upload failed.';
          res.status(400).json({ error: message });
          return;
        }
        next();
      });
    },
    (req: AuthenticatedRequest, res: Response) => {
      const file = req.file;
      if (!file) {
        res.status(400).json({ error: 'No image file provided.' });
        return;
      }

      const tmpPath = file.path;
      try {
        const detected = detectImageExtension(tmpPath);
        if (!detected) {
          fs.unlinkSync(tmpPath);
          res.status(400).json({ error: 'Invalid image binary signature. Use PNG, JPEG, or WebP.' });
          return;
        }
        const mediaFileName = `${crypto.randomUUID()}${detected.ext}`;
        const targetPath = safeResolveWithin(MEDIA_DIR, mediaFileName);
        if (!targetPath) {
          fs.unlinkSync(tmpPath);
          res.status(400).json({ error: 'Invalid media target path.' });
          return;
        }
        fs.renameSync(tmpPath, targetPath);
        res.status(201).json({
          mediaId: mediaFileName,
          url: `/api/media/${mediaFileName}`,
          mime: detected.mime,
        });
      } catch (err) {
        if (fs.existsSync(tmpPath)) {
          try {
            fs.unlinkSync(tmpPath);
          } catch {
            // ignore
          }
        }
        console.error('Media upload error:', err);
        res.status(500).json({ error: 'Failed to store image asset.' });
      }
    }
  );

  // Admin: list stored APK binaries & quarantine queue
  app.get('/api/admin/apks', requireAdmin, (_req, res) => {
    const manifest = readJsonFile<Record<string, StoredApkRecord>>(MANIFEST_PATH, {});
    const list = Object.values(manifest).sort(
      (a, b) => new Date(b.uploadedAt).getTime() - new Date(a.uploadedAt).getTime()
    );
    res.json({ apks: list, maxApkMb: MAX_APK_MB });
  });

  // Admin: delete APK binary from storage
  app.delete('/api/admin/apks/:apkId', requireAdmin, (req, res) => {
    const apkId = String(req.params.apkId || '');
    if (!/^[a-f0-9-]{8,64}$/i.test(apkId)) {
      res.status(400).json({ error: 'Invalid APK identifier.' });
      return;
    }
    const manifest = readJsonFile<Record<string, StoredApkRecord>>(MANIFEST_PATH, {});
    const record = manifest[apkId];
    if (!record) {
      res.status(404).json({ error: 'APK record not found.' });
      return;
    }
    const dir = record.scanStatus === 'clean' ? APK_DIR : QUARANTINE_DIR;
    const resolved = safeResolveWithin(dir, record.storedFileName);
    if (resolved && fs.existsSync(resolved)) {
      fs.unlinkSync(resolved);
    }
    delete manifest[apkId];
    writeJsonAtomic(MANIFEST_PATH, manifest);
    res.json({ deleted: true, apkId });
  });

  // Admin: sync latest public release metadata for update-check API & sitemap
  app.post('/api/admin/sync-release', requireAdmin, (req, res) => {
    const body = req.body as Partial<PublicReleaseRecord> | undefined;
    if (!body?.slug || !/^[a-z0-9-]+$/.test(body.slug)) {
      res.status(400).json({ error: 'Valid application slug is required.' });
      return;
    }
    const releases = readJsonFile<Record<string, PublicReleaseRecord>>(RELEASES_PATH, {});
    if (body.status === 'published' && body.apkId) {
      releases[body.slug] = {
        slug: body.slug,
        name: String(body.name || body.slug).slice(0, 80),
        packageId: String(body.packageId || '').slice(0, 140),
        category: String(body.category || 'Other').slice(0, 40),
        versionName: String(body.versionName || '0.0.0').slice(0, 40),
        versionCode: Number(body.versionCode || 0),
        minAndroidVersion: String(body.minAndroidVersion || 'Android 8.0+').slice(0, 40),
        sizeBytes: Number(body.sizeBytes || 0),
        sha256: String(body.sha256 || '').slice(0, 64),
        apkId: String(body.apkId).slice(0, 128),
        releaseNotes: String(body.releaseNotes || '').slice(0, 3000),
        releasedAt: String(body.releasedAt || new Date().toISOString()),
        status: 'published',
      };
    } else {
      delete releases[body.slug];
    }
    writeJsonAtomic(RELEASES_PATH, releases);
    res.json({ synced: true, slug: body.slug });
  });

  // Vite middleware in dev, static dist in production
  if (process.env.NODE_ENV === 'production') {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      if (req.path.startsWith('/api/')) {
        res.status(404).json({ error: 'API endpoint not found.' });
        return;
      }
      res.sendFile(path.join(distPath, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`BM Apps server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start BM Apps server:', err);
  process.exit(1);
});
