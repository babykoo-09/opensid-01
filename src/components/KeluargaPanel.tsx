import { type FormEvent, useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronDown,
  Download,
  Pencil,
  Plus,
  Printer,
  RotateCcw,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';

import { useDesaAktif, usePortal } from '../context/PortalContext';
import { ModuleSummaryCards } from './ModuleSummaryCards';
import { formatNumberID } from '../utils/formatters';
import { downloadExcelTemplate, printReportTemplate } from '../utils/exportTemplate';
import {
  WILAYAH_UPDATED_EVENT,
  applyWilayahDelta,
  useWilayahRepository,
} from '../utils/wilayahRepository';
import {
  POPULATION_UPDATED_EVENT,
  REPO_STORAGE_KEYS,
  emitDataUpdated,
  readPendudukRecords,
  readRumahTanggaRecordsRaw,
  savePendudukRecords,
  saveRumahTanggaRecordsRaw,
  withLocalPreviewNote,
} from '../utils/populationRepository';
import { WilayahSelectFields } from './WilayahSelectFields';
import type { PendudukFullRecord } from './PendudukPanel';

export interface AnggotaKeluarga {
  id: string;
  nik: string;
  nama: string;
  hubungan: 'Kepala Keluarga' | 'Suami' | 'Istri' | 'Anak' | 'Orang Tua' | 'Mertua' | 'Famili Lain';
  jk: 'L' | 'P';
  tempatLahir: string;
  tanggalLahir: string;
  agama: string;
  pendidikan: string;
  pekerjaan: string;
  statusKawin: string;
}

export interface KeluargaRecord {
  id: string;
  kode_desa?: string;
  noKk: string;
  kepalaKeluarga: string;
  nik: string;
  tagIdCard: string;
  jk: 'L' | 'P';
  alamat: string;
  dusun: string;
  rw: string;
  rt: string;
  tglTerdaftar: string;
  tglCetakKk: string;
  status: 'KK Aktif' | 'KK Hilang/Pindah/Mati' | 'KK Kosong';
  anggota: AnggotaKeluarga[];
}

export const KELUARGA_STORAGE_KEY = 'opensid_keluarga_v1';

export const DEFAULT_KELUARGA: KeluargaRecord[] = [];

export function loadKeluargaList(): KeluargaRecord[] {
  if (typeof window === 'undefined') return DEFAULT_KELUARGA;
  try {
    const raw = window.localStorage.getItem(KELUARGA_STORAGE_KEY);
    if (!raw) return DEFAULT_KELUARGA;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as KeluargaRecord[]) : DEFAULT_KELUARGA;
  } catch {
    return DEFAULT_KELUARGA;
  }
}

function getInitials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');
}

interface KeluargaPanelProps {
  onNotify?: (msg: string) => void;
}

export function KeluargaPanel({ onNotify }: KeluargaPanelProps) {
  const { state } = usePortal();
  const { desaAktif } = useDesaAktif();
  const { dusunList } = useWilayahRepository();
  const activeKode = desaAktif.kode_desa.trim();
  const [allKeluargaList, setAllKeluargaList] = useState<KeluargaRecord[]>(loadKeluargaList);
  const [pendudukTick, setPendudukTick] = useState(0);
  const [tambahMenuOpen, setTambahMenuOpen] = useState(false);
  const [selectedKkIds, setSelectedKkIds] = useState<string[]>([]);
  const [deleteTargetIds, setDeleteTargetIds] = useState<string[] | null>(null);
  const [kkResidentSearch, setKkResidentSearch] = useState('');
  const [angResidentSearch, setAngResidentSearch] = useState('');

  const keluargaList = useMemo(
    () =>
      activeKode
        ? allKeluargaList.filter((k) => !k.kode_desa || k.kode_desa === activeKode)
        : allKeluargaList,
    [allKeluargaList, activeKode]
  );

  const setKeluargaList = (
    updater: KeluargaRecord[] | ((prev: KeluargaRecord[]) => KeluargaRecord[])
  ) => {
    setAllKeluargaList((prevAll) => {
      const scopedPrev = activeKode
        ? prevAll.filter((k) => !k.kode_desa || k.kode_desa === activeKode)
        : prevAll;
      const otherDesa = activeKode
        ? prevAll.filter((k) => k.kode_desa && k.kode_desa !== activeKode)
        : [];
      const nextScoped = typeof updater === 'function' ? updater(scopedPrev) : updater;
      const stamped = nextScoped.map((k) => ({
        ...k,
        kode_desa: k.kode_desa || activeKode || undefined,
      }));
      return [...stamped, ...otherDesa];
    });
  };

  const pendudukList = useMemo<PendudukFullRecord[]>(() => {
    void pendudukTick;
    return readPendudukRecords();
  }, [pendudukTick]);

  const [statusFilter, setStatusFilter] = useState('KK Aktif');
  const [jkFilter, setJkFilter] = useState('all');
  const [dusunFilter, setDusunFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [pageSize, setPageSize] = useState(10);
  const [page, setPage] = useState(1);
  const [sortKey, setSortKey] = useState<'noKk' | 'kepalaKeluarga' | 'jumlahAnggota' | 'tglTerdaftar' | 'tglCetakKk'>('noKk');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');

  const toggleKkSort = (key: 'noKk' | 'kepalaKeluarga' | 'jumlahAnggota' | 'tglTerdaftar' | 'tglCetakKk') => {
    if (sortKey === key) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir('asc');
    }
    setPage(1);
  };

  const renderKkSortIcon = (key: 'noKk' | 'kepalaKeluarga' | 'jumlahAnggota' | 'tglTerdaftar' | 'tglCetakKk') => {
    if (sortKey !== key) {
      return <ArrowUpDown className="h-3 w-3 shrink-0 text-[#6b7280]" aria-hidden="true" />;
    }
    return sortDir === 'asc' ? (
      <ArrowUp className="h-3 w-3 shrink-0 text-[#0f172a]" aria-hidden="true" />
    ) : (
      <ArrowDown className="h-3 w-3 shrink-0 text-[#0f172a]" aria-hidden="true" />
    );
  };


  const [kkModalOpen, setKkModalOpen] = useState(false);
  const [kkModalMode, setKkModalMode] = useState<'masuk' | 'existing' | 'edit'>('masuk');
  const [editKkId, setEditKkId] = useState<string | null>(null);
  const [kkForm, setKkForm] = useState({
    noKk: '',
    kepalaKeluarga: '',
    nik: '',
    tagIdCard: '',
    jk: 'L' as 'L' | 'P',
    alamat: '',
    dusun: dusunList[0]?.nama ?? '',
    rw: dusunList[0]?.rws[0]?.nama ?? '',
    rt: dusunList[0]?.rws[0]?.rts[0]?.nama ?? '',
    tglTerdaftar: new Date().toISOString().slice(0, 10),
    tglCetakKk: '',
    status: 'KK Aktif' as KeluargaRecord['status'],
  });

  const [detailKkId, setDetailKkId] = useState<string | null>(null);
  const [showAddAnggota, setShowAddAnggota] = useState(false);
  const [angForm, setAngForm] = useState({
    nik: '',
    nama: '',
    hubungan: 'Anak' as AnggotaKeluarga['hubungan'],
    jk: 'L' as 'L' | 'P',
    tempatLahir: '',
    tanggalLahir: '',
    agama: 'Islam',
    pendidikan: 'SLTA/Sederajat',
    pekerjaan: '',
    statusKawin: 'Belum Kawin',
  });

  const [printKkRecord, setPrintKkRecord] = useState<KeluargaRecord | null>(null);
  const [localNotice, setLocalNotice] = useState('');

  useEffect(() => {
    try {
      window.localStorage.setItem(KELUARGA_STORAGE_KEY, JSON.stringify(allKeluargaList));
      emitDataUpdated(true);
    } catch { /* ignore */ }
  }, [allKeluargaList]);

  // Reload if Wilayah rename or external update modifies localStorage
  useEffect(() => {
    const syncFromStorage = () => {
      setPendudukTick((t) => t + 1);
      const latest = loadKeluargaList();
      setAllKeluargaList((prev) => {
        if (JSON.stringify(prev) === JSON.stringify(latest)) return prev;
        return latest;
      });
    };
    const onStorage = (e: StorageEvent) => {
      if (!e.key || e.key === KELUARGA_STORAGE_KEY || e.key === REPO_STORAGE_KEYS.penduduk) {
        syncFromStorage();
      }
    };
    window.addEventListener(WILAYAH_UPDATED_EVENT, syncFromStorage);
    window.addEventListener(POPULATION_UPDATED_EVENT, syncFromStorage);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener(WILAYAH_UPDATED_EVENT, syncFromStorage);
      window.removeEventListener(POPULATION_UPDATED_EVENT, syncFromStorage);
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  const notify = (msg: string) => {
    const decorated = withLocalPreviewNote(msg);
    if (onNotify) onNotify(decorated);
    setLocalNotice(decorated);
    window.setTimeout(() => setLocalNotice(''), 4000);
  };

  const getLiveMembersForKk = (k: KeluargaRecord): AnggotaKeluarga[] => {
    const targetNoKk = k.noKk.trim();
    const fromPenduduk: AnggotaKeluarga[] = targetNoKk
      ? pendudukList
          .filter((p) => (p.noKk || '').trim() === targetNoKk)
          .map((p) => ({
            id: p.id,
            nik: p.nik,
            nama: p.nama,
            hubungan:
              p.nik.trim() === k.nik.trim()
                ? 'Kepala Keluarga'
                : (k.anggota.find((a) => a.nik.trim() === p.nik.trim())?.hubungan ?? 'Famili Lain'),
            jk: p.jk,
            tempatLahir: '-',
            tanggalLahir: p.tanggalLahir,
            agama: 'Islam',
            pendidikan: p.pendidikanKk || '-',
            pekerjaan: p.pekerjaan || '-',
            statusKawin: p.statusKawin || '-',
          }))
      : [];

    const seenNiks = new Set(fromPenduduk.map((m) => m.nik.trim()).filter(Boolean));
    const merged: AnggotaKeluarga[] = [...fromPenduduk];
    for (const a of k.anggota) {
      const aNik = (a.nik || '').trim();
      if (aNik && aNik !== '-' && seenNiks.has(aNik)) continue;
      if (aNik && aNik !== '-') seenNiks.add(aNik);
      merged.push(a);
    }
    return merged;
  };

  const liveMembersByKkId = useMemo(() => {
    const map = new Map<string, AnggotaKeluarga[]>();
    for (const k of keluargaList) {
      map.set(k.id, getLiveMembersForKk(k));
    }
    return map;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [keluargaList, pendudukList]);

  const getMemberCount = (k: KeluargaRecord): number =>
    liveMembersByKkId.get(k.id)?.length ?? k.anggota.length;

  const kkResidentCandidates = useMemo(() => {
    const rq = kkResidentSearch.trim().toLowerCase();
    const sorted = [...pendudukList].sort((a, b) => {
      // Utamakan warga yang belum punya No. KK pada mode 'existing'
      if (kkModalMode === 'existing') {
        const aHas = Boolean((a.noKk || '').trim());
        const bHas = Boolean((b.noKk || '').trim());
        if (aHas !== bHas) return aHas ? 1 : -1;
      }
      return a.nama.localeCompare(b.nama, 'id');
    });
    if (!rq) return sorted.slice(0, 150);
    return sorted
      .filter(
        (p) =>
          p.nama.toLowerCase().includes(rq) ||
          p.nik.toLowerCase().includes(rq) ||
          (p.dusun || '').toLowerCase().includes(rq) ||
          (p.noKk || '').toLowerCase().includes(rq)
      )
      .slice(0, 150);
  }, [pendudukList, kkResidentSearch, kkModalMode]);

  const angResidentCandidates = useMemo(() => {
    const rq = angResidentSearch.trim().toLowerCase();
    const sorted = [...pendudukList].sort((a, b) => a.nama.localeCompare(b.nama, 'id'));
    if (!rq) return sorted.slice(0, 150);
    return sorted
      .filter(
        (p) =>
          p.nama.toLowerCase().includes(rq) ||
          p.nik.toLowerCase().includes(rq) ||
          (p.dusun || '').toLowerCase().includes(rq)
      )
      .slice(0, 150);
  }, [pendudukList, angResidentSearch]);

  const dusunOptions = useMemo(() => {
    const set = new Set<string>(dusunList.map((d) => d.nama));
    keluargaList.forEach((k) => k.dusun && set.add(k.dusun));
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'id'));
  }, [dusunList, keluargaList]);

  const filteredKk = useMemo(() => {
    const q = search.trim().toLowerCase();
    const base = keluargaList.filter((k) => {
      if (statusFilter !== 'all' && k.status !== statusFilter) return false;
      if (jkFilter !== 'all' && k.jk !== jkFilter) return false;
      if (dusunFilter !== 'all' && k.dusun !== dusunFilter) return false;
      if (!q) return true;
      return (
        k.noKk.toLowerCase().includes(q) ||
        k.kepalaKeluarga.toLowerCase().includes(q) ||
        k.nik.toLowerCase().includes(q) ||
        k.tagIdCard.toLowerCase().includes(q) ||
        k.alamat.toLowerCase().includes(q) ||
        k.dusun.toLowerCase().includes(q)
      );
    });
    return [...base].sort((a, b) => {
      let cmp = 0;
      if (sortKey === 'jumlahAnggota') {
        cmp =
          (liveMembersByKkId.get(a.id)?.length ?? a.anggota.length) -
          (liveMembersByKkId.get(b.id)?.length ?? b.anggota.length);
      } else {
        cmp = String(a[sortKey] || '').localeCompare(String(b[sortKey] || ''), 'id');
      }
      return sortDir === 'asc' ? cmp : -cmp;
    });
  }, [keluargaList, statusFilter, jkFilter, dusunFilter, search, sortKey, sortDir, liveMembersByKkId]);

  const totalPages = Math.max(1, Math.ceil(filteredKk.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginatedKk = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filteredKk.slice(start, start + pageSize);
  }, [filteredKk, safePage, pageSize]);

  const totalAnggotaAll = useMemo(
    () =>
      keluargaList.reduce(
        (acc, k) => acc + (liveMembersByKkId.get(k.id)?.length ?? k.anggota.length),
        0
      ),
    [keluargaList, liveMembersByKkId]
  );

  const detailKk = useMemo(
    () => keluargaList.find((k) => k.id === detailKkId) ?? null,
    [keluargaList, detailKkId]
  );
  const detailKkMembers = useMemo(
    () => (detailKk ? liveMembersByKkId.get(detailKk.id) ?? detailKk.anggota : []),
    [detailKk, liveMembersByKkId]
  );

  const allVisibleSelected =
    paginatedKk.length > 0 && paginatedKk.every((k) => selectedKkIds.includes(k.id));

  const toggleAllVisible = () => {
    if (allVisibleSelected) {
      setSelectedKkIds((prev) => prev.filter((id) => !paginatedKk.some((k) => k.id === id)));
    } else {
      const next = new Set(selectedKkIds);
      paginatedKk.forEach((k) => next.add(k.id));
      setSelectedKkIds(Array.from(next));
    }
  };

  const openAddKkModal = (mode: 'masuk' | 'existing') => {
    const firstDusun = dusunList[0];
    const firstRw = firstDusun?.rws[0];
    const firstRt = firstRw?.rts[0];
    setTambahMenuOpen(false);
    setKkModalMode(mode);
    setEditKkId(null);
    setKkResidentSearch('');
    setKkForm({
      noKk: '',
      kepalaKeluarga: '',
      nik: '',
      tagIdCard: '',
      jk: 'L',
      alamat: '',
      dusun: firstDusun?.nama ?? '',
      rw: firstRw?.nama ?? '',
      rt: firstRt?.nama ?? '',
      tglTerdaftar: new Date().toISOString().slice(0, 10),
      tglCetakKk: '',
      status: 'KK Aktif',
    });
    setKkModalOpen(true);
  };

  const openEditKkModal = (k: KeluargaRecord) => {
    setKkModalMode('edit');
    setEditKkId(k.id);
    setKkForm({
      noKk: k.noKk,
      kepalaKeluarga: k.kepalaKeluarga,
      nik: k.nik,
      tagIdCard: k.tagIdCard,
      jk: k.jk,
      alamat: k.alamat,
      dusun: k.dusun,
      rw: k.rw,
      rt: k.rt,
      tglTerdaftar: k.tglTerdaftar,
      tglCetakKk: k.tglCetakKk,
      status: k.status,
    });
    setKkModalOpen(true);
  };

  const isKkActive = (status: KeluargaRecord['status']) => status !== 'KK Hilang/Pindah/Mati';

  const handleSaveKk = (e: FormEvent) => {
    e.preventDefault();
    if (!kkForm.noKk.trim() || !kkForm.kepalaKeluarga.trim()) return;

    const cleanNoKk = kkForm.noKk.trim();
    const cleanNik = kkForm.nik.trim();
    const cleanDusun = kkForm.dusun.trim();
    const cleanRw = kkForm.rw.trim();
    const cleanRt = kkForm.rt.trim();

    if (editKkId) {
      const prevKk = keluargaList.find((k) => k.id === editKkId);
      setKeluargaList((prev) =>
        prev.map((k) =>
          k.id === editKkId
            ? { ...k, ...kkForm, noKk: cleanNoKk, nik: cleanNik, dusun: cleanDusun, rw: cleanRw, rt: cleanRt }
            : k
        )
      );
      if (prevKk) {
        const locationChanged =
          prevKk.dusun !== cleanDusun || prevKk.rw !== cleanRw || prevKk.rt !== cleanRt;
        const kkChanged = prevKk.noKk.trim() !== cleanNoKk;
        if (locationChanged || kkChanged) {
          // Propagate updated Dusun/RW/RT and No. KK to matching residents in Penduduk
          const residents = readPendudukRecords();
          let changed = false;
          const nextResidents = residents.map((r) => {
            if (r.noKk.trim() !== prevKk.noKk.trim()) return r;
            changed = true;
            return {
              ...r,
              noKk: cleanNoKk,
              dusun: cleanDusun,
              rw: cleanRw,
              rt: cleanRt,
            };
          });
          if (changed) {
            savePendudukRecords(nextResidents);
          }
        }
        if (isKkActive(kkForm.status) && cleanDusun) {
          applyWilayahDelta({
            dusun: cleanDusun,
            rw: cleanRw || '001',
            rt: cleanRt || '001',
            createIfMissing: true,
          });
        }
      }
      notify(`Data KK ${cleanNoKk} berhasil diperbarui.`);
    } else {
      const newKk: KeluargaRecord = {
        id: `kk-${Date.now()}`,
        ...kkForm,
        noKk: cleanNoKk,
        nik: cleanNik,
        dusun: cleanDusun,
        rw: cleanRw,
        rt: cleanRt,
        anggota: [
          {
            id: `ang-${Date.now()}`,
            nik: cleanNik || '-',
            nama: kkForm.kepalaKeluarga.trim(),
            hubungan: 'Kepala Keluarga',
            jk: kkForm.jk,
            tempatLahir: '-',
            tanggalLahir: '',
            agama: 'Islam',
            pendidikan: '-',
            pekerjaan: '-',
            statusKawin: 'Kawin',
          },
        ],
      };
      setKeluargaList((prev) => [newKk, ...prev]);

      // Sync Kepala Keluarga to Penduduk so Wilayah counts (KK, L+P, L, P) stay accurate
      if (isKkActive(kkForm.status)) {
        if (cleanDusun) {
          applyWilayahDelta({
            dusun: cleanDusun,
            rw: cleanRw || '001',
            rt: cleanRt || '001',
            createIfMissing: true,
          });
        }
        if (/^\d{16}$/.test(cleanNik)) {
          const residents = readPendudukRecords();
          const existingIdx = residents.findIndex((r) => r.nik.trim() === cleanNik);
          if (existingIdx >= 0) {
            const nextResidents = residents.map((r, idx) =>
              idx === existingIdx
                ? {
                    ...r,
                    noKk: cleanNoKk,
                    dusun: cleanDusun || r.dusun,
                    rw: cleanRw || r.rw,
                    rt: cleanRt || r.rt,
                  }
                : r
            );
            savePendudukRecords(nextResidents);
          } else {
            const todayIso = new Date().toISOString().slice(0, 10);
            savePendudukRecords([
              {
                id: `pdk-${Date.now()}`,
                nik: cleanNik,
                tagIdCard: kkForm.tagIdCard.trim(),
                nama: kkForm.kepalaKeluarga.trim(),
                noKk: cleanNoKk,
                namaAyah: '',
                namaIbu: '',
                noRumahTangga: '',
                jk: kkForm.jk,
                tanggalLahir: '',
                alamat: kkForm.alamat.trim(),
                dusun: cleanDusun,
                rw: cleanRw || '001',
                rt: cleanRt || '001',
                pendidikanKk: 'SLTA/SEDERAJAT',
                pekerjaan: '',
                statusKawin: 'KAWIN',
                tglPeristiwa: kkForm.tglTerdaftar || todayIso,
                tglTerdaftar: kkForm.tglTerdaftar || todayIso,
              },
              ...residents,
            ]);
          }
        }
      }
      notify(`Kartu Keluarga baru (${cleanNoKk}) berhasil ditambahkan.`);
    }
    setKkModalOpen(false);
  };

  const handleDeleteSelected = () => {
    if (selectedKkIds.length === 0) return;
    setDeleteTargetIds([...selectedKkIds]);
  };

  const handleConfirmDeleteKk = () => {
    if (!deleteTargetIds || deleteTargetIds.length === 0) return;
    const count = deleteTargetIds.length;
    const removedNoKks = new Set(
      keluargaList
        .filter((k) => deleteTargetIds.includes(k.id))
        .map((k) => k.noKk.trim())
        .filter(Boolean)
    );

    setKeluargaList((prev) => prev.filter((k) => !deleteTargetIds.includes(k.id)));
    setSelectedKkIds((prev) => prev.filter((id) => !deleteTargetIds.includes(id)));

    if (removedNoKks.size > 0) {
      // Lepas noKk dari warga agar statistik KK di Wilayah Administratif ikut turun akurat
      const residents = readPendudukRecords();
      let pChanged = false;
      const nextResidents = residents.map((r) => {
        if (!removedNoKks.has((r.noKk || '').trim())) return r;
        pChanged = true;
        return { ...r, noKk: '' };
      });
      if (pChanged) {
        savePendudukRecords(nextResidents);
      }

      // Lepas noKk yang dihapus dari relasi Rumah Tangga
      const rtmList = readRumahTanggaRecordsRaw();
      let rChanged = false;
      const nextRtm = rtmList.map((rtm) => {
        if (!rtm.noKkList || rtm.noKkList.length === 0) return rtm;
        const filteredNoKk = rtm.noKkList.filter((no) => !removedNoKks.has(no.trim()));
        if (filteredNoKk.length === rtm.noKkList.length) return rtm;
        rChanged = true;
        return { ...rtm, noKkList: filteredNoKk, jumlahKk: filteredNoKk.length };
      });
      if (rChanged) {
        saveRumahTanggaRecordsRaw(nextRtm);
      }
    }

    setDeleteTargetIds(null);
    emitDataUpdated(true);
    notify(`${count} data keluarga berhasil dihapus dan relasi diperbarui.`);
  };

  const handleExportCsv = () => {
    const source = selectedKkIds.length > 0
      ? keluargaList.filter((k) => selectedKkIds.includes(k.id))
      : filteredKk;
    const totalAnggota = source.reduce((acc, k) => acc + getMemberCount(k), 0);
    const activeSearch = search.trim();
    downloadExcelTemplate({
      filename: 'data-keluarga',
      sheetName: 'Data Keluarga',
      title: 'Data Kepala Keluarga (KK)',
      subtitle: `Status: ${statusFilter === 'all' ? 'Semua Status' : statusFilter} | Dusun: ${dusunFilter === 'all' ? 'Semua Dusun' : dusunFilter}${activeSearch ? ` | Cari: "${activeSearch}"` : ''}`,
      identity: state.identity,
      meta: [
        { label: 'Cakupan Data', value: selectedKkIds.length > 0 ? `${source.length} KK Terpilih` : 'Sesuai Filter Aktif' },
        { label: 'Filter Status', value: statusFilter === 'all' ? 'Semua Status' : statusFilter },
        { label: 'Filter Dusun', value: dusunFilter === 'all' ? 'Semua Dusun' : dusunFilter },
        ...(activeSearch ? [{ label: 'Kata Kunci', value: activeSearch }] : []),
        { label: 'Total Anggota Jiwa', value: `${totalAnggota} jiwa` },
      ],
      headers: ['No', 'No. KK', 'Kepala Keluarga', 'NIK', 'Tag ID Card', 'Jumlah Anggota', 'Jenis Kelamin', 'Alamat', 'Dusun', 'RW', 'RT', 'Status', 'Tgl Terdaftar', 'Tgl Cetak KK'],
      rows: source.map((k, i) => [
        i + 1, k.noKk, k.kepalaKeluarga, k.nik, k.tagIdCard, getMemberCount(k),
        k.jk === 'L' ? 'LAKI-LAKI' : 'PEREMPUAN', k.alamat, k.dusun, k.rw, k.rt,
        k.status, k.tglTerdaftar, k.tglCetakKk,
      ]),
      summaryRow: ['', 'TOTAL', `${source.length} KK`, '', '', totalAnggota, '', '', '', '', '', '', '', ''],
    });
    notify('Berkas Excel (.xlsx) Data Keluarga berhasil diunduh.');
  };

  const handlePrintList = () => {
    const source = selectedKkIds.length > 0
      ? keluargaList.filter((k) => selectedKkIds.includes(k.id))
      : filteredKk;
    const totalAnggota = source.reduce((acc, k) => acc + getMemberCount(k), 0);
    const activeSearch = search.trim();
    printReportTemplate({
      title: 'Data Kepala Keluarga (KK)',
      subtitle: `Status: ${statusFilter === 'all' ? 'Semua Status' : statusFilter} — Dusun: ${dusunFilter === 'all' ? 'Semua Dusun' : dusunFilter}${activeSearch ? ` — Cari: "${activeSearch}"` : ''}`,
      identity: state.identity,
      officials: state.officials,
      orientation: 'landscape',
      meta: [
        { label: 'Cakupan Data', value: selectedKkIds.length > 0 ? `${source.length} KK Terpilih` : 'Sesuai Filter Aktif' },
        ...(activeSearch ? [{ label: 'Kata Kunci', value: activeSearch }] : []),
      ],
      summaryCards: [
        { label: 'Jumlah KK', value: `${formatNumberID(source.length)} KK` },
        { label: 'Total Anggota', value: `${formatNumberID(totalAnggota)} jiwa` },
      ],
      columns: [
        { label: 'No', align: 'center', width: '4%', mono: true },
        { label: 'No. KK', width: '14%', mono: true },
        { label: 'Kepala Keluarga', width: '16%' },
        { label: 'NIK', width: '14%', mono: true },
        { label: 'Anggota', align: 'center', width: '7%', mono: true },
        { label: 'L/P', align: 'center', width: '5%', mono: true },
        { label: 'Alamat / Dusun', width: '18%' },
        { label: 'RT/RW', align: 'center', width: '7%', mono: true },
        { label: 'Status', align: 'center', width: '8%' },
        { label: 'Tgl Terdaftar', align: 'center', width: '7%', mono: true },
      ],
      rows: source.map((k, i) => [
        i + 1, k.noKk, k.kepalaKeluarga, k.nik, `${getMemberCount(k)} jiwa`, k.jk, `${k.alamat}, ${k.dusun}`, `${k.rt}/${k.rw}`, k.status, k.tglTerdaftar,
      ]),
      footerRow: ['', 'TOTAL', `${source.length} KK`, '', `${totalAnggota} jiwa`, '', '', '', '', ''],
    });
  };

  const handleAddAnggota = (e: FormEvent) => {
    e.preventDefault();
    if (!detailKkId || !angForm.nama.trim()) return;
    const targetKk = keluargaList.find((k) => k.id === detailKkId);
    const cleanNik = angForm.nik.trim();
    const newAnggota: AnggotaKeluarga = { id: `ang-${Date.now()}`, ...angForm, nik: cleanNik };
    setKeluargaList((prev) =>
      prev.map((k) => {
        if (k.id !== detailKkId) return k;
        const already = k.anggota.some(
          (a) => cleanNik && cleanNik !== '-' && a.nik.trim() === cleanNik
        );
        return already ? k : { ...k, anggota: [...k.anggota, newAnggota] };
      })
    );

    // Sinkronkan ke Data Penduduk agar jumlah anggota di Keluarga, Rumah Tangga, dan Wilayah selalu akurat
    if (targetKk && /^\d{16}$/.test(cleanNik)) {
      const residents = readPendudukRecords();
      const idx = residents.findIndex((r) => r.nik.trim() === cleanNik);
      if (idx >= 0) {
        savePendudukRecords(
          residents.map((r, i) =>
            i === idx
              ? {
                  ...r,
                  noKk: targetKk.noKk.trim(),
                  dusun: targetKk.dusun || r.dusun,
                  rw: targetKk.rw || r.rw,
                  rt: targetKk.rt || r.rt,
                }
              : r
          )
        );
      } else {
        const todayIso = new Date().toISOString().slice(0, 10);
        savePendudukRecords([
          {
            id: `pdk-${Date.now()}`,
            nik: cleanNik,
            tagIdCard: '',
            nama: angForm.nama.trim(),
            noKk: targetKk.noKk.trim(),
            namaAyah: '',
            namaIbu: '',
            noRumahTangga: '',
            jk: angForm.jk,
            tanggalLahir: angForm.tanggalLahir,
            alamat: targetKk.alamat,
            dusun: targetKk.dusun,
            rw: targetKk.rw || '001',
            rt: targetKk.rt || '001',
            pendidikanKk: (angForm.pendidikan || 'SLTA/SEDERAJAT').toUpperCase(),
            pekerjaan: angForm.pekerjaan.trim().toUpperCase(),
            statusKawin: angForm.statusKawin.toUpperCase(),
            tglPeristiwa: todayIso,
            tglTerdaftar: todayIso,
          },
          ...residents,
        ]);
      }
    }

    setAngForm({
      nik: '', nama: '', hubungan: 'Anak', jk: 'L', tempatLahir: '', tanggalLahir: '',
      agama: 'Islam', pendidikan: 'SLTA/Sederajat', pekerjaan: '', statusKawin: 'Belum Kawin',
    });
    setAngResidentSearch('');
    setShowAddAnggota(false);
    notify(`Anggota "${newAnggota.nama}" ditambahkan ke KK ${targetKk?.noKk ?? ''}.`);
  };

  const handleRemoveAnggota = (kkId: string, angId: string, angNik?: string) => {
    const targetKk = keluargaList.find((k) => k.id === kkId);
    const cleanNik = (angNik || '').trim();
    setKeluargaList((prev) =>
      prev.map((k) =>
        k.id === kkId
          ? {
              ...k,
              anggota: k.anggota.filter(
                (a) => a.id !== angId && (!cleanNik || cleanNik === '-' || a.nik.trim() !== cleanNik)
              ),
            }
          : k
      )
    );
    if (targetKk && cleanNik && cleanNik !== '-') {
      const residents = readPendudukRecords();
      let changed = false;
      const nextResidents = residents.map((r) => {
        if (r.nik.trim() === cleanNik && r.noKk.trim() === targetKk.noKk.trim()) {
          changed = true;
          return { ...r, noKk: '' };
        }
        return r;
      });
      if (changed) savePendudukRecords(nextResidents);
    }
    notify('Anggota keluarga berhasil dikeluarkan dari KK.');
  };

  const handleResetFilters = () => {
    setStatusFilter('all');
    setJkFilter('all');
    setDusunFilter('all');
    setSearch('');
    setPage(1);
  };

  return (
    <div className="space-y-3">
      {/* Compact Summary Strip */}
      <ModuleSummaryCards
        items={[
          {
            label: 'Total Keluarga (KK)',
            value: keluargaList.length,
            subtitle: 'kartu keluarga terdaftar',
            accent: 'green',
          },
          {
            label: 'KK Aktif',
            value: keluargaList.filter((k) => k.status === 'KK Aktif').length,
            subtitle:
              keluargaList.length > 0
                ? `${Math.round((keluargaList.filter((k) => k.status === 'KK Aktif').length / keluargaList.length) * 100)}% berstatus aktif`
                : 'belum ada data',
            accent: 'blue',
            highlight: true,
          },
          {
            label: 'Total Jiwa Tercatat',
            value: totalAnggotaAll,
            subtitle:
              keluargaList.length > 0
                ? `rata-rata ${(totalAnggotaAll / keluargaList.length).toFixed(1).replace('.', ',')} jiwa / KK`
                : 'belum ada anggota',
            accent: 'purple',
          },
        ]}
      />

      {/* Main OpenSID Data Keluarga Box */}
      <section className="rounded-sm border border-[#d2d6de] border-t-[3px] border-t-[#3c8dbc] bg-white shadow-xs">
        {localNotice && !onNotify && (
          <div className="mx-4 mt-3 flex items-center justify-between rounded-sm bg-[#00a65a] px-3.5 py-2 text-xs font-medium text-white">
            <span>{localNotice}</span>
            <button type="button" onClick={() => setLocalNotice('')}><X className="h-3.5 w-3.5" /></button>
          </div>
        )}

        {/* Toolbar */}
        <div className="flex flex-wrap items-center gap-1.5 border-b border-[#f4f4f4] px-4 py-3">
          <div className="relative">
            <button
              type="button"
              onClick={() => setTambahMenuOpen((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-[2px] bg-[#00a65a] px-3 py-1.5 text-[12px] font-medium text-white hover:bg-[#008d4c]"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Tambah KK Baru</span>
              <ChevronDown className="h-3 w-3" aria-hidden="true" />
            </button>
            {tambahMenuOpen && (
              <div className="absolute left-0 top-full z-20 mt-1 w-60 rounded-sm border border-[#d2d6de] bg-white py-1 shadow-md text-[12px]">
                <button type="button" onClick={() => openAddKkModal('masuk')} className="flex w-full items-center gap-2 px-3 py-2 text-left text-[#333] hover:bg-[#f4f4f4]">
                  <UserPlus className="h-3.5 w-3.5 text-[#00a65a]" />
                  <span>Tambah Penduduk Masuk</span>
                </button>
                <button type="button" onClick={() => openAddKkModal('existing')} className="flex w-full items-center gap-2 px-3 py-2 text-left text-[#333] hover:bg-[#f4f4f4]">
                  <Users className="h-3.5 w-3.5 text-[#3c8dbc]" />
                  <span>Dari Data Penduduk Sudah Ada</span>
                </button>
              </div>
            )}
          </div>

          <button
            type="button"
            disabled={selectedKkIds.length === 0}
            onClick={handleDeleteSelected}
            className={`inline-flex items-center gap-1.5 rounded-[2px] px-3 py-1.5 text-[12px] font-medium text-white ${
              selectedKkIds.length === 0 ? 'cursor-not-allowed bg-[#dd4b39]/50' : 'bg-[#dd4b39] hover:bg-[#c23321]'
            }`}
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Hapus Data Terpilih{selectedKkIds.length > 0 ? ` (${selectedKkIds.length})` : ''}</span>
          </button>

          <button type="button" onClick={handlePrintList} className="inline-flex items-center gap-1.5 rounded-[2px] bg-[#605ca8] px-3 py-1.5 text-[12px] font-medium text-white hover:bg-[#555299]">
            <Printer className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Cetak</span>
          </button>

          <button type="button" onClick={handleExportCsv} className="inline-flex items-center gap-1.5 rounded-[2px] bg-[#0073b7] px-3 py-1.5 text-[12px] font-medium text-white hover:bg-[#005a8f]">
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Unduh</span>
          </button>

          <button type="button" onClick={handleResetFilters} className="inline-flex items-center gap-1.5 rounded-[2px] bg-[#6c757d] px-3 py-1.5 text-[12px] font-medium text-white hover:bg-[#5a6268]">
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Bersihkan</span>
          </button>
        </div>

        {/* Filter Row */}
        <div className="flex flex-wrap items-center gap-2 border-b border-[#f4f4f4] bg-[#fcfcfd] px-4 py-2.5 text-[12px]">
          <select value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }} aria-label="Filter Status KK" className="border border-[#d2d6de] bg-white px-2.5 py-1 text-[12px]">
            <option value="all">Semua Status KK</option>
            <option value="KK Aktif">KK Aktif</option>
            <option value="KK Hilang/Pindah/Mati">KK Hilang/Pindah/Mati</option>
            <option value="KK Kosong">KK Kosong</option>
          </select>
          <select value={jkFilter} onChange={(e) => { setJkFilter(e.target.value); setPage(1); }} aria-label="Filter Jenis Kelamin" className="border border-[#d2d6de] bg-white px-2.5 py-1 text-[12px]">
            <option value="all">Jenis Kelamin</option>
            <option value="L">Laki-laki</option>
            <option value="P">Perempuan</option>
          </select>
          <select value={dusunFilter} onChange={(e) => { setDusunFilter(e.target.value); setPage(1); }} aria-label="Filter Dusun" className="border border-[#d2d6de] bg-white px-2.5 py-1 text-[12px]">
            <option value="all">Pilih Dusun</option>
            {dusunOptions.map((d) => <option key={d} value={d}>{d}</option>)}
          </select>
        </div>

        {/* Length & Search Row */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-[12px]">
          <div className="flex items-center gap-1.5">
            <span>Tampilkan</span>
            <select value={pageSize} onChange={(e) => { setPageSize(Number(e.target.value)); setPage(1); }} className="border border-[#d2d6de] bg-white px-2 py-1 text-[12px]">
              <option value={10}>10</option>
              <option value={25}>25</option>
              <option value={50}>50</option>
              <option value={100}>100</option>
            </select>
            <span>entri</span>
          </div>
          <div className="flex items-center gap-1.5">
            <label htmlFor="kk-search">Cari:</label>
            <input id="kk-search" type="text" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} placeholder="No. KK, nama, NIK..." className="w-[210px] border border-[#d2d6de] px-2.5 py-1 text-[12px] focus:border-[#3c8dbc] focus:outline-none" />
          </div>
        </div>

        {/* Table */}
        <div className="overflow-x-auto px-4">
          <table className="w-full border-collapse border border-[#d2d6de] text-[12px]">
            <thead>
              <tr className="bg-[#D5D9E2] text-[10.5px] font-bold uppercase tracking-[0.02em] text-[#0f172a]">
                <th className="w-9 border border-white px-2 py-2.5 text-center">
                  <input type="checkbox" checked={allVisibleSelected} onChange={toggleAllVisible} aria-label="Pilih semua data keluarga" />
                </th>
                <th className="w-9 border border-white px-2 py-2.5 text-center">NO</th>
                <th className="min-w-[148px] border border-white px-2 py-2.5 text-center">AKSI</th>
                <th className="w-12 border border-white px-2 py-2.5 text-center">FOTO</th>
                <th
                  onClick={() => toggleKkSort('noKk')}
                  className="min-w-[138px] cursor-pointer border border-white px-2.5 py-2.5 text-left hover:bg-[#c8cdd8]"
                >
                  <span className="inline-flex items-center gap-1">NOMOR KK {renderKkSortIcon('noKk')}</span>
                </th>
                <th
                  onClick={() => toggleKkSort('kepalaKeluarga')}
                  className="min-w-[150px] cursor-pointer border border-white px-2.5 py-2.5 text-left hover:bg-[#c8cdd8]"
                >
                  <span className="inline-flex items-center gap-1">KEPALA KELUARGA {renderKkSortIcon('kepalaKeluarga')}</span>
                </th>
                <th className="min-w-[135px] border border-white px-2.5 py-2.5 text-left">NIK</th>
                <th className="min-w-[95px] border border-white px-2.5 py-2.5 text-left">TAG ID CARD</th>
                <th
                  onClick={() => toggleKkSort('jumlahAnggota')}
                  className="min-w-[96px] cursor-pointer border border-white px-2 py-2.5 text-center hover:bg-[#c8cdd8]"
                >
                  <span className="inline-flex items-center justify-center gap-1">JUMLAH ANGGOTA {renderKkSortIcon('jumlahAnggota')}</span>
                </th>
                <th className="min-w-[95px] border border-white px-2.5 py-2.5 text-left">JENIS KELAMIN</th>
                <th className="min-w-[140px] border border-white px-2.5 py-2.5 text-left">ALAMAT</th>
                <th className="min-w-[115px] border border-white px-2.5 py-2.5 text-left">DUSUN</th>
                <th className="w-11 border border-white px-2 py-2.5 text-center">RW</th>
                <th className="w-11 border border-white px-2 py-2.5 text-center">RT</th>
                <th
                  onClick={() => toggleKkSort('tglTerdaftar')}
                  className="min-w-[120px] cursor-pointer border border-white px-2.5 py-2.5 text-center hover:bg-[#c8cdd8]"
                >
                  <span className="inline-flex items-center justify-center gap-1">TANGGAL TERDAFTAR {renderKkSortIcon('tglTerdaftar')}</span>
                </th>
                <th
                  onClick={() => toggleKkSort('tglCetakKk')}
                  className="min-w-[120px] cursor-pointer border border-white px-2.5 py-2.5 text-center hover:bg-[#c8cdd8]"
                >
                  <span className="inline-flex items-center justify-center gap-1">TANGGAL CETAK KK {renderKkSortIcon('tglCetakKk')}</span>
                </th>
              </tr>
            </thead>

            <tbody>
              {paginatedKk.length === 0 ? (
                <tr>
                  <td colSpan={16} className="border border-[#d2d6de] px-3 py-8 text-center text-[#777]">
                    Tidak ada data keluarga yang sesuai dengan filter.
                  </td>
                </tr>
              ) : (
                paginatedKk.map((k, idx) => {
                  const rowNo = (safePage - 1) * pageSize + idx + 1;
                  const isChecked = selectedKkIds.includes(k.id);
                  return (
                    <tr key={k.id} className={isChecked ? 'bg-[#ebf4fa]' : 'bg-white hover:bg-[#f9fafc]'}>
                      <td className="border border-[#d2d6de] px-2 py-2 text-center">
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => setSelectedKkIds((prev) => prev.includes(k.id) ? prev.filter((id) => id !== k.id) : [...prev, k.id])}
                          aria-label={`Pilih KK ${k.noKk}`}
                        />
                      </td>
                      <td className="border border-[#d2d6de] px-2 py-2 text-center font-mono text-[11px] tabular-nums">{rowNo}</td>
                      <td className="border border-[#d2d6de] px-2 py-2 text-center">
                        <div className="inline-flex items-center gap-1">
                          <button type="button" title="Rincian Anggota Keluarga" onClick={() => { setDetailKkId(k.id); setShowAddAnggota(false); }} className="inline-flex h-[25px] w-[25px] items-center justify-center rounded-[2px] bg-[#00c0ef] text-white hover:bg-[#00a7d0]">
                            <Users className="h-3 w-3" aria-hidden="true" />
                          </button>
                          <button type="button" title="Tambah Anggota Keluarga" onClick={() => { setDetailKkId(k.id); setShowAddAnggota(true); }} className="inline-flex h-[25px] w-[25px] items-center justify-center rounded-[2px] bg-[#00a65a] text-white hover:bg-[#008d4c]">
                            <UserPlus className="h-3 w-3" aria-hidden="true" />
                          </button>
                          <button type="button" title="Ubah Data KK" onClick={() => openEditKkModal(k)} className="inline-flex h-[25px] w-[25px] items-center justify-center rounded-[2px] bg-[#f39c12] text-white hover:bg-[#e08e0b]">
                            <Pencil className="h-3 w-3" aria-hidden="true" />
                          </button>
                          <button type="button" title="Cetak Kartu Keluarga" onClick={() => setPrintKkRecord(k)} className="inline-flex h-[25px] w-[25px] items-center justify-center rounded-[2px] bg-[#605ca8] text-white hover:bg-[#555299]">
                            <Printer className="h-3 w-3" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            title="Hapus Data KK"
                            onClick={() => setDeleteTargetIds([k.id])}
                            className="inline-flex h-[25px] w-[25px] items-center justify-center rounded-[2px] bg-[#dd4b39] text-white hover:bg-[#c23321]"
                          >
                            <Trash2 className="h-3 w-3" aria-hidden="true" />
                          </button>
                        </div>
                      </td>
                      <td className="border border-[#d2d6de] px-2 py-1.5 text-center">
                        <span className={`inline-flex h-8 w-8 items-center justify-center rounded-sm text-[11px] font-bold text-white ${k.jk === 'L' ? 'bg-[#3c8dbc]' : 'bg-[#d81b60]'}`}>
                          {getInitials(k.kepalaKeluarga)}
                        </span>
                      </td>
                      <td className="border border-[#d2d6de] px-2.5 py-2 font-mono text-[11.5px] tabular-nums">
                        <button type="button" onClick={() => { setDetailKkId(k.id); setShowAddAnggota(false); }} className="text-[#3c8dbc] hover:underline font-medium">
                          {k.noKk}
                        </button>
                      </td>
                      <td className="border border-[#d2d6de] px-2.5 py-2 font-medium text-[#222]">{k.kepalaKeluarga}</td>
                      <td className="border border-[#d2d6de] px-2.5 py-2 font-mono text-[11.5px] tabular-nums">{k.nik}</td>
                      <td className="border border-[#d2d6de] px-2.5 py-2 font-mono text-[11px] text-[#555]">{k.tagIdCard || '-'}</td>
                      <td className="border border-[#d2d6de] px-2 py-2 text-center font-mono tabular-nums">
                        <button type="button" onClick={() => { setDetailKkId(k.id); setShowAddAnggota(false); }} className="font-bold text-[#3c8dbc] hover:underline">
                          {getMemberCount(k)}
                        </button>
                      </td>
                      <td className="border border-[#d2d6de] px-2.5 py-2 text-[11px]">{k.jk === 'L' ? 'LAKI-LAKI' : 'PEREMPUAN'}</td>
                      <td className="border border-[#d2d6de] px-2.5 py-2 text-[#555]">{k.alamat || '-'}</td>
                      <td className="border border-[#d2d6de] px-2.5 py-2">{k.dusun}</td>
                      <td className="border border-[#d2d6de] px-2 py-2 text-center font-mono text-[11px]">{k.rw}</td>
                      <td className="border border-[#d2d6de] px-2 py-2 text-center font-mono text-[11px]">{k.rt}</td>
                      <td className="border border-[#d2d6de] px-2 py-2 text-center font-mono text-[11px] whitespace-nowrap">{k.tglTerdaftar || '-'}</td>
                      <td className="border border-[#d2d6de] px-2 py-2 text-center font-mono text-[11px] whitespace-nowrap">{k.tglCetakKk || '-'}</td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-[12px] text-[#555]">
          <div>
            Menampilkan {filteredKk.length === 0 ? 0 : (safePage - 1) * pageSize + 1} sampai{' '}
            {Math.min(safePage * pageSize, filteredKk.length)} dari {filteredKk.length} entri
          </div>
          <div className="inline-flex items-center">
            <button type="button" disabled={safePage <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))} className="border border-[#d2d6de] bg-white px-3 py-1 disabled:opacity-50 hover:bg-[#f4f4f4]">Sebelumnya</button>
            <span className="border-y border-[#3c8dbc] bg-[#3c8dbc] px-3 py-1 font-medium text-white">{safePage}</span>
            <button type="button" disabled={safePage >= totalPages} onClick={() => setPage((p) => Math.min(totalPages, p + 1))} className="border border-[#d2d6de] bg-white px-3 py-1 disabled:opacity-50 hover:bg-[#f4f4f4]">Selanjutnya</button>
          </div>
        </div>
      </section>

      {/* MODAL: TAMBAH / UBAH KARTU KELUARGA */}
      {kkModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4" role="dialog" aria-modal="true" onClick={() => setKkModalOpen(false)}>
          <div className="w-full max-w-xl rounded-sm border border-[#d2d6de] bg-white shadow-xl overflow-hidden" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between bg-[#605ca8] px-4 py-3 text-white">
              <h3 className="text-sm font-bold">
                {kkModalMode === 'edit' ? 'Ubah Data Kartu Keluarga' : kkModalMode === 'existing' ? 'Tambah KK dari Data Penduduk Sudah Ada' : 'Tambah KK Baru (Penduduk Masuk)'}
              </h3>
              <button type="button" onClick={() => setKkModalOpen(false)}><X className="h-4 w-4" /></button>
            </div>
            <form onSubmit={handleSaveKk} className="max-h-[80vh] overflow-y-auto p-4 space-y-3 text-xs">
              <div className="rounded-sm border border-[#bee5eb] bg-[#f1f9fc] p-2.5 space-y-1.5">
                <label className="block font-bold text-[#0c5460]">
                  {kkModalMode === 'existing'
                    ? 'Pilih Kepala Keluarga dari Data Penduduk'
                    : 'Ambil Kepala Keluarga dari Data Penduduk (Opsional)'}
                </label>
                <input
                  type="text"
                  value={kkResidentSearch}
                  onChange={(e) => setKkResidentSearch(e.target.value)}
                  placeholder="Cari nama, NIK, dusun, atau No. KK..."
                  className="w-full border border-[#d2d6de] bg-white px-2.5 py-1"
                />
                <select
                  defaultValue=""
                  onChange={(e) => {
                    const picked = pendudukList.find((p) => p.id === e.target.value);
                    if (picked) {
                      setKkForm((prev) => ({
                        ...prev,
                        nik: picked.nik,
                        kepalaKeluarga: picked.nama,
                        jk: picked.jk,
                        noKk: prev.noKk || picked.noKk || '',
                        alamat: prev.alamat || picked.alamat || '',
                        dusun: picked.dusun || prev.dusun,
                        rw: picked.rw || prev.rw,
                        rt: picked.rt || prev.rt,
                      }));
                    }
                  }}
                  className="w-full border border-[#d2d6de] bg-white px-2.5 py-1.5"
                >
                  <option value="">
                    {pendudukList.length > 0
                      ? '-- Pilih dari Data Penduduk --'
                      : '-- Data Penduduk masih kosong --'}
                  </option>
                  {kkResidentCandidates.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.nik} — {p.nama} ({p.dusun || 'Tanpa Dusun'}
                      {p.noKk ? ` · KK ${p.noKk}` : ' · Belum Ber-KK'})
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div><label className="block font-bold mb-1">Nomor KK</label><input type="text" required value={kkForm.noKk} onChange={(e) => setKkForm({ ...kkForm, noKk: e.target.value })} placeholder="16 digit Nomor KK" className="w-full border border-[#d2d6de] px-2.5 py-1.5 font-mono" /></div>
                <div><label className="block font-bold mb-1">Tag ID Card</label><input type="text" value={kkForm.tagIdCard} onChange={(e) => setKkForm({ ...kkForm, tagIdCard: e.target.value })} placeholder="Opsional" className="w-full border border-[#d2d6de] px-2.5 py-1.5 font-mono" /></div>
                <div><label className="block font-bold mb-1">Nama Kepala Keluarga</label><input type="text" required value={kkForm.kepalaKeluarga} onChange={(e) => setKkForm({ ...kkForm, kepalaKeluarga: e.target.value })} className="w-full border border-[#d2d6de] px-2.5 py-1.5" /></div>
                <div><label className="block font-bold mb-1">NIK Kepala Keluarga</label><input type="text" required value={kkForm.nik} onChange={(e) => setKkForm({ ...kkForm, nik: e.target.value })} className="w-full border border-[#d2d6de] px-2.5 py-1.5 font-mono" /></div>
                <div>
                  <label className="block font-bold mb-1">Jenis Kelamin</label>
                  <select value={kkForm.jk} onChange={(e) => setKkForm({ ...kkForm, jk: e.target.value as 'L' | 'P' })} className="w-full border border-[#d2d6de] bg-white px-2.5 py-1.5">
                    <option value="L">Laki-laki</option>
                    <option value="P">Perempuan</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold mb-1">Status KK</label>
                  <select value={kkForm.status} onChange={(e) => setKkForm({ ...kkForm, status: e.target.value as KeluargaRecord['status'] })} className="w-full border border-[#d2d6de] bg-white px-2.5 py-1.5">
                    <option value="KK Aktif">KK Aktif</option>
                    <option value="KK Hilang/Pindah/Mati">KK Hilang/Pindah/Mati</option>
                    <option value="KK Kosong">KK Kosong</option>
                  </select>
                </div>
                <div className="sm:col-span-2"><label className="block font-bold mb-1">Alamat</label><input type="text" value={kkForm.alamat} onChange={(e) => setKkForm({ ...kkForm, alamat: e.target.value })} className="w-full border border-[#d2d6de] px-2.5 py-1.5" /></div>
                <WilayahSelectFields
                  dusun={kkForm.dusun}
                  rw={kkForm.rw}
                  rt={kkForm.rt}
                  onChange={(next) => setKkForm({ ...kkForm, ...next })}
                />
                <div><label className="block font-bold mb-1">Tgl Terdaftar</label><input type="date" value={kkForm.tglTerdaftar} onChange={(e) => setKkForm({ ...kkForm, tglTerdaftar: e.target.value })} className="w-full border border-[#d2d6de] px-2.5 py-1.5" /></div>
                <div><label className="block font-bold mb-1">Tgl Cetak KK</label><input type="date" value={kkForm.tglCetakKk} onChange={(e) => setKkForm({ ...kkForm, tglCetakKk: e.target.value })} className="w-full border border-[#d2d6de] px-2.5 py-1.5" /></div>
              </div>
              <div className="flex items-center justify-between border-t border-[#f4f4f4] pt-3">
                <button type="button" onClick={() => setKkModalOpen(false)} className="rounded-[2px] bg-[#dd4b39] px-3 py-1.5 font-semibold text-white hover:bg-[#c23321]">Batal</button>
                <button type="submit" className="rounded-[2px] bg-[#00a65a] px-4 py-1.5 font-semibold text-white hover:bg-[#008d4c]">Simpan</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: RINCIAN & TAMBAH ANGGOTA KELUARGA */}
      {detailKk && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4" role="dialog" aria-modal="true" onClick={() => setDetailKkId(null)}>
          <div className="w-full max-w-4xl rounded-sm border border-[#d2d6de] bg-white shadow-xl overflow-hidden" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between bg-[#00c0ef] px-4 py-3 text-white">
              <div>
                <h3 className="text-sm font-bold">Rincian Anggota Keluarga — No. KK {detailKk.noKk}</h3>
                <p className="text-[11px] text-white/90">Kepala Keluarga: {detailKk.kepalaKeluarga} · {detailKk.dusun} RT {detailKk.rt}/RW {detailKk.rw}</p>
              </div>
              <button type="button" onClick={() => setDetailKkId(null)}><X className="h-4 w-4" /></button>
            </div>
            <div className="max-h-[80vh] overflow-y-auto p-4 space-y-3 text-xs">
              <div className="flex flex-wrap items-center gap-1.5">
                <button type="button" onClick={() => setShowAddAnggota((v) => !v)} className="inline-flex items-center gap-1.5 rounded-[2px] bg-[#00a65a] px-3 py-1.5 font-medium text-white hover:bg-[#008d4c]">
                  <UserPlus className="h-3.5 w-3.5" />
                  <span>{showAddAnggota ? 'Tutup Form Anggota' : 'Tambah Anggota Keluarga'}</span>
                </button>
                <button type="button" onClick={() => setPrintKkRecord(detailKk)} className="inline-flex items-center gap-1.5 rounded-[2px] bg-[#605ca8] px-3 py-1.5 font-medium text-white hover:bg-[#555299]">
                  <Printer className="h-3.5 w-3.5" />
                  <span>Cetak Kartu Keluarga</span>
                </button>
              </div>

              {showAddAnggota && (
                <form onSubmit={handleAddAnggota} className="grid grid-cols-1 gap-2.5 rounded-sm border border-[#d2d6de] bg-[#f9fafc] p-3 sm:grid-cols-3">
                  <div className="sm:col-span-3 rounded-sm border border-[#bee5eb] bg-[#f1f9fc] p-2 space-y-1.5">
                    <label className="block text-[11px] font-bold text-[#0c5460]">
                      Pilih Warga Terdaftar (Opsional — untuk memindahkan ke KK ini)
                    </label>
                    <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                      <input
                        type="text"
                        value={angResidentSearch}
                        onChange={(e) => setAngResidentSearch(e.target.value)}
                        placeholder="Cari nama atau NIK..."
                        className="w-full border border-[#d2d6de] bg-white px-2 py-1"
                      />
                      <select
                        defaultValue=""
                        onChange={(e) => {
                          const p = pendudukList.find((item) => item.id === e.target.value);
                          if (!p) return;
                          setAngForm((prev) => ({
                            ...prev,
                            nik: p.nik,
                            nama: p.nama,
                            jk: p.jk,
                            tanggalLahir: p.tanggalLahir || prev.tanggalLahir,
                            pendidikan: p.pendidikanKk || prev.pendidikan,
                            pekerjaan: p.pekerjaan || prev.pekerjaan,
                            statusKawin: p.statusKawin || prev.statusKawin,
                          }));
                        }}
                        className="w-full border border-[#d2d6de] bg-white px-2 py-1"
                      >
                        <option value="">-- Pilih dari Data Penduduk --</option>
                        {angResidentCandidates.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.nik} — {p.nama} ({p.dusun || 'Tanpa Dusun'})
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div><label className="block font-bold mb-1">NIK</label><input type="text" required value={angForm.nik} onChange={(e) => setAngForm({ ...angForm, nik: e.target.value })} className="w-full border border-[#d2d6de] bg-white px-2 py-1 font-mono" /></div>
                  <div><label className="block font-bold mb-1">Nama Lengkap</label><input type="text" required value={angForm.nama} onChange={(e) => setAngForm({ ...angForm, nama: e.target.value })} className="w-full border border-[#d2d6de] bg-white px-2 py-1" /></div>
                  <div>
                    <label className="block font-bold mb-1">Hubungan dalam KK</label>
                    <select value={angForm.hubungan} onChange={(e) => setAngForm({ ...angForm, hubungan: e.target.value as AnggotaKeluarga['hubungan'] })} className="w-full border border-[#d2d6de] bg-white px-2 py-1">
                      <option value="Kepala Keluarga">Kepala Keluarga</option>
                      <option value="Suami">Suami</option>
                      <option value="Istri">Istri</option>
                      <option value="Anak">Anak</option>
                      <option value="Orang Tua">Orang Tua</option>
                      <option value="Mertua">Mertua</option>
                      <option value="Famili Lain">Famili Lain</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-bold mb-1">Jenis Kelamin</label>
                    <select value={angForm.jk} onChange={(e) => setAngForm({ ...angForm, jk: e.target.value as 'L' | 'P' })} className="w-full border border-[#d2d6de] bg-white px-2 py-1">
                      <option value="L">Laki-laki</option>
                      <option value="P">Perempuan</option>
                    </select>
                  </div>
                  <div><label className="block font-bold mb-1">Tempat Lahir</label><input type="text" value={angForm.tempatLahir} onChange={(e) => setAngForm({ ...angForm, tempatLahir: e.target.value })} className="w-full border border-[#d2d6de] bg-white px-2 py-1" /></div>
                  <div><label className="block font-bold mb-1">Tanggal Lahir</label><input type="date" value={angForm.tanggalLahir} onChange={(e) => setAngForm({ ...angForm, tanggalLahir: e.target.value })} className="w-full border border-[#d2d6de] bg-white px-2 py-1" /></div>
                  <div><label className="block font-bold mb-1">Pendidikan</label><input type="text" value={angForm.pendidikan} onChange={(e) => setAngForm({ ...angForm, pendidikan: e.target.value })} className="w-full border border-[#d2d6de] bg-white px-2 py-1" /></div>
                  <div><label className="block font-bold mb-1">Pekerjaan</label><input type="text" value={angForm.pekerjaan} onChange={(e) => setAngForm({ ...angForm, pekerjaan: e.target.value })} className="w-full border border-[#d2d6de] bg-white px-2 py-1" /></div>
                  <div className="flex items-end"><button type="submit" className="w-full rounded-[2px] bg-[#00a65a] px-3 py-1.5 font-semibold text-white hover:bg-[#008d4c]">Tambahkan ke KK</button></div>
                </form>
              )}

              <div className="overflow-x-auto">
                <table className="w-full border-collapse border border-[#d2d6de] text-[12px]">
                  <thead>
                    <tr className="bg-[#d2d6de]/80 text-[11px] font-bold uppercase text-[#333]">
                      <th className="w-9 border border-[#c5cad3] px-2 py-2 text-center">NO</th>
                      <th className="w-12 border border-[#c5cad3] px-2 py-2 text-center">AKSI</th>
                      <th className="border border-[#c5cad3] px-2 py-2 text-left">NIK</th>
                      <th className="border border-[#c5cad3] px-2 py-2 text-left">NAMA LENGKAP</th>
                      <th className="border border-[#c5cad3] px-2 py-2 text-left">HUBUNGAN</th>
                      <th className="border border-[#c5cad3] px-2 py-2 text-center">L/P</th>
                      <th className="border border-[#c5cad3] px-2 py-2 text-left">TTL</th>
                      <th className="border border-[#c5cad3] px-2 py-2 text-left">PENDIDIKAN</th>
                      <th className="border border-[#c5cad3] px-2 py-2 text-left">PEKERJAAN</th>
                    </tr>
                  </thead>
                  <tbody>
                    {detailKkMembers.map((a, idx) => (
                      <tr key={`${a.id}-${a.nik}`} className="bg-white hover:bg-[#f9fafc]">
                        <td className="border border-[#d2d6de] px-2 py-1.5 text-center font-mono">{idx + 1}</td>
                        <td className="border border-[#d2d6de] px-2 py-1.5 text-center">
                          <button type="button" title="Keluarkan dari KK" onClick={() => handleRemoveAnggota(detailKk.id, a.id, a.nik)} className="inline-flex h-[22px] w-[22px] items-center justify-center rounded-[2px] bg-[#dd4b39] text-white hover:bg-[#c23321]">
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </td>
                        <td className="border border-[#d2d6de] px-2 py-1.5 font-mono text-[11px]">{a.nik}</td>
                        <td className="border border-[#d2d6de] px-2 py-1.5 font-medium">{a.nama}</td>
                        <td className="border border-[#d2d6de] px-2 py-1.5">{a.hubungan}</td>
                        <td className="border border-[#d2d6de] px-2 py-1.5 text-center font-mono">{a.jk}</td>
                        <td className="border border-[#d2d6de] px-2 py-1.5">{a.tempatLahir}, {a.tanggalLahir || '-'}</td>
                        <td className="border border-[#d2d6de] px-2 py-1.5">{a.pendidikan}</td>
                        <td className="border border-[#d2d6de] px-2 py-1.5">{a.pekerjaan}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: PREVIEW CETAK KARTU KELUARGA */}
      {printKkRecord && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/70 p-4" role="dialog" aria-modal="true" onClick={() => setPrintKkRecord(null)}>
          <div className="w-full max-w-4xl rounded-sm bg-white shadow-2xl overflow-hidden" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between bg-[#605ca8] px-4 py-2.5 text-white print:hidden">
              <span className="text-xs font-bold">Pratinjau Cetak Kartu Keluarga</span>
              <div className="flex items-center gap-2">
                <button type="button" onClick={() => window.print()} className="inline-flex items-center gap-1 rounded-[2px] bg-[#00a65a] px-3 py-1 text-xs font-semibold text-white">
                  <Printer className="h-3.5 w-3.5" />
                  <span>Cetak Sekarang</span>
                </button>
                <button type="button" onClick={() => setPrintKkRecord(null)}><X className="h-4 w-4" /></button>
              </div>
            </div>
            <div className="max-h-[82vh] overflow-y-auto p-6 text-[11px] text-slate-900">
              <div className="text-center border-b-2 border-slate-900 pb-3 mb-4">
                <h2 className="text-lg font-bold tracking-wider">KARTU KELUARGA</h2>
                <p className="font-mono text-sm font-bold mt-0.5">No. {printKkRecord.noKk}</p>
              </div>
              <div className="grid grid-cols-2 gap-x-8 gap-y-1 mb-4 text-[11px]">
                <div className="flex gap-2"><span className="w-36 font-semibold">Nama Kepala Keluarga</span><span>: {printKkRecord.kepalaKeluarga}</span></div>
                <div className="flex gap-2"><span className="w-36 font-semibold">Desa/Kelurahan</span><span>: {state.identity.namaDesa || '-'}</span></div>
                <div className="flex gap-2"><span className="w-36 font-semibold">Alamat</span><span>: {printKkRecord.alamat || printKkRecord.dusun}</span></div>
                <div className="flex gap-2"><span className="w-36 font-semibold">Kecamatan</span><span>: {state.identity.kecamatan || '-'}</span></div>
                <div className="flex gap-2"><span className="w-36 font-semibold">RT / RW</span><span>: {printKkRecord.rt} / {printKkRecord.rw}</span></div>
                <div className="flex gap-2"><span className="w-36 font-semibold">Kabupaten/Kota</span><span>: {state.identity.kabupaten || '-'}</span></div>
                <div className="flex gap-2"><span className="w-36 font-semibold">Kode Pos</span><span>: {state.identity.kodePos || '-'}</span></div>
                <div className="flex gap-2"><span className="w-36 font-semibold">Provinsi</span><span>: {state.identity.provinsi || '-'}</span></div>
              </div>
              <table className="w-full border-collapse border border-slate-700 text-[10.5px]">
                <thead className="bg-slate-100">
                  <tr>
                    <th className="border border-slate-700 px-1.5 py-1">No</th>
                    <th className="border border-slate-700 px-2 py-1 text-left">Nama Lengkap</th>
                    <th className="border border-slate-700 px-2 py-1 text-left">NIK</th>
                    <th className="border border-slate-700 px-1.5 py-1">L/P</th>
                    <th className="border border-slate-700 px-2 py-1 text-left">Tempat Lahir</th>
                    <th className="border border-slate-700 px-2 py-1">Tgl Lahir</th>
                    <th className="border border-slate-700 px-2 py-1">Agama</th>
                    <th className="border border-slate-700 px-2 py-1 text-left">Pendidikan</th>
                    <th className="border border-slate-700 px-2 py-1 text-left">Pekerjaan</th>
                    <th className="border border-slate-700 px-2 py-1">Hubungan</th>
                  </tr>
                </thead>
                <tbody>
                  {getLiveMembersForKk(printKkRecord).map((a, i) => (
                    <tr key={`${a.id}-${a.nik}`}>
                      <td className="border border-slate-700 px-1.5 py-1 text-center">{i + 1}</td>
                      <td className="border border-slate-700 px-2 py-1 font-medium">{a.nama}</td>
                      <td className="border border-slate-700 px-2 py-1 font-mono">{a.nik}</td>
                      <td className="border border-slate-700 px-1.5 py-1 text-center">{a.jk}</td>
                      <td className="border border-slate-700 px-2 py-1">{a.tempatLahir}</td>
                      <td className="border border-slate-700 px-2 py-1 text-center font-mono">{a.tanggalLahir || '-'}</td>
                      <td className="border border-slate-700 px-2 py-1 text-center">{a.agama}</td>
                      <td className="border border-slate-700 px-2 py-1">{a.pendidikan}</td>
                      <td className="border border-slate-700 px-2 py-1">{a.pekerjaan}</td>
                      <td className="border border-slate-700 px-2 py-1 text-center">{a.hubungan}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div className="mt-6 flex justify-between text-[11px]">
                <div className="text-center">
                  <p className="mb-12">Kepala Keluarga</p>
                  <p className="font-bold underline">{printKkRecord.kepalaKeluarga}</p>
                </div>
                <div className="text-center">
                  <p className="mb-12">Kepala Desa {state.identity.namaDesa || ''}</p>
                  <p className="font-bold underline">
                    {state.identity.namaKepalaDesa && state.identity.namaKepalaDesa !== '-' ? state.identity.namaKepalaDesa : '( ........................ )'}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTargetIds && deleteTargetIds.length > 0 && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setDeleteTargetIds(null)}
        >
          <div
            className="w-full max-w-md overflow-hidden rounded-sm border border-[#d2d6de] bg-white shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between bg-[#dd4b39] px-4 py-3 text-white">
              <h3 className="text-sm font-bold">Konfirmasi Hapus Kartu Keluarga</h3>
              <button type="button" onClick={() => setDeleteTargetIds(null)}>
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            <div className="space-y-3 p-4 text-xs text-slate-700">
              <p>
                Apakah Anda yakin ingin menghapus{' '}
                <strong>{deleteTargetIds.length}</strong> data Kartu Keluarga terpilih?
              </p>
              <div className="flex items-center justify-end gap-2 border-t border-slate-200 pt-3">
                <button
                  type="button"
                  onClick={() => setDeleteTargetIds(null)}
                  className="rounded-[2px] border border-[#d2d6de] bg-white px-3 py-1.5 font-semibold text-[#333] hover:bg-[#f4f4f4]"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={handleConfirmDeleteKk}
                  className="rounded-[2px] bg-[#dd4b39] px-4 py-1.5 font-semibold text-white hover:bg-[#c23321]"
                >
                  Ya, Hapus
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
