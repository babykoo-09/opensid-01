import { type FormEvent, useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Check,
  Download,
  Eye,
  Home,
  Pencil,
  Plus,
  Printer,
  RotateCcw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { useDesaAktif, usePortal } from '../context/PortalContext';
import { ModuleSummaryCards } from './ModuleSummaryCards';
import { formatNumberID } from '../utils/formatters';
import { downloadExcelTemplate, printReportTemplate } from '../utils/exportTemplate';
import {
  WILAYAH_UPDATED_EVENT,
  useWilayahRepository,
} from '../utils/wilayahRepository';
import {
  POPULATION_UPDATED_EVENT,
  REPO_STORAGE_KEYS,
  emitDataUpdated,
  readKeluargaRecordsRaw,
  readPendudukRecords,
  savePendudukRecords,
  withLocalPreviewNote,
} from '../utils/populationRepository';
import { WilayahSelectFields } from './WilayahSelectFields';
import type { KeluargaRecord } from './KeluargaPanel';
import type { PendudukFullRecord } from './PendudukPanel';

export interface RumahTanggaRecord {
  id: string;
  kode_desa?: string;
  noRumahTangga: string;
  kepalaRumahTangga: string;
  kepalaPendudukId?: string;
  nik: string;
  jk: 'L' | 'P';
  dtks: 'Terdaftar' | 'Tidak Terdaftar';
  noKkList?: string[];
  jumlahKk: number;
  jumlahAnggota: number;
  alamat: string;
  dusun: string;
  rw: string;
  rt: string;
  tglTerdaftar: string;
}

interface LiveMemberInfo {
  key: string;
  pendudukId?: string;
  nik: string;
  nama: string;
  jk: 'L' | 'P';
  noKk: string;
  hubungan: string;
  alamat: string;
  dusun: string;
  rw: string;
  rt: string;
}

interface LiveRumahTanggaRecord extends RumahTanggaRecord {
  resolvedNoKkList: string[];
  liveJumlahKk: number;
  liveMembers: LiveMemberInfo[];
  liveJumlahAnggota: number;
}

export const RUMAH_TANGGA_STORAGE_KEY = 'opensid_rumah_tangga_v1';

export const DEFAULT_RUMAH_TANGGA: RumahTanggaRecord[] = [];

type SortKey = 'noRumahTangga' | 'kepalaRumahTangga' | 'tglTerdaftar';

interface RumahTanggaPanelProps {
  onNotify: (msg: string) => void;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'RT';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

function loadRumahTangga(): RumahTanggaRecord[] {
  try {
    const raw = localStorage.getItem(RUMAH_TANGGA_STORAGE_KEY);
    if (!raw) return DEFAULT_RUMAH_TANGGA;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) return parsed;
    return DEFAULT_RUMAH_TANGGA;
  } catch {
    return DEFAULT_RUMAH_TANGGA;
  }
}

function formatDateID(iso: string): string {
  if (!iso) return '-';
  const parts = iso.split('-');
  if (parts.length !== 3) return iso;
  return `${parts[2]}-${parts[1]}-${parts[0]}`;
}

export function RumahTanggaPanel({ onNotify }: RumahTanggaPanelProps) {
  const { state } = usePortal();
  const { desaAktif } = useDesaAktif();
  const { dusunList } = useWilayahRepository();
  const activeKode = desaAktif.kode_desa.trim();

  const [allRecords, setAllRecords] = useState<RumahTanggaRecord[]>(loadRumahTangga);
  const [externalTick, setExternalTick] = useState(0);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [filterDtks, setFilterDtks] = useState('');
  const [filterDusun, setFilterDusun] = useState('');
  const [search, setSearch] = useState('');
  const [pageSize, setPageSize] = useState(10);
  const [page, setPage] = useState(1);
  const [sortKey, setSortKey] = useState<SortKey>('noRumahTangga');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');

  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [detailItemId, setDetailItemId] = useState<string | null>(null);
  const [confirmDeleteIds, setConfirmDeleteIds] = useState<string[] | null>(null);

  const [formNo, setFormNo] = useState('');
  const [formSelectedNoKks, setFormSelectedNoKks] = useState<string[]>([]);
  const [kkSearch, setKkSearch] = useState('');
  const [formKepalaPendudukId, setFormKepalaPendudukId] = useState('');
  const [formKepala, setFormKepala] = useState('');
  const [formNik, setFormNik] = useState('');
  const [formJk, setFormJk] = useState<'L' | 'P'>('L');
  const [formDtks, setFormDtks] = useState<'Terdaftar' | 'Tidak Terdaftar'>('Tidak Terdaftar');
  const [formAlamat, setFormAlamat] = useState('');
  const [formDusun, setFormDusun] = useState('');
  const [formRw, setFormRw] = useState('');
  const [formRt, setFormRt] = useState('');
  const [formTglTerdaftar, setFormTglTerdaftar] = useState(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [formError, setFormError] = useState('');

  const records = useMemo(
    () =>
      activeKode
        ? allRecords.filter((r) => !r.kode_desa || r.kode_desa === activeKode)
        : allRecords,
    [allRecords, activeKode]
  );

  const setRecords = (
    updater: RumahTanggaRecord[] | ((prev: RumahTanggaRecord[]) => RumahTanggaRecord[])
  ) => {
    setAllRecords((prevAll) => {
      const scopedPrev = activeKode
        ? prevAll.filter((r) => !r.kode_desa || r.kode_desa === activeKode)
        : prevAll;
      const otherDesa = activeKode
        ? prevAll.filter((r) => r.kode_desa && r.kode_desa !== activeKode)
        : [];
      const nextScoped = typeof updater === 'function' ? updater(scopedPrev) : updater;
      const stamped = nextScoped.map((r) => ({
        ...r,
        kode_desa: r.kode_desa || activeKode || undefined,
      }));
      return [...stamped, ...otherDesa];
    });
  };

  useEffect(() => {
    try {
      const nextRaw = JSON.stringify(allRecords);
      const prevRaw = localStorage.getItem(RUMAH_TANGGA_STORAGE_KEY);
      if (prevRaw !== nextRaw) {
        localStorage.setItem(RUMAH_TANGGA_STORAGE_KEY, nextRaw);
        emitDataUpdated(false);
      }
    } catch {
      // ignore storage errors
    }
  }, [allRecords]);

  // Reload if Wilayah, Keluarga, Penduduk, or external update modifies localStorage
  useEffect(() => {
    const syncFromStorage = () => {
      setExternalTick((t) => t + 1);
      const latest = loadRumahTangga();
      setAllRecords((prev) => {
        if (JSON.stringify(prev) === JSON.stringify(latest)) return prev;
        return latest;
      });
    };
    const onStorage = (e: StorageEvent) => {
      if (
        !e.key ||
        e.key === RUMAH_TANGGA_STORAGE_KEY ||
        e.key === REPO_STORAGE_KEYS.keluarga ||
        e.key === REPO_STORAGE_KEYS.penduduk
      ) {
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

  const pendudukList = useMemo<PendudukFullRecord[]>(() => {
    void externalTick;
    return readPendudukRecords();
  }, [externalTick]);

  const activeKeluargaList = useMemo<KeluargaRecord[]>(() => {
    void externalTick;
    const raw = readKeluargaRecordsRaw();
    return raw.filter((k) => {
      if (activeKode && k.kode_desa && k.kode_desa !== activeKode) return false;
      if (k.status === 'KK Hilang/Pindah/Mati') return false;
      return Boolean((k.noKk ?? '').trim());
    });
  }, [externalTick, activeKode]);

  const activeKeluargaByNoKk = useMemo(() => {
    const map = new Map<string, KeluargaRecord>();
    activeKeluargaList.forEach((k) => {
      const no = (k.noKk ?? '').trim();
      if (no && !map.has(no)) map.set(no, k);
    });
    return map;
  }, [activeKeluargaList]);

  const getMembersForNoKk = useMemo(() => {
    return (noKk: string): LiveMemberInfo[] => {
      const cleanNoKk = noKk.trim();
      if (!cleanNoKk) return [];
      const kkRecord = activeKeluargaByNoKk.get(cleanNoKk);
      const seen = new Set<string>();
      const members: LiveMemberInfo[] = [];

      pendudukList.forEach((p) => {
        if ((p.noKk ?? '').trim() !== cleanNoKk) return;
        const nik = (p.nik ?? '').trim();
        const key = nik || p.id;
        if (!key || seen.has(key)) return;
        seen.add(key);
        const legacyMatch = kkRecord?.anggota?.find(
          (a) => (a.nik ?? '').trim() === nik
        );
        const hubungan =
          nik && kkRecord?.nik?.trim() === nik
            ? 'Kepala Keluarga'
            : legacyMatch?.hubungan || 'Anggota';
        members.push({
          key,
          pendudukId: p.id,
          nik,
          nama: p.nama,
          jk: p.jk === 'P' ? 'P' : 'L',
          noKk: cleanNoKk,
          hubungan,
          alamat: p.alamat || kkRecord?.alamat || '',
          dusun: p.dusun || kkRecord?.dusun || '',
          rw: p.rw || kkRecord?.rw || '',
          rt: p.rt || kkRecord?.rt || '',
        });
      });

      if (kkRecord && Array.isArray(kkRecord.anggota)) {
        kkRecord.anggota.forEach((a) => {
          const nik = (a.nik ?? '').trim();
          const key = nik || a.id;
          if (!key || seen.has(key)) return;
          seen.add(key);
          members.push({
            key,
            nik,
            nama: a.nama,
            jk: a.jk === 'P' ? 'P' : 'L',
            noKk: cleanNoKk,
            hubungan: a.hubungan || 'Anggota',
            alamat: kkRecord.alamat || '',
            dusun: kkRecord.dusun || '',
            rw: kkRecord.rw || '',
            rt: kkRecord.rt || '',
          });
        });
      }

      return members;
    };
  }, [pendudukList, activeKeluargaByNoKk]);

  const getMembersForNoKkList = useMemo(() => {
    return (noKkList: string[]): LiveMemberInfo[] => {
      const seen = new Set<string>();
      const merged: LiveMemberInfo[] = [];
      noKkList.forEach((noKk) => {
        getMembersForNoKk(noKk).forEach((m) => {
          if (seen.has(m.key)) return;
          seen.add(m.key);
          merged.push(m);
        });
      });
      return merged;
    };
  }, [getMembersForNoKk]);

  const liveRecords = useMemo<LiveRumahTanggaRecord[]>(() => {
    return records.map((rtm) => {
      let resolvedNoKkList: string[] = [];
      if (Array.isArray(rtm.noKkList)) {
        const uniq = new Set<string>();
        rtm.noKkList.forEach((raw) => {
          const no = (raw ?? '').trim();
          if (no && activeKeluargaByNoKk.has(no)) uniq.add(no);
        });
        resolvedNoKkList = Array.from(uniq);
      } else {
        const uniq = new Set<string>();
        const targetNoRtm = rtm.noRumahTangga.trim();
        if (targetNoRtm) {
          pendudukList.forEach((p) => {
            if ((p.noRumahTangga ?? '').trim() === targetNoRtm) {
              const noKk = (p.noKk ?? '').trim();
              if (noKk && activeKeluargaByNoKk.has(noKk)) uniq.add(noKk);
            }
          });
        }
        if (uniq.size === 0 && rtm.nik.trim()) {
          activeKeluargaList.forEach((k) => {
            if (k.nik.trim() === rtm.nik.trim()) uniq.add(k.noKk.trim());
          });
        }
        resolvedNoKkList = Array.from(uniq);
      }

      const liveMembers = getMembersForNoKkList(resolvedNoKkList);
      return {
        ...rtm,
        resolvedNoKkList,
        liveJumlahKk: resolvedNoKkList.length,
        liveMembers,
        liveJumlahAnggota: liveMembers.length,
      };
    });
  }, [records, activeKeluargaByNoKk, activeKeluargaList, pendudukList, getMembersForNoKkList]);

  const detailItem = useMemo(
    () => (detailItemId ? liveRecords.find((r) => r.id === detailItemId) ?? null : null),
    [detailItemId, liveRecords]
  );

  const dusunOptions = useMemo(() => {
    const set = new Set<string>(dusunList.map((d) => d.nama));
    liveRecords.forEach((r) => {
      if (r.dusun.trim()) set.add(r.dusun.trim());
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'id'));
  }, [dusunList, liveRecords]);

  const stats = useMemo(() => {
    const total = liveRecords.length;
    const dtksCount = liveRecords.filter((r) => r.dtks === 'Terdaftar').length;
    const totalKk = liveRecords.reduce((acc, r) => acc + r.liveJumlahKk, 0);
    const totalAnggota = liveRecords.reduce((acc, r) => acc + r.liveJumlahAnggota, 0);
    return { total, dtksCount, totalKk, totalAnggota };
  }, [liveRecords]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = liveRecords.filter((r) => {
      if (filterDtks && r.dtks !== filterDtks) return false;
      if (filterDusun && r.dusun !== filterDusun) return false;
      if (!q) return true;
      return (
        r.noRumahTangga.toLowerCase().includes(q) ||
        r.kepalaRumahTangga.toLowerCase().includes(q) ||
        r.nik.toLowerCase().includes(q) ||
        r.alamat.toLowerCase().includes(q) ||
        r.dusun.toLowerCase().includes(q) ||
        r.dtks.toLowerCase().includes(q) ||
        r.resolvedNoKkList.some((kk) => kk.toLowerCase().includes(q))
      );
    });

    return [...list].sort((a, b) => {
      const av = (a[sortKey] ?? '').toString().toLowerCase();
      const bv = (b[sortKey] ?? '').toString().toLowerCase();
      const cmp = av.localeCompare(bv, 'id', { numeric: true });
      return sortDir === 'asc' ? cmp : -cmp;
    });
  }, [liveRecords, filterDtks, filterDusun, search, sortKey, sortDir]);

  const formCandidateMembers = useMemo(
    () => getMembersForNoKkList(formSelectedNoKks),
    [getMembersForNoKkList, formSelectedNoKks]
  );

  const filteredKkOptions = useMemo(() => {
    const q = kkSearch.trim().toLowerCase();
    if (!q) return activeKeluargaList;
    return activeKeluargaList.filter(
      (k) =>
        k.noKk.toLowerCase().includes(q) ||
        k.kepalaKeluarga.toLowerCase().includes(q) ||
        k.nik.toLowerCase().includes(q) ||
        k.dusun.toLowerCase().includes(q)
    );
  }, [activeKeluargaList, kkSearch]);

  const applyKepalaMember = (member: LiveMemberInfo) => {
    setFormKepalaPendudukId(member.pendudukId || '');
    setFormKepala(member.nama);
    setFormNik(member.nik);
    setFormJk(member.jk);
    setFormAlamat(member.alamat);
    setFormDusun(member.dusun || dusunList[0]?.nama || '');
    setFormRw(member.rw || dusunList[0]?.rws[0]?.nama || '');
    setFormRt(member.rt || dusunList[0]?.rws[0]?.rts[0]?.nama || '');
  };

  const toggleFormKk = (noKk: string) => {
    const clean = noKk.trim();
    const nextList = formSelectedNoKks.includes(clean)
      ? formSelectedNoKks.filter((item) => item !== clean)
      : [...formSelectedNoKks, clean];
    setFormSelectedNoKks(nextList);

    const nextMembers = getMembersForNoKkList(nextList);
    if (nextMembers.length === 0) {
      setFormKepalaPendudukId('');
      setFormKepala('');
      setFormNik('');
      return;
    }
    const stillValid = nextMembers.find((m) => m.nik && m.nik === formNik);
    if (!stillValid) {
      const preferred =
        nextMembers.find((m) => m.hubungan === 'Kepala Keluarga') || nextMembers[0];
      applyKepalaMember(preferred);
    }
  };

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const startIdx = (safePage - 1) * pageSize;
  const pageRows = filtered.slice(startIdx, startIdx + pageSize);

  const allPageSelected =
    pageRows.length > 0 && pageRows.every((r) => selectedIds.includes(r.id));

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir('asc');
    }
  };

  const renderSortIcon = (key: SortKey) => {
    if (sortKey !== key) {
      return <ArrowUpDown className="h-3.5 w-3.5 shrink-0 text-[#7a828f]" />;
    }
    return sortDir === 'asc' ? (
      <ArrowUp className="h-3.5 w-3.5 shrink-0 text-[#222d32]" />
    ) : (
      <ArrowDown className="h-3.5 w-3.5 shrink-0 text-[#222d32]" />
    );
  };

  const toggleAllOnPage = () => {
    const ids = pageRows.map((r) => r.id);
    if (allPageSelected) {
      setSelectedIds((prev) => prev.filter((id) => !ids.includes(id)));
    } else {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...ids])));
    }
  };

  const toggleOne = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const openAddModal = () => {
    const nextNum = String(records.length + 1).padStart(3, '0');
    setEditingId(null);
    setFormNo(`RTM-${nextNum}`);
    setFormSelectedNoKks([]);
    setKkSearch('');
    setFormKepalaPendudukId('');
    setFormKepala('');
    setFormNik('');
    setFormJk('L');
    setFormDtks('Tidak Terdaftar');
    setFormAlamat('');
    setFormDusun(dusunList[0]?.nama ?? '');
    setFormRw(dusunList[0]?.rws[0]?.nama ?? '');
    setFormRt(dusunList[0]?.rws[0]?.rts[0]?.nama ?? '');
    setFormTglTerdaftar(new Date().toISOString().slice(0, 10));
    setFormError('');
    setFormOpen(true);
  };

  const openEditModal = (item: LiveRumahTanggaRecord) => {
    setEditingId(item.id);
    setFormNo(item.noRumahTangga);
    setFormSelectedNoKks(item.resolvedNoKkList);
    setKkSearch('');
    setFormKepalaPendudukId(item.kepalaPendudukId || '');
    setFormKepala(item.kepalaRumahTangga);
    setFormNik(item.nik);
    setFormJk(item.jk);
    setFormDtks(item.dtks);
    setFormAlamat(item.alamat);
    setFormDusun(item.dusun);
    setFormRw(item.rw);
    setFormRt(item.rt);
    setFormTglTerdaftar(item.tglTerdaftar);
    setFormError('');
    setFormOpen(true);
  };

  const handleSave = (e: FormEvent) => {
    e.preventDefault();
    const no = formNo.trim();
    const kepala = formKepala.trim();
    const nik = formNik.trim();
    const alamat = formAlamat.trim();
    const dusun = formDusun.trim();
    const uniqueNoKks = Array.from(new Set(formSelectedNoKks.map((x) => x.trim()).filter(Boolean)));
    const kkCount = uniqueNoKks.length;
    const anggotaCount = getMembersForNoKkList(uniqueNoKks).length;

    if (!no) {
      setFormError('Nomor Rumah Tangga wajib diisi.');
      return;
    }
    if (uniqueNoKks.length === 0) {
      setFormError('Pilih minimal 1 Kartu Keluarga (KK) yang tergabung dalam Rumah Tangga.');
      return;
    }
    if (!kepala || !nik || !/^\d{16}$/.test(nik)) {
      setFormError('Pilih Kepala Rumah Tangga dari anggota KK yang tergabung (NIK 16 digit wajib terisi).');
      return;
    }

    const previousNo = editingId
      ? records.find((r) => r.id === editingId)?.noRumahTangga.trim() || ''
      : '';

    const kkSet = new Set(uniqueNoKks);
    const currentPenduduk = readPendudukRecords();
    let pendudukChanged = false;
    const updatedPenduduk = currentPenduduk.map((p) => {
      const pNoKk = (p.noKk ?? '').trim();
      const belongsToRtm = (pNoKk && kkSet.has(pNoKk)) || p.nik.trim() === nik;
      if (belongsToRtm) {
        if ((p.noRumahTangga ?? '').trim() !== no) {
          pendudukChanged = true;
          return { ...p, noRumahTangga: no };
        }
        return p;
      }
      if (previousNo && (p.noRumahTangga ?? '').trim() === previousNo) {
        pendudukChanged = true;
        return { ...p, noRumahTangga: '' };
      }
      return p;
    });
    if (pendudukChanged) {
      savePendudukRecords(updatedPenduduk);
    }

    if (editingId) {
      setRecords((prev) =>
        prev.map((r) =>
          r.id === editingId
            ? {
                ...r,
                kode_desa: activeKode || r.kode_desa,
                noRumahTangga: no,
                kepalaRumahTangga: kepala,
                kepalaPendudukId: formKepalaPendudukId || undefined,
                nik,
                jk: formJk,
                dtks: formDtks,
                noKkList: uniqueNoKks,
                jumlahKk: kkCount,
                jumlahAnggota: anggotaCount,
                alamat,
                dusun,
                rw: formRw.trim() || '001',
                rt: formRt.trim() || '001',
                tglTerdaftar: formTglTerdaftar,
              }
            : r
        )
      );
      onNotify(withLocalPreviewNote(`Data rumah tangga "${no}" berhasil diperbarui.`));
    } else {
      const next: RumahTanggaRecord = {
        id: `rtm-${Date.now()}`,
        kode_desa: activeKode || undefined,
        noRumahTangga: no,
        kepalaRumahTangga: kepala,
        kepalaPendudukId: formKepalaPendudukId || undefined,
        nik,
        jk: formJk,
        dtks: formDtks,
        noKkList: uniqueNoKks,
        jumlahKk: kkCount,
        jumlahAnggota: anggotaCount,
        alamat,
        dusun,
        rw: formRw.trim() || '001',
        rt: formRt.trim() || '001',
        tglTerdaftar: formTglTerdaftar,
      };
      setRecords((prev) => [next, ...prev]);
      onNotify(withLocalPreviewNote(`Data rumah tangga "${no}" berhasil ditambahkan.`));
    }
    setFormOpen(false);
  };

  const executeDelete = () => {
    if (!confirmDeleteIds || confirmDeleteIds.length === 0) return;
    const deletedNos = new Set(
      records
        .filter((r) => confirmDeleteIds.includes(r.id))
        .map((r) => r.noRumahTangga.trim())
        .filter(Boolean)
    );
    if (deletedNos.size > 0) {
      const currentPenduduk = readPendudukRecords();
      let changed = false;
      const updatedPenduduk = currentPenduduk.map((p) => {
        if (deletedNos.has((p.noRumahTangga ?? '').trim())) {
          changed = true;
          return { ...p, noRumahTangga: '' };
        }
        return p;
      });
      if (changed) {
        savePendudukRecords(updatedPenduduk);
      }
    }
    setRecords((prev) => prev.filter((r) => !confirmDeleteIds.includes(r.id)));
    setSelectedIds((prev) => prev.filter((id) => !confirmDeleteIds.includes(id)));
    onNotify(`${confirmDeleteIds.length} data rumah tangga berhasil dihapus.`);
    setConfirmDeleteIds(null);
  };

  const handleResetFilters = () => {
    setFilterDtks('');
    setFilterDusun('');
    setSearch('');
    setPage(1);
    onNotify('Filter Rumah Tangga dibersihkan.');
  };

  const handleExportExcel = () => {
    downloadExcelTemplate({
      filename: 'data-rumah-tangga',
      sheetName: 'Rumah Tangga',
      title: 'Daftar Rumah Tangga',
      subtitle: `Filter: ${filterDtks || 'Semua DTKS'} | ${filterDusun || 'Semua Dusun'}`,
      identity: state.identity,
      headers: [
        'NO',
        'NOMOR RUMAH TANGGA',
        'KEPALA RUMAH TANGGA',
        'NIK',
        'DTKS',
        'JUMLAH KK',
        'JUMLAH ANGGOTA',
        'ALAMAT',
        'DUSUN',
        'RW',
        'RT',
        'TANGGAL TERDAFTAR',
      ],
      rows: filtered.map((r, i) => [
        i + 1,
        r.noRumahTangga,
        r.kepalaRumahTangga,
        r.nik,
        r.dtks,
        r.liveJumlahKk,
        r.liveJumlahAnggota,
        r.alamat,
        r.dusun,
        r.rw,
        r.rt,
        formatDateID(r.tglTerdaftar),
      ]),
      summaryRow: [
        '',
        'TOTAL',
        `${filtered.length} Rumah Tangga`,
        '',
        `${filtered.filter((r) => r.dtks === 'Terdaftar').length} DTKS`,
        filtered.reduce((a, r) => a + r.liveJumlahKk, 0),
        filtered.reduce((a, r) => a + r.liveJumlahAnggota, 0),
        '',
        '',
        '',
        '',
        '',
      ],
    });
    onNotify('Berkas Excel Rumah Tangga berhasil diunduh.');
  };

  const handlePrint = () => {
    printReportTemplate({
      title: 'Daftar Rumah Tangga',
      subtitle: `Filter: ${filterDtks || 'Semua DTKS'} • ${filterDusun || 'Semua Dusun'}`,
      identity: state.identity,
      officials: state.officials,
      orientation: 'landscape',
      compact: true,
      summaryCards: [
        { label: 'Total Rumah Tangga', value: formatNumberID(filtered.length) },
        {
          label: 'Terdaftar DTKS',
          value: formatNumberID(filtered.filter((r) => r.dtks === 'Terdaftar').length),
        },
        {
          label: 'Jumlah KK',
          value: formatNumberID(filtered.reduce((a, r) => a + r.liveJumlahKk, 0)),
        },
        {
          label: 'Jumlah Anggota',
          value: formatNumberID(filtered.reduce((a, r) => a + r.liveJumlahAnggota, 0)),
        },
      ],
      columns: [
        { label: 'NO', align: 'center', width: '4%' },
        { label: 'NOMOR RUMAH TANGGA', mono: true },
        { label: 'KEPALA RUMAH TANGGA' },
        { label: 'NIK', mono: true },
        { label: 'DTKS', align: 'center' },
        { label: 'JML KK', align: 'center' },
        { label: 'JML ANGGOTA', align: 'center' },
        { label: 'ALAMAT' },
        { label: 'DUSUN' },
        { label: 'RW', align: 'center' },
        { label: 'RT', align: 'center' },
        { label: 'TANGGAL TERDAFTAR', align: 'center' },
      ],
      rows: filtered.map((r, i) => [
        i + 1,
        r.noRumahTangga,
        r.kepalaRumahTangga,
        r.nik,
        r.dtks,
        r.liveJumlahKk,
        r.liveJumlahAnggota,
        r.alamat,
        r.dusun,
        r.rw,
        r.rt,
        formatDateID(r.tglTerdaftar),
      ]),
    });
  };

  return (
    <div className="space-y-4">
      <ModuleSummaryCards
        items={[
          {
            label: 'Total Rumah Tangga',
            value: stats.total,
            subtitle: 'kelompok rumah tangga terdaftar',
            accent: 'green',
          },
          {
            label: 'Terdaftar DTKS',
            value: stats.dtksCount,
            subtitle:
              stats.total > 0
                ? `${Math.round((stats.dtksCount / stats.total) * 100)}% masuk basis DTKS`
                : 'belum ada data',
            accent: 'blue',
            highlight: true,
          },
          {
            label: 'Total KK Tercakup',
            value: stats.totalKk,
            subtitle: 'kartu keluarga tergabung',
            accent: 'amber',
          },
          {
            label: 'Total Anggota',
            value: stats.totalAnggota,
            subtitle:
              stats.total > 0
                ? `rata-rata ${(stats.totalAnggota / stats.total).toFixed(1).replace('.', ',')} jiwa / RTM`
                : 'belum ada anggota',
            accent: 'purple',
          },
        ]}
      />

      {/* Main Card */}
      <div className="rounded-sm border border-[#d2d6de] border-t-[3px] border-t-[#00c0ef] bg-white shadow-xs">
        {/* Toolbar */}
        <div className="flex flex-wrap items-center gap-2 border-b border-[#e5e7eb] px-4 py-3">
          <button
            type="button"
            onClick={openAddModal}
            className="inline-flex items-center gap-1.5 rounded-[3px] bg-[#00a65a] px-3 py-1.5 text-[12px] font-semibold text-white transition hover:bg-[#008d4c]"
          >
            <Plus className="h-3.5 w-3.5" />
            Tambah Rumah Tangga
          </button>
          <button
            type="button"
            disabled={selectedIds.length === 0}
            onClick={() => setConfirmDeleteIds(selectedIds)}
            className="inline-flex items-center gap-1.5 rounded-[3px] bg-[#dd4b39] px-3 py-1.5 text-[12px] font-semibold text-white transition hover:bg-[#c23321] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Hapus{selectedIds.length > 0 ? ` (${selectedIds.length})` : ''}
          </button>
          <button
            type="button"
            onClick={handlePrint}
            className="inline-flex items-center gap-1.5 rounded-[3px] bg-[#605ca8] px-3 py-1.5 text-[12px] font-semibold text-white transition hover:bg-[#524e91]"
          >
            <Printer className="h-3.5 w-3.5" />
            Cetak
          </button>
          <button
            type="button"
            onClick={handleExportExcel}
            className="inline-flex items-center gap-1.5 rounded-[3px] bg-[#0073b7] px-3 py-1.5 text-[12px] font-semibold text-white transition hover:bg-[#005e96]"
          >
            <Download className="h-3.5 w-3.5" />
            Unduh
          </button>
          <button
            type="button"
            onClick={handleResetFilters}
            className="inline-flex items-center gap-1.5 rounded-[3px] bg-[#6c757d] px-3 py-1.5 text-[12px] font-semibold text-white transition hover:bg-[#5a6268]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Bersihkan
          </button>
        </div>

        {/* Filters */}
        <div className="flex flex-wrap items-center gap-2 border-b border-[#e5e7eb] px-4 py-2.5">
          <select
            value={filterDtks}
            onChange={(e) => {
              setFilterDtks(e.target.value);
              setPage(1);
            }}
            aria-label="Filter Status DTKS"
            className="h-8 rounded-[3px] border border-[#d2d6de] bg-white px-2.5 text-[12px] text-[#333] focus:border-[#3c8dbc] focus:outline-none"
          >
            <option value="">-- Status DTKS --</option>
            <option value="Terdaftar">Terdaftar</option>
            <option value="Tidak Terdaftar">Tidak Terdaftar</option>
          </select>

          <select
            value={filterDusun}
            onChange={(e) => {
              setFilterDusun(e.target.value);
              setPage(1);
            }}
            aria-label="Filter Dusun"
            className="h-8 rounded-[3px] border border-[#d2d6de] bg-white px-2.5 text-[12px] text-[#333] focus:border-[#3c8dbc] focus:outline-none"
          >
            <option value="">-- Pilih Dusun --</option>
            {dusunOptions.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
        </div>

        {/* Length & Search */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-[12px] text-[#333]">
          <label className="inline-flex items-center gap-1.5">
            <span>Tampilkan</span>
            <select
              value={pageSize}
              onChange={(e) => {
                setPageSize(Number(e.target.value));
                setPage(1);
              }}
              className="h-7 rounded-[3px] border border-[#d2d6de] bg-white px-2 text-[12px] focus:border-[#3c8dbc] focus:outline-none"
            >
              {[10, 25, 50, 100].map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
            <span>entri</span>
          </label>

          <label className="inline-flex items-center gap-1.5">
            <span>Cari:</span>
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="kata kunci pencarian"
              className="h-7 w-48 rounded-[3px] border border-[#d2d6de] bg-white px-2.5 text-[12px] focus:border-[#3c8dbc] focus:outline-none sm:w-56"
            />
          </label>
        </div>

        {/* Table */}
        <div className="overflow-x-auto px-4">
          <table className="w-full min-w-[1180px] border-collapse text-[12px] text-[#222d32]">
            <thead>
              <tr className="bg-[#D5D9E2] text-[11px] font-bold uppercase tracking-wide text-[#222d32]">
                <th className="w-9 border border-white px-2 py-2.5 text-center">
                  <input
                    type="checkbox"
                    checked={allPageSelected}
                    onChange={toggleAllOnPage}
                    aria-label="Pilih semua baris pada halaman"
                    className="h-3.5 w-3.5 cursor-pointer rounded-[2px] border-[#999]"
                  />
                </th>
                <th className="w-11 border border-white px-2 py-2.5 text-center">NO</th>
                <th className="w-28 border border-white px-2 py-2.5 text-center">AKSI</th>
                <th className="w-16 border border-white px-2 py-2.5 text-center">FOTO</th>
                <th className="border border-white px-2.5 py-2.5 text-left whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => toggleSort('noRumahTangga')}
                    className="inline-flex w-full items-center justify-between gap-2 font-bold uppercase"
                  >
                    <span>NOMOR RUMAH TANGGA</span>
                    {renderSortIcon('noRumahTangga')}
                  </button>
                </th>
                <th className="border border-white px-2.5 py-2.5 text-left whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => toggleSort('kepalaRumahTangga')}
                    className="inline-flex w-full items-center justify-between gap-2 font-bold uppercase"
                  >
                    <span>KEPALA RUMAH TANGGA</span>
                    {renderSortIcon('kepalaRumahTangga')}
                  </button>
                </th>
                <th className="border border-white px-2.5 py-2.5 text-left whitespace-nowrap">
                  NIK
                </th>
                <th className="border border-white px-2.5 py-2.5 text-center whitespace-nowrap">
                  DTKS
                </th>
                <th className="border border-white px-2.5 py-2.5 text-center whitespace-nowrap">
                  JUMLAH KK
                </th>
                <th className="border border-white px-2.5 py-2.5 text-center whitespace-nowrap">
                  JUMLAH ANGGOTA
                </th>
                <th className="border border-white px-2.5 py-2.5 text-left whitespace-nowrap">
                  ALAMAT
                </th>
                <th className="border border-white px-2.5 py-2.5 text-left whitespace-nowrap">
                  DUSUN
                </th>
                <th className="border border-white px-2.5 py-2.5 text-center whitespace-nowrap">
                  RW
                </th>
                <th className="border border-white px-2.5 py-2.5 text-center whitespace-nowrap">
                  RT
                </th>
                <th className="border border-white px-2.5 py-2.5 text-left whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => toggleSort('tglTerdaftar')}
                    className="inline-flex w-full items-center justify-between gap-2 font-bold uppercase"
                  >
                    <span>TANGGAL TERDAFTAR</span>
                    {renderSortIcon('tglTerdaftar')}
                  </button>
                </th>
              </tr>
            </thead>
            <tbody>
              {pageRows.length === 0 ? (
                <tr className="bg-[#f4f4f4]">
                  <td
                    colSpan={15}
                    className="border border-[#e5e7eb] px-4 py-6 text-center text-[12px] text-[#555]"
                  >
                    Tidak ada data yang tersedia pada tabel ini
                  </td>
                </tr>
              ) : (
                pageRows.map((row, idx) => (
                  <tr
                    key={row.id}
                    className={
                      idx % 2 === 1
                        ? 'bg-[#f9fafb] hover:bg-[#eef6fc]'
                        : 'bg-white hover:bg-[#eef6fc]'
                    }
                  >
                    <td className="border border-[#e5e7eb] px-2 py-2 text-center">
                      <input
                        type="checkbox"
                        checked={selectedIds.includes(row.id)}
                        onChange={() => toggleOne(row.id)}
                        aria-label={`Pilih rumah tangga ${row.noRumahTangga}`}
                        className="h-3.5 w-3.5 cursor-pointer"
                      />
                    </td>
                    <td className="border border-[#e5e7eb] px-2 py-2 text-center tabular-nums">
                      {startIdx + idx + 1}
                    </td>
                    <td className="border border-[#e5e7eb] px-2 py-2 text-center">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setDetailItemId(row.id)}
                          title="Lihat Detail Rumah Tangga"
                          className="inline-flex h-6 w-6 items-center justify-center rounded-[2px] bg-[#605ca8] text-white hover:bg-[#4f4b90]"
                        >
                          <Eye className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditModal(row)}
                          title="Ubah Data"
                          className="inline-flex h-6 w-6 items-center justify-center rounded-[2px] bg-[#f39c12] text-white hover:bg-[#d68910]"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteIds([row.id])}
                          title="Hapus Data"
                          className="inline-flex h-6 w-6 items-center justify-center rounded-[2px] bg-[#dd4b39] text-white hover:bg-[#c23321]"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                    <td className="border border-[#e5e7eb] px-2 py-2 text-center">
                      <div
                        className={`mx-auto flex h-8 w-8 items-center justify-center rounded-full text-[11px] font-bold text-white ${
                          row.jk === 'P' ? 'bg-[#d81b60]' : 'bg-[#3c8dbc]'
                        }`}
                      >
                        {getInitials(row.kepalaRumahTangga)}
                      </div>
                    </td>
                    <td className="border border-[#e5e7eb] px-2.5 py-2 font-mono font-semibold text-[#0073b7] whitespace-nowrap">
                      {row.noRumahTangga}
                    </td>
                    <td className="border border-[#e5e7eb] px-2.5 py-2 font-medium text-[#222d32] whitespace-nowrap">
                      {row.kepalaRumahTangga}
                    </td>
                    <td className="border border-[#e5e7eb] px-2.5 py-2 font-mono text-[11px] whitespace-nowrap">
                      {row.nik}
                    </td>
                    <td className="border border-[#e5e7eb] px-2.5 py-2 text-center whitespace-nowrap">
                      <span
                        className={`inline-block rounded-[2px] px-2 py-0.5 text-[11px] font-semibold ${
                          row.dtks === 'Terdaftar'
                            ? 'bg-[#d4edda] text-[#155724]'
                            : 'bg-[#e9ecef] text-[#495057]'
                        }`}
                      >
                        {row.dtks}
                      </span>
                    </td>
                    <td className="border border-[#e5e7eb] px-2.5 py-2 text-center tabular-nums font-semibold">
                      {row.liveJumlahKk}
                    </td>
                    <td className="border border-[#e5e7eb] px-2.5 py-2 text-center tabular-nums font-semibold">
                      {row.liveJumlahAnggota}
                    </td>
                    <td className="border border-[#e5e7eb] px-2.5 py-2 min-w-[160px]">
                      {row.alamat || '-'}
                    </td>
                    <td className="border border-[#e5e7eb] px-2.5 py-2 whitespace-nowrap">
                      {row.dusun || '-'}
                    </td>
                    <td className="border border-[#e5e7eb] px-2.5 py-2 text-center font-mono">
                      {row.rw}
                    </td>
                    <td className="border border-[#e5e7eb] px-2.5 py-2 text-center font-mono">
                      {row.rt}
                    </td>
                    <td className="border border-[#e5e7eb] px-2.5 py-2 font-mono text-[11px] whitespace-nowrap">
                      {formatDateID(row.tglTerdaftar)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-[12px] text-[#333]">
          <div>
            Menampilkan {filtered.length === 0 ? 0 : startIdx + 1} sampai{' '}
            {Math.min(startIdx + pageSize, filtered.length)} dari {filtered.length} entri
          </div>
          <div className="inline-flex">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="rounded-l-[3px] border border-[#d2d6de] bg-white px-3 py-1 text-[12px] text-[#555] hover:bg-[#f4f4f4] disabled:cursor-not-allowed disabled:opacity-50"
            >
              Sebelumnya
            </button>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="rounded-r-[3px] border border-l-0 border-[#d2d6de] bg-white px-3 py-1 text-[12px] text-[#555] hover:bg-[#f4f4f4] disabled:cursor-not-allowed disabled:opacity-50"
            >
              Selanjutnya
            </button>
          </div>
        </div>
      </div>

      {/* Add / Edit Modal */}
      {formOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-2xl rounded-sm border border-[#d2d6de] bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-[#e5e7eb] bg-[#3c8dbc] px-4 py-3 text-white">
              <div className="flex items-center gap-2 text-[14px] font-bold">
                <Home className="h-4 w-4" />
                <span>{editingId ? 'Ubah Data Rumah Tangga' : 'Tambah Rumah Tangga'}</span>
              </div>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="rounded p-1 hover:bg-white/20"
                aria-label="Tutup modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSave} className="max-h-[80vh] space-y-3 overflow-y-auto p-4 text-[12px]">
              {formError && (
                <div className="rounded-sm border border-[#ebccd1] bg-[#f2dede] px-3 py-2 text-[#a94442]">
                  {formError}
                </div>
              )}

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="block">
                  <span className="font-semibold text-[#333]">Nomor Rumah Tangga *</span>
                  <input
                    type="text"
                    value={formNo}
                    onChange={(e) => setFormNo(e.target.value)}
                    placeholder="Contoh: RTM-006"
                    className="mt-1 h-8 w-full rounded-[3px] border border-[#d2d6de] px-2.5 focus:border-[#3c8dbc] focus:outline-none"
                  />
                </label>
                <label className="block">
                  <span className="font-semibold text-[#333]">Tanggal Terdaftar</span>
                  <input
                    type="date"
                    value={formTglTerdaftar}
                    onChange={(e) => setFormTglTerdaftar(e.target.value)}
                    className="mt-1 h-8 w-full rounded-[3px] border border-[#d2d6de] px-2.5 focus:border-[#3c8dbc] focus:outline-none"
                  />
                </label>
                <div className="sm:col-span-2 rounded-sm border border-[#d2d6de] bg-[#f8fafc] p-3">
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-[#333]">
                      Pilih Kartu Keluarga (KK) Tergabung *
                    </span>
                    <span className="text-[11px] font-semibold text-[#0073b7]">
                      {formSelectedNoKks.length} KK dipilih · {formCandidateMembers.length} anggota
                    </span>
                  </div>
                  <div className="relative mb-2">
                    <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-[#7a828f]" />
                    <input
                      type="text"
                      value={kkSearch}
                      onChange={(e) => setKkSearch(e.target.value)}
                      placeholder="Cari No. KK, nama kepala keluarga, NIK, atau dusun..."
                      className="h-8 w-full rounded-[3px] border border-[#d2d6de] bg-white pl-8 pr-2.5 text-[12px] focus:border-[#3c8dbc] focus:outline-none"
                    />
                  </div>
                  {activeKeluargaList.length === 0 ? (
                    <div className="rounded-[3px] border border-dashed border-[#cbd5e1] bg-white px-3 py-3 text-center text-[11px] text-[#64748b]">
                      Belum ada data Kartu Keluarga aktif. Tambahkan KK terlebih dahulu di menu Kependudukan &gt; Keluarga.
                    </div>
                  ) : filteredKkOptions.length === 0 ? (
                    <div className="rounded-[3px] border border-[#e5e7eb] bg-white px-3 py-2.5 text-center text-[11px] text-[#64748b]">
                      Tidak ada KK yang cocok dengan pencarian.
                    </div>
                  ) : (
                    <div className="max-h-40 space-y-1 overflow-y-auto rounded-[3px] border border-[#e5e7eb] bg-white p-1.5">
                      {filteredKkOptions.map((kk) => {
                        const no = kk.noKk.trim();
                        const checked = formSelectedNoKks.includes(no);
                        const memberCount = getMembersForNoKk(no).length;
                        return (
                          <button
                            key={kk.id}
                            type="button"
                            onClick={() => toggleFormKk(no)}
                            className={`flex w-full items-center justify-between gap-2 rounded-[2px] border px-2.5 py-1.5 text-left text-[11px] transition ${
                              checked
                                ? 'border-[#3c8dbc] bg-[#eaf4fb] text-[#1e293b]'
                                : 'border-transparent hover:bg-[#f4f6f9] text-[#334155]'
                            }`}
                          >
                            <div className="flex min-w-0 items-center gap-2">
                              <span
                                className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-[2px] border ${
                                  checked
                                    ? 'border-[#3c8dbc] bg-[#3c8dbc] text-white'
                                    : 'border-[#cbd5e1] bg-white'
                                }`}
                              >
                                {checked && <Check className="h-3 w-3" />}
                              </span>
                              <div className="min-w-0">
                                <div className="truncate font-semibold">
                                  <span className="font-mono text-[#0073b7]">{no}</span> —{' '}
                                  {kk.kepalaKeluarga}
                                </div>
                                <div className="truncate text-[10px] text-[#64748b]">
                                  {memberCount} anggota · {kk.dusun || 'Dusun belum diisi'}
                                </div>
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                <label className="block sm:col-span-2">
                  <span className="font-semibold text-[#333]">Kepala Rumah Tangga *</span>
                  <select
                    value={formNik}
                    onChange={(e) => {
                      const chosen = formCandidateMembers.find((m) => m.nik === e.target.value);
                      if (chosen) applyKepalaMember(chosen);
                    }}
                    disabled={formCandidateMembers.length === 0}
                    className="mt-1 h-8 w-full rounded-[3px] border border-[#d2d6de] bg-white px-2.5 focus:border-[#3c8dbc] focus:outline-none disabled:bg-[#f4f4f4] disabled:text-[#888]"
                  >
                    <option value="">
                      {formCandidateMembers.length === 0
                        ? '-- Pilih KK terlebih dahulu --'
                        : '-- Pilih Kepala Rumah Tangga dari anggota KK --'}
                    </option>
                    {formCandidateMembers.map((m) => (
                      <option key={m.key} value={m.nik}>
                        {m.nama} — {m.hubungan} (KK {m.noKk})
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block">
                  <span className="font-semibold text-[#333]">NIK Kepala Rumah Tangga</span>
                  <input
                    type="text"
                    readOnly
                    value={formNik}
                    placeholder="Otomatis terisi"
                    className="mt-1 h-8 w-full rounded-[3px] border border-[#d2d6de] bg-[#f4f6f9] px-2.5 font-mono text-[#475569] focus:outline-none"
                  />
                </label>
                <label className="block">
                  <span className="font-semibold text-[#333]">Jenis Kelamin</span>
                  <input
                    type="text"
                    readOnly
                    value={formNik ? (formJk === 'P' ? 'Perempuan (P)' : 'Laki-laki (L)') : '-'}
                    className="mt-1 h-8 w-full rounded-[3px] border border-[#d2d6de] bg-[#f4f6f9] px-2.5 text-[#475569] focus:outline-none"
                  />
                </label>
                <label className="block">
                  <span className="font-semibold text-[#333]">Status DTKS</span>
                  <select
                    value={formDtks}
                    onChange={(e) =>
                      setFormDtks(e.target.value as 'Terdaftar' | 'Tidak Terdaftar')
                    }
                    className="mt-1 h-8 w-full rounded-[3px] border border-[#d2d6de] bg-white px-2.5 focus:border-[#3c8dbc] focus:outline-none"
                  >
                    <option value="Tidak Terdaftar">Tidak Terdaftar</option>
                    <option value="Terdaftar">Terdaftar</option>
                  </select>
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <label className="block">
                    <span className="font-semibold text-[#333]">Jumlah KK</span>
                    <input
                      type="text"
                      readOnly
                      value={String(formSelectedNoKks.length)}
                      className="mt-1 h-8 w-full rounded-[3px] border border-[#d2d6de] bg-[#f4f6f9] px-2.5 text-center font-semibold text-[#0073b7] focus:outline-none"
                    />
                  </label>
                  <label className="block">
                    <span className="font-semibold text-[#333]">Jumlah Anggota</span>
                    <input
                      type="text"
                      readOnly
                      value={String(formCandidateMembers.length)}
                      className="mt-1 h-8 w-full rounded-[3px] border border-[#d2d6de] bg-[#f4f6f9] px-2.5 text-center font-semibold text-[#00a65a] focus:outline-none"
                    />
                  </label>
                </div>
                <label className="block sm:col-span-2">
                  <span className="font-semibold text-[#333]">Alamat</span>
                  <input
                    type="text"
                    value={formAlamat}
                    onChange={(e) => setFormAlamat(e.target.value)}
                    placeholder="Otomatis dari data Kepala Rumah Tangga"
                    className="mt-1 h-8 w-full rounded-[3px] border border-[#d2d6de] px-2.5 focus:border-[#3c8dbc] focus:outline-none"
                  />
                </label>
                <WilayahSelectFields
                  dusun={formDusun}
                  rw={formRw}
                  rt={formRt}
                  onChange={(next) => {
                    setFormDusun(next.dusun);
                    setFormRw(next.rw);
                    setFormRt(next.rt);
                  }}
                  inputClassName="mt-1 h-8 w-full rounded-[3px] border border-[#d2d6de] bg-white px-2.5 focus:border-[#3c8dbc] focus:outline-none"
                  labelClassName="block font-semibold text-[#333]"
                />
              </div>

              <div className="flex items-center justify-end gap-2 border-t border-[#e5e7eb] pt-3">
                <button
                  type="button"
                  onClick={() => setFormOpen(false)}
                  className="rounded-[3px] border border-[#d2d6de] bg-white px-3 py-1.5 font-semibold text-[#333] hover:bg-[#f4f4f4]"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="rounded-[3px] bg-[#00a65a] px-4 py-1.5 font-semibold text-white hover:bg-[#008d4c]"
                >
                  Simpan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Detail Modal */}
      {detailItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-lg rounded-sm border border-[#d2d6de] bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-[#e5e7eb] bg-[#605ca8] px-4 py-3 text-white">
              <div className="text-[14px] font-bold">
                Detail Rumah Tangga: {detailItem.noRumahTangga}
              </div>
              <button
                type="button"
                onClick={() => setDetailItemId(null)}
                className="rounded p-1 hover:bg-white/20"
                aria-label="Tutup detail"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="max-h-[80vh] space-y-2 overflow-y-auto p-4 text-[12px]">
              {[
                ['Nomor Rumah Tangga', detailItem.noRumahTangga],
                ['Kepala Rumah Tangga', detailItem.kepalaRumahTangga],
                ['NIK', detailItem.nik],
                ['Status DTKS', detailItem.dtks],
                ['Jumlah KK', String(detailItem.liveJumlahKk)],
                ['Jumlah Anggota', String(detailItem.liveJumlahAnggota)],
                ['Alamat', detailItem.alamat || '-'],
                ['Dusun / RW / RT', `${detailItem.dusun || '-'} / RW ${detailItem.rw || '-'} / RT ${detailItem.rt || '-'}`],
                ['Tanggal Terdaftar', formatDateID(detailItem.tglTerdaftar)],
              ].map(([label, val]) => (
                <div key={label} className="grid grid-cols-3 border-b border-[#f1f5f9] pb-1.5">
                  <span className="font-semibold text-[#64748b]">{label}</span>
                  <span className="col-span-2 text-[#1e293b]">{val}</span>
                </div>
              ))}

              <div className="pt-2">
                <div className="mb-1.5 font-semibold text-[#334155]">
                  Kartu Keluarga Tergabung ({detailItem.liveJumlahKk})
                </div>
                {detailItem.resolvedNoKkList.length === 0 ? (
                  <div className="rounded-[3px] border border-dashed border-[#cbd5e1] bg-[#f8fafc] px-3 py-2 text-[11px] text-[#64748b]">
                    Belum ada KK aktif yang terhubung.
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    {detailItem.resolvedNoKkList.map((noKk) => {
                      const kk = activeKeluargaByNoKk.get(noKk);
                      const count = getMembersForNoKk(noKk).length;
                      return (
                        <div
                          key={noKk}
                          className="flex items-center justify-between rounded-[3px] border border-[#e5e7eb] bg-[#f8fafc] px-3 py-2 text-[11px]"
                        >
                          <div>
                            <div className="font-mono font-semibold text-[#0073b7]">{noKk}</div>
                            <div className="text-[#475569]">
                              {kk ? kk.kepalaKeluarga : '-'}
                              {kk?.dusun ? ` · ${kk.dusun}` : ''}
                            </div>
                          </div>
                          <span className="rounded-[2px] bg-[#e6f4ea] px-2 py-0.5 font-semibold text-[#137333]">
                            {count} anggota
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="flex justify-end pt-2">
                <button
                  type="button"
                  onClick={() => setDetailItemId(null)}
                  className="rounded-[3px] bg-[#3c8dbc] px-4 py-1.5 font-semibold text-white hover:bg-[#367fa9]"
                >
                  Tutup
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {confirmDeleteIds && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-sm border border-[#d2d6de] bg-white shadow-xl">
            <div className="border-b border-[#e5e7eb] bg-[#dd4b39] px-4 py-3 text-[14px] font-bold text-white">
              Konfirmasi Hapus
            </div>
            <div className="p-4 text-[13px] text-[#333]">
              Hapus <strong>{confirmDeleteIds.length}</strong> data rumah tangga yang dipilih?
              Tindakan ini tidak dapat dibatalkan.
            </div>
            <div className="flex justify-end gap-2 border-t border-[#e5e7eb] px-4 py-3 text-[12px]">
              <button
                type="button"
                onClick={() => setConfirmDeleteIds(null)}
                className="rounded-[3px] border border-[#d2d6de] bg-white px-3 py-1.5 font-semibold text-[#333] hover:bg-[#f4f4f4]"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={executeDelete}
                className="rounded-[3px] bg-[#dd4b39] px-4 py-1.5 font-semibold text-white hover:bg-[#c23321]"
              >
                Ya, Hapus
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
