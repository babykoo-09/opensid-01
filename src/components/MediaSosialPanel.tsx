import { type FormEvent, useMemo, useState } from 'react';
import {
  AtSign,
  ExternalLink,
  Facebook,
  Globe,
  Instagram,
  Linkedin,
  Lock,
  Mail,
  MessageCircle,
  Music2,
  Pencil,
  Plus,
  Search,
  Send,
  Trash2,
  Unlock,
  X,
  Youtube,
} from 'lucide-react';
import type { DataTableRecord } from './AdminDataTable';
import { ModuleSummaryCards } from './ModuleSummaryCards';

export interface SocialPlatformMeta {
  label: string;
  bgClass: string;
  render: (className?: string) => React.ReactNode;
  placeholderUrl: string;
}

export function resolveSocialBrand(name: string): SocialPlatformMeta {
  const key = (name || '').trim().toLowerCase();

  if (key.includes('face') || key === 'fb') {
    return {
      label: 'Facebook',
      bgClass: 'bg-[#1877F2] text-white',
      render: (cls = 'h-4 w-4') => <Facebook className={cls} aria-hidden="true" />,
      placeholderUrl: 'https://facebook.com/namadesa',
    };
  }
  if (key.includes('insta') || key === 'ig') {
    return {
      label: 'Instagram',
      bgClass: 'bg-gradient-to-tr from-[#F58529] via-[#DD2A7B] to-[#8134AF] text-white',
      render: (cls = 'h-4 w-4') => <Instagram className={cls} aria-hidden="true" />,
      placeholderUrl: 'https://instagram.com/namadesa',
    };
  }
  if (key.includes('twit') || key === 'x' || key.startsWith('x ') || key.includes('x/')) {
    return {
      label: 'X / Twitter',
      bgClass: 'bg-[#0F172A] text-white',
      render: () => (
        <span className="font-display text-[13px] font-bold leading-none" aria-hidden="true">
          X
        </span>
      ),
      placeholderUrl: 'https://x.com/namadesa',
    };
  }
  if (key.includes('whats') || key === 'wa') {
    return {
      label: 'WhatsApp',
      bgClass: 'bg-[#25D366] text-white',
      render: (cls = 'h-4 w-4') => <MessageCircle className={cls} aria-hidden="true" />,
      placeholderUrl: 'https://wa.me/6281234567890',
    };
  }
  if (key.includes('you') || key === 'yt') {
    return {
      label: 'YouTube',
      bgClass: 'bg-[#FF0000] text-white',
      render: (cls = 'h-4 w-4') => <Youtube className={cls} aria-hidden="true" />,
      placeholderUrl: 'https://youtube.com/@namadesa',
    };
  }
  if (key.includes('tik')) {
    return {
      label: 'TikTok',
      bgClass: 'bg-[#0F172A] text-white',
      render: (cls = 'h-4 w-4') => <Music2 className={cls} aria-hidden="true" />,
      placeholderUrl: 'https://tiktok.com/@namadesa',
    };
  }
  if (key.includes('tele') || key === 'tg') {
    return {
      label: 'Telegram',
      bgClass: 'bg-[#229ED9] text-white',
      render: (cls = 'h-4 w-4') => <Send className={cls} aria-hidden="true" />,
      placeholderUrl: 'https://t.me/namadesa',
    };
  }
  if (key.includes('linked')) {
    return {
      label: 'LinkedIn',
      bgClass: 'bg-[#0A66C2] text-white',
      render: (cls = 'h-4 w-4') => <Linkedin className={cls} aria-hidden="true" />,
      placeholderUrl: 'https://linkedin.com/company/namadesa',
    };
  }
  if (key.includes('thread')) {
    return {
      label: 'Threads',
      bgClass: 'bg-[#111827] text-white',
      render: (cls = 'h-4 w-4') => <AtSign className={cls} aria-hidden="true" />,
      placeholderUrl: 'https://threads.net/@namadesa',
    };
  }
  if (key.includes('mail') || key.includes('email')) {
    return {
      label: 'Email',
      bgClass: 'bg-[#0077B6] text-white',
      render: (cls = 'h-4 w-4') => <Mail className={cls} aria-hidden="true" />,
      placeholderUrl: 'mailto:desa@contoh.go.id',
    };
  }

  return {
    label: 'Tautan',
    bgClass: 'bg-[#475569] text-white',
    render: (cls = 'h-4 w-4') => <Globe className={cls} aria-hidden="true" />,
    placeholderUrl: 'https://...',
  };
}

const SOCIAL_SUGGESTIONS = [
  'Facebook',
  'Instagram',
  'X / Twitter',
  'WhatsApp',
  'YouTube',
  'TikTok',
  'Telegram',
  'LinkedIn',
];

interface MediaSosialPanelProps {
  records: DataTableRecord[];
  onAdd: (record: Omit<DataTableRecord, 'id'>) => void;
  onUpdate: (id: string, partial: Partial<DataTableRecord>) => void;
  onDeleteMany: (ids: string[]) => void;
}

export function MediaSosialPanel({
  records,
  onAdd,
  onUpdate,
  onDeleteMany,
}: MediaSosialPanelProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'Semua' | 'Aktif' | 'Tidak Aktif'>('Semua');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<DataTableRecord | null>(null);
  const [formNama, setFormNama] = useState('');
  const [formUrl, setFormUrl] = useState('');
  const [formStatus, setFormStatus] = useState<'Aktif' | 'Tidak Aktif'>('Aktif');
  const [deleteTargets, setDeleteTargets] = useState<string[] | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return records.filter((rec) => {
      if (statusFilter !== 'Semua' && rec.status !== statusFilter) return false;
      if (!q) return true;
      return (
        rec.nama.toLowerCase().includes(q) ||
        (rec.url ?? '').toLowerCase().includes(q)
      );
    });
  }, [records, search, statusFilter]);

  const activeCount = useMemo(
    () => records.filter((r) => r.status === 'Aktif').length,
    [records]
  );

  const allSelected =
    filtered.length > 0 && filtered.every((r) => selectedIds.includes(r.id));

  const toggleSelectAll = () => {
    if (allSelected) {
      setSelectedIds([]);
    } else {
      setSelectedIds(filtered.map((r) => r.id));
    }
  };

  const toggleSelectOne = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const openAddModal = () => {
    setEditing(null);
    setFormNama('');
    setFormUrl('');
    setFormStatus('Aktif');
    setFormOpen(true);
  };

  const openEditModal = (rec: DataTableRecord) => {
    setEditing(rec);
    setFormNama(rec.nama);
    setFormUrl(rec.url ?? '');
    setFormStatus(rec.status);
    setFormOpen(true);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleanNama = formNama.trim();
    if (!cleanNama) return;
    const cleanUrl = formUrl.trim();
    if (editing) {
      onUpdate(editing.id, {
        nama: cleanNama,
        url: cleanUrl,
        status: formStatus,
      });
    } else {
      onAdd({
        nama: cleanNama,
        url: cleanUrl,
        status: formStatus,
      });
    }
    setFormOpen(false);
  };

  const previewBrand = resolveSocialBrand(formNama);

  const inactiveCount = records.length - activeCount;
  const filledUrlCount = records.filter((r) => Boolean(r.url && r.url.trim().length > 12)).length;

  return (
    <div className="space-y-3">
      <ModuleSummaryCards
        items={[
          {
            label: 'Total Media Sosial',
            value: records.length,
            subtitle: 'kanal terdaftar',
            accent: 'green',
          },
          {
            label: 'Tautan Aktif',
            value: activeCount,
            subtitle:
              records.length > 0
                ? `${Math.round((activeCount / records.length) * 100)}% tampil di situs`
                : 'belum ada tautan',
            accent: 'blue',
            highlight: true,
          },
          {
            label: 'URL Siap Digunakan',
            value: filledUrlCount,
            subtitle: 'memiliki alamat tautan',
            accent: 'purple',
          },
          {
            label: 'Tidak Aktif',
            value: inactiveCount,
            subtitle: 'disembunyikan dari situs',
            accent: inactiveCount > 0 ? 'amber' : 'slate',
          },
        ]}
      />
      <section className="overflow-hidden rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] shadow-[0_1px_3px_rgba(0,0,0,0.06),0_1px_2px_rgba(0,0,0,0.04)]">
      {/* Header & Summary */}
      <div className="flex flex-col gap-3 border-b border-[#E2E8F0] bg-[#FAFCFF] px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
        <div>
          <h2 className="font-display text-[15px] font-bold text-[#0F172A]">
            Daftar Media Sosial
          </h2>
          <p className="mt-0.5 text-xs text-[#475569]">
            Ikon otomatis menyesuaikan nama media sosial yang dimasukkan.{' '}
            <span className="font-mono font-semibold text-[#0077B6]">
              {activeCount} aktif
            </span>{' '}
            dari {records.length} tautan.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {selectedIds.length > 0 && (
            <button
              type="button"
              onClick={() => setDeleteTargets(selectedIds)}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#DC2626] px-3.5 text-xs font-semibold text-white hover:bg-[#B91C1C] transition-colors"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Hapus ({selectedIds.length})</span>
            </button>
          )}
          <button
            type="button"
            onClick={openAddModal}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#0077B6] px-4 text-xs font-semibold text-white hover:bg-[#006399] transition-colors"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Tambah Media Sosial</span>
          </button>
        </div>
      </div>

      {/* Filter & Search Toolbar */}
      <div className="flex flex-col gap-3 border-b border-[#E2E8F0] px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5">
        <div className="flex flex-wrap items-center gap-1.5">
          {(['Semua', 'Aktif', 'Tidak Aktif'] as const).map((status) => {
            const active = statusFilter === status;
            return (
              <button
                key={status}
                type="button"
                onClick={() => {
                  setStatusFilter(status);
                  setSelectedIds([]);
                }}
                className={`min-h-[32px] rounded-full border px-3.5 text-xs font-semibold transition-colors ${
                  active
                    ? 'border-[#0077B6] bg-[#0077B6] text-white'
                    : 'border-[#CBD5E1] bg-[#F0F7FF] text-[#475569] hover:bg-[#E0EFFF] hover:text-[#0077B6]'
                }`}
              >
                {status}
              </button>
            );
          })}
        </div>

        <div className="relative w-full sm:w-64">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#64748B]"
            aria-hidden="true"
          />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama atau tautan..."
            aria-label="Cari media sosial"
            className="min-h-[36px] w-full rounded-lg border-[1.5px] border-[#CBD5E1] bg-[#FFFFFF] pl-8 pr-8 text-xs text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#0077B6] focus:outline-none"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              aria-label="Hapus pencarian"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#64748B] hover:text-[#0077B6]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Content: Desktop Table + Mobile Card List */}
      {filtered.length === 0 ? (
        <div className="px-4 py-12 text-center text-sm text-[#475569]">
          Belum ada data media sosial yang sesuai filter.
        </div>
      ) : (
        <>
          {/* Desktop Table (no Icon column — icon lives inside Nama column) */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-[#E2E8F0] bg-[#F0F7FF] text-[11px] font-bold uppercase tracking-[0.05em] text-[#475569]">
                  <th className="w-11 px-4 py-3 text-center">
                    <input
                      type="checkbox"
                      checked={allSelected}
                      onChange={toggleSelectAll}
                      aria-label="Pilih semua media sosial"
                      className="h-4 w-4 rounded border-[#CBD5E1] accent-[#0077B6]"
                    />
                  </th>
                  <th className="px-4 py-3">Nama</th>
                  <th className="px-4 py-3">Tautan</th>
                  <th className="w-32 px-4 py-3 text-center">Status</th>
                  <th className="w-36 px-4 py-3 text-center">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {filtered.map((rec) => {
                  const brand = resolveSocialBrand(rec.nama);
                  const isActive = rec.status === 'Aktif';
                  const checked = selectedIds.includes(rec.id);
                  return (
                    <tr
                      key={rec.id}
                      className={`transition-colors ${
                        checked ? 'bg-[#F0F7FF]' : 'hover:bg-[#FAFCFF]'
                      }`}
                    >
                      <td className="px-4 py-3 text-center">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleSelectOne(rec.id)}
                          aria-label={`Pilih ${rec.nama}`}
                          className="h-4 w-4 rounded border-[#CBD5E1] accent-[#0077B6]"
                        />
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <span
                            className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg shadow-xs ${brand.bgClass}`}
                            title={brand.label}
                          >
                            {brand.render('h-4 w-4')}
                          </span>
                          <span className="font-semibold text-[#0F172A] truncate">
                            {rec.nama}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        {rec.url ? (
                          <a
                            href={rec.url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex max-w-[320px] items-center gap-1.5 font-mono text-xs text-[#0077B6] hover:underline"
                          >
                            <span className="truncate">{rec.url}</span>
                            <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
                          </a>
                        ) : (
                          <span className="text-xs text-[#94A3B8]">Belum diatur</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-center">
                        <button
                          type="button"
                          onClick={() =>
                            onUpdate(rec.id, {
                              status: isActive ? 'Tidak Aktif' : 'Aktif',
                            })
                          }
                          title={`Ubah status ke ${isActive ? 'Tidak Aktif' : 'Aktif'}`}
                          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                            isActive
                              ? 'border-[#A7F3D0] bg-[#ECFDF5] text-[#059669] hover:bg-[#D1FAE5]'
                              : 'border-[#CBD5E1] bg-[#F8FAFC] text-[#475569] hover:bg-[#E2E8F0]'
                          }`}
                        >
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${
                              isActive ? 'bg-[#059669]' : 'bg-[#94A3B8]'
                            }`}
                            aria-hidden="true"
                          />
                          <span>{isActive ? 'Aktif' : 'Nonaktif'}</span>
                        </button>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEditModal(rec)}
                            title="Ubah"
                            aria-label={`Ubah ${rec.nama}`}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#CBD5E1] bg-[#FFFFFF] text-[#0077B6] hover:bg-[#F0F7FF] transition-colors"
                          >
                            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              onUpdate(rec.id, {
                                status: isActive ? 'Tidak Aktif' : 'Aktif',
                              })
                            }
                            title={isActive ? 'Nonaktifkan' : 'Aktifkan'}
                            aria-label={isActive ? `Nonaktifkan ${rec.nama}` : `Aktifkan ${rec.nama}`}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#CBD5E1] bg-[#FFFFFF] text-[#475569] hover:bg-[#F0F7FF] hover:text-[#0077B6] transition-colors"
                          >
                            {isActive ? (
                              <Unlock className="h-3.5 w-3.5" aria-hidden="true" />
                            ) : (
                              <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTargets([rec.id])}
                            title="Hapus"
                            aria-label={`Hapus ${rec.nama}`}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#FECACA] bg-[#FEF2F2] text-[#DC2626] hover:bg-[#FEE2E2] transition-colors"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile Card Layout */}
          <ul className="divide-y divide-[#E2E8F0] md:hidden">
            {filtered.map((rec) => {
              const brand = resolveSocialBrand(rec.nama);
              const isActive = rec.status === 'Aktif';
              const checked = selectedIds.includes(rec.id);
              return (
                <li
                  key={rec.id}
                  className={`p-4 space-y-3 transition-colors ${
                    checked ? 'bg-[#F0F7FF]' : 'bg-[#FFFFFF]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleSelectOne(rec.id)}
                        aria-label={`Pilih ${rec.nama}`}
                        className="h-4 w-4 shrink-0 rounded border-[#CBD5E1] accent-[#0077B6]"
                      />
                      <span
                        className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg shadow-xs ${brand.bgClass}`}
                        title={brand.label}
                      >
                        {brand.render('h-4 w-4')}
                      </span>
                      <div className="min-w-0">
                        <p className="font-semibold text-sm text-[#0F172A] truncate">
                          {rec.nama}
                        </p>
                        {rec.url ? (
                          <a
                            href={rec.url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex max-w-full items-center gap-1 font-mono text-[11px] text-[#0077B6] hover:underline"
                          >
                            <span className="truncate">{rec.url}</span>
                            <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
                          </a>
                        ) : (
                          <span className="text-[11px] text-[#94A3B8]">Tautan belum diatur</span>
                        )}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        onUpdate(rec.id, {
                          status: isActive ? 'Tidak Aktif' : 'Aktif',
                        })
                      }
                      className={`shrink-0 inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10.5px] font-semibold ${
                        isActive
                          ? 'border-[#A7F3D0] bg-[#ECFDF5] text-[#059669]'
                          : 'border-[#CBD5E1] bg-[#F8FAFC] text-[#475569]'
                      }`}
                    >
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${
                          isActive ? 'bg-[#059669]' : 'bg-[#94A3B8]'
                        }`}
                        aria-hidden="true"
                      />
                      <span>{isActive ? 'Aktif' : 'Nonaktif'}</span>
                    </button>
                  </div>

                  <div className="flex items-center justify-end gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => openEditModal(rec)}
                      className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[#CBD5E1] bg-[#FFFFFF] px-3 text-xs font-semibold text-[#0077B6] hover:bg-[#F0F7FF]"
                    >
                      <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Ubah</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTargets([rec.id])}
                      className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3 text-xs font-semibold text-[#DC2626] hover:bg-[#FEE2E2]"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Hapus</span>
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        </>
      )}

      {/* Modal: Add / Edit Social Media */}
      {formOpen && (
        <div
          className="fixed inset-0 z-[300] flex items-center justify-center bg-[#0F172A]/55 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          onClick={() => setFormOpen(false)}
        >
          <div
            className="w-full max-w-md overflow-hidden rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] shadow-[0_12px_32px_rgba(0,0,0,0.12)]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#E2E8F0] bg-[#F0F7FF] px-5 py-3.5">
              <h3 className="font-display text-sm font-bold text-[#0F172A]">
                {editing ? 'Ubah Media Sosial' : 'Tambah Media Sosial'}
              </h3>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                aria-label="Tutup dialog"
                className="rounded-lg p-1 text-[#475569] hover:bg-[#E0EFFF] hover:text-[#0077B6]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-5 space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-[#0F172A] mb-1.5">
                  Nama Media Sosial <span className="text-[#DC2626]">*</span>
                </label>
                <div className="flex items-center gap-2.5">
                  <span
                    className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg shadow-xs transition-all ${previewBrand.bgClass}`}
                    title={`Ikon otomatis: ${previewBrand.label}`}
                  >
                    {previewBrand.render('h-4 w-4')}
                  </span>
                  <input
                    type="text"
                    required
                    value={formNama}
                    onChange={(e) => setFormNama(e.target.value)}
                    placeholder="Contoh: Instagram, YouTube, TikTok..."
                    className="min-h-[40px] flex-1 rounded-lg border-[1.5px] border-[#CBD5E1] px-3 text-sm text-[#0F172A] focus:border-[#0077B6] focus:outline-none"
                  />
                </div>
                <p className="mt-1.5 text-[11px] text-[#64748B]">
                  Ikon terdeteksi otomatis: <strong className="text-[#0F172A]">{previewBrand.label}</strong>
                </p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {SOCIAL_SUGGESTIONS.map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setFormNama(s)}
                      className="rounded-full border border-[#E2E8F0] bg-[#FAFCFF] px-2.5 py-0.5 text-[11px] font-medium text-[#475569] hover:border-[#90E0EF] hover:bg-[#F0F7FF] hover:text-[#0077B6] transition-colors"
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block font-semibold text-[#0F172A] mb-1.5">
                  Tautan / URL
                </label>
                <input
                  type="text"
                  value={formUrl}
                  onChange={(e) => setFormUrl(e.target.value)}
                  placeholder={previewBrand.placeholderUrl}
                  className="min-h-[40px] w-full rounded-lg border-[1.5px] border-[#CBD5E1] px-3 font-mono text-xs text-[#0F172A] focus:border-[#0077B6] focus:outline-none"
                />
              </div>

              <div>
                <label className="block font-semibold text-[#0F172A] mb-1.5">
                  Status Tampilan
                </label>
                <div className="inline-flex rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] p-1 gap-1">
                  {(['Aktif', 'Tidak Aktif'] as const).map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => setFormStatus(opt)}
                      className={`min-h-[34px] rounded-md px-4 text-xs font-semibold transition-colors ${
                        formStatus === opt
                          ? opt === 'Aktif'
                            ? 'bg-[#059669] text-white'
                            : 'bg-[#475569] text-white'
                          : 'text-[#475569] hover:bg-[#E2E8F0]'
                      }`}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 border-t border-[#E2E8F0] pt-4">
                <button
                  type="button"
                  onClick={() => setFormOpen(false)}
                  className="min-h-[38px] rounded-lg border border-[#CBD5E1] px-4 font-semibold text-[#475569] hover:bg-[#F8FAFC]"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="min-h-[38px] rounded-lg bg-[#0077B6] px-5 font-semibold text-white hover:bg-[#006399]"
                >
                  Simpan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Delete Confirmation */}
      {deleteTargets && (
        <div
          className="fixed inset-0 z-[300] flex items-center justify-center bg-[#0F172A]/55 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          onClick={() => setDeleteTargets(null)}
        >
          <div
            className="w-full max-w-sm overflow-hidden rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] shadow-[0_12px_32px_rgba(0,0,0,0.12)]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="border-b border-[#E2E8F0] px-5 py-3.5">
              <h3 className="font-display text-sm font-bold text-[#0F172A]">
                Konfirmasi Hapus
              </h3>
            </div>
            <div className="p-5 text-sm text-[#475569]">
              Hapus <strong className="text-[#0F172A]">{deleteTargets.length}</strong> tautan media sosial yang dipilih?
            </div>
            <div className="flex items-center justify-end gap-2 border-t border-[#E2E8F0] bg-[#FAFCFF] px-5 py-3">
              <button
                type="button"
                onClick={() => setDeleteTargets(null)}
                className="min-h-[36px] rounded-lg border border-[#CBD5E1] bg-white px-4 text-xs font-semibold text-[#475569] hover:bg-[#F8FAFC]"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => {
                  onDeleteMany(deleteTargets);
                  setSelectedIds((prev) => prev.filter((id) => !deleteTargets.includes(id)));
                  setDeleteTargets(null);
                }}
                className="min-h-[36px] rounded-lg bg-[#DC2626] px-4 text-xs font-semibold text-white hover:bg-[#B91C1C]"
              >
                Ya, Hapus
              </button>
            </div>
          </div>
        </div>
      )}
      </section>
    </div>
  );
}
