import type { DataTableRecord } from './AdminDataTable';
import { formatNumberID } from '../utils/formatters';

export type SummaryAccent = 'green' | 'blue' | 'purple' | 'red' | 'amber' | 'slate';

export interface SummaryCardItem {
  label: string;
  value: string | number;
  subtitle?: string;
  accent?: SummaryAccent;
  highlight?: boolean;
}

const VALUE_COLOR_MAP: Record<SummaryAccent, string> = {
  green: 'text-[#00a65a]',
  blue: 'text-[#0077B6]',
  purple: 'text-[#605ca8]',
  red: 'text-[#dd4b39]',
  amber: 'text-[#d97706]',
  slate: 'text-[#334155]',
};

const TOP_ACCENT_MAP: Record<SummaryAccent, string> = {
  green: 'border-t-[#00a65a]',
  blue: 'border-t-[#0077B6]',
  purple: 'border-t-[#605ca8]',
  red: 'border-t-[#dd4b39]',
  amber: 'border-t-[#d97706]',
  slate: 'border-t-[#64748b]',
};

interface ModuleSummaryCardsProps {
  items: SummaryCardItem[];
  className?: string;
}

export function ModuleSummaryCards({ items, className = '' }: ModuleSummaryCardsProps) {
  if (!items.length) return null;

  const gridCols =
    items.length === 1
      ? 'grid-cols-1'
      : items.length === 2
        ? 'grid-cols-2'
        : items.length === 3
          ? 'grid-cols-1 sm:grid-cols-3'
          : 'grid-cols-2 lg:grid-cols-4';

  return (
    <div className={`grid ${gridCols} gap-3 ${className}`}>
      {items.map((item) => {
        const accent = item.accent ?? 'blue';
        const displayValue =
          typeof item.value === 'number' ? formatNumberID(item.value) : item.value;
        const borderTop = item.highlight
          ? `border-t-2 ${TOP_ACCENT_MAP[accent]}`
          : 'border-t border-t-[#E2E8F0]';

        return (
          <div
            key={item.label}
            className={`rounded-xl border border-[#E2E8F0] ${borderTop} bg-white px-4 py-3.5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition-shadow hover:shadow-[0_4px_12px_rgba(15,23,42,0.06)]`}
          >
            <p className="truncate text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              {item.label}
            </p>
            <p
              className={`mt-1.5 text-2xl font-bold leading-tight tabular-nums ${VALUE_COLOR_MAP[accent]}`}
            >
              {displayValue}
            </p>
            {item.subtitle && (
              <p className="mt-1 truncate text-[11px] text-slate-500" title={item.subtitle}>
                {item.subtitle}
              </p>
            )}
          </div>
        );
      })}
    </div>
  );
}

const GROUP_FIELD_CANDIDATES: { key: string; label: string }[] = [
  { key: 'kategori', label: 'Kategori' },
  { key: 'jenis', label: 'Jenis' },
  { key: 'tipe', label: 'Tipe' },
  { key: 'grup', label: 'Grup' },
  { key: 'keperluan', label: 'Keperluan' },
  { key: 'jabatan', label: 'Jabatan' },
  { key: 'posisi', label: 'Posisi' },
  { key: 'status', label: 'Status' },
];

export function buildTableSummaryCards(
  records: DataTableRecord[],
  contextLabel: string,
  statusLabels?: { active: string; inactive: string }
): SummaryCardItem[] {
  const total = records.length;
  const activeLabel = statusLabels?.active ?? 'Aktif';
  const inactiveLabel = statusLabels?.inactive ?? 'Tidak Aktif';
  const activeCount = records.filter((r) => r.status === 'Aktif').length;
  const inactiveCount = total - activeCount;

  // Find the most informative grouping field across records.fields
  let groupCard: SummaryCardItem | null = null;
  for (const candidate of GROUP_FIELD_CANDIDATES) {
    const counts = new Map<string, number>();
    for (const rec of records) {
      const val = rec.fields?.[candidate.key];
      if (typeof val === 'string' && val.trim() && val.trim() !== '-') {
        const clean = val.trim();
        counts.set(clean, (counts.get(clean) ?? 0) + 1);
      }
    }
    if (counts.size > 0) {
      let topName = '';
      let topCount = 0;
      counts.forEach((cnt, name) => {
        if (cnt > topCount) {
          topName = name;
          topCount = cnt;
        }
      });
      groupCard = {
        label: `Ragam ${candidate.label}`,
        value: counts.size,
        subtitle: topName ? `terbanyak: ${topName} (${topCount})` : `${candidate.label.toLowerCase()} terdaftar`,
        accent: 'purple',
      };
      break;
    }
  }

  const withExtraCount = records.filter(
    (r) => (r.keterangan && r.keterangan.trim() !== '' && r.keterangan.trim() !== '-') || (r.url && r.url.trim() !== '')
  ).length;

  const fourthCard: SummaryCardItem = groupCard
    ? {
        label: inactiveLabel,
        value: inactiveCount,
        subtitle: total > 0 ? `${Math.round((inactiveCount / total) * 100)}% dari total data` : 'belum ada data',
        accent: inactiveCount > 0 ? 'red' : 'slate',
      }
    : {
        label: 'Data Lengkap',
        value: withExtraCount,
        subtitle: total > 0 ? `dari ${formatNumberID(total)} data tercatat` : 'belum ada data',
        accent: 'purple',
      };

  const thirdCard: SummaryCardItem = groupCard ?? {
    label: inactiveLabel,
    value: inactiveCount,
    subtitle: total > 0 ? `${Math.round((inactiveCount / total) * 100)}% dari total data` : 'belum ada data',
    accent: inactiveCount > 0 ? 'red' : 'slate',
  };

  return [
    {
      label: 'Total Data',
      value: total,
      subtitle: contextLabel ? `tercatat pada ${contextLabel}` : 'seluruh entri tersimpan',
      accent: 'green',
    },
    {
      label: activeLabel,
      value: activeCount,
      subtitle: total > 0 ? `${Math.round((activeCount / total) * 100)}% berstatus ${activeLabel.toLowerCase()}` : 'belum ada data',
      accent: 'blue',
      highlight: true,
    },
    thirdCard,
    fourthCard,
  ];
}
