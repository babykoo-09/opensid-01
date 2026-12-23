import { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronDown, Loader2, RefreshCw, Search } from 'lucide-react';

export interface SelectedDesaWilayah {
  label: string;
  namaDesa: string;
  kodeDesa: string;
  kodeDesaFormatted?: string;
  kodeBpsDesa: string;
  kodeKecamatan: string;
  namaKecamatan: string;
  kodeKabupaten: string;
  namaKabupaten: string;
  kodeProvinsi: string;
  namaProvinsi: string;
  kodePos: string;
  koordinat: [number, number];
  sumber: 'kemendagri' | 'pantau';
  versiOpenSid?: string;
  tglAksesTerakhir?: string;
}

interface WilayahSummaryResponse {
  kemendagri: {
    sumber: string;
    provinsiCount: number;
    kabupatenCount: number;
    kecamatanCount: number;
    desaCount: number;
    kodeposMapped: number;
    updatedAt: string;
  };
  pantau: {
    fetchedAt: number;
    provinsiTotal: number;
    kabupatenTotal: number;
    kecamatanTotal: number;
    desaTotal: number;
    desaAktifAkses6: number;
    status: 'ok' | 'unavailable';
    lastError?: string;
  } | null;
}

interface RefOption {
  kode: string;
  nama: string;
}

interface WilayahDesaSelectorProps {
  displayValue: string;
  onSelect: (desa: SelectedDesaWilayah) => void;
  disabled?: boolean;
}

const fmt = (n: number) => n.toLocaleString('id-ID');

export function WilayahDesaSelector({
  displayValue,
  onSelect,
  disabled = false,
}: WilayahDesaSelectorProps) {
  const [open, setOpen] = useState(false);
  const source = 'pantau' as const;
  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');

  const [provFilter, setProvFilter] = useState('');
  const [kabFilter, setKabFilter] = useState('');
  const [kecFilter, setKecFilter] = useState('');

  const [provOptions, setProvOptions] = useState<RefOption[]>([]);
  const [kabOptions, setKabOptions] = useState<RefOption[]>([]);
  const [kecOptions, setKecOptions] = useState<RefOption[]>([]);

  const [items, setItems] = useState<SelectedDesaWilayah[]>([]);
  const [totalFiltered, setTotalFiltered] = useState(0);
  const [totalAll, setTotalAll] = useState(0);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const [summary, setSummary] = useState<WilayahSummaryResponse | null>(null);
  const [syncingPantau, setSyncingPantau] = useState(false);
  const [syncFeedback, setSyncFeedback] = useState('');

  const containerRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const activeReqRef = useRef<AbortController | null>(null);

  // Close on outside click or Escape
  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onOutside);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      window.removeEventListener('keydown', onKey);
    };
  }, []);

  // Load summary + provinces once on mount
  useEffect(() => {
    let mounted = true;
    fetch('/api/wilayah/summary')
      .then((r) => (r.ok ? r.json() : null))
      .then((data: WilayahSummaryResponse | null) => {
        if (mounted && data) setSummary(data);
      })
      .catch(() => {
        // Ignore transient summary error on initial load
      });

    fetch('/api/wilayah/provinsi')
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { data?: RefOption[] } | null) => {
        if (mounted && Array.isArray(data?.data)) setProvOptions(data.data);
      })
      .catch(() => {});

    return () => {
      mounted = false;
    };
  }, []);

  // Load kabupaten options when province changes
  useEffect(() => {
    setKabFilter('');
    setKecFilter('');
    setKabOptions([]);
    setKecOptions([]);
    if (!provFilter) return;

    let mounted = true;
    fetch(`/api/wilayah/kabupaten?kode_provinsi=${encodeURIComponent(provFilter)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { data?: RefOption[] } | null) => {
        if (mounted && Array.isArray(data?.data)) setKabOptions(data.data);
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, [provFilter]);

  // Load kecamatan options when kabupaten changes
  useEffect(() => {
    setKecFilter('');
    setKecOptions([]);
    if (!kabFilter) return;

    let mounted = true;
    fetch(`/api/wilayah/kecamatan?kode_kabupaten=${encodeURIComponent(kabFilter)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { data?: RefOption[] } | null) => {
        if (mounted && Array.isArray(data?.data)) setKecOptions(data.data);
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, [kabFilter]);

  // Debounce search text
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedQuery(query.trim());
    }, 220);
    return () => window.clearTimeout(timer);
  }, [query]);

  // Focus search input when opened
  useEffect(() => {
    if (open) {
      window.setTimeout(() => searchInputRef.current?.focus(), 20);
    }
  }, [open]);

  const fetchResults = useCallback(
    async (offset: number, append: boolean) => {
      if (activeReqRef.current) activeReqRef.current.abort();
      const ctrl = new AbortController();
      activeReqRef.current = ctrl;

      if (append) setLoadingMore(true);
      else setLoading(true);
      setErrorMsg('');

      try {
        const limit = 25;
        const params = new URLSearchParams({
          source,
          limit: String(limit),
          offset: String(offset),
          akses: '6',
        });
        if (debouncedQuery) params.set('q', debouncedQuery);
        if (provFilter) params.set('kode_provinsi', provFilter);
        if (kabFilter) params.set('kode_kabupaten', kabFilter);
        if (kecFilter) params.set('kode_kecamatan', kecFilter);

        const res = await fetch(`/api/wilayah/search?${params.toString()}`, {
          signal: ctrl.signal,
        });
        const data = (await res.json()) as {
          total?: number;
          recordsTotal?: number;
          data?: SelectedDesaWilayah[];
          error?: string;
        };
        if (!res.ok) {
          throw new Error(data.error || 'Gagal memuat daftar desa.');
        }

        const nextRows = Array.isArray(data.data) ? data.data : [];
        setItems((prev) => (append ? [...prev, ...nextRows] : nextRows));
        setTotalFiltered(Number(data.total ?? nextRows.length));
        setTotalAll(Number(data.recordsTotal ?? nextRows.length));
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setErrorMsg(
          err instanceof Error
            ? err.message
            : 'Gagal memuat data wilayah desa. Silakan coba kembali.'
        );
        if (!append) {
          setItems([]);
          setTotalFiltered(0);
        }
      } finally {
        if (activeReqRef.current === ctrl) {
          setLoading(false);
          setLoadingMore(false);
        }
      }
    },
    [source, debouncedQuery, provFilter, kabFilter, kecFilter]
  );

  // Trigger query whenever dropdown is open and filters change
  useEffect(() => {
    if (!open || disabled) return;
    fetchResults(0, false);
    return () => {
      activeReqRef.current?.abort();
    };
  }, [open, disabled, fetchResults]);

  const handleManualSync = async () => {
    setSyncingPantau(true);
    setSyncFeedback('');
    try {
      const res = await fetch('/api/wilayah/sync-pantau', { method: 'POST' });
      const data = (await res.json()) as WilayahSummaryResponse & {
        throttled?: boolean;
      };
      if (res.ok && data) {
        setSummary(data);
        if (data.pantau?.status === 'ok') {
          setSyncFeedback(
            data.throttled
              ? 'Data Pantau sudah terbaru (baru saja disinkronkan).'
              : `Tersinkron ke Pantau OpenSID (${fmt(data.pantau.desaTotal)} desa terdaftar, ${fmt(data.pantau.desaAktifAkses6)} aktif).`
          );
        } else {
          setSyncFeedback(
            data.pantau?.lastError || 'Server Pantau OpenSID sedang tidak dapat dihubungi.'
          );
        }
        if (open) {
          fetchResults(0, false);
        }
      }
    } catch {
      setSyncFeedback('Gagal menghubungi server sinkronisasi Pantau OpenSID.');
    } finally {
      setSyncingPantau(false);
      window.setTimeout(() => setSyncFeedback(''), 5000);
    }
  };

  const hasMore = items.length < totalFiltered;
  const pantauAktifTotal = summary?.pantau?.desaAktifAkses6 ?? 0;
  const pantauRegisteredTotal = summary?.pantau?.desaTotal ?? 0;

  return (
    <div className="space-y-1.5" ref={containerRef}>
      <div className="relative">
        <button
          type="button"
          disabled={disabled}
          onClick={() => {
            if (!disabled) setOpen((o) => !o);
          }}
          className={`flex w-full items-center justify-between gap-2 rounded-none border border-[#d2d6de] px-2.5 py-1.5 text-left text-[12px] ${
            disabled
              ? 'cursor-not-allowed bg-[#eeeeee] text-slate-600'
              : 'bg-white text-[#333] hover:border-[#3c8dbc] focus:border-[#3c8dbc] focus:outline-none'
          }`}
        >
          <span className="truncate">{displayValue}</span>
          {!disabled && (
            <ChevronDown
              className={`h-3.5 w-3.5 shrink-0 text-slate-500 transition-transform ${
                open ? 'rotate-180' : ''
              }`}
              aria-hidden="true"
            />
          )}
        </button>

        {open && !disabled && (
          <div className="absolute left-0 right-0 top-full z-40 mt-0.5 border border-[#3c8dbc] bg-white shadow-xl">
            {/* Search + Cascading Filters */}
            <div className="space-y-2 border-b border-slate-200 bg-[#fafafa] p-2">
              <div className="flex items-center gap-1.5">
                <div className="relative flex-1">
                  <Search
                    className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
                    aria-hidden="true"
                  />
                  <input
                    ref={searchInputRef}
                    type="text"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Cari nama desa, kecamatan, kabupaten, provinsi, atau kode desa..."
                    className="w-full rounded-none border border-[#d2d6de] bg-white py-1.5 pl-8 pr-2.5 text-[12px] text-[#333] focus:border-[#3c8dbc] focus:outline-none"
                  />
                </div>
                <button
                  type="button"
                  onClick={handleManualSync}
                  disabled={syncingPantau}
                  title="Perbarui data dari server pantau.opensid.my.id"
                  className="inline-flex h-[32px] shrink-0 items-center gap-1 border border-slate-300 bg-white px-2.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                >
                  <RefreshCw
                    className={`h-3 w-3 ${syncingPantau ? 'animate-spin' : ''}`}
                    aria-hidden="true"
                  />
                  <span>Sinkron</span>
                </button>
              </div>

              <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-3">
                <select
                  value={provFilter}
                  onChange={(e) => setProvFilter(e.target.value)}
                  aria-label="Filter Provinsi"
                  className="w-full rounded-none border border-[#d2d6de] bg-white px-2 py-1 text-[11px] text-[#333] focus:border-[#3c8dbc] focus:outline-none"
                >
                  <option value="">Semua Provinsi ({provOptions.length || 38})</option>
                  {provOptions.map((p) => (
                    <option key={p.kode} value={p.kode}>
                      {p.nama}
                    </option>
                  ))}
                </select>

                <select
                  value={kabFilter}
                  onChange={(e) => setKabFilter(e.target.value)}
                  disabled={!provFilter}
                  aria-label="Filter Kabupaten/Kota"
                  className="w-full rounded-none border border-[#d2d6de] bg-white px-2 py-1 text-[11px] text-[#333] focus:border-[#3c8dbc] focus:outline-none disabled:bg-slate-100 disabled:text-slate-400"
                >
                  <option value="">Semua Kabupaten/Kota</option>
                  {kabOptions.map((k) => (
                    <option key={k.kode} value={k.kode}>
                      {k.nama}
                    </option>
                  ))}
                </select>

                <select
                  value={kecFilter}
                  onChange={(e) => setKecFilter(e.target.value)}
                  disabled={!kabFilter}
                  aria-label="Filter Kecamatan"
                  className="w-full rounded-none border border-[#d2d6de] bg-white px-2 py-1 text-[11px] text-[#333] focus:border-[#3c8dbc] focus:outline-none disabled:bg-slate-100 disabled:text-slate-400"
                >
                  <option value="">Semua Kecamatan</option>
                  {kecOptions.map((k) => (
                    <option key={k.kode} value={k.kode}>
                      {k.nama}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Result stats strip */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 bg-white px-3 py-1.5 text-[10px] text-slate-600">
              <span>
                {loading ? (
                  'Mencari wilayah...'
                ) : (
                  <>
                    Menampilkan{' '}
                    <strong className="font-mono tabular-nums text-slate-900">
                      {fmt(items.length)}
                    </strong>{' '}
                    dari{' '}
                    <strong className="font-mono tabular-nums text-slate-900">
                      {fmt(totalFiltered)}
                    </strong>{' '}
                    hasil
                    {totalAll > 0 && totalAll !== totalFiltered && (
                      <span> (total {fmt(totalAll)} desa)</span>
                    )}
                  </>
                )}
              </span>
              <span className="text-slate-500">
                Sumber: pantau.opensid.my.id (aktif)
              </span>
            </div>

            {/* Result list */}
            <ul className="max-h-64 overflow-y-auto divide-y divide-slate-100">
              {loading && (
                <li className="flex items-center justify-center gap-2 px-3 py-6 text-[12px] text-slate-500">
                  <Loader2 className="h-4 w-4 animate-spin text-[#3c8dbc]" aria-hidden="true" />
                  <span>Mengambil data dari Pantau OpenSID...</span>
                </li>
              )}

              {!loading && errorMsg && (
                <li className="px-3 py-3 text-[12px] text-[#dd4b39] bg-red-50/70">
                  {errorMsg}
                </li>
              )}

              {!loading &&
                !errorMsg &&
                items.map((desa, idx) => (
                  <li key={`${desa.sumber}-${desa.kodeDesa || desa.label}-${idx}`}>
                    <button
                      type="button"
                      onClick={() => {
                        onSelect(desa);
                        setOpen(false);
                        setQuery('');
                      }}
                      className="group w-full px-3 py-2 text-left text-[12px] text-[#333] hover:bg-[#3c8dbc] hover:text-white transition-colors"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="font-medium leading-snug">{desa.label}</span>
                        <span className="shrink-0 font-mono text-[10px] tabular-nums text-slate-500 group-hover:text-white/90">
                          {desa.kodeDesaFormatted || desa.kodeDesa || 'Kode di server'}
                        </span>
                      </div>
                      {(desa.kodePos || desa.versiOpenSid) && (
                        <div className="mt-0.5 flex flex-wrap items-center gap-3 text-[10px] text-slate-500 group-hover:text-white/85">
                          {desa.kodePos && <span>Kode Pos: {desa.kodePos}</span>}
                          {desa.versiOpenSid && <span>OpenSID v{desa.versiOpenSid}</span>}
                          {desa.tglAksesTerakhir && <span>Akses: {desa.tglAksesTerakhir}</span>}
                        </div>
                      )}
                    </button>
                  </li>
                ))}

              {!loading && !errorMsg && items.length === 0 && (
                <li className="px-3 py-4 text-center text-[12px] text-slate-500">
                  Tidak ada desa yang cocok dengan pencarian tersebut.
                </li>
              )}

              {!loading && !errorMsg && hasMore && (
                <li className="p-2 text-center bg-[#fafafa]">
                  <button
                    type="button"
                    disabled={loadingMore}
                    onClick={() => fetchResults(items.length, true)}
                    className="inline-flex items-center gap-1.5 border border-[#3c8dbc] bg-white px-3 py-1 text-[11px] font-semibold text-[#3c8dbc] hover:bg-[#3c8dbc] hover:text-white disabled:opacity-60 transition-colors"
                  >
                    {loadingMore && <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />}
                    <span>
                      Muat Lebih Banyak ({fmt(totalFiltered - items.length)} tersisa)
                    </span>
                  </button>
                </li>
              )}

            </ul>
          </div>
        )}
      </div>

      {/* Compact info & sync bar */}
      {!disabled && (
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-[10px] text-slate-500">
          <span>
            {pantauRegisteredTotal > 0 ? (
              <>
                Pantau OpenSID:{' '}
                <strong className="font-mono tabular-nums text-[#008d4c]">
                  {fmt(pantauAktifTotal)}
                </strong>{' '}
                desa aktif dari {fmt(pantauRegisteredTotal)} terdaftar
              </>
            ) : (
              'Data wilayah terhubung ke server pantau.opensid.my.id'
            )}
          </span>
          {syncFeedback && (
            <span className="font-medium text-[#3c8dbc]">{syncFeedback}</span>
          )}
        </div>
      )}
    </div>
  );
}
