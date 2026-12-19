export interface ClientApkInspectionResult {
  originalFileName: string;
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
  };
}

function bufferToHex(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let hex = '';
  for (let i = 0; i < bytes.length; i += 1) {
    hex += bytes[i].toString(16).padStart(2, '0');
  }
  return hex;
}

function readZipEntryNames(bytes: Uint8Array): string[] {
  // Parse End of Central Directory (EOCD) record from tail (max 65557 bytes)
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const maxSearch = Math.min(bytes.length, 65557);
  let eocdOffset = -1;
  for (let i = bytes.length - 22; i >= bytes.length - maxSearch; i -= 1) {
    if (
      bytes[i] === 0x50 &&
      bytes[i + 1] === 0x4b &&
      bytes[i + 2] === 0x05 &&
      bytes[i + 3] === 0x06
    ) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset === -1) return [];

  const totalEntries = view.getUint16(eocdOffset + 10, true);
  let offset = view.getUint32(eocdOffset + 16, true);
  const names: string[] = [];
  const decoder = new TextDecoder('utf-8', { fatal: false });

  for (let idx = 0; idx < totalEntries && idx < 60000; idx += 1) {
    if (offset + 46 > bytes.length) break;
    if (
      bytes[offset] !== 0x50 ||
      bytes[offset + 1] !== 0x4b ||
      bytes[offset + 2] !== 0x01 ||
      bytes[offset + 3] !== 0x02
    ) {
      break;
    }
    const nameLen = view.getUint16(offset + 28, true);
    const extraLen = view.getUint16(offset + 30, true);
    const commentLen = view.getUint16(offset + 32, true);
    const nameStart = offset + 46;
    const nameEnd = nameStart + nameLen;
    if (nameEnd > bytes.length) break;
    names.push(decoder.decode(bytes.subarray(nameStart, nameEnd)));
    offset = nameEnd + extraLen + commentLen;
  }
  return names;
}

export async function inspectApkInBrowser(file: File): Promise<ClientApkInspectionResult> {
  if (!file.name.toLowerCase().endsWith('.apk')) {
    throw new Error('Please select a file ending with .apk.');
  }
  if (file.size === 0) {
    throw new Error('Selected APK file is empty.');
  }
  // Keep in-browser ArrayBuffer hashing safe on mobile memory
  if (file.size > 300 * 1024 * 1024) {
    throw new Error('File exceeds 300 MB browser inspection limit.');
  }

  const buffer = await file.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  const digest = await crypto.subtle.digest('SHA-256', buffer);
  const sha256 = bufferToHex(digest);

  const findings: string[] = [];
  let scanStatus: 'clean' | 'quarantined' = 'clean';

  const hasPkHeader =
    bytes.length >= 4 &&
    bytes[0] === 0x50 &&
    bytes[1] === 0x4b &&
    (bytes[2] === 0x03 || bytes[2] === 0x05);

  const summary = {
    hasAndroidManifest: false,
    hasClassesDex: false,
    hasResourcesArsc: false,
    hasMetaInfSignature: false,
    entryCount: 0,
  };

  if (!hasPkHeader) {
    return {
      originalFileName: file.name.slice(0, 180),
      sizeBytes: file.size,
      sha256,
      scanStatus: 'quarantined',
      scanFindings: ['File signature does not match a valid ZIP/APK archive (missing PK header).'],
      manifestSummary: summary,
    };
  }

  const entryNames = readZipEntryNames(bytes);
  summary.entryCount = entryNames.length;
  const suspiciousExts = ['.exe', '.bat', '.cmd', '.ps1', '.vbs', '.msi', '.scr'];
  let suspiciousCount = 0;

  for (const name of entryNames) {
    const lower = name.toLowerCase();
    if (name === 'AndroidManifest.xml') summary.hasAndroidManifest = true;
    if (/^classes\d*\.dex$/i.test(name)) summary.hasClassesDex = true;
    if (name === 'resources.arsc') summary.hasResourcesArsc = true;
    if (lower.startsWith('meta-inf/') && /\.(rsa|dsa|ec|sf|mf)$/i.test(lower)) {
      summary.hasMetaInfSignature = true;
    }
    if (name.includes('..') || name.startsWith('/')) {
      findings.push(`Archive contains unsafe path entry: ${name.slice(0, 80)}`);
      scanStatus = 'quarantined';
    }
    if (suspiciousExts.some((ext) => lower.endsWith(ext))) {
      suspiciousCount += 1;
      if (suspiciousCount <= 3) {
        findings.push(`Suspicious executable entry detected: ${name.slice(0, 80)}`);
      }
      scanStatus = 'quarantined';
    }
  }

  if (!summary.hasAndroidManifest) {
    findings.push('Missing AndroidManifest.xml — archive does not appear to be an installable APK.');
    scanStatus = 'quarantined';
  }
  if (!summary.hasClassesDex) {
    findings.push('No classes.dex bytecode entry found (informational notice).');
  }
  if (!summary.hasMetaInfSignature) {
    findings.push('No META-INF v1 signature files detected (APK may use v2/v3 signing).');
  }

  if (findings.length === 0) {
    findings.push(
      'Client-side container, manifest, and SHA-256 verification passed. Automated checks cannot guarantee complete safety.'
    );
  } else if (scanStatus === 'clean') {
    findings.push(
      'Container and manifest checks passed with notices. Automated checks cannot guarantee complete safety.'
    );
  }

  return {
    originalFileName: file.name.slice(0, 180),
    sizeBytes: file.size,
    sha256,
    scanStatus,
    scanFindings: findings.slice(0, 20),
    manifestSummary: summary,
  };
}
