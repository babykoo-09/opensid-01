import { MODULE_TABLE_SCHEMAS } from '../data/adminModuleConfigs';
import type { DataTableRecord } from '../components/AdminDataTable';
import type { PortalState } from '../data/initialSeed';

export const SIDEBAR_NOTIF_EVENT = 'opensid:sidebar-notif-updated';
const UPDATES_KEY = 'opensid_sidebar_updates_v1';
const SEEN_KEY = 'opensid_sidebar_seen_v1';
const RECORDS_KEY = 'opensid_admin_module_records_v1';
const LAPAK_PELAPAK_KEY = 'opensid_lapak_pelapak_v1';
const LAPAK_PRODUK_KEY = 'opensid_lapak_produk_v1';

export type NotificationTone = 'urgent' | 'warning' | 'info';

export interface SidebarNotificationItem {
  id: string;
  groupId: string;
  subId?: string;
  label: string;
  count: number;
  tone: NotificationTone;
  path: string;
  kind: 'pending' | 'update';
}

export interface SidebarNotificationSummary {
  groupCounts: Record<string, { count: number; tone: NotificationTone }>;
  childCounts: Record<string, { count: number; tone: NotificationTone }>;
  items: SidebarNotificationItem[];
  total: number;
}

interface UpdateEntry {
  groupId: string;
  subId?: string;
  count: number;
  lastUpdatedAt: string;
}

type SeenMap = Record<string, number>;

function readJson<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson(key: string, value: unknown): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors
  }
}

export function emitSidebarNotificationRefresh(): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(SIDEBAR_NOTIF_EVENT));
}

/**
 * Mencatat pembaruan data pada suatu fitur/modul agar muncul lencana notifikasi di sidebar.
 */
export function recordSidebarUpdate(groupId: string, subId?: string): void {
  const key = subId ? `${groupId}/${subId}` : groupId;
  const map = readJson<Record<string, UpdateEntry>>(UPDATES_KEY, {});
  const current = map[key];
  map[key] = {
    groupId,
    subId,
    count: (current?.count ?? 0) + 1,
    lastUpdatedAt: new Date().toISOString(),
  };
  writeJson(UPDATES_KEY, map);
  emitSidebarNotificationRefresh();
}

/**
 * Menandai pembaruan (non-pending) pada fitur tertentu sudah dilihat saat halaman dibuka.
 */
export function markSidebarFeatureSeen(
  groupId: string,
  subId?: string,
  state?: PortalState
): void {
  const updates = readJson<Record<string, UpdateEntry>>(UPDATES_KEY, {});
  let changed = false;

  const targetKey = subId ? `${groupId}/${subId}` : groupId;
  if (updates[targetKey]) {
    delete updates[targetKey];
    changed = true;
  }
  if (!subId) {
    for (const k of Object.keys(updates)) {
      if (k === groupId || k.startsWith(`${groupId}/`)) {
        delete updates[k];
        changed = true;
      }
    }
  }
  // Lapak, hubung-warga, buku-tamu & pengaduan flattened routes clear their whole group update
  if (
    groupId === 'lapak' ||
    groupId === 'hubung-warga' ||
    groupId === 'pengaduan' ||
    groupId === 'buku-tamu'
  ) {
    for (const k of Object.keys(updates)) {
      if (k === groupId || k.startsWith(`${groupId}/`)) {
        delete updates[k];
        changed = true;
      }
    }
  }

  if (changed) {
    writeJson(UPDATES_KEY, updates);
  }

  // Track seen baseline counts for count-based feeds (opendk masuk, lapak, dll.)
  const seen = readJson<SeenMap>(SEEN_KEY, {});
  let seenChanged = false;

  if (groupId === 'opendk') {
    const recordsMap = readJson<Record<string, DataTableRecord[]>>(RECORDS_KEY, {});
    const opendkList =
      recordsMap['opendk/pesan-opendk'] ??
      (state?.mode === 'fresh' ? [] : MODULE_TABLE_SCHEMAS['opendk/pesan-opendk']?.seedRecords ?? []);
    const incoming = opendkList.filter(
      (r) => (r.fields?.arah ?? '').toLowerCase().includes('masuk')
    ).length;
    if (seen['opendk/pesan-opendk'] !== incoming) {
      seen['opendk/pesan-opendk'] = incoming;
      seenChanged = true;
    }
  }

  if (groupId === 'lapak') {
    const pelapak = readJson<Array<{ id: string }>>(LAPAK_PELAPAK_KEY, []);
    const produk = readJson<Array<{ id: string }>>(LAPAK_PRODUK_KEY, []);
    const total = pelapak.length + produk.length;
    if (seen['lapak'] !== total) {
      seen['lapak'] = total;
      seenChanged = true;
    }
  }

  if (seenChanged) {
    writeJson(SEEN_KEY, seen);
  }

  if (changed || seenChanged) {
    emitSidebarNotificationRefresh();
  }
}

export function markAllSidebarUpdatesSeen(_state: PortalState): void {
  writeJson(UPDATES_KEY, {});
  const seen = readJson<SeenMap>(SEEN_KEY, {});

  const recordsMap = readJson<Record<string, DataTableRecord[]>>(RECORDS_KEY, {});
  const opendkList =
    recordsMap['opendk/pesan-opendk'] ??
    MODULE_TABLE_SCHEMAS['opendk/pesan-opendk']?.seedRecords ??
    [];
  seen['opendk/pesan-opendk'] = opendkList.filter((r) =>
    (r.fields?.arah ?? '').toLowerCase().includes('masuk')
  ).length;

  const pelapak = readJson<Array<{ id: string }>>(LAPAK_PELAPAK_KEY, []);
  const produk = readJson<Array<{ id: string }>>(LAPAK_PRODUK_KEY, []);
  seen['lapak'] = pelapak.length + produk.length;

  writeJson(SEEN_KEY, seen);
  emitSidebarNotificationRefresh();
}

function higherTone(a: NotificationTone, b: NotificationTone): NotificationTone {
  const rank: Record<NotificationTone, number> = { urgent: 3, warning: 2, info: 1 };
  return rank[b] > rank[a] ? b : a;
}

function getRecordsForKey(
  recordsMap: Record<string, DataTableRecord[]>,
  key: string,
  mode?: PortalState['mode']
): DataTableRecord[] {
  if (Array.isArray(recordsMap[key])) return recordsMap[key];
  if (mode === 'fresh') return [];
  return MODULE_TABLE_SCHEMAS[key]?.seedRecords ?? [];
}

/**
 * Menghitung seluruh notifikasi sidebar (item pending + pembaruan terbaru per fitur).
 */
export function computeSidebarNotifications(
  state: PortalState
): SidebarNotificationSummary {
  const recordsMap = readJson<Record<string, DataTableRecord[]>>(RECORDS_KEY, {});
  const updates = readJson<Record<string, UpdateEntry>>(UPDATES_KEY, {});
  const seen = readJson<SeenMap>(SEEN_KEY, {});

  const groupCounts: Record<string, { count: number; tone: NotificationTone }> = {};
  const childCounts: Record<string, { count: number; tone: NotificationTone }> = {};
  const items: SidebarNotificationItem[] = [];

  const pushNotif = (item: SidebarNotificationItem) => {
    if (item.count <= 0) return;
    items.push(item);

    const existingGroup = groupCounts[item.groupId];
    if (!existingGroup) {
      groupCounts[item.groupId] = { count: item.count, tone: item.tone };
    } else {
      groupCounts[item.groupId] = {
        count: existingGroup.count + item.count,
        tone: higherTone(existingGroup.tone, item.tone),
      };
    }

    if (item.subId) {
      const childKey = `${item.groupId}/${item.subId}`;
      const existingChild = childCounts[childKey];
      if (!existingChild) {
        childCounts[childKey] = { count: item.count, tone: item.tone };
      } else {
        childCounts[childKey] = {
          count: existingChild.count + item.count,
          tone: higherTone(existingChild.tone, item.tone),
        };
      }
    }
  };

  // 1. Layanan Surat — Permohonan Menunggu Verifikasi
  const pendingLetters = state.letterRequests.filter(
    (req) => req.status === 'Menunggu Verifikasi'
  ).length;
  if (pendingLetters > 0) {
    pushNotif({
      id: 'pending-surat',
      groupId: 'layanan-surat',
      subId: 'permohonan-surat',
      label: 'Permohonan surat menunggu verifikasi',
      count: pendingLetters,
      tone: 'urgent',
      path: '/siteman/modul/layanan-surat/permohonan-surat',
      kind: 'pending',
    });
  }

  // 2. Kehadiran — Pengajuan Izin Menunggu Persetujuan
  const izinList = getRecordsForKey(recordsMap, 'kehadiran/pengajuan-izin', state.mode);
  const pendingIzin = izinList.filter((r) => r.status === 'Tidak Aktif').length;
  if (pendingIzin > 0) {
    pushNotif({
      id: 'pending-izin',
      groupId: 'kehadiran',
      subId: 'izin-persetujuan',
      label: 'Pengajuan izin menunggu persetujuan',
      count: pendingIzin,
      tone: 'warning',
      path: '/siteman/modul/kehadiran/persetujuan-izin',
      kind: 'pending',
    });
  }

  // 3. Pengaduan — Pengaduan Warga Menunggu Tindak Lanjut
  const pengaduanList = getRecordsForKey(recordsMap, 'pengaduan/daftar-pengaduan', state.mode);
  const pendingPengaduan = pengaduanList.filter((r) => r.status === 'Tidak Aktif').length;
  if (pendingPengaduan > 0) {
    pushNotif({
      id: 'pending-pengaduan',
      groupId: 'pengaduan',
      label: 'Pengaduan warga belum diproses',
      count: pendingPengaduan,
      tone: 'urgent',
      path: '/siteman/modul/pengaduan/daftar-pengaduan',
      kind: 'pending',
    });
  }

  // 4. OpenDK — Pesan Masuk Baru dari Kecamatan
  const opendkList = getRecordsForKey(recordsMap, 'opendk/pesan-opendk', state.mode);
  const incomingOpenDk = opendkList.filter((r) =>
    (r.fields?.arah ?? '').toLowerCase().includes('masuk')
  ).length;
  const seenOpenDk = seen['opendk/pesan-opendk'] ?? 0;
  if (incomingOpenDk > seenOpenDk) {
    pushNotif({
      id: 'opendk-masuk',
      groupId: 'opendk',
      subId: 'pesan-opendk',
      label: 'Pesan masuk baru dari Kecamatan',
      count: incomingOpenDk - seenOpenDk,
      tone: 'info',
      path: '/siteman/modul/opendk/pesan-opendk',
      kind: 'update',
    });
  }

  // 5. Layanan Mandiri — Pesan Warga Belum Dibaca / Reset PIN
  const pendaftarList = getRecordsForKey(recordsMap, 'layanan-mandiri/pendaftar', state.mode);
  const resetPinCount = pendaftarList.filter(
    (r) => (r.fields?.pinStatus ?? '') === 'Reset Diminta'
  ).length;
  if (resetPinCount > 0) {
    pushNotif({
      id: 'lm-reset-pin',
      groupId: 'layanan-mandiri',
      subId: 'pendaftar',
      label: 'Permintaan reset PIN warga',
      count: resetPinCount,
      tone: 'warning',
      path: '/siteman/modul/layanan-mandiri/pendaftar',
      kind: 'pending',
    });
  }

  // 6. Pembaruan Modul Generik (saat ada data ditambah/diubah di fitur manapun)
  const ROUTE_LABELS: Record<string, { label: string; defaultPath: string }> = {
    'info-desa': { label: 'Pembaruan Info Desa', defaultPath: '/siteman/identitas-desa' },
    kependudukan: { label: 'Pembaruan data Kependudukan', defaultPath: '/siteman/modul/kependudukan/penduduk' },
    statistik: { label: 'Pembaruan Statistik & Laporan', defaultPath: '/siteman/modul/statistik/statistik-kependudukan' },
    kehadiran: { label: 'Pembaruan data Kehadiran', defaultPath: '/siteman/modul/kehadiran/rekapitulasi' },
    'layanan-surat': { label: 'Pembaruan Layanan Surat', defaultPath: '/siteman/modul/layanan-surat/cetak-surat' },
    sekretariat: { label: 'Pembaruan Sekretariat', defaultPath: '/siteman/modul/sekretariat/informasi-publik' },
    keuangan: { label: 'Pembaruan data Keuangan', defaultPath: '/siteman/modul/keuangan/laporan-apbdes' },
    analisis: { label: 'Pembaruan data Analisis', defaultPath: '/siteman/modul/analisis/master-analisis' },
    bantuan: { label: 'Pembaruan Program Bantuan', defaultPath: '/siteman/modul/bantuan/program-bantuan' },
    kesehatan: { label: 'Pembaruan data Kesehatan', defaultPath: '/siteman/modul/kesehatan/posyandu' },
    pertanahan: { label: 'Pembaruan data Pertanahan', defaultPath: '/siteman/modul/pertanahan/daftar-persil' },
    pembangunan: { label: 'Pembaruan data Pembangunan', defaultPath: '/siteman/modul/pembangunan/daftar-pembangunan' },
    lapak: { label: 'Pembaruan Lapak & Pelapak', defaultPath: '/siteman/modul/lapak/pelapak' },
    opendk: { label: 'Pembaruan OpenDK', defaultPath: '/siteman/modul/opendk/pesan-opendk' },
    pengaduan: { label: 'Pembaruan Pengaduan', defaultPath: '/siteman/modul/pengaduan/daftar-pengaduan' },
    'hubung-warga': { label: 'Pembaruan Kontak Pengurus', defaultPath: '/siteman/modul/hubung-warga/daftar-kontak' },
    pengaturan: { label: 'Pembaruan Pengaturan', defaultPath: '/siteman/modul/pengaturan/modul' },
    'admin-web': { label: 'Pembaruan Admin Web', defaultPath: '/siteman/modul/admin-web/konten' },
    'layanan-mandiri': { label: 'Pembaruan Layanan Mandiri', defaultPath: '/siteman/modul/layanan-mandiri/pendaftar' },
    'satu-data': { label: 'Pembaruan Satu Data', defaultPath: '/siteman/modul/satu-data/katalog-data' },
    'buku-tamu': { label: 'Pembaruan Buku Tamu', defaultPath: '/siteman/modul/buku-tamu/data-tamu' },
  };

  for (const [key, entry] of Object.entries(updates)) {
    if (!entry || entry.count <= 0) continue;
    const meta = ROUTE_LABELS[entry.groupId] ?? {
      label: `Pembaruan ${entry.groupId}`,
      defaultPath: `/siteman/modul/${key}`,
    };
    const path =
      entry.groupId === 'lapak'
        ? '/siteman/modul/lapak/pelapak'
        : entry.groupId === 'hubung-warga'
          ? '/siteman/modul/hubung-warga/daftar-kontak'
          : entry.subId
            ? `/siteman/modul/${entry.groupId}/${entry.subId}`
            : meta.defaultPath;

    pushNotif({
      id: `upd-${key}`,
      groupId: entry.groupId,
      subId: entry.subId,
      label: meta.label,
      count: entry.count,
      tone: 'info',
      path,
      kind: 'update',
    });
  }

  // Sort urgent first, then warning, then info
  const toneRank: Record<NotificationTone, number> = { urgent: 0, warning: 1, info: 2 };
  items.sort((a, b) => toneRank[a.tone] - toneRank[b.tone] || b.count - a.count);

  const total = items.reduce((acc, item) => acc + item.count, 0);
  return { groupCounts, childCounts, items, total };
}
