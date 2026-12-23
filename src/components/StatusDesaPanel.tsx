import {
  type ComponentType,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  Activity,
  BarChart3,
  Building2,
  CheckCircle2,
  Droplets,
  Fish,
  GraduationCap,
  Handshake,
  HeartPulse,
  Home,
  Leaf,
  PieChart as PieChartIcon,
  Recycle,
  RefreshCw,
  RotateCcw,
  Route,
  Save,
  Scale,
  ShieldCheck,
  Sprout,
  SunMedium,
  TrendingUp,
  Users,
  Wallet,
  Wheat,
  X,
} from 'lucide-react';
import { usePortal } from '../context/PortalContext';
import { IDM_API_BASE, SDGS_API_BASE, USE_DUMMY_DATA } from '../config/dataSource';
import {
  computeIdmDerived,
  DUMMY_SDGS_AVERAGE,
  DUMMY_SDGS_GOALS,
  getDummyIdmForYear,
  getIdmYears,
  type IdmDimensi,
  IDM_SIMULATED_ERROR_YEARS,
  type IdmIndikatorItem,
  type IdmYearData,
  recalculateIdmData,
  type SdgsGoalItem,
} from '../data/statusDesaDummy';

interface StatusDesaPanelProps {
  onModeChange?: (mode: 'idm' | 'sdgs') => void;
}

const IDM_SAVED_STORAGE_KEY = 'opensid_idm_saved_snapshots_v2';
const IDM_LEGACY_STORAGE_KEY = 'opensid_idm_saved_snapshots_v1';
const SDGS_SAVED_STORAGE_KEY = 'opensid_sdgs_saved_snapshot_v1';

interface SavedIdmSnapshot extends IdmYearData {
  savedAt: string;
}

interface SavedVillageIdmStore {
  lastSavedYear?: number;
  snapshots: Record<string, SavedIdmSnapshot>;
}

interface SavedSdgsSnapshot {
  score: number;
  goals: SdgsGoalItem[];
  savedAt: string;
}

const SDGS_META: Record<
  number,
  { bg: string; bar: string; icon: ComponentType<{ className?: string }> }
> = {
  1: { bg: 'bg-[#E5243B]', bar: 'bg-[#E5243B]', icon: Wallet },
  2: { bg: 'bg-[#DDA63A]', bar: 'bg-[#DDA63A]', icon: Wheat },
  3: { bg: 'bg-[#4C9F38]', bar: 'bg-[#4C9F38]', icon: HeartPulse },
  4: { bg: 'bg-[#C5192D]', bar: 'bg-[#C5192D]', icon: GraduationCap },
  5: { bg: 'bg-[#FF3A21]', bar: 'bg-[#FF3A21]', icon: Users },
  6: { bg: 'bg-[#26BDE2]', bar: 'bg-[#26BDE2]', icon: Droplets },
  7: { bg: 'bg-[#FCC30B]', bar: 'bg-[#FCC30B]', icon: SunMedium },
  8: { bg: 'bg-[#A21942]', bar: 'bg-[#A21942]', icon: TrendingUp },
  9: { bg: 'bg-[#FD6925]', bar: 'bg-[#FD6925]', icon: Route },
  10: { bg: 'bg-[#DD1367]', bar: 'bg-[#DD1367]', icon: Scale },
  11: { bg: 'bg-[#FD9D24]', bar: 'bg-[#FD9D24]', icon: Home },
  12: { bg: 'bg-[#BF8B2E]', bar: 'bg-[#BF8B2E]', icon: Recycle },
  13: { bg: 'bg-[#3F7E44]', bar: 'bg-[#3F7E44]', icon: Leaf },
  14: { bg: 'bg-[#0A97D9]', bar: 'bg-[#0A97D9]', icon: Fish },
  15: { bg: 'bg-[#56C02B]', bar: 'bg-[#56C02B]', icon: Sprout },
  16: { bg: 'bg-[#00689D]', bar: 'bg-[#00689D]', icon: ShieldCheck },
  17: { bg: 'bg-[#19486A]', bar: 'bg-[#19486A]', icon: Handshake },
  18: { bg: 'bg-[#00875A]', bar: 'bg-[#00875A]', icon: Building2 },
};

function readVillageIdmStore(kodeDesa: string): SavedVillageIdmStore {
  try {
    const raw = window.localStorage.getItem(`${IDM_SAVED_STORAGE_KEY}_${kodeDesa}`);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<SavedVillageIdmStore>;
      if (parsed && typeof parsed === 'object' && parsed.snapshots) {
        return {
          lastSavedYear:
            typeof parsed.lastSavedYear === 'number' ? parsed.lastSavedYear : undefined,
          snapshots: parsed.snapshots,
        };
      }
    }
    // Check legacy key fallback (year-only metadata)
    const legacyRaw = window.localStorage.getItem(IDM_LEGACY_STORAGE_KEY);
    if (legacyRaw) {
      const legacy = JSON.parse(legacyRaw) as Record<string, { tahun?: number; savedAt?: string }>;
      const years = Object.keys(legacy)
        .map(Number)
        .filter((n) => Number.isFinite(n));
      if (years.length > 0) {
        return {
          lastSavedYear: Math.max(...years),
          snapshots: {},
        };
      }
    }
  } catch {
    // Ignore storage read errors
  }
  return { snapshots: {} };
}

function writeVillageIdmStore(kodeDesa: string, store: SavedVillageIdmStore): boolean {
  try {
    window.localStorage.setItem(`${IDM_SAVED_STORAGE_KEY}_${kodeDesa}`, JSON.stringify(store));
    return true;
  } catch {
    return false;
  }
}

function readSdgsStore(kodeBps: string): SavedSdgsSnapshot | null {
  try {
    const raw = window.localStorage.getItem(`${SDGS_SAVED_STORAGE_KEY}_${kodeBps}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SavedSdgsSnapshot;
    if (
      parsed &&
      typeof parsed.score === 'number' &&
      Array.isArray(parsed.goals) &&
      parsed.goals.length > 0
    ) {
      return parsed;
    }
  } catch {
    // Ignore storage read errors
  }
  return null;
}

function writeSdgsStore(kodeBps: string, snapshot: SavedSdgsSnapshot): boolean {
  try {
    window.localStorage.setItem(`${SDGS_SAVED_STORAGE_KEY}_${kodeBps}`, JSON.stringify(snapshot));
    return true;
  } catch {
    return false;
  }
}

function formatTitleCase(s: string): string {
  return s
    .toLowerCase()
    .split(' ')
    .map((w) => (w ? w[0].toUpperCase() + w.slice(1) : ''))
    .join(' ');
}

function formatSdgsScore(score: number): string {
  if (score === 0) return '0';
  return Number.isInteger(score) ? String(score) : score.toFixed(2);
}

function formatIdmFloat(val: number): string {
  if (val === 0) return '0';
  const rounded = Number(val.toFixed(14));
  return String(rounded);
}

function formatNilaiPlus(val: number): string {
  if (val === 0) return '0';
  return val.toFixed(8).replace(/\.?0+$/, '');
}

function formatSavedTime(iso?: string): string {
  if (!iso) return '';
  try {
    return new Date(iso).toLocaleString('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

/**
 * Smooth animated count-up number for KPI cards, formula values, and SDGs scores.
 */
function AnimatedNumber({
  value,
  decimals = 4,
  duration = 480,
}: {
  value: number;
  decimals?: number;
  duration?: number;
}) {
  const [display, setDisplay] = useState(value);
  const prevRef = useRef(value);

  useEffect(() => {
    const start = prevRef.current;
    const end = Number.isFinite(value) ? value : 0;
    if (Math.abs(end - start) < 1e-9) {
      setDisplay(end);
      prevRef.current = end;
      return;
    }

    const startTime = performance.now();
    let frameId = 0;

    const tick = (now: number) => {
      const t = Math.min(1, (now - startTime) / duration);
      // easeOutCubic
      const eased = 1 - Math.pow(1 - t, 3);
      const next = start + (end - start) * eased;
      setDisplay(next);
      if (t < 1) {
        frameId = window.requestAnimationFrame(tick);
      } else {
        prevRef.current = end;
        setDisplay(end);
      }
    };

    frameId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(frameId);
  }, [value, duration]);

  return <>{display.toFixed(decimals)}</>;
}

/**
 * Interactive 3D-extruded SVG Donut Chart matching OpenSID's Highcharts 3D IDM pie chart
 * with animated reveal, slice hover lift, dimming, and live readout.
 */
function Idm3DDonutChart({
  tahun,
  iks,
  ike,
  ikl,
}: {
  tahun: number;
  iks: number;
  ike: number;
  ikl: number;
}) {
  const [hoveredKey, setHoveredKey] = useState<IdmDimensi | null>(null);

  const { slices, hasData } = useMemo(() => {
    const safeIks = Number.isFinite(iks) ? Math.max(0, iks) : 0;
    const safeIke = Number.isFinite(ike) ? Math.max(0, ike) : 0;
    const safeIkl = Number.isFinite(ikl) ? Math.max(0, ikl) : 0;
    const rawTotal = safeIks + safeIke + safeIkl;
    const total = rawTotal > 0 ? rawTotal : 1;
    const items: {
      key: IdmDimensi;
      label: string;
      value: number;
      pct: number;
      color: string;
      side: string;
      barColor: string;
    }[] = [
      {
        key: 'IKS',
        label: 'Indeks Ketahanan Sosial',
        value: safeIks,
        pct: rawTotal > 0 ? (safeIks / total) * 100 : 0,
        color: '#2ca8e6',
        side: '#1a7fb5',
        barColor: 'bg-[#2ca8e6]',
      },
      {
        key: 'IKE',
        label: 'Indeks Ketahanan Ekonomi',
        value: safeIke,
        pct: rawTotal > 0 ? (safeIke / total) * 100 : 0,
        color: '#a8e62c',
        side: '#7ab314',
        barColor: 'bg-[#8ed119]',
      },
      {
        key: 'IKL',
        label: 'Indeks Ketahanan Lingkungan',
        value: safeIkl,
        pct: rawTotal > 0 ? (safeIkl / total) * 100 : 0,
        color: '#00d96b',
        side: '#009f4e',
        barColor: 'bg-[#00c461]',
      },
    ];

    let current = -Math.PI / 2;
    const cx = 250;
    const cy = 128;
    const rx = 122;
    const ry = 76;
    const irx = 34;
    const iry = 21;
    const depth = 22;

    const pt = (rX: number, rY: number, ang: number, yOff = 0) => ({
      x: cx + rX * Math.cos(ang),
      y: cy + rY * Math.sin(ang) + yOff,
    });

    const computed = items.map((item) => {
      const sweep = (item.value / total) * Math.PI * 2;
      const start = current;
      const end = current + sweep;
      const mid = start + sweep / 2;
      current = end;
      const large = sweep > Math.PI ? 1 : 0;

      const sOut = pt(rx, ry, start);
      const eOut = pt(rx, ry, end);
      const eIn = pt(irx, iry, end);
      const sIn = pt(irx, iry, start);

      const topPath = [
        `M ${sOut.x.toFixed(1)} ${sOut.y.toFixed(1)}`,
        `A ${rx} ${ry} 0 ${large} 1 ${eOut.x.toFixed(1)} ${eOut.y.toFixed(1)}`,
        `L ${eIn.x.toFixed(1)} ${eIn.y.toFixed(1)}`,
        `A ${irx} ${iry} 0 ${large} 0 ${sIn.x.toFixed(1)} ${sIn.y.toFixed(1)}`,
        'Z',
      ].join(' ');

      const sOutD = pt(rx, ry, start, depth);
      const eOutD = pt(rx, ry, end, depth);
      const sidePath = [
        `M ${sOut.x.toFixed(1)} ${sOut.y.toFixed(1)}`,
        `A ${rx} ${ry} 0 ${large} 1 ${eOut.x.toFixed(1)} ${eOut.y.toFixed(1)}`,
        `L ${eOutD.x.toFixed(1)} ${eOutD.y.toFixed(1)}`,
        `A ${rx} ${ry} 0 ${large} 0 ${sOutD.x.toFixed(1)} ${sOutD.y.toFixed(1)}`,
        'Z',
      ].join(' ');

      const anchor = pt(rx * 0.9, ry * 0.9, mid, mid > 0 && mid < Math.PI ? depth * 0.3 : 0);
      const elbow = pt(rx + 28, ry + 26, mid);
      const isRight = Math.cos(mid) >= 0;
      const labelX = isRight ? Math.min(486, elbow.x + 18) : Math.max(14, elbow.x - 18);
      const labelY = Math.max(28, Math.min(244, elbow.y));

      return {
        ...item,
        topPath,
        sidePath,
        anchor,
        elbow: { x: labelX + (isRight ? -10 : 10), y: labelY },
        labelX,
        labelY,
        isRight,
        liftX: Math.cos(mid) * 7,
        liftY: Math.sin(mid) * 5 - 3,
      };
    });

    return { slices: computed, hasData: rawTotal > 0 };
  }, [iks, ike, ikl]);

  const activeSlice = hoveredKey ? slices.find((s) => s.key === hoveredKey) ?? null : null;

  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-[#e2e8f0] bg-gradient-to-b from-[#f8fbff] to-white p-4 shadow-[0_2px_10px_rgba(15,23,42,0.04)]">
      <div className="text-center">
        <div className="text-[15px] font-bold text-[#0f172a]">
          Indeks Desa Membangun (IDM) {tahun}
        </div>
        <div className="mt-0.5 text-[11px] font-medium uppercase tracking-[0.06em] text-[#64748b]">
          Skor Dimensi: IKS, IKE, IKL
        </div>
      </div>

      {!hasData ? (
        <div className="my-10 rounded-lg border border-dashed border-[#cbd5e1] bg-[#f8fafc] px-6 py-8 text-center text-xs text-[#64748b]">
          Belum ada nilai IKS, IKE, atau IKL untuk ditampilkan pada grafik.
        </div>
      ) : (
        <div key={tahun} className="status-chart-enter relative w-full max-w-[520px]">
          <svg
            viewBox="0 0 500 265"
            className="mt-1 h-auto w-full select-none"
            role="img"
            aria-label={`Diagram pie IDM ${tahun} IKS, IKE, IKL`}
          >
            {/* Subtle floor shadow under 3D pie */}
            <ellipse cx="250" cy="158" rx="116" ry="64" fill="rgba(15,23,42,0.07)" />

            {/* 3D depth rim */}
            {slices.map((s) => {
              const isHovered = hoveredKey === s.key;
              const isDimmed = hoveredKey !== null && !isHovered;
              return (
                <path
                  key={`${s.key}-side`}
                  d={s.sidePath}
                  fill={s.side}
                  className="cursor-pointer transition-all duration-300 ease-out"
                  style={{
                    transform: isHovered ? `translate(${s.liftX}px, ${s.liftY}px)` : 'translate(0px, 0px)',
                    opacity: isDimmed ? 0.45 : 1,
                  }}
                  onMouseEnter={() => setHoveredKey(s.key)}
                  onMouseLeave={() => setHoveredKey(null)}
                />
              );
            })}

            {/* Top faces */}
            {slices.map((s) => {
              const isHovered = hoveredKey === s.key;
              const isDimmed = hoveredKey !== null && !isHovered;
              return (
                <path
                  key={`${s.key}-top`}
                  d={s.topPath}
                  fill={s.color}
                  stroke="#ffffff"
                  strokeWidth={isHovered ? '1.8' : '0.8'}
                  className="cursor-pointer transition-all duration-300 ease-out"
                  style={{
                    transform: isHovered ? `translate(${s.liftX}px, ${s.liftY}px)` : 'translate(0px, 0px)',
                    opacity: isDimmed ? 0.45 : 1,
                  }}
                  onMouseEnter={() => setHoveredKey(s.key)}
                  onMouseLeave={() => setHoveredKey(null)}
                />
              );
            })}

            {/* Leader lines & labels */}
            {slices.map((s) => {
              const isHovered = hoveredKey === s.key;
              const isDimmed = hoveredKey !== null && !isHovered;
              return (
                <g
                  key={`${s.key}-lbl`}
                  className="cursor-pointer transition-opacity duration-200"
                  style={{ opacity: isDimmed ? 0.35 : 1 }}
                  onMouseEnter={() => setHoveredKey(s.key)}
                  onMouseLeave={() => setHoveredKey(null)}
                >
                  <polyline
                    points={`${s.anchor.x.toFixed(1)},${s.anchor.y.toFixed(1)} ${s.elbow.x.toFixed(1)},${s.elbow.y.toFixed(1)} ${s.labelX.toFixed(1)},${s.labelY.toFixed(1)}`}
                    fill="none"
                    stroke={s.side}
                    strokeWidth={isHovered ? '1.8' : '1.1'}
                  />
                  <circle cx={s.anchor.x} cy={s.anchor.y} r={isHovered ? 3.5 : 2.5} fill={s.side} />
                  <text
                    x={s.labelX + (s.isRight ? 5 : -5)}
                    y={s.labelY + 3.5}
                    textAnchor={s.isRight ? 'start' : 'end'}
                    fill="#0f172a"
                    fontSize={isHovered ? '11.2' : '10.5'}
                    fontWeight="700"
                  >
                    {`${s.key}: ${s.value.toFixed(4)} (${s.pct.toFixed(1)}%)`}
                  </text>
                </g>
              );
            })}
          </svg>

          {/* Interactive hover readout pill */}
          <div className="mt-1 flex min-h-[30px] items-center justify-center">
            {activeSlice ? (
              <div className="status-toast-enter inline-flex items-center gap-2 rounded-full border border-[#cbd5e1] bg-white px-3.5 py-1 text-[11.5px] font-medium text-[#0f172a] shadow-xs">
                <span
                  className="h-2.5 w-2.5 rounded-full"
                  style={{ backgroundColor: activeSlice.color }}
                  aria-hidden="true"
                />
                <span className="font-bold">{activeSlice.label}:</span>
                <span className="font-mono font-semibold tabular-nums text-[#0077B6]">
                  {activeSlice.value.toFixed(4)}
                </span>
                <span className="text-[#64748b]">({activeSlice.pct.toFixed(1)}% kontribusi)</span>
              </div>
            ) : (
              <span className="text-[11px] text-[#64748b]">
                Arahkan kursor ke bagian grafik atau legenda untuk melihat detail
              </span>
            )}
          </div>
        </div>
      )}

      {/* Interactive legend buttons */}
      <div className="mt-2 flex flex-wrap items-center justify-center gap-2">
        {slices.map((s) => {
          const isHovered = hoveredKey === s.key;
          return (
            <button
              key={s.key}
              type="button"
              onMouseEnter={() => setHoveredKey(s.key)}
              onMouseLeave={() => setHoveredKey(null)}
              onClick={() => setHoveredKey((prev) => (prev === s.key ? null : s.key))}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11.5px] font-semibold transition-all duration-200 ${
                isHovered
                  ? '-translate-y-0.5 border-[#0077B6] bg-[#f0f7ff] text-[#0077B6] shadow-xs'
                  : 'border-[#e2e8f0] bg-white text-[#334155] hover:border-[#94a3b8]'
              }`}
            >
              <span
                className="h-2.5 w-2.5 rounded-full"
                style={{ backgroundColor: s.color }}
                aria-hidden="true"
              />
              <span>{s.key}</span>
              <span className="font-mono text-[11px] tabular-nums text-[#64748b]">
                {s.value.toFixed(4)}
              </span>
            </button>
          );
        })}
      </div>

      {/* Animated Dimension Progress Bars */}
      <div className="mt-4 w-full space-y-2.5 border-t border-[#e2e8f0] pt-3.5">
        {slices.map((s) => {
          const widthPct = Math.max(0, Math.min(100, s.value * 100));
          const isHovered = hoveredKey === s.key;
          return (
            <div
              key={`${s.key}-bar`}
              className="group cursor-pointer"
              onMouseEnter={() => setHoveredKey(s.key)}
              onMouseLeave={() => setHoveredKey(null)}
            >
              <div className="mb-1 flex items-center justify-between text-[11px]">
                <span className={`font-semibold transition-colors ${isHovered ? 'text-[#0077B6]' : 'text-[#475569]'}`}>
                  {s.key} &mdash; <span className="font-normal text-[#64748b]">{s.label}</span>
                </span>
                <span className="font-mono font-bold tabular-nums text-[#0f172a]">
                  <AnimatedNumber value={s.value} decimals={4} duration={420} />
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-[#e2e8f0]">
                <div
                  className={`h-full rounded-full transition-all duration-700 ease-out ${s.barColor}`}
                  style={{ width: `${widthPct}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function renderIndikatorRow(
  row: IdmIndikatorItem,
  keyPrefix: string,
  isAlt: boolean,
  onScoreChange: (dimensi: IdmDimensi, no: number, nextSkor: number) => void
) {
  return (
    <tr
      key={`${keyPrefix}-${row.no}`}
      className={isAlt ? 'bg-[#f8fafc] hover:bg-[#f0f7ff]' : 'bg-white hover:bg-[#f0f7ff]'}
    >
      <td className="border border-[#e5e7eb] px-2 py-2 text-center font-mono tabular-nums text-[#333]">
        {row.no}
      </td>
      <td className="border border-[#e5e7eb] px-2.5 py-2 text-[#1f2937]">{row.indikator}</td>
      <td className="border border-[#e5e7eb] px-1.5 py-1.5 text-center">
        <select
          aria-label={`Skor ${row.dimensi} ${row.indikator}`}
          value={row.skor}
          onChange={(e) => onScoreChange(row.dimensi, row.no, Number(e.target.value))}
          className={`h-[26px] w-[46px] rounded-[4px] border px-1 text-center font-mono text-[11.5px] font-semibold tabular-nums transition-colors focus:border-[#0077B6] focus:outline-none ${
            row.skor >= 4
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : row.skor >= 2
                ? 'border-amber-200 bg-amber-50 text-amber-800'
                : 'border-rose-200 bg-rose-50 text-rose-800'
          }`}
        >
          {[0, 1, 2, 3, 4, 5].map((v) => (
            <option key={v} value={v}>
              {v}
            </option>
          ))}
        </select>
      </td>
      <td className="border border-[#e5e7eb] px-2.5 py-2 text-[#374151]">{row.keterangan}</td>
      <td className="border border-[#e5e7eb] px-2.5 py-2 text-[#374151]">{row.kegiatan}</td>
      <td className="border border-[#e5e7eb] px-2 py-2 text-center font-mono tabular-nums text-[#111827]">
        {formatNilaiPlus(row.nilaiPlus)}
      </td>
      <td className="border border-[#e5e7eb] px-2 py-2 text-[#374151]">{row.pusat}</td>
      <td className="border border-[#e5e7eb] px-2 py-2 text-[#374151]">{row.provinsi}</td>
      <td className="border border-[#e5e7eb] px-2 py-2 text-[#374151]">{row.kabupaten}</td>
      <td className="border border-[#e5e7eb] px-2 py-2 text-[#374151]">{row.desa}</td>
      <td className="border border-[#e5e7eb] px-2 py-2 text-[#374151]">{row.csr}</td>
      <td className="border border-[#e5e7eb] px-2 py-2 text-[#374151]">{row.lainnya}</td>
    </tr>
  );
}

function IdmLoadingSkeleton({ year }: { year: number }) {
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 rounded-lg border border-sky-200 bg-[#f0f7ff] px-4 py-2.5 text-[12.5px] font-medium text-[#0077B6]">
        <RefreshCw className="h-4 w-4 animate-spin" aria-hidden="true" />
        <span>Memperbarui dan menghitung ulang data IDM tahun {year}...</span>
      </div>
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="space-y-3.5 lg:col-span-6">
          <div className="grid grid-cols-2 gap-3.5">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="status-skeleton h-[108px] rounded-xl" />
            ))}
          </div>
          <div className="status-skeleton h-[142px] rounded-xl" />
        </div>
        <div className="lg:col-span-6">
          <div className="status-skeleton h-[360px] rounded-xl" />
        </div>
      </div>
    </div>
  );
}

function SdgsLoadingSkeleton() {
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-[12.5px] font-medium text-emerald-700">
        <RefreshCw className="h-4 w-4 animate-spin" aria-hidden="true" />
        <span>Memperbarui data SDGs Desa...</span>
      </div>
      <div className="status-skeleton h-[104px] rounded-xl" />
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <div key={i} className="status-skeleton h-[108px] rounded-xl" />
        ))}
      </div>
    </div>
  );
}

export function StatusDesaPanel({ onModeChange }: StatusDesaPanelProps) {
  const { state } = usePortal();
  const [activeMode, setActiveMode] = useState<'idm' | 'sdgs'>('idm');
  const availableYears = useMemo(() => getIdmYears(), []);

  const kodeDesa =
    state.identity.kodeDesa && state.identity.kodeDesa !== '-'
      ? state.identity.kodeDesa
      : '3213052003';
  const kodeBps =
    state.identity.kodeBpsDesa && state.identity.kodeBpsDesa !== '-'
      ? state.identity.kodeBpsDesa
      : kodeDesa;

  // Restore last saved IDM year and snapshot synchronously on mount/refresh
  const initialStore = useMemo(() => readVillageIdmStore(kodeDesa), [kodeDesa]);
  const initialYear =
    initialStore.lastSavedYear && availableYears.includes(initialStore.lastSavedYear)
      ? initialStore.lastSavedYear
      : 2021;
  const initialSavedSnapshot = initialStore.snapshots[String(initialYear)] ?? null;

  const [selectedYear, setSelectedYear] = useState<number>(initialYear);
  const [loading, setLoading] = useState(false);
  const [errorUrl, setErrorUrl] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [notice, setNotice] = useState<{ text: string; tone: 'success' | 'info' } | null>(null);
  const [idmData, setIdmData] = useState<IdmYearData | null>(() =>
    initialSavedSnapshot ? recalculateIdmData(initialSavedSnapshot) : null
  );
  const [savedAt, setSavedAt] = useState<string>(initialSavedSnapshot?.savedAt ?? '');
  const [isDirty, setIsDirty] = useState<boolean>(false);
  const [savedYearsSet, setSavedYearsSet] = useState<Set<string>>(
    () => new Set(Object.keys(initialStore.snapshots))
  );

  const initialSdgs = useMemo(() => readSdgsStore(kodeBps), [kodeBps]);
  const [sdgsScore, setSdgsScore] = useState<number | null>(initialSdgs?.score ?? null);
  const [sdgsGoals, setSdgsGoals] = useState<SdgsGoalItem[]>(initialSdgs?.goals ?? []);
  const [sdgsSavedAt, setSdgsSavedAt] = useState<string>(initialSdgs?.savedAt ?? '');

  const noticeTimerRef = useRef<number | null>(null);
  const skipInitialFetchRef = useRef<boolean>(Boolean(initialSavedSnapshot));

  const provinsiLabel = (state.identity.provinsi || 'ACEH').toUpperCase();
  const kabupatenLabel = (state.identity.kabupaten || 'ACEH SELATAN').toUpperCase();
  const kecamatanLabel = (state.identity.kecamatan || 'BAKONGAN').toUpperCase();
  const desaLabel = (state.identity.namaDesa || 'PADANG BEURAHAN').toUpperCase();
  const sdgsEndpoint = `${SDGS_API_BASE}?location_code=${kodeBps}`;

  const showNotice = useCallback((text: string, tone: 'success' | 'info' = 'success') => {
    setNotice({ text, tone });
    if (noticeTimerRef.current !== null) {
      window.clearTimeout(noticeTimerRef.current);
    }
    noticeTimerRef.current = window.setTimeout(() => {
      setNotice(null);
      noticeTimerRef.current = null;
    }, 3500);
  }, []);

  useEffect(() => {
    return () => {
      if (noticeTimerRef.current !== null) {
        window.clearTimeout(noticeTimerRef.current);
      }
    };
  }, []);

  // Re-sync derived fields automatically via formula: Skor IDM = (IKS + IKE + IKL) / 3
  const computedIdm = useMemo(() => {
    if (!idmData) return null;
    const derived = computeIdmDerived(idmData.iks, idmData.ike, idmData.ikl);
    return {
      ...idmData,
      ...derived,
    };
  }, [idmData]);

  const switchMode = (mode: 'idm' | 'sdgs') => {
    setActiveMode(mode);
    setErrorMsg('');
    setErrorUrl('');
    onModeChange?.(mode);
  };

  const fetchIdm = useCallback(
    async (
      yearToFetch: number,
      options?: { notifySuccess?: boolean; preferSaved?: boolean; forceRefresh?: boolean }
    ) => {
      const notifySuccess = options?.notifySuccess ?? false;
      const preferSaved = options?.preferSaved ?? false;
      const forceRefresh = options?.forceRefresh ?? false;

      setErrorMsg('');
      setErrorUrl('');

      // Load saved snapshot immediately when switching years if user already saved that year
      if (preferSaved && !forceRefresh) {
        const store = readVillageIdmStore(kodeDesa);
        const saved = store.snapshots[String(yearToFetch)];
        if (saved) {
          setIdmData(recalculateIdmData(saved));
          setSavedAt(saved.savedAt ?? '');
          setIsDirty(false);
          setLoading(false);
          return;
        }
      }

      const url = `${IDM_API_BASE}/${kodeDesa}/${yearToFetch}`;
      setLoading(true);
      setIdmData(null);

      if (USE_DUMMY_DATA) {
        await new Promise((resolve) => window.setTimeout(resolve, forceRefresh ? 580 : 280));
        if (IDM_SIMULATED_ERROR_YEARS.has(yearToFetch)) {
          setErrorMsg(`ID Desa ${kodeDesa} pada tahun ${yearToFetch} tidak dapat dimuat: `);
          setErrorUrl(url);
        } else {
          const fresh = recalculateIdmData(getDummyIdmForYear(yearToFetch));
          setIdmData(fresh);
          const store = readVillageIdmStore(kodeDesa);
          const saved = store.snapshots[String(yearToFetch)];
          setSavedAt(saved?.savedAt ?? '');
          setIsDirty(forceRefresh && Boolean(saved));
          if (notifySuccess) {
            showNotice(`Data IDM tahun ${yearToFetch} berhasil diperbarui.`, 'success');
          }
        }
        setLoading(false);
        return;
      }

      try {
        const res = await fetch(url);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const json = await res.json();
        const summaries = json?.mapData?.SUMMARIES ?? {};
        const rows = Array.isArray(json?.mapData?.ROW) ? json.mapData.ROW : [];
        if (!json?.mapData || (Object.keys(summaries).length === 0 && rows.length === 0)) {
          throw new Error('Empty payload');
        }

        const normalizeDim = (val: unknown): IdmDimensi => {
          const s = String(val ?? '').toUpperCase();
          if (s.includes('IKE') || s.includes('EKONOMI')) return 'IKE';
          if (s.includes('IKL') || s.includes('EKOLOGI') || s.includes('LINGKUNGAN')) return 'IKL';
          return 'IKS';
        };

        const toItem = (
          r: Record<string, unknown>,
          idx: number,
          dim: IdmDimensi
        ): IdmIndikatorItem => ({
          no: Number(r.NO ?? idx + 1),
          dimensi: dim,
          indikator: String(r.INDIKATOR ?? '-'),
          skor: Number(r.SKOR ?? 0),
          keterangan: String(r.KETERANGAN ?? '-'),
          kegiatan: String(r.KEGIATAN ?? '-'),
          nilaiPlus: Number(r.NILAI ?? 0),
          pusat: String(r.PUSAT ?? ''),
          provinsi: String(r.PROV ?? ''),
          kabupaten: String(r.KAB ?? ''),
          desa: String(r.DESA ?? ''),
          csr: String(r.CSR ?? ''),
          lainnya: String(r.LAINNYA ?? ''),
        });

        const validRows = rows.filter(
          (r: Record<string, unknown>) =>
            r &&
            r.INDIKATOR &&
            String(r.NO ?? '').trim() !== '' &&
            !/^IK[SEL]\s+\d{4}/i.test(String(r.INDIKATOR))
        );

        const iksItems = validRows
          .filter((r: Record<string, unknown>) => normalizeDim(r.DIMENSI) === 'IKS')
          .map((r: Record<string, unknown>, i: number) => toItem(r, i, 'IKS'));
        const ikeItems = validRows
          .filter((r: Record<string, unknown>) => normalizeDim(r.DIMENSI) === 'IKE')
          .map((r: Record<string, unknown>, i: number) => toItem(r, i, 'IKE'));
        const iklItems = validRows
          .filter((r: Record<string, unknown>) => normalizeDim(r.DIMENSI) === 'IKL')
          .map((r: Record<string, unknown>, i: number) => toItem(r, i, 'IKL'));

        const calcIndex = (items: IdmIndikatorItem[]) =>
          items.length > 0 ? items.reduce((a, b) => a + b.skor, 0) / (items.length * 5) : 0;

        const iks = Number(summaries.IKS ?? calcIndex(iksItems));
        const ike = Number(summaries.IKE ?? calcIndex(ikeItems));
        const ikl = Number(summaries.IKL ?? calcIndex(iklItems));
        const derived = computeIdmDerived(iks, ike, ikl);

        setIdmData({
          tahun: yearToFetch,
          ...derived,
          indikatorIks: iksItems,
          indikatorIke: ikeItems,
          indikatorIkl: iklItems,
        });
        setSavedAt('');
        setIsDirty(forceRefresh);
        if (notifySuccess) {
          showNotice(`Data IDM tahun ${yearToFetch} berhasil diperbarui.`, 'success');
        }
      } catch {
        setErrorMsg(`ID Desa ${kodeDesa} pada tahun ${yearToFetch} tidak dapat dimuat: `);
        setErrorUrl(url);
      } finally {
        setLoading(false);
      }
    },
    [kodeDesa, showNotice]
  );

  const fetchSdgs = useCallback(
    async (options?: { notifySuccess?: boolean; preferSaved?: boolean }) => {
      const notifySuccess = options?.notifySuccess ?? false;
      const preferSaved = options?.preferSaved ?? false;

      setErrorMsg('');
      setErrorUrl('');

      if (preferSaved) {
        const cached = readSdgsStore(kodeBps);
        if (cached) {
          setSdgsScore(cached.score);
          setSdgsGoals(cached.goals);
          setSdgsSavedAt(cached.savedAt);
          setLoading(false);
          return;
        }
      }

      setLoading(true);
      setSdgsScore(null);
      setSdgsGoals([]);

      if (USE_DUMMY_DATA) {
        await new Promise((resolve) => window.setTimeout(resolve, notifySuccess ? 560 : 260));
        setSdgsScore(DUMMY_SDGS_AVERAGE);
        setSdgsGoals(DUMMY_SDGS_GOALS);
        const nowIso = new Date().toISOString();
        setSdgsSavedAt(nowIso);
        writeSdgsStore(kodeBps, {
          score: DUMMY_SDGS_AVERAGE,
          goals: DUMMY_SDGS_GOALS,
          savedAt: nowIso,
        });
        if (notifySuccess) {
          showNotice('Data SDGs Desa berhasil diperbarui.', 'success');
        }
        setLoading(false);
        return;
      }

      try {
        const res = await fetch(sdgsEndpoint);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const json = await res.json();
        const list = Array.isArray(json?.data) ? json.data : [];
        const mappedGoals: SdgsGoalItem[] = list.map((g: Record<string, unknown>, idx: number) => ({
          no: Number(g.goals ?? g.no ?? idx + 1),
          title: String(g.title ?? g.nama ?? `Tujuan ${idx + 1}`),
          score: Number(g.score ?? g.nilai ?? 0),
        }));
        const avg =
          typeof json?.average === 'number'
            ? json.average
            : mappedGoals.length > 0
              ? mappedGoals.reduce((sum, g) => sum + g.score, 0) / mappedGoals.length
              : null;
        if (avg !== null) {
          const nowIso = new Date().toISOString();
          setSdgsScore(avg);
          setSdgsGoals(mappedGoals);
          setSdgsSavedAt(nowIso);
          writeSdgsStore(kodeBps, {
            score: avg,
            goals: mappedGoals,
            savedAt: nowIso,
          });
          if (notifySuccess) {
            showNotice('Data SDGs Desa berhasil diperbarui.', 'success');
          }
        } else {
          throw new Error('Empty payload');
        }
      } catch {
        setErrorMsg(`Data SDGs untuk kode BPS ${kodeBps} tidak dapat dimuat: `);
        setErrorUrl(sdgsEndpoint);
      } finally {
        setLoading(false);
      }
    },
    [sdgsEndpoint, kodeBps, showNotice]
  );

  // Sync IDM when switching year or mode; restore saved snapshot seamlessly on refresh
  useEffect(() => {
    if (activeMode === 'idm') {
      if (skipInitialFetchRef.current) {
        skipInitialFetchRef.current = false;
        return;
      }
      void fetchIdm(selectedYear, { preferSaved: true });
    } else {
      void fetchSdgs({ preferSaved: true });
    }
  }, [activeMode, selectedYear, fetchIdm, fetchSdgs]);

  const handleScoreChange = (dimensi: IdmDimensi, no: number, nextSkor: number) => {
    setIdmData((prev) => {
      if (!prev) return prev;
      const updateList = (list: IdmIndikatorItem[]) =>
        list.map((item) => (item.no === no ? { ...item, skor: nextSkor } : item));
      const updated: IdmYearData = {
        ...prev,
        indikatorIks: dimensi === 'IKS' ? updateList(prev.indikatorIks) : prev.indikatorIks,
        indikatorIke: dimensi === 'IKE' ? updateList(prev.indikatorIke) : prev.indikatorIke,
        indikatorIkl: dimensi === 'IKL' ? updateList(prev.indikatorIkl) : prev.indikatorIkl,
      };
      return recalculateIdmData(updated);
    });
    setIsDirty(true);
  };

  const handleSaveIdm = () => {
    if (!computedIdm) return;
    const nowIso = new Date().toISOString();
    const store = readVillageIdmStore(kodeDesa);
    const snapshot: SavedIdmSnapshot = {
      ...computedIdm,
      savedAt: nowIso,
    };
    const nextStore: SavedVillageIdmStore = {
      lastSavedYear: computedIdm.tahun,
      snapshots: {
        ...store.snapshots,
        [String(computedIdm.tahun)]: snapshot,
      },
    };
    if (writeVillageIdmStore(kodeDesa, nextStore)) {
      setSavedAt(nowIso);
      setIsDirty(false);
      setSavedYearsSet(new Set(Object.keys(nextStore.snapshots)));
      showNotice(
        `Data IDM tahun ${computedIdm.tahun} berhasil disimpan (Skor: ${computedIdm.skor.toFixed(4)} — ${computedIdm.status}).`,
        'success'
      );
    } else {
      showNotice(`Gagal menyimpan data IDM tahun ${computedIdm.tahun}.`, 'info');
    }
  };

  const handleResetToDefault = () => {
    const fresh = recalculateIdmData(getDummyIdmForYear(selectedYear));
    setIdmData(fresh);
    setIsDirty(true);
    showNotice(
      `Nilai indikator tahun ${selectedYear} dikembalikan ke standar awal. Klik Simpan untuk menyimpan perubahan.`,
      'info'
    );
  };

  const progressToTarget = useMemo(() => {
    if (!computedIdm) return 0;
    if (computedIdm.status === 'MANDIRI') return 100;
    return Math.max(0, Math.min(100, (computedIdm.skor / Math.max(0.01, computedIdm.skorMinimal)) * 100));
  }, [computedIdm]);

  const statusTone = useMemo(() => {
    if (!computedIdm) return { badge: 'bg-sky-100 text-sky-800', card: 'from-[#d97706] to-[#f59e0b]' };
    switch (computedIdm.status) {
      case 'MANDIRI':
        return { badge: 'bg-emerald-100 text-emerald-800', card: 'from-[#059669] to-[#10b981]' };
      case 'MAJU':
        return { badge: 'bg-sky-100 text-sky-800', card: 'from-[#0284c7] to-[#38bdf8]' };
      case 'BERKEMBANG':
        return { badge: 'bg-amber-100 text-amber-800', card: 'from-[#d97706] to-[#f59e0b]' };
      default:
        return { badge: 'bg-rose-100 text-rose-800', card: 'from-[#dc2626] to-[#ef4444]' };
    }
  }, [computedIdm]);

  return (
    <div className="space-y-4">
      {/* Two Large Animated Banner Tabs: IDM (Blue) & SDGS (Green) */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <button
          type="button"
          onClick={() => switchMode('idm')}
          className={`status-sheen group flex h-[86px] w-full overflow-hidden rounded-xl text-left text-white transition-all duration-300 ease-out ${
            activeMode === 'idm'
              ? 'ring-2 ring-[#0077B6] ring-offset-2 shadow-[0_8px_22px_rgba(0,119,182,0.28)] -translate-y-0.5'
              : 'opacity-85 hover:-translate-y-0.5 hover:opacity-100 hover:shadow-[0_6px_18px_rgba(0,119,182,0.18)]'
          }`}
        >
          <span className="flex w-[86px] shrink-0 items-center justify-center bg-gradient-to-br from-[#004e7c] to-[#006aa8]">
            <BarChart3
              className="h-10 w-10 text-white transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-3"
              strokeWidth={2.2}
              aria-hidden="true"
            />
          </span>
          <span className="flex flex-1 flex-col justify-center bg-gradient-to-r from-[#0077B6] to-[#0284C7] px-5">
            <span className="text-[16px] font-bold tracking-[0.22em]">IDM</span>
            <span className="mt-0.5 text-[11px] font-medium text-sky-100/90">
              Indeks Desa Membangun &bull; Rumus Otomatis IKS/IKE/IKL
            </span>
          </span>
        </button>

        <button
          type="button"
          onClick={() => switchMode('sdgs')}
          className={`status-sheen group flex h-[86px] w-full overflow-hidden rounded-xl text-left text-white transition-all duration-300 ease-out ${
            activeMode === 'sdgs'
              ? 'ring-2 ring-[#059669] ring-offset-2 shadow-[0_8px_22px_rgba(5,150,105,0.28)] -translate-y-0.5'
              : 'opacity-85 hover:-translate-y-0.5 hover:opacity-100 hover:shadow-[0_6px_18px_rgba(5,150,105,0.18)]'
          }`}
        >
          <span className="flex w-[86px] shrink-0 items-center justify-center bg-gradient-to-br from-[#046c4e] to-[#059669]">
            <Recycle
              className="h-10 w-10 text-white transition-transform duration-300 group-hover:rotate-45 group-hover:scale-110"
              strokeWidth={2.2}
              aria-hidden="true"
            />
          </span>
          <span className="flex flex-1 flex-col justify-center bg-gradient-to-r from-[#059669] to-[#10b981] px-5">
            <span className="text-[16px] font-bold tracking-[0.22em]">SDGS</span>
            <span className="mt-0.5 text-[11px] font-medium text-emerald-100/90">
              18 Tujuan Pembangunan Berkelanjutan Desa
            </span>
          </span>
        </button>
      </div>

      {/* Animated Toast Notification */}
      {notice && (
        <div
          role="status"
          className={`status-toast-enter flex items-center justify-between gap-3 rounded-lg px-4 py-2.5 text-[12.5px] font-medium text-white shadow-md ${
            notice.tone === 'success' ? 'bg-[#059669]' : 'bg-[#0077B6]'
          }`}
        >
          <span className="inline-flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{notice.text}</span>
          </span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="rounded p-0.5 text-white/80 hover:bg-white/15 hover:text-white"
            aria-label="Tutup notifikasi"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Main Content Card */}
      <section className="overflow-hidden rounded-xl border border-[#e2e8f0] border-t-[3px] border-t-[#0077B6] bg-white shadow-xs">
        {activeMode === 'idm' ? (
          <>
            {/* Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#f1f5f9] bg-[#f8fbff] px-4 py-3">
              <div className="flex flex-wrap items-center gap-2">
                <label htmlFor="idm-tahun" className="mr-0.5 text-[12.5px] font-bold text-[#0f172a]">
                  IDM Tahun
                </label>
                <select
                  id="idm-tahun"
                  value={selectedYear}
                  disabled={loading}
                  onChange={(e) => setSelectedYear(Number(e.target.value))}
                  className="h-[32px] min-w-[92px] rounded-md border border-[#cbd5e1] bg-white px-2.5 font-mono text-[12.5px] font-semibold tabular-nums text-[#0f172a] shadow-2xs transition-all focus:border-[#0077B6] focus:outline-none disabled:opacity-60"
                >
                  {availableYears.map((yr) => (
                    <option key={yr} value={yr}>
                      {yr}
                      {savedYearsSet.has(String(yr)) ? ' •' : ''}
                    </option>
                  ))}
                </select>

                <button
                  type="button"
                  disabled={loading}
                  onClick={() =>
                    void fetchIdm(selectedYear, { notifySuccess: true, forceRefresh: true })
                  }
                  className="inline-flex h-[32px] items-center gap-1.5 rounded-md bg-[#059669] px-3.5 text-[12px] font-semibold text-white shadow-2xs transition-all hover:-translate-y-0.5 hover:bg-[#047857] hover:shadow-sm disabled:translate-y-0 disabled:opacity-60"
                >
                  <RefreshCw
                    className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`}
                    aria-hidden="true"
                  />
                  <span>{loading ? 'Memperbarui...' : 'Perbarui'}</span>
                </button>

                <button
                  type="button"
                  disabled={!computedIdm || loading}
                  onClick={handleSaveIdm}
                  className="inline-flex h-[32px] items-center gap-1.5 rounded-md bg-[#0077B6] px-3.5 text-[12px] font-semibold text-white shadow-2xs transition-all hover:-translate-y-0.5 hover:bg-[#006399] hover:shadow-sm disabled:translate-y-0 disabled:opacity-50"
                >
                  {savedAt && !isDirty ? (
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <Save className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  <span>Simpan</span>
                </button>

                {USE_DUMMY_DATA && isDirty && (
                  <button
                    type="button"
                    disabled={loading}
                    onClick={handleResetToDefault}
                    className="inline-flex h-[32px] items-center gap-1.5 rounded-md border border-[#cbd5e1] bg-white px-3 text-[12px] font-medium text-[#475569] transition-colors hover:bg-[#f1f5f9] hover:text-[#0f172a]"
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Reset</span>
                  </button>
                )}
              </div>

              {/* Saved Status Badge */}
              <div className="flex items-center gap-2 text-[11.5px]">
                {isDirty ? (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 font-medium text-amber-800">
                    <span className="h-2 w-2 animate-pulse rounded-full bg-amber-500" />
                    Perubahan belum disimpan
                  </span>
                ) : savedAt ? (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 font-medium text-emerald-700">
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                    Tersimpan {formatSavedTime(savedAt)}
                  </span>
                ) : (
                  <span className="text-[#64748b]">Data standar tahun {selectedYear}</span>
                )}
              </div>
            </div>

            <div className="space-y-5 p-4">
              {loading && <IdmLoadingSkeleton year={selectedYear} />}

              {!loading && errorUrl && (
                <div className="status-toast-enter rounded-lg bg-[#dc2626] px-4 py-3.5 text-[13px] leading-relaxed text-white shadow-sm">
                  <p className="font-semibold">Tidak dapat mengambil data IDM, silakan coba lagi.</p>
                  <p className="break-all text-white/90">
                    {errorMsg}
                    <a
                      href={errorUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="underline hover:text-white"
                    >
                      {errorUrl}
                    </a>
                  </p>
                </div>
              )}

              {!loading && computedIdm && (
                <>
                  {/* Top 2-column summary */}
                  <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12">
                    {/* Left: 2x2 Animated KPI Cards + Formula Bar + Target Progress + Village Identity */}
                    <div className="space-y-4 lg:col-span-6">
                      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                        {/* Card 1: Skor IDM Saat Ini */}
                        <div
                          className="status-card-enter status-sheen group relative flex min-h-[112px] items-start justify-between overflow-hidden rounded-xl bg-gradient-to-br from-[#006399] to-[#0284C7] p-4 text-white shadow-[0_4px_14px_rgba(0,119,182,0.22)] transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_10px_24px_rgba(0,119,182,0.3)]"
                          style={{ animationDelay: '0ms' }}
                        >
                          <div className="relative z-10">
                            <div className="font-mono text-[26px] font-bold leading-tight tabular-nums">
                              <AnimatedNumber value={computedIdm.skor} decimals={4} />
                            </div>
                            <div className="mt-1.5 text-[11px] font-semibold uppercase tracking-[0.05em] text-sky-100">
                              Skor IDM Saat Ini
                            </div>
                          </div>
                          <BarChart3
                            className="h-14 w-14 shrink-0 text-white/20 transition-transform duration-300 group-hover:scale-110 group-hover:rotate-6"
                            strokeWidth={2}
                            aria-hidden="true"
                          />
                          <div className="absolute inset-x-0 bottom-0 h-1 bg-white/25" />
                        </div>

                        {/* Card 2: Status IDM */}
                        <div
                          className={`status-card-enter status-sheen group relative flex min-h-[112px] items-start justify-between overflow-hidden rounded-xl bg-gradient-to-br ${statusTone.card} p-4 text-white shadow-[0_4px_14px_rgba(15,23,42,0.16)] transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_10px_24px_rgba(15,23,42,0.22)]`}
                          style={{ animationDelay: '70ms' }}
                        >
                          <div className="relative z-10">
                            <div className="text-[22px] font-bold uppercase leading-tight tracking-tight">
                              {computedIdm.status}
                            </div>
                            <div className="mt-1.5 text-[11px] font-semibold uppercase tracking-[0.05em] text-white/90">
                              Status IDM
                            </div>
                          </div>
                          <Activity
                            className="h-14 w-14 shrink-0 text-white/20 transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-6"
                            strokeWidth={2}
                            aria-hidden="true"
                          />
                          <div className="absolute inset-x-0 bottom-0 h-1 bg-white/25" />
                        </div>

                        {/* Card 3: Skor IDM Minimal */}
                        <div
                          className="status-card-enter status-sheen group relative flex min-h-[112px] items-start justify-between overflow-hidden rounded-xl bg-gradient-to-br from-[#b91c1c] to-[#ef4444] p-4 text-white shadow-[0_4px_14px_rgba(220,38,38,0.2)] transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_10px_24px_rgba(220,38,38,0.28)]"
                          style={{ animationDelay: '140ms' }}
                        >
                          <div className="relative z-10">
                            <div className="font-mono text-[26px] font-bold leading-tight tabular-nums">
                              <AnimatedNumber value={computedIdm.skorMinimal} decimals={4} />
                            </div>
                            <div className="mt-1.5 text-[11px] font-semibold uppercase tracking-[0.05em] text-rose-100">
                              Skor IDM Minimal
                            </div>
                          </div>
                          <PieChartIcon
                            className="h-14 w-14 shrink-0 text-white/20 transition-transform duration-300 group-hover:scale-110 group-hover:rotate-12"
                            strokeWidth={2}
                            aria-hidden="true"
                          />
                          <div className="absolute inset-x-0 bottom-0 h-1 bg-white/25" />
                        </div>

                        {/* Card 4: Target Status */}
                        <div
                          className="status-card-enter status-sheen group relative flex min-h-[112px] items-start justify-between overflow-hidden rounded-xl bg-gradient-to-br from-[#047857] to-[#10b981] p-4 text-white shadow-[0_4px_14px_rgba(5,150,105,0.22)] transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_10px_24px_rgba(5,150,105,0.3)]"
                          style={{ animationDelay: '210ms' }}
                        >
                          <div className="relative z-10">
                            <div className="text-[22px] font-bold uppercase leading-tight tracking-tight">
                              {computedIdm.targetStatus}
                            </div>
                            <div className="mt-1.5 text-[11px] font-semibold uppercase tracking-[0.05em] text-emerald-100">
                              Target Status
                            </div>
                          </div>
                          <TrendingUp
                            className="h-14 w-14 shrink-0 text-white/20 transition-transform duration-300 group-hover:scale-110 group-hover:translate-x-0.5"
                            strokeWidth={2}
                            aria-hidden="true"
                          />
                          <div className="absolute inset-x-0 bottom-0 h-1 bg-white/25" />
                        </div>
                      </div>

                      {/* Live Automatic Formula Breakdown + Progress toward Target */}
                      <div
                        className="status-card-enter rounded-xl border border-[#e2e8f0] bg-[#f8fbff] p-3.5"
                        style={{ animationDelay: '260ms' }}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 text-[11.5px]">
                          <span className="font-bold text-[#0f172a]">
                            Rumus Otomatis IDM
                          </span>
                          <span className="font-mono text-[11px] tabular-nums text-[#0077B6]">
                            ({computedIdm.iks.toFixed(4)} + {computedIdm.ike.toFixed(4)} +{' '}
                            {computedIdm.ikl.toFixed(4)}) / 3 ={' '}
                            <strong className="font-bold text-[#0f172a]">
                              {computedIdm.skor.toFixed(4)}
                            </strong>
                          </span>
                        </div>
                        <div className="mt-2.5">
                          <div className="mb-1 flex items-center justify-between text-[11px] text-[#475569]">
                            <span>
                              Progres menuju status{' '}
                              <strong className="text-[#0f172a]">{computedIdm.targetStatus}</strong>
                            </span>
                            <span className="font-mono font-semibold tabular-nums text-[#0f172a]">
                              {computedIdm.penambahan > 0
                                ? `kurang ${computedIdm.penambahan.toFixed(4)} poin`
                                : 'Target tercapai'}
                            </span>
                          </div>
                          <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#e2e8f0]">
                            <div
                              className="h-full rounded-full bg-gradient-to-r from-[#0077B6] via-[#0284C7] to-[#10b981] transition-all duration-700 ease-out"
                              style={{ width: `${progressToTarget}%` }}
                            />
                          </div>
                        </div>
                      </div>

                      {/* 4-row Identity Table */}
                      <div
                        className="status-card-enter overflow-hidden rounded-xl border border-[#e2e8f0]"
                        style={{ animationDelay: '300ms' }}
                      >
                        <table className="w-full border-collapse text-[12px]">
                          <tbody>
                            <tr className="bg-[#f8fbff]">
                              <td className="w-[140px] border-b border-[#e5e7eb] px-3.5 py-2.5 font-medium text-[#475569]">
                                PROVINSI
                              </td>
                              <td className="w-6 border-b border-[#e5e7eb] py-2.5 text-center text-[#94a3b8]">
                                :
                              </td>
                              <td className="border-b border-[#e5e7eb] px-3.5 py-2.5 font-semibold text-[#0f172a]">
                                {provinsiLabel}
                              </td>
                            </tr>
                            <tr className="bg-white">
                              <td className="border-b border-[#e5e7eb] px-3.5 py-2.5 font-medium text-[#475569]">
                                KABUPATEN
                              </td>
                              <td className="border-b border-[#e5e7eb] py-2.5 text-center text-[#94a3b8]">
                                :
                              </td>
                              <td className="border-b border-[#e5e7eb] px-3.5 py-2.5 font-semibold text-[#0f172a]">
                                {kabupatenLabel}
                              </td>
                            </tr>
                            <tr className="bg-[#f8fbff]">
                              <td className="border-b border-[#e5e7eb] px-3.5 py-2.5 font-medium text-[#475569]">
                                KECAMATAN
                              </td>
                              <td className="border-b border-[#e5e7eb] py-2.5 text-center text-[#94a3b8]">
                                :
                              </td>
                              <td className="border-b border-[#e5e7eb] px-3.5 py-2.5 font-semibold text-[#0f172a]">
                                {kecamatanLabel}
                              </td>
                            </tr>
                            <tr className="bg-white">
                              <td className="px-3.5 py-2.5 font-medium text-[#475569]">DESA</td>
                              <td className="py-2.5 text-center text-[#94a3b8]">:</td>
                              <td className="px-3.5 py-2.5 font-semibold text-[#0f172a]">
                                {desaLabel}
                              </td>
                            </tr>
                          </tbody>
                        </table>
                      </div>
                    </div>

                    {/* Right: Interactive 3D Donut Chart + Animated Dimension Bars */}
                    <div className="lg:col-span-6">
                      <Idm3DDonutChart
                        tahun={computedIdm.tahun}
                        iks={computedIdm.iks}
                        ike={computedIdm.ike}
                        ikl={computedIdm.ikl}
                      />
                    </div>
                  </div>

                  {/* Helper note for inline recalculation */}
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#e2e8f0] bg-[#f8fafc] px-3.5 py-2 text-[11.5px] text-[#475569]">
                    <span>
                      Ubah nilai kolom <strong className="text-[#0f172a]">SKOR (0–5)</strong> di
                      tabel untuk menguji perhitungan otomatis IKS, IKE, IKL, Skor IDM, Status, dan
                      grafik secara langsung.
                    </span>
                    <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${statusTone.badge}`}>
                      Status {computedIdm.tahun}: {computedIdm.status}
                    </span>
                  </div>

                  {/* Full 50-row IDM Indicator Table */}
                  <div className="overflow-x-auto rounded-lg border border-[#e2e8f0]">
                    <table className="w-full min-w-[1040px] border-collapse text-[11.5px]">
                      <thead>
                        <tr className="bg-[#e2e8f0] text-[10.5px] font-bold uppercase tracking-[0.02em] text-[#0f172a]">
                          <th rowSpan={2} className="w-10 border border-white px-2 py-2.5 text-center">
                            NO
                          </th>
                          <th
                            rowSpan={2}
                            className="min-w-[165px] border border-white px-2.5 py-2.5 text-center"
                          >
                            INDIKATOR IDM
                          </th>
                          <th rowSpan={2} className="w-16 border border-white px-2 py-2.5 text-center">
                            SKOR
                          </th>
                          <th
                            rowSpan={2}
                            className="min-w-[210px] border border-white px-2.5 py-2.5 text-center"
                          >
                            KETERANGAN
                          </th>
                          <th
                            rowSpan={2}
                            className="min-w-[210px] border border-white px-2.5 py-2.5 text-center"
                          >
                            KEGIATAN YANG DAPAT DILAKUKAN
                          </th>
                          <th rowSpan={2} className="w-24 border border-white px-2 py-2.5 text-center">
                            +NILAI
                          </th>
                          <th colSpan={6} className="border border-white px-2 py-2 text-center">
                            YANG DAPAT MELAKSANAKAN KEGIATAN
                          </th>
                        </tr>
                        <tr className="bg-[#e2e8f0] text-[10px] font-bold uppercase tracking-[0.02em] text-[#0f172a]">
                          <th className="w-[82px] border border-white px-1.5 py-2 text-center">
                            PUSAT
                          </th>
                          <th className="w-[88px] border border-white px-1.5 py-2 text-center">
                            PROVINSI
                          </th>
                          <th className="w-[95px] border border-white px-1.5 py-2 text-center">
                            KABUPATEN
                          </th>
                          <th className="w-[74px] border border-white px-1.5 py-2 text-center">
                            DESA
                          </th>
                          <th className="w-[54px] border border-white px-1.5 py-2 text-center">
                            CSR
                          </th>
                          <th className="w-[82px] border border-white px-1.5 py-2 text-center">
                            LAINNYA
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {/* IKS (1-35) */}
                        {computedIdm.indikatorIks.map((row, idx) =>
                          renderIndikatorRow(row, 'iks', idx % 2 === 1, handleScoreChange)
                        )}
                        <tr className="bg-[#e0f2fe]/70 font-semibold text-[#0c4a6e]">
                          <td colSpan={2} className="border border-[#e5e7eb] px-3 py-2 text-center">
                            IKS {computedIdm.tahun}
                          </td>
                          <td className="border border-[#e5e7eb] px-2 py-2 text-center font-mono tabular-nums">
                            {formatIdmFloat(computedIdm.iks)}
                          </td>
                          <td colSpan={9} className="border border-[#e5e7eb]" />
                        </tr>

                        {/* IKE (1-12) */}
                        {computedIdm.indikatorIke.map((row, idx) =>
                          renderIndikatorRow(row, 'ike', idx % 2 === 1, handleScoreChange)
                        )}
                        <tr className="bg-[#ecfccb]/70 font-semibold text-[#365314]">
                          <td colSpan={2} className="border border-[#e5e7eb] px-3 py-2 text-center">
                            IKE {computedIdm.tahun}
                          </td>
                          <td className="border border-[#e5e7eb] px-2 py-2 text-center font-mono tabular-nums">
                            {formatIdmFloat(computedIdm.ike)}
                          </td>
                          <td colSpan={9} className="border border-[#e5e7eb]" />
                        </tr>

                        {/* IKL (1-3) */}
                        {computedIdm.indikatorIkl.map((row, idx) =>
                          renderIndikatorRow(row, 'ikl', idx % 2 === 1, handleScoreChange)
                        )}
                        <tr className="bg-[#d1fae5]/70 font-semibold text-[#064e3b]">
                          <td colSpan={2} className="border border-[#e5e7eb] px-3 py-2 text-center">
                            IKL {computedIdm.tahun}
                          </td>
                          <td className="border border-[#e5e7eb] px-2 py-2 text-center font-mono tabular-nums">
                            {formatIdmFloat(computedIdm.ikl)}
                          </td>
                          <td colSpan={9} className="border border-[#e5e7eb]" />
                        </tr>
                        <tr className="bg-[#e2e8f0]/80 font-bold text-[#0f172a]">
                          <td colSpan={2} className="border border-[#cbd5e1] px-3 py-2 text-center">
                            IDM {computedIdm.tahun}
                          </td>
                          <td className="border border-[#cbd5e1] px-2 py-2 text-center font-mono tabular-nums">
                            {formatIdmFloat(computedIdm.skor)}
                          </td>
                          <td colSpan={9} className="border border-[#cbd5e1]" />
                        </tr>
                        <tr className="bg-[#e2e8f0]/80 font-bold text-[#0f172a]">
                          <td colSpan={2} className="border border-[#cbd5e1] px-3 py-2 text-center">
                            STATUS IDM {computedIdm.tahun}
                          </td>
                          <td className="border border-[#cbd5e1] px-2 py-2 text-center">
                            {formatTitleCase(computedIdm.status)}
                          </td>
                          <td colSpan={9} className="border border-[#cbd5e1]" />
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </div>
          </>
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#f1f5f9] bg-[#f8fbff] px-4 py-3">
              <button
                type="button"
                disabled={loading}
                onClick={() => void fetchSdgs({ notifySuccess: true })}
                className="inline-flex h-[32px] items-center gap-1.5 rounded-md bg-[#059669] px-3.5 text-[12px] font-semibold text-white shadow-2xs transition-all hover:-translate-y-0.5 hover:bg-[#047857] hover:shadow-sm disabled:translate-y-0 disabled:opacity-60"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`}
                  aria-hidden="true"
                />
                <span>{loading ? 'Memperbarui...' : 'Perbarui'}</span>
              </button>
              {sdgsSavedAt && (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11.5px] font-medium text-emerald-700">
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Tersimpan {formatSavedTime(sdgsSavedAt)}
                </span>
              )}
            </div>

            <div className="space-y-4 p-4">
              {loading && <SdgsLoadingSkeleton />}

              {!loading && errorUrl && (
                <div className="status-toast-enter rounded-lg bg-[#dc2626] px-4 py-3.5 text-[13px] leading-relaxed text-white">
                  <p className="font-semibold">Tidak dapat mengambil data SDGs, silakan coba lagi.</p>
                  <p className="break-all">
                    {errorMsg}
                    <a
                      href={errorUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="underline hover:text-white/90"
                    >
                      {errorUrl}
                    </a>
                  </p>
                </div>
              )}

              {!loading && sdgsScore !== null && (
                <>
                  {/* Animated Centered Summary Card */}
                  <div className="status-card-enter status-sheen rounded-xl border border-[#e2e8f0] bg-gradient-to-br from-[#f8fbff] via-white to-[#ecfdf5] px-6 py-6 text-center shadow-xs">
                    <div className="font-mono text-[38px] font-bold leading-none tabular-nums text-[#0f172a]">
                      <AnimatedNumber value={sdgsScore} decimals={2} duration={600} />
                    </div>
                    <div className="mt-2 text-[14px] font-semibold text-[#475569]">
                      Rata-rata Skor SDGs Desa
                    </div>
                    <div className="mx-auto mt-3 h-2.5 max-w-md overflow-hidden rounded-full bg-[#e2e8f0]">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-[#0077B6] to-[#10b981] transition-all duration-700 ease-out"
                        style={{ width: `${Math.max(0, Math.min(100, sdgsScore))}%` }}
                      />
                    </div>
                  </div>

                  {/* 18 Animated SDGs Desa Cards Grid */}
                  {sdgsGoals.length > 0 && (
                    <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
                      {sdgsGoals.map((goal, idx) => {
                        const meta = SDGS_META[goal.no] ?? {
                          bg: 'bg-[#0077B6]',
                          bar: 'bg-[#0077B6]',
                          icon: Building2,
                        };
                        const Icon = meta.icon;
                        const pct = Math.max(0, Math.min(100, goal.score));
                        return (
                          <div
                            key={goal.no}
                            className="status-card-enter group flex items-center gap-4 rounded-xl border border-[#e2e8f0] bg-white p-3.5 shadow-[0_1px_3px_rgba(15,23,42,0.04)] transition-all duration-300 hover:-translate-y-1 hover:border-[#94a3b8] hover:shadow-[0_10px_24px_rgba(15,23,42,0.08)]"
                            style={{ animationDelay: `${Math.min(idx * 30, 360)}ms` }}
                          >
                            <div
                              className={`flex h-[84px] w-[84px] shrink-0 flex-col justify-between rounded-lg p-1.5 text-white shadow-xs transition-transform duration-300 group-hover:scale-105 ${meta.bg}`}
                            >
                              <div className="flex items-start gap-1 leading-none">
                                <span className="font-mono text-[14px] font-bold leading-none">
                                  {goal.no}
                                </span>
                                <span className="line-clamp-3 text-[6.5px] font-bold uppercase leading-[1.15] tracking-tight">
                                  {goal.title}
                                </span>
                              </div>
                              <div className="flex items-center justify-center pb-0.5">
                                <Icon className="h-9 w-9 text-white/95 transition-transform duration-300 group-hover:scale-110" />
                              </div>
                            </div>

                            <div className="min-w-0 flex-1">
                              <div className="font-mono text-[26px] font-bold leading-tight tabular-nums text-[#0f172a]">
                                {formatSdgsScore(goal.score)}
                              </div>
                              <div className="mt-0.5 truncate text-[12px] font-medium text-[#64748b]">
                                {goal.title}
                              </div>
                              <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#e2e8f0]">
                                <div
                                  className={`h-full rounded-full transition-all duration-700 ease-out ${meta.bar}`}
                                  style={{ width: `${pct}%` }}
                                />
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </>
              )}
            </div>
          </>
        )}
      </section>
    </div>
  );
}
