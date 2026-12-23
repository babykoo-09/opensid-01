import { type FormEvent, type ReactNode, useMemo, useState } from 'react';
import {
  ArrowUpDown,
  Lock,
  Pencil,
  Plus,
  Trash2,
  Unlock,
  X,
} from 'lucide-react';
import type { TableColumnDef, TableFieldDef } from '../data/adminModuleConfigs';

export interface DataTableRecord {
  id: string;
  nama: string;
  keterangan?: string;
  url?: string;
  iconKey?: string;
  status: 'Aktif' | 'Tidak Aktif';
  tanggal?: string;
  extra?: string;
  fields?: Record<string, string>;
}

interface AdminDataTableProps {
  records: DataTableRecord[];
  onAdd: (record: Omit<DataTableRecord, 'id'>) => void;
  onUpdate: (id: string, partial: Partial<DataTableRecord>) => void;
  onDeleteMany: (ids: string[]) => void;
  nameLabel?: string;
  extraLabel?: string;
  showIconColumn?: boolean;
  showUrlField?: boolean;
  renderIcon?: (record: DataTableRecord) => ReactNode;
  addButtonLabel?: string;
  columns?: TableColumnDef[];
  formFields?: TableFieldDef[];
  statusLabels?: { active: string; inactive: string };
}

function getFieldValue(row: DataTableRecord, key: string): string {
  if (key === 'nama') return row.fields?.nama ?? row.nama ?? '';
  if (key === 'keterangan') return row.fields?.keterangan ?? row.keterangan ?? '';
  if (key === 'url') return row.fields?.url ?? row.url ?? '';
  if (key === 'tanggal') return row.fields?.tanggal ?? row.tanggal ?? '';
  return row.fields?.[key] ?? '';
}

export function AdminDataTable({
  records,
  onAdd,
  onUpdate,
  onDeleteMany,
  nameLabel = 'NAMA',
  extraLabel = 'KETERANGAN',
  showIconColumn = false,
  showUrlField = false,
  renderIcon,
  addButtonLabel = 'Tambah',
  columns,
  formFields,
  statusLabels = { active: 'Aktif', inactive: 'Tidak Aktif' },
}: AdminDataTableProps) {
  const [statusFilter, setStatusFilter] = useState<'Semua' | 'Aktif' | 'Tidak Aktif'>('Semua');
  const [pageSize, setPageSize] = useState<number>(10);
  const [search, setSearch] = useState('');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const [sortField, setSortField] = useState<string>('nama');
  const [currentPage, setCurrentPage] = useState(1);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  // Modal states
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<DataTableRecord | null>(null);
  const [deleteTargetIds, setDeleteTargetIds] = useState<string[] | null>(null);

  const [formNama, setFormNama] = useState('');
  const [formKeterangan, setFormKeterangan] = useState('');
  const [formUrl, setFormUrl] = useState('');
  const [formStatus, setFormStatus] = useState<'Aktif' | 'Tidak Aktif'>('Aktif');
  const [dynamicValues, setDynamicValues] = useState<Record<string, string>>({});

  const useCustomSchema = Boolean(columns && columns.length > 0);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = records.filter((rec) => {
      const matchStatus =
        statusFilter === 'Semua' || rec.status === statusFilter;
      if (!q) return matchStatus;

      const baseMatch =
        rec.nama.toLowerCase().includes(q) ||
        (rec.keterangan ?? '').toLowerCase().includes(q) ||
        (rec.url ?? '').toLowerCase().includes(q);
      const customMatch = rec.fields
        ? Object.values(rec.fields).some((v) => v.toLowerCase().includes(q))
        : false;
      return matchStatus && (baseMatch || customMatch);
    });

    return [...list].sort((a, b) => {
      const valA =
        sortField === 'status'
          ? a.status
          : getFieldValue(a, sortField).toLowerCase();
      const valB =
        sortField === 'status'
          ? b.status
          : getFieldValue(b, sortField).toLowerCase();
      if (valA < valB) return sortDir === 'asc' ? -1 : 1;
      if (valA > valB) return sortDir === 'asc' ? 1 : -1;
      return 0;
    });
  }, [records, statusFilter, search, sortField, sortDir]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const startIdx = (safePage - 1) * pageSize;
  const paginated = filtered.slice(startIdx, startIdx + pageSize);

  const allPageSelected =
    paginated.length > 0 &&
    paginated.every((row) => selectedIds.includes(row.id));

  const toggleSelectAll = () => {
    if (allPageSelected) {
      setSelectedIds((prev) =>
        prev.filter((id) => !paginated.some((row) => row.id === id))
      );
    } else {
      const addIds = paginated.map((r) => r.id);
      setSelectedIds((prev) => Array.from(new Set([...prev, ...addIds])));
    }
  };

  const toggleSelectRow = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleSort = (field: string) => {
    if (sortField === field) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDir('asc');
    }
  };

  const openAddModal = () => {
    setEditing(null);
    setFormNama('');
    setFormKeterangan('');
    setFormUrl('');
    setFormStatus('Aktif');
    const defaults: Record<string, string> = {};
    if (formFields) {
      for (const f of formFields) {
        defaults[f.key] = f.type === 'select' && f.options?.[0] ? f.options[0] : '';
      }
    }
    setDynamicValues(defaults);
    setFormOpen(true);
  };

  const openEditModal = (rec: DataTableRecord) => {
    setEditing(rec);
    setFormNama(rec.nama);
    setFormKeterangan(rec.keterangan ?? '');
    setFormUrl(rec.url ?? '');
    setFormStatus(rec.status);
    if (formFields) {
      const filled: Record<string, string> = {};
      for (const f of formFields) {
        filled[f.key] = getFieldValue(rec, f.key);
      }
      setDynamicValues(filled);
    }
    setFormOpen(true);
  };

  const handleSaveForm = (e: FormEvent) => {
    e.preventDefault();
    if (useCustomSchema && formFields) {
      const cleaned: Record<string, string> = {};
      for (const f of formFields) {
        cleaned[f.key] = (dynamicValues[f.key] ?? '').trim();
      }
      const primaryName =
        cleaned.nama ||
        cleaned[formFields[0].key] ||
        formNama.trim() ||
        'Data Baru';

      if (editing) {
        onUpdate(editing.id, {
          nama: primaryName,
          keterangan: cleaned.keterangan ?? editing.keterangan,
          url: cleaned.url ?? editing.url,
          tanggal: cleaned.tanggal ?? editing.tanggal,
          status: formStatus,
          fields: { ...(editing.fields ?? {}), ...cleaned },
        });
      } else {
        onAdd({
          nama: primaryName,
          keterangan: cleaned.keterangan ?? '',
          url: cleaned.url ?? '',
          tanggal: cleaned.tanggal || new Date().toISOString().slice(0, 10),
          status: formStatus,
          fields: cleaned,
        });
      }
      setFormOpen(false);
      return;
    }

    if (!formNama.trim()) return;
    if (editing) {
      onUpdate(editing.id, {
        nama: formNama.trim(),
        keterangan: formKeterangan.trim(),
        url: formUrl.trim(),
        status: formStatus,
      });
    } else {
      onAdd({
        nama: formNama.trim(),
        keterangan: formKeterangan.trim(),
        url: formUrl.trim(),
        status: formStatus,
        tanggal: new Date().toISOString().slice(0, 10),
      });
    }
    setFormOpen(false);
  };

  const confirmDelete = () => {
    if (!deleteTargetIds || deleteTargetIds.length === 0) return;
    onDeleteMany(deleteTargetIds);
    setSelectedIds((prev) =>
      prev.filter((id) => !deleteTargetIds.includes(id))
    );
    setDeleteTargetIds(null);
  };

  const totalColSpan = useCustomSchema
    ? 4 + (columns?.length ?? 0)
    : showIconColumn
      ? 6
      : 6;

  return (
    <div className="bg-white rounded-sm border border-slate-200 border-t-[3px] border-t-[#00c0ef] shadow-xs">
      {/* Toolbar: + Tambah | Hapus */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 px-4 py-3">
        <button
          type="button"
          onClick={openAddModal}
          className="inline-flex items-center gap-1.5 rounded-sm bg-[#00a65a] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#008d4c] transition-colors"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{addButtonLabel}</span>
        </button>

        <button
          type="button"
          disabled={selectedIds.length === 0}
          onClick={() => setDeleteTargetIds(selectedIds)}
          className={`inline-flex items-center gap-1.5 rounded-sm px-3 py-1.5 text-xs font-semibold text-white transition-colors ${
            selectedIds.length === 0
              ? 'bg-[#e88a7d] cursor-not-allowed'
              : 'bg-[#dd4b39] hover:bg-[#c23321]'
          }`}
        >
          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
          <span>
            Hapus{selectedIds.length > 0 ? ` (${selectedIds.length})` : ''}
          </span>
        </button>
      </div>

      {/* Filter Row */}
      <div className="px-4 pt-3 pb-1">
        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value as 'Semua' | 'Aktif' | 'Tidak Aktif');
            setCurrentPage(1);
          }}
          aria-label="Filter status"
          className="w-44 rounded-sm border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-700 focus:border-[#00c0ef] focus:outline-none"
        >
          <option value="Semua">Semua</option>
          <option value="Aktif">{statusLabels.active}</option>
          <option value="Tidak Aktif">{statusLabels.inactive}</option>
        </select>
      </div>

      {/* DataTables Show / Search Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-xs text-slate-600">
        <div className="flex items-center gap-1.5">
          <span>Tampilkan</span>
          <select
            value={pageSize}
            onChange={(e) => {
              setPageSize(Number(e.target.value));
              setCurrentPage(1);
            }}
            className="rounded-sm border border-slate-300 bg-white px-2 py-1 text-xs text-slate-800 focus:border-[#00c0ef] focus:outline-none"
          >
            <option value={5}>5</option>
            <option value={10}>10</option>
            <option value={25}>25</option>
            <option value={50}>50</option>
          </select>
          <span>entri</span>
        </div>

        <div className="flex items-center gap-1.5">
          <label htmlFor="dt-search">Cari:</label>
          <input
            id="dt-search"
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setCurrentPage(1);
            }}
            placeholder="kata kunci pencarian"
            className="w-48 sm:w-56 rounded-sm border border-slate-300 bg-white px-2.5 py-1 text-xs text-slate-800 placeholder:text-slate-400 focus:border-[#00c0ef] focus:outline-none"
          />
        </div>
      </div>

      {/* Table */}
      <div className="overflow-x-auto px-4">
        <table className="w-full border-collapse border border-slate-200 text-xs">
          <thead className="bg-[#cfd4da] text-slate-800">
            <tr>
              <th className="w-9 border border-slate-200 px-2 py-2.5 text-center">
                <input
                  type="checkbox"
                  checked={allPageSelected}
                  onChange={toggleSelectAll}
                  aria-label="Pilih semua baris"
                />
              </th>
              <th className="w-12 border border-slate-200 px-2 py-2.5 text-center font-bold">
                NO
              </th>
              <th className="w-28 border border-slate-200 px-2 py-2.5 text-center font-bold">
                AKSI
              </th>

              {useCustomSchema && columns ? (
                columns.map((col) => (
                  <th
                    key={col.key}
                    className={`border border-slate-200 px-3 py-2.5 font-bold whitespace-nowrap ${
                      col.align === 'center'
                        ? 'text-center'
                        : col.align === 'right'
                          ? 'text-right'
                          : 'text-left'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => handleSort(col.key)}
                      className="inline-flex w-full items-center justify-between gap-1 hover:text-slate-950"
                    >
                      <span>{col.label}</span>
                      <ArrowUpDown className="h-3 w-3 shrink-0 text-slate-500" aria-hidden="true" />
                    </button>
                  </th>
                ))
              ) : (
                <>
                  <th className="border border-slate-200 px-3 py-2.5 text-left font-bold">
                    <button
                      type="button"
                      onClick={() => handleSort('nama')}
                      className="inline-flex w-full items-center justify-between gap-1 hover:text-slate-950"
                    >
                      <span>{nameLabel}</span>
                      <ArrowUpDown className="h-3 w-3 text-slate-500" aria-hidden="true" />
                    </button>
                  </th>
                  {!showIconColumn && (
                    <th className="border border-slate-200 px-3 py-2.5 text-left font-bold">
                      {extraLabel}
                    </th>
                  )}
                  {showIconColumn && (
                    <th className="w-20 border border-slate-200 px-2 py-2.5 text-center font-bold">
                      ICON
                    </th>
                  )}
                </>
              )}

              <th className="w-28 border border-slate-200 px-2 py-2.5 text-center font-bold">
                <button
                  type="button"
                  onClick={() => handleSort('status')}
                  className="inline-flex w-full items-center justify-center gap-1 hover:text-slate-950"
                >
                  <span>STATUS</span>
                  <ArrowUpDown className="h-3 w-3 text-slate-500" aria-hidden="true" />
                </button>
              </th>
            </tr>
          </thead>

          <tbody>
            {paginated.length === 0 ? (
              <tr>
                <td
                  colSpan={totalColSpan}
                  className="border border-slate-200 px-4 py-10 text-center text-slate-500"
                >
                  Tidak ada data yang cocok. Tekan tombol <strong>+ {addButtonLabel}</strong> untuk menambahkan data baru.
                </td>
              </tr>
            ) : (
              paginated.map((row, idx) => {
                const isSelected = selectedIds.includes(row.id);
                const isActive = row.status === 'Aktif';
                return (
                  <tr
                    key={row.id}
                    className={
                      idx % 2 === 1 ? 'bg-slate-200/70' : 'bg-white'
                    }
                  >
                    <td className="border border-slate-200 px-2 py-2 text-center">
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => toggleSelectRow(row.id)}
                        aria-label={`Pilih ${row.nama}`}
                      />
                    </td>
                    <td className="border border-slate-200 px-2 py-2 text-center font-mono tabular-nums text-slate-700">
                      {startIdx + idx + 1}
                    </td>
                    <td className="border border-slate-200 px-2 py-2">
                      <div className="flex items-center justify-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEditModal(row)}
                          className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-[#f39c12] text-white hover:bg-[#e08e0b] transition-colors"
                          title="Ubah Data"
                          aria-label={`Ubah ${row.nama}`}
                        >
                          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            onUpdate(row.id, {
                              status: isActive ? 'Tidak Aktif' : 'Aktif',
                            })
                          }
                          className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-[#0f1f40] text-white hover:bg-[#081226] transition-colors"
                          title={isActive ? `Ubah ke ${statusLabels.inactive}` : `Ubah ke ${statusLabels.active}`}
                          aria-label={isActive ? `Nonaktifkan ${row.nama}` : `Aktifkan ${row.nama}`}
                        >
                          {isActive ? (
                            <Unlock className="h-3.5 w-3.5" aria-hidden="true" />
                          ) : (
                            <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={() => setDeleteTargetIds([row.id])}
                          className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-[#d81b60] text-white hover:bg-[#b81651] transition-colors"
                          title="Hapus Data"
                          aria-label={`Hapus ${row.nama}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </td>

                    {useCustomSchema && columns ? (
                      columns.map((col) => {
                        const val = getFieldValue(row, col.key);
                        return (
                          <td
                            key={col.key}
                            className={`border border-slate-200 px-3 py-2 text-slate-800 ${
                              col.mono ? 'font-mono tabular-nums whitespace-nowrap' : ''
                            } ${
                              col.align === 'center'
                                ? 'text-center'
                                : col.align === 'right'
                                  ? 'text-right'
                                  : 'text-left'
                            } ${col.key === 'nama' ? 'font-medium text-slate-900' : ''}`}
                          >
                            {val || '-'}
                          </td>
                        );
                      })
                    ) : (
                      <>
                        <td className="border border-slate-200 px-3 py-2 text-slate-900 font-medium">
                          <div>{row.nama}</div>
                          {row.url && showIconColumn && (
                            <div className="text-[11px] font-normal text-slate-500 truncate max-w-xs">
                              {row.url}
                            </div>
                          )}
                        </td>
                        {!showIconColumn && (
                          <td className="border border-slate-200 px-3 py-2 text-slate-600">
                            {row.keterangan || row.url || '-'}
                          </td>
                        )}
                        {showIconColumn && (
                          <td className="border border-slate-200 px-2 py-2 text-center">
                            <div className="flex items-center justify-center">
                              {renderIcon ? renderIcon(row) : '-'}
                            </div>
                          </td>
                        )}
                      </>
                    )}

                    <td className="border border-slate-200 px-2 py-2 text-center">
                      <button
                        type="button"
                        onClick={() =>
                          onUpdate(row.id, {
                            status: isActive ? 'Tidak Aktif' : 'Aktif',
                          })
                        }
                        title={`Klik untuk ubah ke ${isActive ? statusLabels.inactive : statusLabels.active}`}
                        className={`inline-block cursor-pointer rounded-sm px-2 py-0.5 text-[10.5px] font-bold text-white whitespace-nowrap transition-opacity hover:opacity-85 ${
                          isActive ? 'bg-[#00a65a]' : 'bg-[#dd4b39]'
                        }`}
                      >
                        {isActive ? statusLabels.active : statusLabels.inactive}
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination Footer */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-xs text-slate-600">
        <p>
          {filtered.length === 0
            ? 'Menampilkan 0 entri'
            : `Menampilkan ${startIdx + 1} sampai ${Math.min(
                startIdx + pageSize,
                filtered.length
              )} dari ${filtered.length} entri`}
        </p>

        <div className="inline-flex items-center border border-slate-200 rounded-lg overflow-hidden shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <button
            type="button"
            disabled={safePage <= 1}
            onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
            className="px-3 py-1.5 bg-white hover:bg-slate-50 disabled:text-slate-400 border-r border-slate-200 transition-colors"
          >
            Sebelumnya
          </button>
          {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => (
            <button
              key={page}
              type="button"
              onClick={() => setCurrentPage(page)}
              className={`px-3 py-1.5 border-r border-slate-200 font-semibold tabular-nums transition-colors ${
                page === safePage
                  ? 'bg-[#0077B6] text-white'
                  : 'bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              {page}
            </button>
          ))}
          <button
            type="button"
            disabled={safePage >= totalPages}
            onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
            className="px-3 py-1.5 bg-white hover:bg-slate-50 disabled:text-slate-400 transition-colors"
          >
            Selanjutnya
          </button>
        </div>
      </div>

      {/* Add / Edit Modal */}
      {formOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[2px] p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setFormOpen(false)}
        >
          <div
            className="w-full max-w-md max-h-[90vh] flex flex-col rounded-xl bg-white border border-slate-200 shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between bg-[#0077B6] px-5 py-3.5 text-white shrink-0">
              <h3 className="text-sm font-bold">
                {editing ? 'Ubah Data' : addButtonLabel}
              </h3>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="rounded p-1 hover:bg-white/15"
                aria-label="Tutup form"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleSaveForm} className="overflow-y-auto p-4 space-y-3 text-xs">
              {useCustomSchema && formFields ? (
                formFields.map((field) => (
                  <div key={field.key}>
                    <label className="block font-semibold text-slate-700 mb-1">
                      {field.label}
                    </label>
                    {field.type === 'textarea' ? (
                      <textarea
                        rows={2}
                        required={field.required}
                        value={dynamicValues[field.key] ?? ''}
                        onChange={(e) =>
                          setDynamicValues((prev) => ({
                            ...prev,
                            [field.key]: e.target.value,
                          }))
                        }
                        placeholder={field.placeholder}
                        className="w-full rounded-sm border border-slate-300 px-3 py-2 text-sm focus:border-[#605ca8] focus:outline-none"
                      />
                    ) : field.type === 'select' ? (
                      <select
                        value={dynamicValues[field.key] ?? field.options?.[0] ?? ''}
                        onChange={(e) =>
                          setDynamicValues((prev) => ({
                            ...prev,
                            [field.key]: e.target.value,
                          }))
                        }
                        className="w-full rounded-sm border border-slate-300 bg-white px-3 py-2 text-sm focus:border-[#605ca8] focus:outline-none"
                      >
                        {(field.options ?? []).map((opt) => (
                          <option key={opt} value={opt}>
                            {opt}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <input
                        type={field.type ?? 'text'}
                        required={field.required}
                        value={dynamicValues[field.key] ?? ''}
                        onChange={(e) =>
                          setDynamicValues((prev) => ({
                            ...prev,
                            [field.key]: e.target.value,
                          }))
                        }
                        placeholder={field.placeholder}
                        className="w-full rounded-sm border border-slate-300 px-3 py-2 text-sm focus:border-[#605ca8] focus:outline-none"
                      />
                    )}
                  </div>
                ))
              ) : (
                <>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      {nameLabel}
                    </label>
                    <input
                      type="text"
                      required
                      value={formNama}
                      onChange={(e) => setFormNama(e.target.value)}
                      className="w-full rounded-sm border border-slate-300 px-3 py-2 text-sm focus:border-[#605ca8] focus:outline-none"
                    />
                  </div>

                  {(showUrlField || editing?.url) && (
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">
                        Tautan / URL
                      </label>
                      <input
                        type="text"
                        value={formUrl}
                        onChange={(e) => setFormUrl(e.target.value)}
                        placeholder="https://..."
                        className="w-full rounded-sm border border-slate-300 px-3 py-2 text-sm focus:border-[#605ca8] focus:outline-none"
                      />
                    </div>
                  )}

                  {!showIconColumn && (
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">
                        {extraLabel}
                      </label>
                      <textarea
                        rows={2}
                        value={formKeterangan}
                        onChange={(e) => setFormKeterangan(e.target.value)}
                        className="w-full rounded-sm border border-slate-300 px-3 py-2 text-sm focus:border-[#605ca8] focus:outline-none"
                      />
                    </div>
                  )}
                </>
              )}

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Status
                </label>
                <select
                  value={formStatus}
                  onChange={(e) =>
                    setFormStatus(e.target.value as 'Aktif' | 'Tidak Aktif')
                  }
                  className="w-full rounded-sm border border-slate-300 bg-white px-3 py-2 text-sm focus:border-[#605ca8] focus:outline-none"
                >
                  <option value="Aktif">{statusLabels.active}</option>
                  <option value="Tidak Aktif">{statusLabels.inactive}</option>
                </select>
              </div>

              <div className="flex items-center justify-end gap-2 border-t border-slate-200 pt-3">
                <button
                  type="button"
                  onClick={() => setFormOpen(false)}
                  className="rounded-sm border border-slate-300 bg-white px-3 py-1.5 font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="rounded-sm bg-[#00a65a] px-4 py-1.5 font-semibold text-white hover:bg-[#008d4c]"
                >
                  Simpan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Confirm Delete Modal */}
      {deleteTargetIds && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[2px] p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setDeleteTargetIds(null)}
        >
          <div
            className="w-full max-w-sm rounded-xl bg-white border border-slate-200 shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-[#dc2626] px-5 py-3.5 text-sm font-bold text-white">
              Konfirmasi Hapus
            </div>
            <div className="p-4 text-sm text-slate-700 space-y-4">
              <p>
                Hapus <strong>{deleteTargetIds.length}</strong> data terpilih? Tindakan ini tidak dapat dibatalkan.
              </p>
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setDeleteTargetIds(null)}
                  className="rounded-sm border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={confirmDelete}
                  className="rounded-sm bg-[#dd4b39] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#c23321]"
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
