import type { AppRecord } from '../types';

export const HERO_IMAGE_URL = '/src/assets/images/hero_bm_apps_1797701377323.jpg';

export const INITIAL_CORE_APPS: AppRecord[] = [
  {
    id: 'tailormate',
    slug: 'tailormate',
    name: 'TailorMate',
    packageId: 'com.bm.tailormate',
    shortDescription: 'Tailoring business management for measurements, orders, invoicing, and delivery schedules.',
    fullDescription:
      'TailorMate helps tailoring studios and bespoke workshops manage customer profiles, detailed garment measurements, order stages, fabric notes, advance payments, and pickup reminders from a single Android workspace.',
    category: 'Business',
    developerName: 'BM Apps Studio',
    developerEmail: 'support@bmapps.com',
    iconUrl: '/src/assets/images/icon_tailormate_1797701374435.jpg',
    screenshots: [],
    features: [
      'Customer profiles with reusable garment measurement templates',
      'Order workflow tracking from cutting to fitting and delivery',
      'Payment balance tracking with digital receipt summaries',
      'Workshop notes and delivery date reminders',
    ],
    permissions: [
      'INTERNET — Sync backups and check for application updates',
      'CAMERA — Optional garment reference photos',
      'READ_MEDIA_IMAGES — Attach fabric or design photos',
    ],
    privacyPolicyUrl: '',
    minAndroidVersion: 'Android 8.0+',
    status: 'published',
    featured: true,
    latestVersionId: '',
    latestVersionName: '',
    latestVersionCode: 0,
    latestSizeBytes: 0,
    latestSha256: '',
    latestApkId: '',
    latestReleaseNotes: '',
    totalDownloads: 0,
    createdBy: 'catalog',
    isCatalogPlaceholder: true,
    iconCropScale: false,
  },
  {
    id: 'restaurantos',
    slug: 'restaurantos',
    name: 'RestaurantOS',
    packageId: 'com.bm.restaurantos',
    shortDescription: 'Restaurant management system covering table orders, kitchen queues, menus, and daily sales.',
    fullDescription:
      'RestaurantOS is built for independent restaurants, cafes, and quick-service kitchens. Coordinate dining tables, track dine-in and takeaway orders, keep menus organized, and review shift totals without complex hardware lock-in.',
    category: 'Business',
    developerName: 'BM Apps Studio',
    developerEmail: 'support@bmapps.com',
    iconUrl: '/src/assets/images/icon_restaurantos_1797701374102.jpg',
    screenshots: [],
    features: [
      'Table status overview for dine-in, takeaway, and pending bills',
      'Structured menu categories, modifiers, and live availability controls',
      'Kitchen order coordination and preparation status updates',
      'Daily sales summaries and expense logging',
    ],
    permissions: [
      'INTERNET — Sync store orders and check for updates',
      'BLUETOOTH_CONNECT — Optional thermal receipt printer support',
    ],
    privacyPolicyUrl: '',
    minAndroidVersion: 'Android 8.0+',
    status: 'published',
    featured: true,
    latestVersionId: '',
    latestVersionName: '',
    latestVersionCode: 0,
    latestSizeBytes: 0,
    latestSha256: '',
    latestApkId: '',
    latestReleaseNotes: '',
    totalDownloads: 0,
    createdBy: 'catalog',
    isCatalogPlaceholder: true,
    iconCropScale: true,
  },
  {
    id: 'hostel-friend',
    slug: 'hostel-friend',
    name: 'Hostel Friend',
    packageId: 'com.bm.hostelfriend',
    shortDescription: 'Hostel management and student services for rooms, dues, attendance, and resident notices.',
    fullDescription:
      'Hostel Friend connects hostel administrators and student residents through clear digital records. Track room allocations, monthly fee statuses, mess schedules, maintenance requests, and community announcements in one dependable Android app.',
    category: 'Education',
    developerName: 'BM Apps Studio',
    developerEmail: 'support@bmapps.com',
    iconUrl: '/src/assets/images/icon_hostelfriend_1797701376460.jpg',
    screenshots: [],
    features: [
      'Room allocation and occupancy ledger for hostel wardens',
      'Monthly fee reminders and payment history logs',
      'Resident maintenance tickets and resolution updates',
      'Campus notices and daily dining schedule broadcasts',
    ],
    permissions: [
      'INTERNET — Sync notices, dues, and room status',
      'POST_NOTIFICATIONS — Receive fee and maintenance alerts',
    ],
    privacyPolicyUrl: '',
    minAndroidVersion: 'Android 8.0+',
    status: 'published',
    featured: true,
    latestVersionId: '',
    latestVersionName: '',
    latestVersionCode: 0,
    latestSizeBytes: 0,
    latestSha256: '',
    latestApkId: '',
    latestReleaseNotes: '',
    totalDownloads: 0,
    createdBy: 'catalog',
    isCatalogPlaceholder: true,
    iconCropScale: true,
  },
  {
    id: 'bm-news',
    slug: 'bm-news',
    name: 'BM News',
    packageId: 'com.bm.news',
    shortDescription: 'Focused news and media reading application with curated briefings and clean offline reading.',
    fullDescription:
      'BM News delivers clear, distraction-free journalism, regional updates, and feature stories optimized for fast Android reading. Browse topic sections, save stories for offline review, and manage notification preferences with full transparency.',
    category: 'Communication',
    developerName: 'BM Apps Studio',
    developerEmail: 'support@bmapps.com',
    iconUrl: '/src/assets/images/icon_bmnews_1797701376721.jpg',
    screenshots: [],
    features: [
      'Fast, low-data article feed across curated news desks',
      'Offline bookmarking for reading without connectivity',
      'Adjustable reading typography and night mode',
      'Customizable topic alerts without intrusive clutter',
    ],
    permissions: [
      'INTERNET — Fetch latest published stories and media',
      'POST_NOTIFICATIONS — Optional breaking news alerts',
    ],
    privacyPolicyUrl: '',
    minAndroidVersion: 'Android 8.0+',
    status: 'published',
    featured: true,
    latestVersionId: '',
    latestVersionName: '',
    latestVersionCode: 0,
    latestSizeBytes: 0,
    latestSha256: '',
    latestApkId: '',
    latestReleaseNotes: '',
    totalDownloads: 0,
    createdBy: 'catalog',
    isCatalogPlaceholder: true,
    iconCropScale: true,
  },
];

export function mergeWithCatalog(firestoreApps: AppRecord[], includePlaceholders = true): AppRecord[] {
  const map = new Map<string, AppRecord>();
  if (includePlaceholders) {
    for (const placeholder of INITIAL_CORE_APPS) {
      map.set(placeholder.slug, placeholder);
    }
  }
  for (const app of firestoreApps) {
    // Match icon crop behavior for core icons if using default asset
    const coreMatch = INITIAL_CORE_APPS.find((c) => c.slug === app.slug);
    map.set(app.slug, {
      ...app,
      iconCropScale: coreMatch ? coreMatch.iconCropScale && app.iconUrl === coreMatch.iconUrl : false,
      isCatalogPlaceholder: false,
    });
  }
  return Array.from(map.values());
}
