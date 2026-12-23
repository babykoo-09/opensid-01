import {
  type DragEvent,
  type FormEvent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  ArrowUpDown,
  ChevronDown,
  ChevronRight,
  Download,
  ExternalLink,
  FileSpreadsheet,
  GripVertical,
  Home,
  List,
  Pencil,
  Plus,
  Printer,
  RefreshCw,
  Search,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { useDesaAktif, usePortal } from '../context/PortalContext';
import { ModuleSummaryCards } from './ModuleSummaryCards';
import { formatNumberID } from '../utils/formatters';
import {
  downloadExcelTemplate,
  printReportTemplate,
} from '../utils/exportTemplate';
import { useLivePopulationData } from '../utils/livePopulationData';
import {
  type WilayahDusun,
  type WilayahRT,
  type WilayahRW,
  getDusunStats,
  getRtStats,
  getRwStats,
  isKeluargaAktifRecord,
  matchesWilayahCode as matchesCode,
  normalizeWilayahLabel as normalizeLabel,
  syncWilayahFromPenduduk,
  useWilayahRepository,
} from '../utils/wilayahRepository';
import {
  propagateWilayahRename,
  withLocalPreviewNote,
} from '../utils/populationRepository';

export type { WilayahDusun, WilayahRT, WilayahRW };

type SortKey = 'manual' | 'nama' | 'ketua' | 'rw' | 'rt' | 'kk' | 'total' | 'l' | 'p';
type SortDir = 'asc' | 'desc';
type PopulationMetric = 'kk' | 'total' | 'l' | 'p';

function reorderArray<T>(list: T[], fromIndex: number, toIndex: number): T[] {
  if (fromIndex === toIndex || fromIndex < 0 || toIndex < 0) return list;
  const next = [...list];
  const [moved] = next.splice(fromIndex, 1);
  next.splice(toIndex, 0, moved);
  return next;
}

interface DeleteTargetState {
  level: 'dusun' | 'rw' | 'rt';
  id: string;
  label: string;
  rwCount: number;
  rtCount: number;
  kkCount: number;
  pendudukCount: number;
  linkedLiveResidents: number;
  linkedLiveKeluarga: number;
}

interface PopulationModalState {
  title: string;
  metric: PopulationMetric;
  dusunNama: string | null;
  rwNama: string | null;
  rtNama: string | null;
  recordedCount: number;
}

interface FormErrors {
  nama?: string;
  nik?: string;
  kk?: string;
  l?: string;
  p?: string;
}

export function WilayahAdministratifPanel() {
  const { state } = usePortal();
  const { desaAktif } = useDesaAktif();
  const livePop = useLivePopulationData();
  const { dusunList, pendudukList, keluargaList, summary: wilayahSummary, syncReport, setDusunList } = useWilayahRepository();
  const [perPage, setPerPage] = useState(10);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [sortKey, setSortKey] = useState<SortKey>('manual');
  const [sortDir, setSortDir] = useState<SortDir>('asc');

  const [exportOpen, setExportOpen] = useState(false);
  const exportRef = useRef<HTMLDivElement | null>(null);
  const namaInputRef = useRef<HTMLInputElement | null>(null);
  const nikInputRef = useRef<HTMLInputElement | null>(null);

  // Drill-down navigation state
  const [selectedDusunId, setSelectedDusunId] = useState<string | null>(null);
  const [selectedRwId, setSelectedRwId] = useState<string | null>(null);

  // Drag-and-drop state
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dragOverId, setDragOverId] = useState<string | null>(null);

  // Add / Edit modal state
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [namaInput, setNamaInput] = useState('');
  const [ketuaInput, setKetuaInput] = useState('');
  const [nikInput, setNikInput] = useState('');
  const [leaderSearch, setLeaderSearch] = useState('');
  const [linkedResidentNik, setLinkedResidentNik] = useState('');
  const [kkInput, setKkInput] = useState('0');
  const [lInput, setLInput] = useState('0');
  const [pInput, setPInput] = useState('0');
  const [formErrors, setFormErrors] = useState<FormErrors>({});

  // Delete confirmation & protection guard
  const [deleteTarget, setDeleteTarget] = useState<DeleteTargetState | null>(null);

  // Resident / family drill-down modal
  const [populationModal, setPopulationModal] = useState<PopulationModalState | null>(
    null
  );
  const [modalSearch, setModalSearch] = useState('');

  const [notice, setNotice] = useState('');
  const [warningNotice, setWarningNotice] = useState('');
  const noticeTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (exportRef.current && !exportRef.current.contains(e.target as Node)) {
        setExportOpen(false);
      }
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setExportOpen(false);
        setFormOpen(false);
        setDeleteTarget(null);
        setPopulationModal(null);
      }
    };
    document.addEventListener('mousedown', onOutside);
    window.addEventListener('keydown', onEsc);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      window.removeEventListener('keydown', onEsc);
    };
  }, []);

  useEffect(() => {
    return () => {
      if (noticeTimerRef.current) window.clearTimeout(noticeTimerRef.current);
    };
  }, []);

  const showNotice = useCallback((msg: string) => {
    setWarningNotice('');
    setNotice(withLocalPreviewNote(msg));
    if (noticeTimerRef.current) window.clearTimeout(noticeTimerRef.current);
    noticeTimerRef.current = window.setTimeout(() => setNotice(''), 4500);
  }, []);

  const showWarning = useCallback((msg: string) => {
    setNotice('');
    setWarningNotice(msg);
    if (noticeTimerRef.current) window.clearTimeout(noticeTimerRef.current);
    noticeTimerRef.current = window.setTimeout(() => setWarningNotice(''), 4500);
  }, []);

  const handleSyncFromPenduduk = useCallback(() => {
    const res = syncWilayahFromPenduduk();
    const parts: string[] = [];
    if (res.addedDusuns > 0) parts.push(`${res.addedDusuns} dusun`);
    if (res.addedRws > 0) parts.push(`${res.addedRws} RW`);
    if (res.addedRts > 0) parts.push(`${res.addedRts} RT`);
    if (parts.length > 0) {
      showNotice(
        `Sinkronisasi selesai: menambahkan ${parts.join(', ')} dari Data Penduduk tanpa menghapus data lama.`
      );
    } else if (res.updatedLeaders > 0) {
      showNotice(`Data penanggung jawab wilayah berhasil dilengkapi (${res.updatedLeaders} entri).`);
    } else {
      showNotice('Seluruh wilayah pada Data Penduduk sudah terdaftar dan sinkron.');
    }
  }, [showNotice]);

  const selectedDusun = useMemo(
    () => dusunList.find((d) => d.id === selectedDusunId) ?? null,
    [dusunList, selectedDusunId]
  );

  const selectedRw = useMemo(
    () => selectedDusun?.rws.find((r) => r.id === selectedRwId) ?? null,
    [selectedDusun, selectedRwId]
  );

  const currentLevel: 'dusun' | 'rw' | 'rt' = selectedRw
    ? 'rt'
    : selectedDusun
      ? 'rw'
      : 'dusun';

  const resetTableControls = () => {
    setPage(1);
    setSearch('');
    setSortKey('manual');
    setSortDir('asc');
    setDraggingId(null);
    setDragOverId(null);
  };

  const navigateToDusunList = () => {
    setSelectedDusunId(null);
    setSelectedRwId(null);
    resetTableControls();
  };

  const navigateToRwList = (dusunId: string) => {
    setSelectedDusunId(dusunId);
    setSelectedRwId(null);
    resetTableControls();
  };

  const navigateToRtList = (dusunId: string, rwId: string) => {
    setSelectedDusunId(dusunId);
    setSelectedRwId(rwId);
    resetTableControls();
  };

  const handleSort = (key: SortKey) => {
    if (sortKey === key) {
      if (sortDir === 'asc') {
        setSortDir('desc');
      } else {
        setSortKey('manual');
        setSortDir('asc');
      }
    } else {
      setSortKey(key);
      setSortDir('asc');
    }
    setPage(1);
  };

  const q = search.trim().toLowerCase();
  const canManualReorder = !q && sortKey === 'manual';

  // Filtered & sorted lists per level
  const processedDusun = useMemo(() => {
    const base = !q
      ? dusunList
      : dusunList.filter(
          (d) =>
            d.nama.toLowerCase().includes(q) ||
            d.kepalaDusun.toLowerCase().includes(q) ||
            d.nik.toLowerCase().includes(q)
        );
    if (sortKey === 'manual') return base;
    const mul = sortDir === 'asc' ? 1 : -1;
    return [...base].sort((a, b) => {
      const sa = getDusunStats(a, pendudukList, keluargaList);
      const sb = getDusunStats(b, pendudukList, keluargaList);
      switch (sortKey) {
        case 'nama':
          return a.nama.localeCompare(b.nama, 'id') * mul;
        case 'ketua':
          return a.kepalaDusun.localeCompare(b.kepalaDusun, 'id') * mul;
        case 'rw':
          return (sa.rwCount - sb.rwCount) * mul;
        case 'rt':
          return (sa.rtCount - sb.rtCount) * mul;
        case 'kk':
          return (sa.kk - sb.kk) * mul;
        case 'total':
          return (sa.total - sb.total) * mul;
        case 'l':
          return (sa.l - sb.l) * mul;
        case 'p':
          return (sa.p - sb.p) * mul;
        default:
          return 0;
      }
    });
  }, [dusunList, pendudukList, keluargaList, q, sortKey, sortDir]);

  const processedRws = useMemo(() => {
    if (!selectedDusun) return [];
    const base = !q
      ? selectedDusun.rws
      : selectedDusun.rws.filter(
          (r) =>
            r.nama.toLowerCase().includes(q) ||
            r.ketua.toLowerCase().includes(q) ||
            r.nik.toLowerCase().includes(q)
        );
    if (sortKey === 'manual') return base;
    const mul = sortDir === 'asc' ? 1 : -1;
    return [...base].sort((a, b) => {
      const sa = getRwStats(a, selectedDusun.nama, pendudukList, keluargaList);
      const sb = getRwStats(b, selectedDusun.nama, pendudukList, keluargaList);
      switch (sortKey) {
        case 'nama':
          return a.nama.localeCompare(b.nama, 'id', { numeric: true }) * mul;
        case 'ketua':
          return a.ketua.localeCompare(b.ketua, 'id') * mul;
        case 'rt':
          return (sa.rtCount - sb.rtCount) * mul;
        case 'kk':
          return (sa.kk - sb.kk) * mul;
        case 'total':
          return (sa.total - sb.total) * mul;
        case 'l':
          return (sa.l - sb.l) * mul;
        case 'p':
          return (sa.p - sb.p) * mul;
        default:
          return 0;
      }
    });
  }, [selectedDusun, pendudukList, q, sortKey, sortDir]);

  const processedRts = useMemo(() => {
    if (!selectedRw) return [];
    const base = !q
      ? selectedRw.rts
      : selectedRw.rts.filter(
          (rt) =>
            rt.nama.toLowerCase().includes(q) ||
            rt.ketua.toLowerCase().includes(q) ||
            rt.nik.toLowerCase().includes(q)
        );
    if (sortKey === 'manual') return base;
    const mul = sortDir === 'asc' ? 1 : -1;
    return [...base].sort((a, b) => {
      const sa = getRtStats(a, selectedDusun?.nama, selectedRw.nama, pendudukList, keluargaList);
      const sb = getRtStats(b, selectedDusun?.nama, selectedRw.nama, pendudukList, keluargaList);
      switch (sortKey) {
        case 'nama':
          return a.nama.localeCompare(b.nama, 'id', { numeric: true }) * mul;
        case 'ketua':
          return a.ketua.localeCompare(b.ketua, 'id') * mul;
        case 'kk':
          return (sa.kk - sb.kk) * mul;
        case 'total':
          return (sa.total - sb.total) * mul;
        case 'l':
          return (sa.l - sb.l) * mul;
        case 'p':
          return (sa.p - sb.p) * mul;
        default:
          return 0;
      }
    });
  }, [selectedDusun, selectedRw, pendudukList, q, sortKey, sortDir]);

  const activeCount =
    currentLevel === 'dusun'
      ? processedDusun.length
      : currentLevel === 'rw'
        ? processedRws.length
        : processedRts.length;

  const totalPages = Math.max(1, Math.ceil(activeCount / perPage));
  const safePage = Math.min(page, totalPages);
  const startIdx = (safePage - 1) * perPage;

  const pagedDusun = processedDusun.slice(startIdx, startIdx + perPage);
  const pagedRws = processedRws.slice(startIdx, startIdx + perPage);
  const pagedRts = processedRts.slice(startIdx, startIdx + perPage);

  // Totals for active table view (filtered, always aggregated from penduduk & active keluarga)
  const dusunTotals = useMemo(() => {
    return processedDusun.reduce(
      (acc, d) => {
        const s = getDusunStats(d, pendudukList, keluargaList);
        return {
          rw: acc.rw + s.rwCount,
          rt: acc.rt + s.rtCount,
          kk: acc.kk + s.kk,
          total: acc.total + s.total,
          l: acc.l + s.l,
          p: acc.p + s.p,
        };
      },
      { rw: 0, rt: 0, kk: 0, total: 0, l: 0, p: 0 }
    );
  }, [processedDusun, pendudukList, keluargaList]);

  const rwTotals = useMemo(() => {
    return processedRws.reduce(
      (acc, rw) => {
        const s = getRwStats(rw, selectedDusun?.nama, pendudukList, keluargaList);
        return {
          rt: acc.rt + s.rtCount,
          kk: acc.kk + s.kk,
          total: acc.total + s.total,
          l: acc.l + s.l,
          p: acc.p + s.p,
        };
      },
      { rt: 0, kk: 0, total: 0, l: 0, p: 0 }
    );
  }, [processedRws, selectedDusun, pendudukList, keluargaList]);

  const rtTotals = useMemo(() => {
    return processedRts.reduce(
      (acc, rt) => {
        const s = getRtStats(rt, selectedDusun?.nama, selectedRw?.nama, pendudukList, keluargaList);
        return {
          kk: acc.kk + s.kk,
          total: acc.total + s.total,
          l: acc.l + s.l,
          p: acc.p + s.p,
        };
      },
      { kk: 0, total: 0, l: 0, p: 0 }
    );
  }, [processedRts, selectedDusun, selectedRw, pendudukList, keluargaList]);

  // Global summary cards (shared directly from canonical wilayahRepository)
  const globalTotals = {
    dusun: wilayahSummary.totalDusun,
    rw: wilayahSummary.totalRw,
    rt: wilayahSummary.totalRt,
    kk: wilayahSummary.totalKk,
    jiwa: wilayahSummary.totalPenduduk,
    l: wilayahSummary.totalL,
    p: wilayahSummary.totalP,
  };

  // Helper to match live individual residents & families by wilayah
  const countLiveMatches = useCallback(
    (dusunNama: string, rwNama?: string, rtNama?: string) => {
      const targetDusun = normalizeLabel(dusunNama);
      const matchedResidents = pendudukList.filter((r) => {
        if (normalizeLabel(r.dusun) !== targetDusun) return false;
        if (rwNama && !matchesCode(r.rw, rwNama)) return false;
        if (rtNama && !matchesCode(r.rt, rtNama)) return false;
        return true;
      });
      const matchedKeluarga = livePop.keluarga.filter((k) => {
        if (normalizeLabel(k.dusun) !== targetDusun) return false;
        if (rwNama && !matchesCode(k.rw, rwNama)) return false;
        if (rtNama && !matchesCode(k.rt, rtNama)) return false;
        return true;
      });
      const matchedRtm = livePop.rumahTangga.filter((rtm) => {
        if (normalizeLabel(rtm.dusun) !== targetDusun) return false;
        if (rwNama && !matchesCode(rtm.rw, rwNama)) return false;
        if (rtNama && !matchesCode(rtm.rt, rtNama)) return false;
        return true;
      });
      return {
        residents: matchedResidents.length,
        keluarga: matchedKeluarga.length + matchedRtm.length,
      };
    },
    [pendudukList, livePop.keluarga, livePop.rumahTangga]
  );

  // Open Add / Edit Modal
  const openAdd = () => {
    setEditingId(null);
    setNamaInput('');
    setKetuaInput('');
    setNikInput('');
    setLeaderSearch('');
    setLinkedResidentNik('');
    setKkInput('0');
    setLInput('0');
    setPInput('0');
    setFormErrors({});
    setFormOpen(true);
    window.setTimeout(() => namaInputRef.current?.focus(), 40);
  };

  const openEditDusun = (d: WilayahDusun) => {
    setEditingId(d.id);
    setNamaInput(d.nama);
    setKetuaInput(d.kepalaDusun);
    setNikInput(d.nik);
    setLeaderSearch('');
    setLinkedResidentNik(
      d.nik && pendudukList.some((p) => p.nik === d.nik) ? d.nik : ''
    );
    setFormErrors({});
    setFormOpen(true);
    window.setTimeout(() => namaInputRef.current?.focus(), 40);
  };

  const openEditRw = (rw: WilayahRW) => {
    setEditingId(rw.id);
    setNamaInput(rw.nama);
    setKetuaInput(rw.ketua);
    setNikInput(rw.nik);
    setLeaderSearch('');
    setLinkedResidentNik(
      rw.nik && pendudukList.some((p) => p.nik === rw.nik) ? rw.nik : ''
    );
    setFormErrors({});
    setFormOpen(true);
    window.setTimeout(() => namaInputRef.current?.focus(), 40);
  };

  const openEditRt = (rt: WilayahRT) => {
    setEditingId(rt.id);
    setNamaInput(rt.nama);
    setKetuaInput(rt.ketua);
    setNikInput(rt.nik);
    setLeaderSearch('');
    setLinkedResidentNik(
      rt.nik && pendudukList.some((p) => p.nik === rt.nik) ? rt.nik : ''
    );
    const liveRtStats = getRtStats(rt, selectedDusun?.nama, selectedRw?.nama, pendudukList, keluargaList);
    setKkInput(String(liveRtStats.kk));
    setLInput(String(liveRtStats.l));
    setPInput(String(liveRtStats.p));
    setFormErrors({});
    setFormOpen(true);
    window.setTimeout(() => namaInputRef.current?.focus(), 40);
  };

  // Filtered residents for Kepala Dusun / Ketua RW / Ketua RT dropdown
  const leaderCandidates = useMemo(() => {
    const keyword = leaderSearch.trim().toLowerCase();
    const filtered = pendudukList.filter((r) => {
      if (!keyword) return true;
      return (
        r.nama.toLowerCase().includes(keyword) ||
        r.nik.toLowerCase().includes(keyword) ||
        (r.dusun ?? '').toLowerCase().includes(keyword)
      );
    });
    const targetDusunName =
      currentLevel === 'dusun'
        ? editingId
          ? dusunList.find((d) => d.id === editingId)?.nama ?? namaInput
          : namaInput
        : selectedDusun?.nama ?? '';
    const normTarget = normalizeLabel(targetDusunName);
    return [...filtered]
      .sort((a, b) => {
        const aInLoc = normTarget && normalizeLabel(a.dusun) === normTarget ? 0 : 1;
        const bInLoc = normTarget && normalizeLabel(b.dusun) === normTarget ? 0 : 1;
        if (aInLoc !== bInLoc) return aInLoc - bInLoc;
        return a.nama.localeCompare(b.nama, 'id');
      })
      .slice(0, 150);
  }, [pendudukList, leaderSearch, currentLevel, editingId, dusunList, namaInput, selectedDusun]);

  const validateForm = (): FormErrors => {
    const errors: FormErrors = {};
    const cleanName = namaInput.trim();
    const normName = cleanName.toLowerCase();

    if (!cleanName) {
      errors.nama =
        currentLevel === 'dusun'
          ? 'Nama Dusun wajib diisi.'
          : currentLevel === 'rw'
            ? 'Nama / Nomor RW wajib diisi.'
            : 'Nama / Nomor RT wajib diisi.';
    } else if (currentLevel === 'dusun') {
      const duplicate = dusunList.some(
        (d) => d.id !== editingId && d.nama.trim().toLowerCase() === normName
      );
      if (duplicate) {
        errors.nama = `Nama dusun "${cleanName}" sudah terdaftar. Gunakan nama lain.`;
      }
    } else if (currentLevel === 'rw' && selectedDusun) {
      const duplicate = selectedDusun.rws.some(
        (r) =>
          r.id !== editingId &&
          (r.nama.trim().toLowerCase() === normName ||
            matchesCode(r.nama, cleanName))
      );
      if (duplicate) {
        errors.nama = `RW "${cleanName}" sudah ada di ${selectedDusun.nama}.`;
      }
    } else if (currentLevel === 'rt' && selectedRw) {
      const duplicate = selectedRw.rts.some(
        (rt) =>
          rt.id !== editingId &&
          (rt.nama.trim().toLowerCase() === normName ||
            matchesCode(rt.nama, cleanName))
      );
      if (duplicate) {
        errors.nama = `RT "${cleanName}" sudah ada di RW ${selectedRw.nama}.`;
      }
    }

    const cleanNik = nikInput.trim();
    if (cleanNik) {
      if (!/^\d{16}$/.test(cleanNik)) {
        errors.nik = 'NIK harus terdiri dari tepat 16 digit angka.';
      }
    }

    if (currentLevel === 'rt') {
      const kkNum = Number(kkInput);
      const lNum = Number(lInput);
      const pNum = Number(pInput);
      if (!Number.isInteger(kkNum) || kkNum < 0) {
        errors.kk = 'Harus bilangan bulat ≥ 0.';
      }
      if (!Number.isInteger(lNum) || lNum < 0) {
        errors.l = 'Harus bilangan bulat ≥ 0.';
      }
      if (!Number.isInteger(pNum) || pNum < 0) {
        errors.p = 'Harus bilangan bulat ≥ 0.';
      }
    }

    return errors;
  };

  const handleSave = (e: FormEvent) => {
    e.preventDefault();
    const errors = validateForm();
    if (Object.keys(errors).length > 0) {
      setFormErrors(errors);
      if (errors.nama) {
        namaInputRef.current?.focus();
      } else if (errors.nik) {
        nikInputRef.current?.focus();
      }
      return;
    }

    const cleanName = namaInput.trim();
    const cleanKetua = ketuaInput.trim();
    const cleanNik = nikInput.trim();

    if (currentLevel === 'dusun') {
      if (editingId) {
        const prevDusun = dusunList.find((d) => d.id === editingId);
        setDusunList((prev) =>
          prev.map((d) =>
            d.id === editingId
              ? {
                  ...d,
                  ...(desaAktif.kode_desa ? { kode_desa: desaAktif.kode_desa } : {}),
                  nama: cleanName,
                  kepalaDusun: cleanKetua,
                  nik: cleanNik,
                }
              : d
          )
        );
        if (prevDusun && prevDusun.nama !== cleanName) {
          const moved = propagateWilayahRename({
            level: 'dusun',
            oldDusun: prevDusun.nama,
            newDusun: cleanName,
          });
          showNotice(
            moved > 0
              ? `Data dusun "${cleanName}" diperbarui & ${moved} relasi penduduk disinkronkan.`
              : `Data dusun "${cleanName}" berhasil diperbarui.`
          );
        } else {
          showNotice(`Data dusun "${cleanName}" berhasil diperbarui.`);
        }
      } else {
        setDusunList((prev) => [
          ...prev,
          {
            id: `dsn-${Date.now()}`,
            ...(desaAktif.kode_desa ? { kode_desa: desaAktif.kode_desa } : {}),
            nama: cleanName,
            kepalaDusun: cleanKetua,
            nik: cleanNik,
            rws: [],
          },
        ]);
        showNotice(`Dusun "${cleanName}" berhasil ditambahkan.`);
      }
    } else if (currentLevel === 'rw' && selectedDusun) {
      if (editingId) {
        const prevRw = selectedDusun.rws.find((r) => r.id === editingId);
        setDusunList((prev) =>
          prev.map((d) =>
            d.id === selectedDusun.id
              ? {
                  ...d,
                  rws: d.rws.map((r) =>
                    r.id === editingId
                      ? { ...r, nama: cleanName, ketua: cleanKetua, nik: cleanNik }
                      : r
                  ),
                }
              : d
          )
        );
        if (prevRw && prevRw.nama !== cleanName) {
          const moved = propagateWilayahRename({
            level: 'rw',
            oldDusun: selectedDusun.nama,
            oldRw: prevRw.nama,
            newRw: cleanName,
          });
          showNotice(
            moved > 0
              ? `Data RW "${cleanName}" diperbarui & ${moved} relasi penduduk disinkronkan.`
              : `Data RW "${cleanName}" berhasil diperbarui.`
          );
        } else {
          showNotice(`Data RW "${cleanName}" berhasil diperbarui.`);
        }
      } else {
        setDusunList((prev) =>
          prev.map((d) =>
            d.id === selectedDusun.id
              ? {
                  ...d,
                  rws: [
                    ...d.rws,
                    {
                      id: `rw-${Date.now()}`,
                      nama: cleanName,
                      ketua: cleanKetua,
                      nik: cleanNik,
                      rts: [],
                    },
                  ],
                }
              : d
          )
        );
        showNotice(`RW "${cleanName}" berhasil ditambahkan ke ${selectedDusun.nama}.`);
      }
    } else if (currentLevel === 'rt' && selectedDusun && selectedRw) {
      const kkVal = Math.max(0, Math.floor(Number(kkInput) || 0));
      const lVal = Math.max(0, Math.floor(Number(lInput) || 0));
      const pVal = Math.max(0, Math.floor(Number(pInput) || 0));

      if (editingId) {
        const prevRt = selectedRw.rts.find((item) => item.id === editingId);
        setDusunList((prev) =>
          prev.map((d) =>
            d.id === selectedDusun.id
              ? {
                  ...d,
                  rws: d.rws.map((r) =>
                    r.id === selectedRw.id
                      ? {
                          ...r,
                          rts: r.rts.map((rt) =>
                            rt.id === editingId
                              ? {
                                  ...rt,
                                  nama: cleanName,
                                  ketua: cleanKetua,
                                  nik: cleanNik,
                                  kk: kkVal,
                                  lakiLaki: lVal,
                                  perempuan: pVal,
                                }
                              : rt
                          ),
                        }
                      : r
                  ),
                }
              : d
          )
        );
        if (prevRt && prevRt.nama !== cleanName) {
          const moved = propagateWilayahRename({
            level: 'rt',
            oldDusun: selectedDusun.nama,
            oldRw: selectedRw.nama,
            oldRt: prevRt.nama,
            newRt: cleanName,
          });
          showNotice(
            moved > 0
              ? `Data RT "${cleanName}" diperbarui & ${moved} relasi penduduk disinkronkan.`
              : `Data RT "${cleanName}" berhasil diperbarui.`
          );
        } else {
          showNotice(`Data RT "${cleanName}" berhasil diperbarui.`);
        }
      } else {
        setDusunList((prev) =>
          prev.map((d) =>
            d.id === selectedDusun.id
              ? {
                  ...d,
                  rws: d.rws.map((r) =>
                    r.id === selectedRw.id
                      ? {
                          ...r,
                          rts: [
                            ...r.rts,
                            {
                              id: `rt-${Date.now()}`,
                              nama: cleanName,
                              ketua: cleanKetua,
                              nik: cleanNik,
                              kk: kkVal,
                              lakiLaki: lVal,
                              perempuan: pVal,
                            },
                          ],
                        }
                      : r
                  ),
                }
              : d
          )
        );
        showNotice(`RT "${cleanName}" berhasil ditambahkan ke RW ${selectedRw.nama}.`);
      }
    }

    setFormOpen(false);
    setFormErrors({});
  };

  // Delete request with strict dependency check
  const requestDeleteDusun = (d: WilayahDusun) => {
    const s = getDusunStats(d, pendudukList, keluargaList);
    const live = countLiveMatches(d.nama);
    setDeleteTarget({
      level: 'dusun',
      id: d.id,
      label: d.nama,
      rwCount: s.rwCount,
      rtCount: s.rtCount,
      kkCount: s.kk,
      pendudukCount: s.total,
      linkedLiveResidents: live.residents,
      linkedLiveKeluarga: live.keluarga,
    });
  };

  const requestDeleteRw = (rw: WilayahRW) => {
    const s = getRwStats(rw, selectedDusun?.nama, pendudukList, keluargaList);
    const live = selectedDusun
      ? countLiveMatches(selectedDusun.nama, rw.nama)
      : { residents: 0, keluarga: 0 };
    setDeleteTarget({
      level: 'rw',
      id: rw.id,
      label: `RW ${rw.nama}`,
      rwCount: 0,
      rtCount: s.rtCount,
      kkCount: s.kk,
      pendudukCount: s.total,
      linkedLiveResidents: live.residents,
      linkedLiveKeluarga: live.keluarga,
    });
  };

  const requestDeleteRt = (rt: WilayahRT) => {
    const s = getRtStats(rt, selectedDusun?.nama, selectedRw?.nama, pendudukList, keluargaList);
    const live =
      selectedDusun && selectedRw
        ? countLiveMatches(selectedDusun.nama, selectedRw.nama, rt.nama)
        : { residents: 0, keluarga: 0 };
    setDeleteTarget({
      level: 'rt',
      id: rt.id,
      label: `RT ${rt.nama}`,
      rwCount: 0,
      rtCount: 0,
      kkCount: s.kk,
      pendudukCount: s.total,
      linkedLiveResidents: live.residents,
      linkedLiveKeluarga: live.keluarga,
    });
  };

  const isDeleteBlocked = (t: DeleteTargetState | null): boolean => {
    if (!t) return false;
    return (
      t.rwCount > 0 ||
      t.rtCount > 0 ||
      t.kkCount > 0 ||
      t.pendudukCount > 0 ||
      t.linkedLiveResidents > 0 ||
      t.linkedLiveKeluarga > 0
    );
  };

  const handleConfirmDelete = () => {
    if (!deleteTarget || isDeleteBlocked(deleteTarget)) return;

    if (deleteTarget.level === 'dusun') {
      setDusunList((prev) => prev.filter((d) => d.id !== deleteTarget.id));
      showNotice(`Dusun "${deleteTarget.label}" berhasil dihapus.`);
    } else if (deleteTarget.level === 'rw' && selectedDusun) {
      setDusunList((prev) =>
        prev.map((d) =>
          d.id === selectedDusun.id
            ? { ...d, rws: d.rws.filter((r) => r.id !== deleteTarget.id) }
            : d
        )
      );
      showNotice(`${deleteTarget.label} berhasil dihapus.`);
    } else if (deleteTarget.level === 'rt' && selectedDusun && selectedRw) {
      setDusunList((prev) =>
        prev.map((d) =>
          d.id === selectedDusun.id
            ? {
                ...d,
                rws: d.rws.map((r) =>
                  r.id === selectedRw.id
                    ? { ...r, rts: r.rts.filter((rt) => rt.id !== deleteTarget.id) }
                    : r
                ),
              }
            : d
        )
      );
      showNotice(`${deleteTarget.label} berhasil dihapus.`);
    }
    setDeleteTarget(null);
  };

  // Drag & Drop + Step Reorder helpers across all 3 levels
  const applyReorder = (fromIdx: number, toIdx: number) => {
    if (!canManualReorder || fromIdx === toIdx) return;
    if (currentLevel === 'dusun') {
      setDusunList((prev) => reorderArray(prev, fromIdx, toIdx));
      showNotice('Urutan dusun berhasil diperbarui.');
    } else if (currentLevel === 'rw' && selectedDusun) {
      setDusunList((prev) =>
        prev.map((d) =>
          d.id === selectedDusun.id
            ? { ...d, rws: reorderArray(d.rws, fromIdx, toIdx) }
            : d
        )
      );
      showNotice('Urutan RW berhasil diperbarui.');
    } else if (currentLevel === 'rt' && selectedDusun && selectedRw) {
      setDusunList((prev) =>
        prev.map((d) =>
          d.id === selectedDusun.id
            ? {
                ...d,
                rws: d.rws.map((r) =>
                  r.id === selectedRw.id
                    ? { ...r, rts: reorderArray(r.rts, fromIdx, toIdx) }
                    : r
                ),
              }
            : d
        )
      );
      showNotice('Urutan RT berhasil diperbarui.');
    }
  };

  const handleRowDragStart = (e: DragEvent<HTMLTableRowElement>, id: string) => {
    if (!canManualReorder) {
      e.preventDefault();
      return;
    }
    setDraggingId(id);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', id);
  };

  const handleRowDragOver = (e: DragEvent<HTMLTableRowElement>, id: string) => {
    if (!canManualReorder || !draggingId || draggingId === id) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (dragOverId !== id) setDragOverId(id);
  };

  const handleRowDrop = (
    e: DragEvent<HTMLTableRowElement>,
    targetId: string,
    items: { id: string }[]
  ) => {
    e.preventDefault();
    const sourceId = draggingId || e.dataTransfer.getData('text/plain');
    setDraggingId(null);
    setDragOverId(null);
    if (!canManualReorder || !sourceId || sourceId === targetId) return;
    const fromIdx = items.findIndex((x) => x.id === sourceId);
    const toIdx = items.findIndex((x) => x.id === targetId);
    if (fromIdx >= 0 && toIdx >= 0) {
      applyReorder(fromIdx, toIdx);
    }
  };

  const handleRowDragEnd = () => {
    setDraggingId(null);
    setDragOverId(null);
  };

  // Resident / Family Drill-Down Modal
  const openPopulationModal = (params: PopulationModalState) => {
    setModalSearch('');
    setPopulationModal(params);
  };

  const modalRecords = useMemo(() => {
    if (!populationModal) return { families: [], residents: [] };
    const mq = modalSearch.trim().toLowerCase();
    const matchDusun = (val: string | undefined) =>
      !populationModal.dusunNama ||
      normalizeLabel(val) === normalizeLabel(populationModal.dusunNama);

    if (populationModal.metric === 'kk') {
      const matchedResidents = pendudukList.filter((r) => {
        if (!matchDusun(r.dusun)) return false;
        if (populationModal.rwNama && !matchesCode(r.rw, populationModal.rwNama)) {
          return false;
        }
        if (populationModal.rtNama && !matchesCode(r.rt, populationModal.rtNama)) {
          return false;
        }
        return Boolean((r.noKk ?? '').trim() && r.noKk.trim() !== '-');
      });

      const keluargaByKk = new Map(keluargaList.map((k) => [k.noKk.trim(), k]));
      const grouped = new Map<
        string,
        {
          id: string;
          noKk: string;
          kepalaKeluarga: string;
          nik: string;
          dusun: string;
          anggota: { length: number };
        }
      >();

      for (const r of matchedResidents) {
        const cleanKk = r.noKk.trim();
        const existing = grouped.get(cleanKk);
        if (existing) {
          existing.anggota = { length: existing.anggota.length + 1 };
          continue;
        }
        const kkRecord = keluargaByKk.get(cleanKk);
        grouped.set(cleanKk, {
          id: kkRecord?.id ?? `kk-pdk-${cleanKk}`,
          noKk: cleanKk,
          kepalaKeluarga: kkRecord?.kepalaKeluarga ?? r.nama,
          nik: kkRecord?.nik ?? r.nik,
          dusun: kkRecord?.dusun ?? r.dusun,
          anggota: { length: 1 },
        });
      }

      // Include active KK records created in Keluarga module matching this location
      for (const k of keluargaList) {
        if (!isKeluargaAktifRecord(k)) continue;
        if (!matchDusun(k.dusun)) continue;
        if (populationModal.rwNama && !matchesCode(k.rw, populationModal.rwNama)) continue;
        if (populationModal.rtNama && !matchesCode(k.rt, populationModal.rtNama)) continue;
        const cleanKk = (k.noKk ?? '').trim();
        if (!cleanKk || cleanKk === '-' || grouped.has(cleanKk)) continue;
        grouped.set(cleanKk, {
          id: k.id,
          noKk: cleanKk,
          kepalaKeluarga: k.kepalaKeluarga,
          nik: k.nik,
          dusun: k.dusun,
          anggota: { length: Math.max(1, k.anggota?.length ?? 1) },
        });
      }

      const families = Array.from(grouped.values()).filter((k) => {
        if (!mq) return true;
        return (
          k.noKk.toLowerCase().includes(mq) ||
          k.kepalaKeluarga.toLowerCase().includes(mq) ||
          k.nik.toLowerCase().includes(mq) ||
          k.dusun.toLowerCase().includes(mq)
        );
      });

      return { families, residents: [] };
    }

    const residents = pendudukList.filter((r) => {
      if (!matchDusun(r.dusun)) return false;
      if (populationModal.rwNama && !matchesCode(r.rw, populationModal.rwNama)) {
        return false;
      }
      if (populationModal.rtNama && !matchesCode(r.rt, populationModal.rtNama)) {
        return false;
      }
      if (populationModal.metric === 'l' && r.jk !== 'L') return false;
      if (populationModal.metric === 'p' && r.jk !== 'P') return false;
      if (!mq) return true;
      return (
        r.nama.toLowerCase().includes(mq) ||
        r.nik.toLowerCase().includes(mq) ||
        r.noKk.toLowerCase().includes(mq) ||
        r.dusun.toLowerCase().includes(mq)
      );
    });

    return { families: [], residents };
  }, [populationModal, modalSearch, livePop.keluarga, pendudukList]);

  // Export handlers (Excel, Print) matching active table & total row
  const handleDownloadExcel = () => {
    if (currentLevel === 'rt' && selectedDusun && selectedRw) {
      downloadExcelTemplate({
        filename: `wilayah-rt-${selectedDusun.nama}-${selectedRw.nama}`,
        sheetName: 'Wilayah RT',
        title: `Data Wilayah RT — RW ${selectedRw.nama} / ${selectedDusun.nama}`,
        subtitle: `Desa ${state.identity.namaDesa}`,
        identity: state.identity,
        headers: ['No', 'RT', 'Ketua RT', 'NIK', 'KK', 'L+P', 'L', 'P'],
        rows: processedRts.map((rt, i) => {
          const s = getRtStats(rt, selectedDusun.nama, selectedRw.nama, pendudukList, keluargaList);
          return [
            i + 1,
            rt.nama,
            rt.ketua || '-',
            rt.nik || '-',
            s.kk,
            s.total,
            s.l,
            s.p,
          ];
        }),
        summaryRow: [
          '',
          'TOTAL',
          '',
          '',
          rtTotals.kk,
          rtTotals.total,
          rtTotals.l,
          rtTotals.p,
        ],
      });
    } else if (currentLevel === 'rw' && selectedDusun) {
      downloadExcelTemplate({
        filename: `wilayah-rw-${selectedDusun.nama}`,
        sheetName: 'Wilayah RW',
        title: `Data Wilayah RW — ${selectedDusun.nama}`,
        subtitle: `Desa ${state.identity.namaDesa}`,
        identity: state.identity,
        headers: ['No', 'RW', 'Ketua RW', 'NIK', 'RT', 'KK', 'L+P', 'L', 'P'],
        rows: processedRws.map((rw, i) => {
          const s = getRwStats(rw, selectedDusun.nama, pendudukList, keluargaList);
          return [
            i + 1,
            rw.nama,
            rw.ketua || '-',
            rw.nik || '-',
            s.rtCount,
            s.kk,
            s.total,
            s.l,
            s.p,
          ];
        }),
        summaryRow: [
          '',
          'TOTAL',
          '',
          '',
          rwTotals.rt,
          rwTotals.kk,
          rwTotals.total,
          rwTotals.l,
          rwTotals.p,
        ],
      });
    } else {
      downloadExcelTemplate({
        filename: `wilayah-administratif-${state.identity.namaDesa}`,
        sheetName: 'Wilayah Dusun',
        title: 'Data Wilayah Administratif (Dusun)',
        subtitle: `Desa ${state.identity.namaDesa}`,
        identity: state.identity,
        headers: ['No', 'Dusun', 'Kepala Dusun', 'NIK', 'RW', 'RT', 'KK', 'L+P', 'L', 'P'],
        rows: processedDusun.map((d, i) => {
          const s = getDusunStats(d, pendudukList, keluargaList);
          return [
            i + 1,
            d.nama,
            d.kepalaDusun || '-',
            d.nik || '-',
            s.rwCount,
            s.rtCount,
            s.kk,
            s.total,
            s.l,
            s.p,
          ];
        }),
        summaryRow: [
          '',
          'TOTAL',
          '',
          '',
          dusunTotals.rw,
          dusunTotals.rt,
          dusunTotals.kk,
          dusunTotals.total,
          dusunTotals.l,
          dusunTotals.p,
        ],
      });
    }
    setExportOpen(false);
    showNotice('Rekapitulasi Wilayah Administratif (.xlsx) berhasil diunduh.');
  };

  const handlePrint = () => {
    setExportOpen(false);
    if (currentLevel === 'rt' && selectedDusun && selectedRw) {
      printReportTemplate({
        title: `Data Wilayah RT — RW ${selectedRw.nama}`,
        subtitle: `${selectedDusun.nama}`,
        identity: state.identity,
        officials: state.officials,
        summaryCards: [
          { label: 'Total RT', value: processedRts.length },
          { label: 'Total KK', value: rtTotals.kk },
          { label: 'Laki-laki', value: rtTotals.l },
          { label: 'Perempuan', value: rtTotals.p },
        ],
        columns: [
          { label: 'No', align: 'center', width: '6%', mono: true },
          { label: 'RT', width: '14%' },
          { label: 'Ketua RT', width: '24%' },
          { label: 'NIK', width: '20%', mono: true },
          { label: 'KK', align: 'center', width: '9%', mono: true },
          { label: 'L+P', align: 'center', width: '9%', mono: true },
          { label: 'L', align: 'center', width: '9%', mono: true },
          { label: 'P', align: 'center', width: '9%', mono: true },
        ],
        rows: processedRts.map((rt, i) => {
          const s = getRtStats(rt, selectedDusun.nama, selectedRw.nama, pendudukList, keluargaList);
          return [
            i + 1,
            rt.nama,
            rt.ketua || '-',
            rt.nik || '-',
            s.kk,
            s.total,
            s.l,
            s.p,
          ];
        }),
        footerRow: ['', 'TOTAL', '', '', rtTotals.kk, rtTotals.total, rtTotals.l, rtTotals.p],
      });
    } else if (currentLevel === 'rw' && selectedDusun) {
      printReportTemplate({
        title: `Data Wilayah RW — ${selectedDusun.nama}`,
        identity: state.identity,
        officials: state.officials,
        orientation: 'landscape',
        summaryCards: [
          { label: 'Total RW', value: processedRws.length },
          { label: 'Total RT', value: rwTotals.rt },
          { label: 'Total KK', value: rwTotals.kk },
          { label: 'Total Penduduk', value: `${rwTotals.total} jiwa` },
        ],
        columns: [
          { label: 'No', align: 'center', width: '6%', mono: true },
          { label: 'RW', width: '12%' },
          { label: 'Ketua RW', width: '22%' },
          { label: 'NIK', width: '19%', mono: true },
          { label: 'RT', align: 'center', width: '8%', mono: true },
          { label: 'KK', align: 'center', width: '8%', mono: true },
          { label: 'L+P', align: 'center', width: '9%', mono: true },
          { label: 'L', align: 'center', width: '8%', mono: true },
          { label: 'P', align: 'center', width: '8%', mono: true },
        ],
        rows: processedRws.map((rw, i) => {
          const s = getRwStats(rw, selectedDusun.nama, pendudukList, keluargaList);
          return [
            i + 1,
            rw.nama,
            rw.ketua || '-',
            rw.nik || '-',
            s.rtCount,
            s.kk,
            s.total,
            s.l,
            s.p,
          ];
        }),
        footerRow: [
          '',
          'TOTAL',
          '',
          '',
          rwTotals.rt,
          rwTotals.kk,
          rwTotals.total,
          rwTotals.l,
          rwTotals.p,
        ],
      });
    } else {
      printReportTemplate({
        title: 'Data Wilayah Administratif (Dusun)',
        identity: state.identity,
        officials: state.officials,
        orientation: 'landscape',
        summaryCards: [
          { label: 'Total Dusun', value: processedDusun.length },
          { label: 'Total RW / RT', value: `${dusunTotals.rw} / ${dusunTotals.rt}` },
          { label: 'Total KK', value: dusunTotals.kk },
          { label: 'Total Penduduk', value: `${dusunTotals.total} jiwa` },
        ],
        columns: [
          { label: 'No', align: 'center', width: '5%', mono: true },
          { label: 'Dusun', width: '18%' },
          { label: 'Kepala Dusun', width: '20%' },
          { label: 'NIK', width: '17%', mono: true },
          { label: 'RW', align: 'center', width: '7%', mono: true },
          { label: 'RT', align: 'center', width: '7%', mono: true },
          { label: 'KK', align: 'center', width: '7%', mono: true },
          { label: 'L+P', align: 'center', width: '7%', mono: true },
          { label: 'L', align: 'center', width: '6%', mono: true },
          { label: 'P', align: 'center', width: '6%', mono: true },
        ],
        rows: processedDusun.map((d, i) => {
          const s = getDusunStats(d, pendudukList, keluargaList);
          return [
            i + 1,
            d.nama,
            d.kepalaDusun || '-',
            d.nik || '-',
            s.rwCount,
            s.rtCount,
            s.kk,
            s.total,
            s.l,
            s.p,
          ];
        }),
        footerRow: [
          '',
          'TOTAL',
          '',
          '',
          dusunTotals.rw,
          dusunTotals.rt,
          dusunTotals.kk,
          dusunTotals.total,
          dusunTotals.l,
          dusunTotals.p,
        ],
      });
    }
  };

  const showingFrom = activeCount === 0 ? 0 : startIdx + 1;
  const showingTo = Math.min(startIdx + perPage, activeCount);

  const visiblePageNumbers = useMemo(() => {
    if (totalPages <= 7) {
      return Array.from({ length: totalPages }, (_, i) => i + 1);
    }
    const pages: (number | 'ellipsis')[] = [1];
    const start = Math.max(2, safePage - 1);
    const end = Math.min(totalPages - 1, safePage + 1);
    if (start > 2) pages.push('ellipsis');
    for (let i = start; i <= end; i++) pages.push(i);
    if (end < totalPages - 1) pages.push('ellipsis');
    pages.push(totalPages);
    return pages;
  }, [totalPages, safePage]);

  const sortHeaderButton = (label: string, key: SortKey, align: 'left' | 'center' = 'left') => (
    <button
      type="button"
      onClick={() => handleSort(key)}
      className={`inline-flex items-center gap-1 uppercase font-bold tracking-wide hover:text-[#0077B6] whitespace-nowrap ${
        align === 'center' ? 'justify-center w-full' : ''
      } ${sortKey === key ? 'text-[#0077B6]' : ''}`}
      title={
        sortKey === key
          ? sortDir === 'asc'
            ? `Urut menurun berdasarkan ${label}`
            : 'Kembali ke urutan manual'
          : `Urut naik berdasarkan ${label}`
      }
    >
      <span>{label}</span>
      <ArrowUpDown className="h-3 w-3 shrink-0 opacity-70" aria-hidden="true" />
    </button>
  );

  const renderStatButton = (
    value: number,
    onClick: () => void,
    title: string,
    isZeroMuted = true
  ) => (
    <button
      type="button"
      onClick={onClick}
      title={title}
      className={`font-mono text-[12px] tabular-nums hover:underline ${
        value > 0 || !isZeroMuted
          ? 'font-semibold text-[#0077B6]'
          : 'text-[#64748B] hover:text-[#0077B6]'
      }`}
    >
      {formatNumberID(value)}
    </button>
  );

  const deleteBlocked = isDeleteBlocked(deleteTarget);

  return (
    <div className="space-y-3">
      {/* 1. Ringkasan Statistik Otomatis */}
      <ModuleSummaryCards
        items={[
          {
            label: 'Total Dusun',
            value: globalTotals.dusun,
            subtitle:
              currentLevel === 'dusun'
                ? 'wilayah administrasi utama'
                : `aktif: ${selectedDusun?.nama ?? '-'}`,
            accent: 'green',
          },
          {
            label: 'Total RW',
            value: globalTotals.rw,
            subtitle: selectedDusun
              ? `${selectedDusun.rws.length} RW di ${selectedDusun.nama}`
              : 'di seluruh dusun',
            accent: 'blue',
            highlight: true,
          },
          {
            label: 'Total RT',
            value: globalTotals.rt,
            subtitle: selectedRw
              ? `${selectedRw.rts.length} RT di RW ${selectedRw.nama}`
              : 'di seluruh wilayah',
            accent: 'purple',
          },
          {
            label: 'Total Penduduk',
            value: globalTotals.jiwa,
            subtitle: `${formatNumberID(globalTotals.kk)} kepala keluarga`,
            accent: 'amber',
          },
        ]}
      />

      <section className="rounded-xl border border-[#E2E8F0] bg-white shadow-xs">
        {/* Breadcrumb Navigasi Bertingkat */}
        <nav
          aria-label="Breadcrumb wilayah administratif"
          className="flex flex-wrap items-center gap-1.5 border-b border-[#E2E8F0] bg-[#F8FAFC] px-4 py-2.5 text-[12px] text-[#475569] rounded-t-xl"
        >
          <Link
            to="/siteman"
            className="inline-flex items-center gap-1 font-medium text-[#475569] hover:text-[#0077B6] whitespace-nowrap"
          >
            <Home className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Beranda</span>
          </Link>
          <ChevronRight className="h-3.5 w-3.5 text-[#94A3B8]" aria-hidden="true" />
          {currentLevel === 'dusun' ? (
            <span className="font-semibold text-[#0F172A]">Wilayah Administratif</span>
          ) : (
            <button
              type="button"
              onClick={navigateToDusunList}
              className="font-medium text-[#0077B6] hover:underline whitespace-nowrap"
            >
              Wilayah Administratif
            </button>
          )}
          {selectedDusun && (
            <>
              <ChevronRight className="h-3.5 w-3.5 text-[#94A3B8]" aria-hidden="true" />
              {currentLevel === 'rw' ? (
                <span className="font-semibold text-[#0F172A]">
                  {selectedDusun.nama} (RW)
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => navigateToRwList(selectedDusun.id)}
                  className="font-medium text-[#0077B6] hover:underline whitespace-nowrap"
                >
                  {selectedDusun.nama}
                </button>
              )}
            </>
          )}
          {selectedRw && (
            <>
              <ChevronRight className="h-3.5 w-3.5 text-[#94A3B8]" aria-hidden="true" />
              <span className="font-semibold text-[#0F172A]">
                RW {selectedRw.nama} (RT)
              </span>
            </>
          )}
        </nav>

        {/* Feedback Banners */}
        {notice && (
          <div
            role="status"
            aria-live="polite"
            className="mx-4 mt-3 flex items-center justify-between gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-medium text-emerald-900"
          >
            <span>{notice}</span>
            <button
              type="button"
              onClick={() => setNotice('')}
              className="rounded p-0.5 text-emerald-700 hover:bg-emerald-100"
              aria-label="Tutup pemberitahuan"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {warningNotice && (
          <div
            role="alert"
            className="mx-4 mt-3 flex items-center justify-between gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2 text-xs font-medium text-amber-900"
          >
            <span>{warningNotice}</span>
            <button
              type="button"
              onClick={() => setWarningNotice('')}
              className="rounded p-0.5 text-amber-700 hover:bg-amber-100"
              aria-label="Tutup peringatan"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {/* Sync Status & Source Guidance Banner */}
        {(syncReport.needsSync ||
          syncReport.blankDusunResidents > 0 ||
          (currentLevel === 'dusun' && syncReport.rwWithoutRtCount > 0)) && (
          <div
            role="status"
            className="mx-4 mt-3 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-950"
          >
            <div className="flex items-start gap-2.5 min-w-0 flex-1">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />
              <div className="space-y-0.5">
                <p className="font-semibold text-amber-950">
                  {syncReport.needsSync
                    ? 'Data Wilayah Administratif belum sinkron dengan Data Penduduk'
                    : syncReport.blankDusunResidents > 0
                      ? 'Ada penduduk tanpa wilayah dusun yang ditetapkan'
                      : `${formatNumberID(syncReport.rwWithoutRtCount)} RW belum memiliki data RT`}
                </p>
                <p className="text-[11.5px] text-amber-900 leading-relaxed">
                  Kolom <strong>RT</strong> berasal dari hierarki <strong>Dusun &rarr; RW &rarr; RT</strong> (tombol biru daftar di kolom AKSI), sedangkan <strong>KK, L+P, L, P</strong> dihitung otomatis dari <strong>Kependudukan &rarr; Penduduk</strong>.
                  {syncReport.unmatchedDusunResidents > 0 && (
                    <>
                      {' '}Saat ini <strong>{formatNumberID(syncReport.unmatchedDusunResidents)} jiwa ({formatNumberID(syncReport.unmatchedDusunKk)} KK)</strong> berada di dusun yang belum terdaftar ({syncReport.missingDusuns.join(', ')}).
                    </>
                  )}
                  {syncReport.missingSubWilayahResidents > 0 && (
                    <>
                      {' '}Sebanyak <strong>{formatNumberID(syncReport.missingSubWilayahResidents)} jiwa</strong> merujuk RW/RT yang belum dibuat di dalam dusunnya.
                    </>
                  )}
                  {syncReport.blankDusunResidents > 0 && (
                    <>
                      {' '}Sebanyak <strong>{formatNumberID(syncReport.blankDusunResidents)} jiwa</strong> belum memiliki isian dusun pada modul Penduduk.
                    </>
                  )}
                  {!syncReport.needsSync && syncReport.rwWithoutRtCount > 0 && (
                    <>
                      {' '}Buka tombol biru daftar pada baris dusun/RW terkait lalu tambahkan RT agar angka Total RT terisi.
                    </>
                  )}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {syncReport.needsSync && (
                <button
                  type="button"
                  onClick={handleSyncFromPenduduk}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#059669] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#047857] whitespace-nowrap"
                >
                  <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Sinkronkan dari Data Penduduk</span>
                </button>
              )}
              <Link
                to="/siteman/modul/kependudukan/penduduk"
                className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-100 whitespace-nowrap"
              >
                <span>Buka Data Penduduk</span>
                <ExternalLink className="h-3 w-3" aria-hidden="true" />
              </Link>
            </div>
          </div>
        )}

        {/* Top Action Toolbar */}
        <div className="flex flex-wrap items-center gap-2 border-b border-[#E2E8F0] px-4 py-3">
          {currentLevel !== 'dusun' && (
            <button
              type="button"
              onClick={() => {
                if (currentLevel === 'rt' && selectedDusun) {
                  navigateToRwList(selectedDusun.id);
                } else {
                  navigateToDusunList();
                }
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#CBD5E1] bg-white px-3 py-1.5 text-xs font-semibold text-[#0F172A] hover:bg-[#F0F7FF] whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                {currentLevel === 'rt'
                  ? `Kembali ke RW (${selectedDusun?.nama})`
                  : 'Kembali ke Dusun'}
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={openAdd}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#059669] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#047857] whitespace-nowrap shrink-0"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              Tambah{' '}
              {currentLevel === 'dusun' ? 'Dusun' : currentLevel === 'rw' ? 'RW' : 'RT'}
            </span>
          </button>

          {/* Cetak / Unduh Dropdown */}
          <div className="relative" ref={exportRef}>
            <button
              type="button"
              onClick={() => setExportOpen((o) => !o)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0077B6] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#006399] whitespace-nowrap shrink-0"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Cetak/Unduh</span>
              <ChevronDown className="h-3 w-3 opacity-80" aria-hidden="true" />
            </button>
            {exportOpen && (
              <div className="absolute left-0 top-full z-20 mt-1.5 w-48 rounded-lg border border-[#E2E8F0] bg-white py-1 shadow-lg text-xs">
                <button
                  type="button"
                  onClick={handlePrint}
                  className="flex w-full items-center gap-2 px-3 py-2 text-left text-[#0F172A] hover:bg-[#F0F7FF]"
                >
                  <Printer className="h-3.5 w-3.5 text-[#0077B6]" aria-hidden="true" />
                  <span>Cetak Laporan</span>
                </button>
                <button
                  type="button"
                  onClick={handleDownloadExcel}
                  className="flex w-full items-center gap-2 px-3 py-2 text-left text-[#0F172A] hover:bg-[#F0F7FF]"
                >
                  <FileSpreadsheet
                    className="h-3.5 w-3.5 text-[#059669]"
                    aria-hidden="true"
                  />
                  <span>Unduh Excel (.xlsx)</span>
                </button>
              </div>
            )}
          </div>

          {sortKey !== 'manual' && (
            <button
              type="button"
              onClick={() => {
                setSortKey('manual');
                setSortDir('asc');
              }}
              className="ml-auto text-xs font-medium text-[#0077B6] hover:underline whitespace-nowrap shrink-0"
            >
              Kembalikan urutan manual
            </button>
          )}
        </div>

        {/* DataTables Controls Row */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 pt-3 pb-2.5 text-[12.5px] text-[#334155]">
          <div className="flex items-center gap-1.5">
            <span>Tampilkan</span>
            <select
              aria-label="Jumlah entri per halaman"
              value={perPage}
              onChange={(e) => {
                setPerPage(Number(e.target.value));
                setPage(1);
              }}
              className="rounded-md border border-[#CBD5E1] bg-white px-2 py-1 text-xs focus:border-[#0077B6] focus:outline-none"
            >
              <option value={10}>10</option>
              <option value={25}>25</option>
              <option value={50}>50</option>
              <option value={100}>100</option>
            </select>
            <span>entri</span>
          </div>

          <div className="flex items-center gap-1.5">
            <label htmlFor="wilayah-search" className="text-[12.5px]">
              Cari:
            </label>
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#94A3B8]"
                aria-hidden="true"
              />
              <input
                id="wilayah-search"
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder={
                  currentLevel === 'dusun'
                    ? 'Nama dusun, kadus, NIK...'
                    : currentLevel === 'rw'
                      ? 'Nomor RW, ketua, NIK...'
                      : 'Nomor RT, ketua, NIK...'
                }
                className="w-[200px] sm:w-[240px] rounded-md border border-[#CBD5E1] bg-white py-1 pl-8 pr-7 text-xs text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#0077B6] focus:outline-none"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => {
                    setSearch('');
                    setPage(1);
                  }}
                  aria-label="Hapus kata kunci pencarian"
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-[#94A3B8] hover:text-[#334155]"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Hierarchical Tables */}
        <div className="overflow-x-auto px-4">
          {currentLevel === 'dusun' && (
            <table className="w-full border-collapse border border-[#E2E8F0] text-[12.5px]">
              <thead>
                <tr className="bg-[#F8FAFC] text-[11px] font-bold uppercase text-[#475569]">
                  <th
                    className="w-[54px] border border-[#E2E8F0] px-1.5 py-2.5 text-center"
                    title={
                      canManualReorder
                        ? 'Seret baris atau gunakan panah untuk mengubah urutan'
                        : 'Kosongkan pencarian dan kembalikan urutan manual untuk menggeser'
                    }
                  >
                    #
                  </th>
                  <th className="w-10 border border-[#E2E8F0] px-2 py-2.5 text-center">
                    NO
                  </th>
                  <th className="w-[108px] border border-[#E2E8F0] px-2 py-2.5 text-center">
                    AKSI
                  </th>
                  <th className="min-w-[170px] border border-[#E2E8F0] px-2.5 py-2.5 text-left">
                    {sortHeaderButton('DUSUN', 'nama')}
                  </th>
                  <th className="min-w-[155px] border border-[#E2E8F0] px-2.5 py-2.5 text-left">
                    {sortHeaderButton('KEPALA DUSUN', 'ketua')}
                  </th>
                  <th className="min-w-[140px] border border-[#E2E8F0] px-2.5 py-2.5 text-left">
                    NIK
                  </th>
                  <th className="w-[68px] border border-[#E2E8F0] px-2.5 py-2.5 text-center">
                    {sortHeaderButton('RW', 'rw', 'center')}
                  </th>
                  <th className="w-[68px] border border-[#E2E8F0] px-2.5 py-2.5 text-center">
                    {sortHeaderButton('RT', 'rt', 'center')}
                  </th>
                  <th className="w-[68px] border border-[#E2E8F0] px-2.5 py-2.5 text-center">
                    {sortHeaderButton('KK', 'kk', 'center')}
                  </th>
                  <th className="w-[74px] border border-[#E2E8F0] px-2.5 py-2.5 text-center">
                    {sortHeaderButton('L+P', 'total', 'center')}
                  </th>
                  <th className="w-[64px] border border-[#E2E8F0] px-2.5 py-2.5 text-center">
                    {sortHeaderButton('L', 'l', 'center')}
                  </th>
                  <th className="w-[64px] border border-[#E2E8F0] px-2.5 py-2.5 text-center">
                    {sortHeaderButton('P', 'p', 'center')}
                  </th>
                </tr>
              </thead>
              <tbody>
                {pagedDusun.length === 0 ? (
                  <tr>
                    <td
                      colSpan={12}
                      className="border border-[#E2E8F0] px-3 py-8 text-center text-[#64748B]"
                    >
                      {q
                        ? `Tidak ada dusun yang cocok dengan pencarian "${search}".`
                        : 'Belum ada data dusun. Klik tombol "Tambah Dusun" untuk menambahkan.'}
                    </td>
                  </tr>
                ) : (
                  pagedDusun.map((d, idx) => {
                    const stats = getDusunStats(d, pendudukList, keluargaList);
                    const realIdx = dusunList.findIndex((item) => item.id === d.id);
                    const isDragTarget = dragOverId === d.id && draggingId !== d.id;
                    return (
                      <tr
                        key={d.id}
                        draggable={canManualReorder}
                        onDragStart={(e) => handleRowDragStart(e, d.id)}
                        onDragOver={(e) => handleRowDragOver(e, d.id)}
                        onDrop={(e) => handleRowDrop(e, d.id, dusunList)}
                        onDragEnd={handleRowDragEnd}
                        className={`bg-white transition-colors hover:bg-[#F0F7FF] ${
                          draggingId === d.id ? 'opacity-50' : ''
                        } ${isDragTarget ? 'border-t-2 border-t-[#0077B6]' : ''}`}
                      >
                        <td className="border border-[#E2E8F0] px-1 py-2 text-center">
                          <div className="inline-flex items-center gap-0.5">
                            <span
                              className={
                                canManualReorder
                                  ? 'cursor-grab text-[#64748B] hover:text-[#0077B6]'
                                  : 'cursor-not-allowed text-[#CBD5E1]'
                              }
                              title={
                                canManualReorder
                                  ? 'Seret untuk mengurutkan'
                                  : 'Urutan manual dinonaktifkan saat mencari/mengurutkan kolom'
                              }
                            >
                              <GripVertical className="h-3.5 w-3.5" aria-hidden="true" />
                            </span>
                            <div className="flex flex-col leading-none">
                              <button
                                type="button"
                                disabled={!canManualReorder || realIdx <= 0}
                                onClick={() => applyReorder(realIdx, realIdx - 1)}
                                aria-label={`Geser ${d.nama} ke atas`}
                                className="text-[#64748B] hover:text-[#0077B6] disabled:opacity-25"
                              >
                                <ArrowUp className="h-2.5 w-2.5" />
                              </button>
                              <button
                                type="button"
                                disabled={
                                  !canManualReorder || realIdx >= dusunList.length - 1
                                }
                                onClick={() => applyReorder(realIdx, realIdx + 1)}
                                aria-label={`Geser ${d.nama} ke bawah`}
                                className="text-[#64748B] hover:text-[#0077B6] disabled:opacity-25"
                              >
                                <ArrowDown className="h-2.5 w-2.5" />
                              </button>
                            </div>
                          </div>
                        </td>
                        <td className="border border-[#E2E8F0] px-2 py-2 text-center font-mono text-[12px] tabular-nums">
                          {startIdx + idx + 1}
                        </td>
                        <td className="border border-[#E2E8F0] px-2 py-2 text-center">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => navigateToRwList(d.id)}
                              title={`Kelola RW di ${d.nama}`}
                              aria-label={`Lihat daftar RW ${d.nama}`}
                              className="inline-flex h-[26px] w-[26px] items-center justify-center rounded bg-[#0077B6] text-white hover:bg-[#006399]"
                            >
                              <List className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={() => openEditDusun(d)}
                              title={`Ubah ${d.nama}`}
                              aria-label={`Ubah ${d.nama}`}
                              className="inline-flex h-[26px] w-[26px] items-center justify-center rounded bg-[#D97706] text-white hover:bg-[#B45309]"
                            >
                              <Pencil className="h-3 w-3" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={() => requestDeleteDusun(d)}
                              title={`Hapus ${d.nama}`}
                              aria-label={`Hapus ${d.nama}`}
                              className="inline-flex h-[26px] w-[26px] items-center justify-center rounded bg-[#DC2626] text-white hover:bg-[#B91C1C]"
                            >
                              <Trash2 className="h-3 w-3" aria-hidden="true" />
                            </button>
                          </div>
                        </td>
                        <td className="border border-[#E2E8F0] px-2.5 py-2 font-medium text-[#0F172A]">
                          {d.nama}
                        </td>
                        <td className="border border-[#E2E8F0] px-2.5 py-2 text-[#334155]">
                          {d.kepalaDusun || '-'}
                        </td>
                        <td className="border border-[#E2E8F0] px-2.5 py-2 font-mono text-[12px] tabular-nums text-[#334155]">
                          {d.nik || '-'}
                        </td>
                        <td className="border border-[#E2E8F0] px-2.5 py-2 text-center">
                          {renderStatButton(
                            stats.rwCount,
                            () => navigateToRwList(d.id),
                            `Lihat daftar RW di ${d.nama}`
                          )}
                        </td>
                        <td className="border border-[#E2E8F0] px-2.5 py-2 text-center">
                          {renderStatButton(
                            stats.rtCount,
                            () => {
                              if (d.rws.length === 1) {
                                navigateToRtList(d.id, d.rws[0].id);
                              } else {
                                navigateToRwList(d.id);
                                if (d.rws.length > 1) {
                                  showNotice(
                                    `Pilih salah satu RW di ${d.nama} untuk melihat daftar RT.`
                                  );
                                }
                              }
                            },
                            `Lihat daftar RT di ${d.nama}`
                          )}
                        </td>
                        <td className="border border-[#E2E8F0] px-2.5 py-2 text-center">
                          {renderStatButton(
                            stats.kk,
                            () =>
                              openPopulationModal({
                                title: `Daftar Kepala Keluarga — ${d.nama}`,
                                metric: 'kk',
                                dusunNama: d.nama,
                                rwNama: null,
                                rtNama: null,
                                recordedCount: stats.kk,
                              }),
                            `Lihat daftar KK di ${d.nama}`
                          )}
                        </td>
                        <td className="border border-[#E2E8F0] px-2.5 py-2 text-center">
                          {renderStatButton(
                            stats.total,
                            () =>
                              openPopulationModal({
                                title: `Daftar Penduduk (L+P) — ${d.nama}`,
                                metric: 'total',
                                dusunNama: d.nama,
                                rwNama: null,
                                rtNama: null,
                                recordedCount: stats.total,
                              }),
                            `Lihat daftar penduduk di ${d.nama}`
                          )}
                        </td>
                        <td className="border border-[#E2E8F0] px-2.5 py-2 text-center">
                          {renderStatButton(
                            stats.l,
                            () =>
                              openPopulationModal({
                                title: `Penduduk Laki-laki (L) — ${d.nama}`,
                                metric: 'l',
                                dusunNama: d.nama,
                                rwNama: null,
                                rtNama: null,
                                recordedCount: stats.l,
                              }),
                            `Lihat penduduk laki-laki di ${d.nama}`
                          )}
                        </td>
                        <td className="border border-[#E2E8F0] px-2.5 py-2 text-center">
                          {renderStatButton(
                            stats.p,
                            () =>
                              openPopulationModal({
                                title: `Penduduk Perempuan (P) — ${d.nama}`,
                                metric: 'p',
                                dusunNama: d.nama,
                                rwNama: null,
                                rtNama: null,
                                recordedCount: stats.p,
                              }),
                            `Lihat penduduk perempuan di ${d.nama}`
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}

                {/* Total Row */}
                <tr className="bg-[#F8FAFC] font-bold text-[#0F172A]">
                  <td
                    colSpan={6}
                    className="border border-[#E2E8F0] px-3 py-2 text-center text-xs"
                  >
                    Total
                  </td>
                  <td className="border border-[#E2E8F0] px-2.5 py-2 text-center font-mono text-[12px] tabular-nums">
                    {formatNumberID(dusunTotals.rw)}
                  </td>
                  <td className="border border-[#E2E8F0] px-2.5 py-2 text-center font-mono text-[12px] tabular-nums">
                    {formatNumberID(dusunTotals.rt)}
                  </td>
                  <td className="border border-[#E2E8F0] px-2.5 py-2 text-center">
                    {renderStatButton(
                      dusunTotals.kk,
                      () =>
                        openPopulationModal({
                          title: 'Seluruh Kepala Keluarga',
                          metric: 'kk',
                          dusunNama: null,
                          rwNama: null,
                          rtNama: null,
                          recordedCount: dusunTotals.kk,
                        }),
                      'Lihat seluruh kepala keluarga',
                      false
                    )}
                  </td>
                  <td className="border border-[#E2E8F0] px-2.5 py-2 text-center">
                    {renderStatButton(
                      dusunTotals.total,
                      () =>
                        openPopulationModal({
                          title: 'Seluruh Penduduk (L+P)',
                          metric: 'total',
                          dusunNama: null,
                          rwNama: null,
                          rtNama: null,
                          recordedCount: dusunTotals.total,
                        }),
                      'Lihat seluruh penduduk',
                      false
                    )}
                  </td>
                  <td className="border border-[#E2E8F0] px-2.5 py-2 text-center">
                    {renderStatButton(
                      dusunTotals.l,
                      () =>
                        openPopulationModal({
                          title: 'Seluruh Penduduk Laki-laki (L)',
                          metric: 'l',
                          dusunNama: null,
                          rwNama: null,
                          rtNama: null,
                          recordedCount: dusunTotals.l,
                        }),
                      'Lihat seluruh penduduk laki-laki',
                      false
                    )}
                  </td>
                  <td className="border border-[#E2E8F0] px-2.5 py-2 text-center">
                    {renderStatButton(
                      dusunTotals.p,
                      () =>
                        openPopulationModal({
                          title: 'Seluruh Penduduk Perempuan (P)',
                          metric: 'p',
                          dusunNama: null,
                          rwNama: null,
                          rtNama: null,
                          recordedCount: dusunTotals.p,
                        }),
                      'Lihat seluruh penduduk perempuan',
                      false
                    )}
                  </td>
                </tr>
                {!q && dusunTotals.total < globalTotals.jiwa && (
                  <tr className="bg-amber-50/70 text-[11.5px] text-amber-900">
                    <td colSpan={12} className="border border-[#E2E8F0] px-3 py-2 text-center">
                      Selisih{' '}
                      <strong className="font-mono tabular-nums">
                        {formatNumberID(globalTotals.jiwa - dusunTotals.total)} jiwa
                      </strong>{' '}
                      dari total kartu ringkasan belum masuk tabel karena dusunnya belum terdaftar di Wilayah Administratif.
                      {syncReport.needsSync && (
                        <>
                          {' '}
                          <button
                            type="button"
                            onClick={handleSyncFromPenduduk}
                            className="font-semibold text-[#0077B6] underline hover:text-[#005a8c]"
                          >
                            Sinkronkan sekarang
                          </button>
                        </>
                      )}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          )}

          {currentLevel === 'rw' && selectedDusun && (
            <table className="w-full border-collapse border border-[#E2E8F0] text-[12.5px]">
              <thead>
                <tr className="bg-[#F8FAFC] text-[11px] font-bold uppercase text-[#475569]">
                  <th className="w-[54px] border border-[#E2E8F0] px-1.5 py-2.5 text-center">
                    #
                  </th>
                  <th className="w-10 border border-[#E2E8F0] px-2 py-2.5 text-center">
                    NO
                  </th>
                  <th className="w-[108px] border border-[#E2E8F0] px-2 py-2.5 text-center">
                    AKSI
                  </th>
                  <th className="min-w-[120px] border border-[#E2E8F0] px-2.5 py-2.5 text-left">
                    {sortHeaderButton('RW', 'nama')}
                  </th>
                  <th className="min-w-[170px] border border-[#E2E8F0] px-2.5 py-2.5 text-left">
                    {sortHeaderButton('KETUA RW', 'ketua')}
                  </th>
                  <th className="min-w-[140px] border border-[#E2E8F0] px-2.5 py-2.5 text-left">
                    NIK
                  </th>
                  <th className="w-[68px] border border-[#E2E8F0] px-2.5 py-2.5 text-center">
                    {sortHeaderButton('RT', 'rt', 'center')}
                  </th>
                  <th className="w-[68px] border border-[#E2E8F0] px-2.5 py-2.5 text-center">
                    {sortHeaderButton('KK', 'kk', 'center')}
                  </th>
                  <th className="w-[74px] border border-[#E2E8F0] px-2.5 py-2.5 text-center">
                    {sortHeaderButton('L+P', 'total', 'center')}
                  </th>
                  <th className="w-[64px] border border-[#E2E8F0] px-2.5 py-2.5 text-center">
                    {sortHeaderButton('L', 'l', 'center')}
                  </th>
                  <th className="w-[64px] border border-[#E2E8F0] px-2.5 py-2.5 text-center">
                    {sortHeaderButton('P', 'p', 'center')}
                  </th>
                </tr>
              </thead>
              <tbody>
                {pagedRws.length === 0 ? (
                  <tr>
                    <td
                      colSpan={11}
                      className="border border-[#E2E8F0] px-3 py-8 text-center text-[#64748B]"
                    >
                      {q
                        ? `Tidak ada RW yang cocok dengan pencarian "${search}".`
                        : `Belum ada data RW pada ${selectedDusun.nama}. Klik tombol "Tambah RW" untuk menambahkan.`}
                    </td>
                  </tr>
                ) : (
                  pagedRws.map((rw, idx) => {
                    const stats = getRwStats(rw, selectedDusun.nama, pendudukList, keluargaList);
                    const realIdx = selectedDusun.rws.findIndex((r) => r.id === rw.id);
                    const isDragTarget = dragOverId === rw.id && draggingId !== rw.id;
                    return (
                      <tr
                        key={rw.id}
                        draggable={canManualReorder}
                        onDragStart={(e) => handleRowDragStart(e, rw.id)}
                        onDragOver={(e) => handleRowDragOver(e, rw.id)}
                        onDrop={(e) => handleRowDrop(e, rw.id, selectedDusun.rws)}
                        onDragEnd={handleRowDragEnd}
                        className={`bg-white transition-colors hover:bg-[#F0F7FF] ${
                          draggingId === rw.id ? 'opacity-50' : ''
                        } ${isDragTarget ? 'border-t-2 border-t-[#0077B6]' : ''}`}
                      >
                        <td className="border border-[#E2E8F0] px-1 py-2 text-center">
                          <div className="inline-flex items-center gap-0.5">
                            <span
                              className={
                                canManualReorder
                                  ? 'cursor-grab text-[#64748B] hover:text-[#0077B6]'
                                  : 'cursor-not-allowed text-[#CBD5E1]'
                              }
                            >
                              <GripVertical className="h-3.5 w-3.5" aria-hidden="true" />
                            </span>
                            <div className="flex flex-col leading-none">
                              <button
                                type="button"
                                disabled={!canManualReorder || realIdx <= 0}
                                onClick={() => applyReorder(realIdx, realIdx - 1)}
                                aria-label={`Geser RW ${rw.nama} ke atas`}
                                className="text-[#64748B] hover:text-[#0077B6] disabled:opacity-25"
                              >
                                <ArrowUp className="h-2.5 w-2.5" />
                              </button>
                              <button
                                type="button"
                                disabled={
                                  !canManualReorder ||
                                  realIdx >= selectedDusun.rws.length - 1
                                }
                                onClick={() => applyReorder(realIdx, realIdx + 1)}
                                aria-label={`Geser RW ${rw.nama} ke bawah`}
                                className="text-[#64748B] hover:text-[#0077B6] disabled:opacity-25"
                              >
                                <ArrowDown className="h-2.5 w-2.5" />
                              </button>
                            </div>
                          </div>
                        </td>
                        <td className="border border-[#E2E8F0] px-2 py-2 text-center font-mono text-[12px] tabular-nums">
                          {startIdx + idx + 1}
                        </td>
                        <td className="border border-[#E2E8F0] px-2 py-2 text-center">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => navigateToRtList(selectedDusun.id, rw.id)}
                              title={`Kelola RT di RW ${rw.nama}`}
                              aria-label={`Lihat daftar RT RW ${rw.nama}`}
                              className="inline-flex h-[26px] w-[26px] items-center justify-center rounded bg-[#0077B6] text-white hover:bg-[#006399]"
                            >
                              <List className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={() => openEditRw(rw)}
                              title={`Ubah RW ${rw.nama}`}
                              aria-label={`Ubah RW ${rw.nama}`}
                              className="inline-flex h-[26px] w-[26px] items-center justify-center rounded bg-[#D97706] text-white hover:bg-[#B45309]"
                            >
                              <Pencil className="h-3 w-3" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={() => requestDeleteRw(rw)}
                              title={`Hapus RW ${rw.nama}`}
                              aria-label={`Hapus RW ${rw.nama}`}
                              className="inline-flex h-[26px] w-[26px] items-center justify-center rounded bg-[#DC2626] text-white hover:bg-[#B91C1C]"
                            >
                              <Trash2 className="h-3 w-3" aria-hidden="true" />
                            </button>
                          </div>
                        </td>
                        <td className="border border-[#E2E8F0] px-2.5 py-2 font-mono font-medium text-[#0F172A]">
                          {rw.nama}
                        </td>
                        <td className="border border-[#E2E8F0] px-2.5 py-2 text-[#334155]">
                          {rw.ketua || '-'}
                        </td>
                        <td className="border border-[#E2E8F0] px-2.5 py-2 font-mono text-[12px] tabular-nums text-[#334155]">
                          {rw.nik || '-'}
                        </td>
                        <td className="border border-[#E2E8F0] px-2.5 py-2 text-center">
                          {renderStatButton(
                            stats.rtCount,
                            () => navigateToRtList(selectedDusun.id, rw.id),
                            `Lihat daftar RT di RW ${rw.nama}`
                          )}
                        </td>
                        <td className="border border-[#E2E8F0] px-2.5 py-2 text-center">
                          {renderStatButton(
                            stats.kk,
                            () =>
                              openPopulationModal({
                                title: `Daftar Kepala Keluarga — ${selectedDusun.nama} / RW ${rw.nama}`,
                                metric: 'kk',
                                dusunNama: selectedDusun.nama,
                                rwNama: rw.nama,
                                rtNama: null,
                                recordedCount: stats.kk,
                              }),
                            `Lihat KK di RW ${rw.nama}`
                          )}
                        </td>
                        <td className="border border-[#E2E8F0] px-2.5 py-2 text-center">
                          {renderStatButton(
                            stats.total,
                            () =>
                              openPopulationModal({
                                title: `Daftar Penduduk (L+P) — ${selectedDusun.nama} / RW ${rw.nama}`,
                                metric: 'total',
                                dusunNama: selectedDusun.nama,
                                rwNama: rw.nama,
                                rtNama: null,
                                recordedCount: stats.total,
                              }),
                            `Lihat penduduk di RW ${rw.nama}`
                          )}
                        </td>
                        <td className="border border-[#E2E8F0] px-2.5 py-2 text-center">
                          {renderStatButton(
                            stats.l,
                            () =>
                              openPopulationModal({
                                title: `Penduduk Laki-laki (L) — ${selectedDusun.nama} / RW ${rw.nama}`,
                                metric: 'l',
                                dusunNama: selectedDusun.nama,
                                rwNama: rw.nama,
                                rtNama: null,
                                recordedCount: stats.l,
                              }),
                            `Lihat penduduk laki-laki di RW ${rw.nama}`
                          )}
                        </td>
                        <td className="border border-[#E2E8F0] px-2.5 py-2 text-center">
                          {renderStatButton(
                            stats.p,
                            () =>
                              openPopulationModal({
                                title: `Penduduk Perempuan (P) — ${selectedDusun.nama} / RW ${rw.nama}`,
                                metric: 'p',
                                dusunNama: selectedDusun.nama,
                                rwNama: rw.nama,
                                rtNama: null,
                                recordedCount: stats.p,
                              }),
                            `Lihat penduduk perempuan di RW ${rw.nama}`
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}

                <tr className="bg-[#F8FAFC] font-bold text-[#0F172A]">
                  <td
                    colSpan={6}
                    className="border border-[#E2E8F0] px-3 py-2 text-center text-xs"
                  >
                    Total ({selectedDusun.nama})
                  </td>
                  <td className="border border-[#E2E8F0] px-2.5 py-2 text-center font-mono text-[12px] tabular-nums">
                    {formatNumberID(rwTotals.rt)}
                  </td>
                  <td className="border border-[#E2E8F0] px-2.5 py-2 text-center font-mono text-[12px] tabular-nums">
                    {formatNumberID(rwTotals.kk)}
                  </td>
                  <td className="border border-[#E2E8F0] px-2.5 py-2 text-center font-mono text-[12px] tabular-nums">
                    {formatNumberID(rwTotals.total)}
                  </td>
                  <td className="border border-[#E2E8F0] px-2.5 py-2 text-center font-mono text-[12px] tabular-nums">
                    {formatNumberID(rwTotals.l)}
                  </td>
                  <td className="border border-[#E2E8F0] px-2.5 py-2 text-center font-mono text-[12px] tabular-nums">
                    {formatNumberID(rwTotals.p)}
                  </td>
                </tr>
              </tbody>
            </table>
          )}

          {currentLevel === 'rt' && selectedDusun && selectedRw && (
            <table className="w-full border-collapse border border-[#E2E8F0] text-[12.5px]">
              <thead>
                <tr className="bg-[#F8FAFC] text-[11px] font-bold uppercase text-[#475569]">
                  <th className="w-[54px] border border-[#E2E8F0] px-1.5 py-2.5 text-center">
                    #
                  </th>
                  <th className="w-10 border border-[#E2E8F0] px-2 py-2.5 text-center">
                    NO
                  </th>
                  <th className="w-[82px] border border-[#E2E8F0] px-2 py-2.5 text-center">
                    AKSI
                  </th>
                  <th className="min-w-[110px] border border-[#E2E8F0] px-2.5 py-2.5 text-left">
                    {sortHeaderButton('RT', 'nama')}
                  </th>
                  <th className="min-w-[175px] border border-[#E2E8F0] px-2.5 py-2.5 text-left">
                    {sortHeaderButton('KETUA RT', 'ketua')}
                  </th>
                  <th className="min-w-[140px] border border-[#E2E8F0] px-2.5 py-2.5 text-left">
                    NIK
                  </th>
                  <th className="w-[68px] border border-[#E2E8F0] px-2.5 py-2.5 text-center">
                    {sortHeaderButton('KK', 'kk', 'center')}
                  </th>
                  <th className="w-[74px] border border-[#E2E8F0] px-2.5 py-2.5 text-center">
                    {sortHeaderButton('L+P', 'total', 'center')}
                  </th>
                  <th className="w-[64px] border border-[#E2E8F0] px-2.5 py-2.5 text-center">
                    {sortHeaderButton('L', 'l', 'center')}
                  </th>
                  <th className="w-[64px] border border-[#E2E8F0] px-2.5 py-2.5 text-center">
                    {sortHeaderButton('P', 'p', 'center')}
                  </th>
                </tr>
              </thead>
              <tbody>
                {pagedRts.length === 0 ? (
                  <tr>
                    <td
                      colSpan={10}
                      className="border border-[#E2E8F0] px-3 py-8 text-center text-[#64748B]"
                    >
                      {q
                        ? `Tidak ada RT yang cocok dengan pencarian "${search}".`
                        : `Belum ada data RT pada RW ${selectedRw.nama}. Klik tombol "Tambah RT" untuk menambahkan atau "Sinkronkan dari Data Penduduk" bila sudah ada warga di RW ini.`}
                    </td>
                  </tr>
                ) : (
                  pagedRts.map((rt, idx) => {
                    const realIdx = selectedRw.rts.findIndex((x) => x.id === rt.id);
                    const rtStats = getRtStats(rt, selectedDusun.nama, selectedRw.nama, pendudukList, keluargaList);
                    const totalJiwa = rtStats.total;
                    const isDragTarget = dragOverId === rt.id && draggingId !== rt.id;
                    return (
                      <tr
                        key={rt.id}
                        draggable={canManualReorder}
                        onDragStart={(e) => handleRowDragStart(e, rt.id)}
                        onDragOver={(e) => handleRowDragOver(e, rt.id)}
                        onDrop={(e) => handleRowDrop(e, rt.id, selectedRw.rts)}
                        onDragEnd={handleRowDragEnd}
                        className={`bg-white transition-colors hover:bg-[#F0F7FF] ${
                          draggingId === rt.id ? 'opacity-50' : ''
                        } ${isDragTarget ? 'border-t-2 border-t-[#0077B6]' : ''}`}
                      >
                        <td className="border border-[#E2E8F0] px-1 py-2 text-center">
                          <div className="inline-flex items-center gap-0.5">
                            <span
                              className={
                                canManualReorder
                                  ? 'cursor-grab text-[#64748B] hover:text-[#0077B6]'
                                  : 'cursor-not-allowed text-[#CBD5E1]'
                              }
                            >
                              <GripVertical className="h-3.5 w-3.5" aria-hidden="true" />
                            </span>
                            <div className="flex flex-col leading-none">
                              <button
                                type="button"
                                disabled={!canManualReorder || realIdx <= 0}
                                onClick={() => applyReorder(realIdx, realIdx - 1)}
                                aria-label={`Geser RT ${rt.nama} ke atas`}
                                className="text-[#64748B] hover:text-[#0077B6] disabled:opacity-25"
                              >
                                <ArrowUp className="h-2.5 w-2.5" />
                              </button>
                              <button
                                type="button"
                                disabled={
                                  !canManualReorder || realIdx >= selectedRw.rts.length - 1
                                }
                                onClick={() => applyReorder(realIdx, realIdx + 1)}
                                aria-label={`Geser RT ${rt.nama} ke bawah`}
                                className="text-[#64748B] hover:text-[#0077B6] disabled:opacity-25"
                              >
                                <ArrowDown className="h-2.5 w-2.5" />
                              </button>
                            </div>
                          </div>
                        </td>
                        <td className="border border-[#E2E8F0] px-2 py-2 text-center font-mono text-[12px] tabular-nums">
                          {startIdx + idx + 1}
                        </td>
                        <td className="border border-[#E2E8F0] px-2 py-2 text-center">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => openEditRt(rt)}
                              title={`Ubah RT ${rt.nama}`}
                              aria-label={`Ubah RT ${rt.nama}`}
                              className="inline-flex h-[26px] w-[26px] items-center justify-center rounded bg-[#D97706] text-white hover:bg-[#B45309]"
                            >
                              <Pencil className="h-3 w-3" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={() => requestDeleteRt(rt)}
                              title={`Hapus RT ${rt.nama}`}
                              aria-label={`Hapus RT ${rt.nama}`}
                              className="inline-flex h-[26px] w-[26px] items-center justify-center rounded bg-[#DC2626] text-white hover:bg-[#B91C1C]"
                            >
                              <Trash2 className="h-3 w-3" aria-hidden="true" />
                            </button>
                          </div>
                        </td>
                        <td className="border border-[#E2E8F0] px-2.5 py-2 font-mono font-medium text-[#0F172A]">
                          {rt.nama}
                        </td>
                        <td className="border border-[#E2E8F0] px-2.5 py-2 text-[#334155]">
                          {rt.ketua || '-'}
                        </td>
                        <td className="border border-[#E2E8F0] px-2.5 py-2 font-mono text-[12px] tabular-nums text-[#334155]">
                          {rt.nik || '-'}
                        </td>
                        <td className="border border-[#E2E8F0] px-2.5 py-2 text-center">
                          {renderStatButton(
                            rtStats.kk,
                            () =>
                              openPopulationModal({
                                title: `Daftar Kepala Keluarga — ${selectedDusun.nama} / RW ${selectedRw.nama} / RT ${rt.nama}`,
                                metric: 'kk',
                                dusunNama: selectedDusun.nama,
                                rwNama: selectedRw.nama,
                                rtNama: rt.nama,
                                recordedCount: rtStats.kk,
                              }),
                            `Lihat KK di RT ${rt.nama}`
                          )}
                        </td>
                        <td className="border border-[#E2E8F0] px-2.5 py-2 text-center">
                          {renderStatButton(
                            totalJiwa,
                            () =>
                              openPopulationModal({
                                title: `Daftar Penduduk (L+P) — ${selectedDusun.nama} / RW ${selectedRw.nama} / RT ${rt.nama}`,
                                metric: 'total',
                                dusunNama: selectedDusun.nama,
                                rwNama: selectedRw.nama,
                                rtNama: rt.nama,
                                recordedCount: totalJiwa,
                              }),
                            `Lihat penduduk di RT ${rt.nama}`
                          )}
                        </td>
                        <td className="border border-[#E2E8F0] px-2.5 py-2 text-center">
                          {renderStatButton(
                            rtStats.l,
                            () =>
                              openPopulationModal({
                                title: `Penduduk Laki-laki (L) — ${selectedDusun.nama} / RW ${selectedRw.nama} / RT ${rt.nama}`,
                                metric: 'l',
                                dusunNama: selectedDusun.nama,
                                rwNama: selectedRw.nama,
                                rtNama: rt.nama,
                                recordedCount: rtStats.l,
                              }),
                            `Lihat penduduk laki-laki di RT ${rt.nama}`
                          )}
                        </td>
                        <td className="border border-[#E2E8F0] px-2.5 py-2 text-center">
                          {renderStatButton(
                            rtStats.p,
                            () =>
                              openPopulationModal({
                                title: `Penduduk Perempuan (P) — ${selectedDusun.nama} / RW ${selectedRw.nama} / RT ${rt.nama}`,
                                metric: 'p',
                                dusunNama: selectedDusun.nama,
                                rwNama: selectedRw.nama,
                                rtNama: rt.nama,
                                recordedCount: rtStats.p,
                              }),
                            `Lihat penduduk perempuan di RT ${rt.nama}`
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}

                <tr className="bg-[#F8FAFC] font-bold text-[#0F172A]">
                  <td
                    colSpan={6}
                    className="border border-[#E2E8F0] px-3 py-2 text-center text-xs"
                  >
                    Total (RW {selectedRw.nama})
                  </td>
                  <td className="border border-[#E2E8F0] px-2.5 py-2 text-center font-mono text-[12px] tabular-nums">
                    {formatNumberID(rtTotals.kk)}
                  </td>
                  <td className="border border-[#E2E8F0] px-2.5 py-2 text-center font-mono text-[12px] tabular-nums">
                    {formatNumberID(rtTotals.total)}
                  </td>
                  <td className="border border-[#E2E8F0] px-2.5 py-2 text-center font-mono text-[12px] tabular-nums">
                    {formatNumberID(rtTotals.l)}
                  </td>
                  <td className="border border-[#E2E8F0] px-2.5 py-2 text-center font-mono text-[12px] tabular-nums">
                    {formatNumberID(rtTotals.p)}
                  </td>
                </tr>
              </tbody>
            </table>
          )}
        </div>

        {/* Pagination Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-xs text-[#475569]">
          <span className="tabular-nums">
            Menampilkan {showingFrom} sampai {showingTo} dari {activeCount} entri
          </span>

          <div className="inline-flex items-center overflow-hidden rounded-md border border-[#CBD5E1]">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="border-r border-[#CBD5E1] bg-white px-2.5 py-1.5 text-[#334155] hover:bg-[#F0F7FF] disabled:cursor-not-allowed disabled:opacity-50"
            >
              Sebelumnya
            </button>
            {visiblePageNumbers.map((item, i) =>
              item === 'ellipsis' ? (
                <span
                  key={`e-${i}`}
                  className="border-r border-[#CBD5E1] bg-white px-2 py-1.5 text-[#94A3B8]"
                >
                  …
                </span>
              ) : (
                <button
                  key={item}
                  type="button"
                  onClick={() => setPage(item)}
                  className={`border-r border-[#CBD5E1] px-2.5 py-1.5 font-medium tabular-nums ${
                    item === safePage
                      ? 'bg-[#0077B6] text-white'
                      : 'bg-white text-[#0077B6] hover:bg-[#F0F7FF]'
                  }`}
                >
                  {item}
                </button>
              )
            )}
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="bg-white px-2.5 py-1.5 text-[#334155] hover:bg-[#F0F7FF] disabled:cursor-not-allowed disabled:opacity-50"
            >
              Selanjutnya
            </button>
          </div>
        </div>
      </section>

      {/* Modal: Tambah / Ubah Dusun, RW, atau RT */}
      {formOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="wilayah-form-title"
          onClick={() => setFormOpen(false)}
        >
          <div
            className="w-full max-w-md overflow-hidden rounded-xl border border-[#E2E8F0] bg-white shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between bg-[#0077B6] px-4 py-3 text-white">
              <h3 id="wilayah-form-title" className="text-sm font-bold">
                {editingId ? 'Ubah' : 'Tambah'}{' '}
                {currentLevel === 'dusun'
                  ? 'Dusun'
                  : currentLevel === 'rw'
                    ? `RW (${selectedDusun?.nama ?? ''})`
                    : `RT (RW ${selectedRw?.nama ?? ''})`}
              </h3>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="rounded p-1 hover:bg-white/20"
                aria-label="Tutup formulir"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleSave} noValidate className="space-y-3.5 p-4">
              <div>
                <label
                  htmlFor="wilayah-nama-input"
                  className="mb-1 block text-xs font-semibold text-[#0F172A]"
                >
                  {currentLevel === 'dusun'
                    ? 'Nama Dusun'
                    : currentLevel === 'rw'
                      ? 'Nomor / Nama RW'
                      : 'Nomor / Nama RT'}{' '}
                  <span className="text-red-600">*</span>
                </label>
                <input
                  ref={namaInputRef}
                  id="wilayah-nama-input"
                  type="text"
                  value={namaInput}
                  onChange={(e) => {
                    setNamaInput(e.target.value);
                    if (formErrors.nama) {
                      setFormErrors((prev) => ({ ...prev, nama: undefined }));
                    }
                  }}
                  aria-invalid={Boolean(formErrors.nama)}
                  placeholder={
                    currentLevel === 'dusun' ? 'Contoh: Dusun Krajan' : 'Contoh: 001'
                  }
                  className={`w-full rounded-lg border px-3 py-2 text-xs text-[#0F172A] focus:outline-none ${
                    formErrors.nama
                      ? 'border-red-500 focus:ring-2 focus:ring-red-100'
                      : 'border-[#CBD5E1] focus:border-[#0077B6] focus:ring-2 focus:ring-[#E0F2FE]'
                  }`}
                />
                {formErrors.nama && (
                  <p role="alert" className="mt-1 text-[11px] font-medium text-red-600">
                    {formErrors.nama}
                  </p>
                )}
              </div>

              {/* Relasi Penanggung Jawab dari Data Penduduk (auto-fill NIK) */}
              <div className="space-y-2 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="wilayah-leader-select"
                    className="block text-[11.5px] font-semibold text-[#0F172A]"
                  >
                    Pilih{' '}
                    {currentLevel === 'dusun'
                      ? 'Kepala Dusun'
                      : currentLevel === 'rw'
                        ? 'Ketua RW'
                        : 'Ketua RT'}{' '}
                    dari Data Penduduk
                  </label>
                  {linkedResidentNik && (
                    <button
                      type="button"
                      onClick={() => {
                        setLinkedResidentNik('');
                        setKetuaInput('');
                        setNikInput('');
                        setLeaderSearch('');
                      }}
                      className="text-[11px] font-semibold text-[#0077B6] hover:underline"
                    >
                      Kosongkan
                    </button>
                  )}
                </div>
                {pendudukList.length === 0 ? (
                  <p className="text-[11px] text-[#64748B]">
                    Belum ada data penduduk. Tambahkan atau sinkronkan data di menu Kependudukan &rarr; Penduduk agar dapat dipilih otomatis.
                  </p>
                ) : (
                  <>
                    <input
                      type="text"
                      value={leaderSearch}
                      onChange={(e) => setLeaderSearch(e.target.value)}
                      placeholder="Cari nama atau NIK penduduk..."
                      aria-label="Cari nama atau NIK penduduk"
                      className="w-full rounded-md border border-[#CBD5E1] bg-white px-2.5 py-1.5 text-xs text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#0077B6] focus:outline-none"
                    />
                    <select
                      id="wilayah-leader-select"
                      value={linkedResidentNik}
                      onChange={(e) => {
                        const selectedNik = e.target.value;
                        setLinkedResidentNik(selectedNik);
                        if (!selectedNik) return;
                        const found = pendudukList.find((p) => p.nik === selectedNik);
                        if (found) {
                          setKetuaInput(found.nama);
                          setNikInput(found.nik);
                          if (formErrors.nik) {
                            setFormErrors((prev) => ({ ...prev, nik: undefined }));
                          }
                        }
                      }}
                      className="w-full rounded-md border border-[#CBD5E1] bg-white px-2.5 py-1.5 text-xs text-[#0F172A] focus:border-[#0077B6] focus:outline-none"
                    >
                      <option value="">
                        -- Pilih dari {leaderCandidates.length} penduduk --
                      </option>
                      {leaderCandidates.map((p) => (
                        <option key={p.id} value={p.nik}>
                          {p.nama} — {p.nik}
                          {p.dusun ? ` (${p.dusun})` : ''}
                        </option>
                      ))}
                    </select>
                  </>
                )}
              </div>

              <div>
                <label
                  htmlFor="wilayah-ketua-input"
                  className="mb-1 block text-xs font-semibold text-[#0F172A]"
                >
                  {currentLevel === 'dusun'
                    ? 'Nama Kepala Dusun'
                    : currentLevel === 'rw'
                      ? 'Nama Ketua RW'
                      : 'Nama Ketua RT'}
                </label>
                <input
                  id="wilayah-ketua-input"
                  type="text"
                  value={ketuaInput}
                  onChange={(e) => {
                    setKetuaInput(e.target.value);
                    if (linkedResidentNik) setLinkedResidentNik('');
                  }}
                  placeholder="Otomatis terisi dari pilihan penduduk atau ketik manual"
                  className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-xs text-[#0F172A] focus:border-[#0077B6] focus:outline-none focus:ring-2 focus:ring-[#E0F2FE]"
                />
              </div>

              <div>
                <label
                  htmlFor="wilayah-nik-input"
                  className="mb-1 block text-xs font-semibold text-[#0F172A]"
                >
                  {currentLevel === 'dusun'
                    ? 'NIK Kepala Dusun'
                    : currentLevel === 'rw'
                      ? 'NIK Ketua RW'
                      : 'NIK Ketua RT'}
                </label>
                <input
                  ref={nikInputRef}
                  id="wilayah-nik-input"
                  type="text"
                  inputMode="numeric"
                  maxLength={16}
                  value={nikInput}
                  onChange={(e) => {
                    const digitsOnly = e.target.value.replace(/\D/g, '');
                    setNikInput(digitsOnly);
                    if (linkedResidentNik && digitsOnly !== linkedResidentNik) {
                      setLinkedResidentNik('');
                    }
                    if (formErrors.nik) {
                      setFormErrors((prev) => ({ ...prev, nik: undefined }));
                    }
                  }}
                  aria-invalid={Boolean(formErrors.nik)}
                  placeholder="Otomatis terisi saat memilih penduduk (16 digit)"
                  className={`w-full rounded-lg border px-3 py-2 font-mono text-xs tabular-nums text-[#0F172A] focus:outline-none ${
                    formErrors.nik
                      ? 'border-red-500 focus:ring-2 focus:ring-red-100'
                      : linkedResidentNik
                        ? 'border-emerald-300 bg-emerald-50/40 focus:border-[#0077B6] focus:ring-2 focus:ring-[#E0F2FE]'
                        : 'border-[#CBD5E1] focus:border-[#0077B6] focus:ring-2 focus:ring-[#E0F2FE]'
                  }`}
                />
                {linkedResidentNik && !formErrors.nik && (
                  <p className="mt-1 text-[11px] font-medium text-emerald-700">
                    NIK terisi otomatis dari Data Penduduk.
                  </p>
                )}
                {formErrors.nik && (
                  <p role="alert" className="mt-1 text-[11px] font-medium text-red-600">
                    {formErrors.nik}
                  </p>
                )}
              </div>

              {currentLevel === 'rt' && (
                <div className="space-y-2 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3">
                  <p className="text-[11px] font-semibold text-[#334155]">
                    Rekapitulasi Penduduk RT (dihitung otomatis dari modul Penduduk)
                  </p>
                  <div className="grid grid-cols-4 gap-2 text-center text-xs tabular-nums">
                    <div className="rounded border border-[#E2E8F0] bg-white px-2 py-1.5">
                      <span className="block text-[10px] font-semibold uppercase text-[#64748B]">KK</span>
                      <strong className="font-mono text-sm text-[#0F172A]">{Math.max(0, Number(kkInput) || 0)}</strong>
                    </div>
                    <div className="rounded border border-[#E2E8F0] bg-white px-2 py-1.5">
                      <span className="block text-[10px] font-semibold uppercase text-[#64748B]">L+P</span>
                      <strong className="font-mono text-sm text-[#0077B6]">
                        {Math.max(0, Number(lInput) || 0) + Math.max(0, Number(pInput) || 0)}
                      </strong>
                    </div>
                    <div className="rounded border border-[#E2E8F0] bg-white px-2 py-1.5">
                      <span className="block text-[10px] font-semibold uppercase text-[#64748B]">L</span>
                      <strong className="font-mono text-sm text-[#0F172A]">{Math.max(0, Number(lInput) || 0)}</strong>
                    </div>
                    <div className="rounded border border-[#E2E8F0] bg-white px-2 py-1.5">
                      <span className="block text-[10px] font-semibold uppercase text-[#64748B]">P</span>
                      <strong className="font-mono text-sm text-[#0F172A]">{Math.max(0, Number(pInput) || 0)}</strong>
                    </div>
                  </div>
                  <p className="text-[11px] text-[#64748B]">
                    Untuk mengubah jumlah penduduk atau KK di RT ini, tambahkan atau perbarui data langsung di menu Kependudukan &rarr; Penduduk.
                  </p>
                </div>
              )}

              <div className="flex items-center justify-between border-t border-[#E2E8F0] pt-3">
                <button
                  type="button"
                  onClick={() => setFormOpen(false)}
                  className="rounded-lg border border-[#CBD5E1] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#334155] hover:bg-slate-100"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-[#059669] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#047857]"
                >
                  Simpan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Konfirmasi Hapus & Pengaman Data Turunan */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="wilayah-delete-title"
          onClick={() => setDeleteTarget(null)}
        >
          <div
            className="w-full max-w-md overflow-hidden rounded-xl border border-[#E2E8F0] bg-white shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div
              className={`flex items-center justify-between px-4 py-3 text-white ${
                deleteBlocked ? 'bg-[#D97706]' : 'bg-[#DC2626]'
              }`}
            >
              <div className="flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                <h3 id="wilayah-delete-title" className="text-sm font-bold">
                  {deleteBlocked
                    ? 'Penghapusan Diblokir'
                    : 'Konfirmasi Hapus Wilayah'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="rounded p-1 hover:bg-white/20"
                aria-label="Tutup dialog"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-3 p-4 text-xs leading-relaxed text-[#334155]">
              {deleteBlocked ? (
                <>
                  <p>
                    <strong className="text-[#0F172A]">{deleteTarget.label}</strong> tidak
                    dapat dihapus karena masih memiliki data terkait berikut:
                  </p>
                  <ul className="list-disc space-y-1 rounded-lg border border-amber-200 bg-amber-50 py-2.5 pl-7 pr-3 text-amber-900 tabular-nums">
                    {deleteTarget.rwCount > 0 && (
                      <li>
                        <strong>{deleteTarget.rwCount}</strong> data RW
                      </li>
                    )}
                    {deleteTarget.rtCount > 0 && (
                      <li>
                        <strong>{deleteTarget.rtCount}</strong> data RT
                      </li>
                    )}
                    {deleteTarget.kkCount > 0 && (
                      <li>
                        <strong>{deleteTarget.kkCount}</strong> Kepala Keluarga tercatat
                      </li>
                    )}
                    {deleteTarget.pendudukCount > 0 && (
                      <li>
                        <strong>{deleteTarget.pendudukCount}</strong> penduduk aktif
                        tercatat
                      </li>
                    )}
                    {deleteTarget.linkedLiveResidents > 0 && (
                      <li>
                        <strong>{deleteTarget.linkedLiveResidents}</strong> data penduduk
                        terdaftar pada modul Kependudukan
                      </li>
                    )}
                    {deleteTarget.linkedLiveKeluarga > 0 && (
                      <li>
                        <strong>{deleteTarget.linkedLiveKeluarga}</strong> data keluarga
                        terdaftar pada modul Keluarga
                      </li>
                    )}
                  </ul>
                  <p className="text-[11.5px] text-[#64748B]">
                    Hapus atau pindahkan seluruh data turunan dan penduduk terlebih dahulu
                    sebelum menghapus wilayah ini.
                  </p>
                </>
              ) : (
                <p>
                  Apakah Anda yakin ingin menghapus{' '}
                  <strong className="text-[#0F172A]">{deleteTarget.label}</strong>? Data
                  yang sudah dihapus tidak dapat dikembalikan.
                </p>
              )}
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E2E8F0] bg-[#F8FAFC] px-4 py-3">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="rounded-lg border border-[#CBD5E1] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#334155] hover:bg-slate-100"
              >
                {deleteBlocked ? 'Mengerti' : 'Batal'}
              </button>

              {deleteBlocked ? (
                deleteTarget.level === 'dusun' && deleteTarget.rwCount > 0 ? (
                  <button
                    type="button"
                    onClick={() => {
                      const targetId = deleteTarget.id;
                      setDeleteTarget(null);
                      navigateToRwList(targetId);
                    }}
                    className="rounded-lg bg-[#0077B6] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#006399]"
                  >
                    Kelola RW
                  </button>
                ) : deleteTarget.level === 'rw' &&
                  deleteTarget.rtCount > 0 &&
                  selectedDusun ? (
                  <button
                    type="button"
                    onClick={() => {
                      const rwId = deleteTarget.id;
                      setDeleteTarget(null);
                      navigateToRtList(selectedDusun.id, rwId);
                    }}
                    className="rounded-lg bg-[#0077B6] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#006399]"
                  >
                    Kelola RT
                  </button>
                ) : null
              ) : (
                <button
                  type="button"
                  onClick={handleConfirmDelete}
                  className="rounded-lg bg-[#DC2626] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#B91C1C]"
                >
                  Ya, Hapus
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Modal: Drill-down Daftar Penduduk / Keluarga Wilayah */}
      {populationModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="wilayah-pop-title"
          onClick={() => setPopulationModal(null)}
        >
          <div
            className="flex max-h-[88vh] w-full max-w-3xl flex-col overflow-hidden rounded-xl border border-[#E2E8F0] bg-white shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between bg-[#0077B6] px-4 py-3 text-white">
              <div className="flex items-center gap-2 min-w-0 pr-3">
                <Users className="h-4 w-4 shrink-0" aria-hidden="true" />
                <h3 id="wilayah-pop-title" className="truncate text-sm font-bold">
                  {populationModal.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setPopulationModal(null)}
                className="rounded p-1 hover:bg-white/20 shrink-0"
                aria-label="Tutup daftar penduduk"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8F0] bg-[#F8FAFC] px-4 py-2.5 text-xs">
              <div className="text-[#334155] tabular-nums">
                Rekapitulasi wilayah:{' '}
                <strong className="text-[#0F172A]">
                  {formatNumberID(populationModal.recordedCount)}
                </strong>{' '}
                {populationModal.metric === 'kk' ? 'KK' : 'jiwa'} · Ditemukan di data
                rinci:{' '}
                <strong className="text-[#0077B6]">
                  {populationModal.metric === 'kk'
                    ? modalRecords.families.length
                    : modalRecords.residents.length}
                </strong>{' '}
                entri
              </div>
              <input
                type="text"
                value={modalSearch}
                onChange={(e) => setModalSearch(e.target.value)}
                placeholder="Cari NIK / nama / No. KK..."
                className="w-[210px] rounded-md border border-[#CBD5E1] bg-white px-2.5 py-1 text-xs focus:border-[#0077B6] focus:outline-none"
              />
            </div>

            <div className="flex-1 overflow-y-auto p-4">
              {populationModal.metric === 'kk' ? (
                modalRecords.families.length === 0 ? (
                  <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-6 text-center text-xs text-[#475569] space-y-2">
                    <p className="font-semibold text-[#0F172A]">
                      Belum ada rincian Kartu Keluarga yang cocok pada modul Keluarga.
                    </p>
                    <p>
                      Rekapitulasi angka KK pada wilayah ini dihitung otomatis dari data
                      Penduduk dan Keluarga aktif. Tambahkan data KK terperinci di modul
                      Kependudukan → Keluarga atau Penduduk.
                    </p>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full border-collapse border border-[#E2E8F0] text-xs">
                      <thead>
                        <tr className="bg-[#F8FAFC] text-[11px] font-bold uppercase text-[#475569]">
                          <th className="w-10 border border-[#E2E8F0] px-2 py-2 text-center">
                            No
                          </th>
                          <th className="border border-[#E2E8F0] px-2.5 py-2 text-left">
                            No. KK
                          </th>
                          <th className="border border-[#E2E8F0] px-2.5 py-2 text-left">
                            Kepala Keluarga
                          </th>
                          <th className="border border-[#E2E8F0] px-2.5 py-2 text-left">
                            NIK
                          </th>
                          <th className="border border-[#E2E8F0] px-2.5 py-2 text-left">
                            Dusun
                          </th>
                          <th className="border border-[#E2E8F0] px-2.5 py-2 text-center">
                            Anggota
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {modalRecords.families.map((k, idx) => (
                          <tr key={k.id} className="hover:bg-[#F0F7FF]">
                            <td className="border border-[#E2E8F0] px-2 py-1.5 text-center font-mono tabular-nums">
                              {idx + 1}
                            </td>
                            <td className="border border-[#E2E8F0] px-2.5 py-1.5 font-mono tabular-nums">
                              {k.noKk}
                            </td>
                            <td className="border border-[#E2E8F0] px-2.5 py-1.5 font-medium text-[#0F172A]">
                              {k.kepalaKeluarga}
                            </td>
                            <td className="border border-[#E2E8F0] px-2.5 py-1.5 font-mono tabular-nums">
                              {k.nik}
                            </td>
                            <td className="border border-[#E2E8F0] px-2.5 py-1.5">
                              {k.dusun}
                            </td>
                            <td className="border border-[#E2E8F0] px-2.5 py-1.5 text-center font-mono tabular-nums">
                              {k.anggota.length}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )
              ) : modalRecords.residents.length === 0 ? (
                <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-6 text-center text-xs text-[#475569] space-y-2">
                  <p className="font-semibold text-[#0F172A]">
                    Belum ada data individu yang cocok pada modul Penduduk.
                  </p>
                  <p>
                    Angka pada tabel wilayah dihitung otomatis secara real-time dari
                    modul Kependudukan → Penduduk. Tambahkan biodata penduduk lengkap
                    agar tampil di sini.
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse border border-[#E2E8F0] text-xs">
                    <thead>
                      <tr className="bg-[#F8FAFC] text-[11px] font-bold uppercase text-[#475569]">
                        <th className="w-10 border border-[#E2E8F0] px-2 py-2 text-center">
                          No
                        </th>
                        <th className="border border-[#E2E8F0] px-2.5 py-2 text-left">
                          NIK
                        </th>
                        <th className="border border-[#E2E8F0] px-2.5 py-2 text-left">
                          Nama Lengkap
                        </th>
                        <th className="w-12 border border-[#E2E8F0] px-2 py-2 text-center">
                          JK
                        </th>
                        <th className="border border-[#E2E8F0] px-2.5 py-2 text-left">
                          Dusun / RW / RT
                        </th>
                        <th className="border border-[#E2E8F0] px-2.5 py-2 text-left">
                          Pekerjaan
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {modalRecords.residents.map((r, idx) => (
                        <tr key={r.id} className="hover:bg-[#F0F7FF]">
                          <td className="border border-[#E2E8F0] px-2 py-1.5 text-center font-mono tabular-nums">
                            {idx + 1}
                          </td>
                          <td className="border border-[#E2E8F0] px-2.5 py-1.5 font-mono tabular-nums">
                            {r.nik}
                          </td>
                          <td className="border border-[#E2E8F0] px-2.5 py-1.5 font-medium text-[#0F172A]">
                            {r.nama}
                          </td>
                          <td className="border border-[#E2E8F0] px-2 py-1.5 text-center font-mono">
                            {r.jk}
                          </td>
                          <td className="border border-[#E2E8F0] px-2.5 py-1.5">
                            {r.dusun}
                            {r.rw ? ` / RW ${r.rw}` : ''}
                            {r.rt ? ` / RT ${r.rt}` : ''}
                          </td>
                          <td className="border border-[#E2E8F0] px-2.5 py-1.5">
                            {r.pekerjaan || '-'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E2E8F0] bg-[#F8FAFC] px-4 py-3">
              <Link
                to={
                  populationModal.metric === 'kk'
                    ? '/siteman/modul/kependudukan/keluarga'
                    : '/siteman/modul/kependudukan/penduduk'
                }
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0077B6] hover:underline whitespace-nowrap shrink-0"
              >
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  {populationModal.metric === 'kk'
                    ? 'Buka Modul Data Keluarga'
                    : 'Buka Modul Data Penduduk'}
                </span>
              </Link>
              <button
                type="button"
                onClick={() => setPopulationModal(null)}
                className="rounded-lg border border-[#CBD5E1] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#334155] hover:bg-slate-100 whitespace-nowrap shrink-0"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
