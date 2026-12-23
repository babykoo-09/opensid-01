import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowDown,
  ArrowUp,
  Check,
  ExternalLink,
  Eye,
  EyeOff,
  Home,
  Image as ImageIcon,
  Layers,
  Megaphone,
  Monitor,
  Newspaper,
  Palette,
  Plus,
  RotateCcw,
  Save,
  Search,
  Smartphone,
  Trash2,
  Undo2,
  Upload,
} from 'lucide-react';
import { usePortal } from '../context/PortalContext';
import { formatVillageDisplayName, useAppSettings } from '../utils/appSettings';
import { OpenSidLogo } from './OpenSidLogo';
import { PublicTickerBar } from './PublicTickerBar';
import { PublicHeroSlider } from './PublicHeroSlider';
import {
  FONT_OPTIONS,
  RADIUS_OPTIONS,
  THEME_PRESETS,
  TICKER_PRESETS,
  type CardRadius,
  type SliderHeight,
  type TickerPreset,
  type TickerSpeed,
  type WebAppearanceConfig,
  type WebFontFamily,
  type WebSlideItem,
  type WebTickerItem,
  cloneAppearance,
  getRadiusPx,
  loadWebAppearance,
  resetWebAppearance,
  saveWebAppearance,
} from '../utils/webAppearance';
import { formatArticleDate, formatNumberID } from '../utils/formatters';

export type AppearanceTab = 'slider' | 'teks-berjalan' | 'tema';

interface WebAppearanceEditorProps {
  initialTab?: AppearanceTab;
  onNotify: (message: string) => void;
}

export function WebAppearanceEditor({
  initialTab = 'slider',
  onNotify,
}: WebAppearanceEditorProps) {
  const { state } = usePortal();
  const { app } = useAppSettings();

  const [published, setPublished] = useState<WebAppearanceConfig>(() => loadWebAppearance());
  const [draft, setDraft] = useState<WebAppearanceConfig>(() => cloneAppearance(loadWebAppearance()));
  const [activeTab, setActiveTab] = useState<AppearanceTab>(initialTab);
  const [previewDevice, setPreviewDevice] = useState<'desktop' | 'mobile'>('desktop');
  const [expandedSlideId, setExpandedSlideId] = useState<string | null>(
    () => loadWebAppearance().slider.slides[0]?.id ?? null
  );
  const [newTickerText, setNewTickerText] = useState('');

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  const isDirty = useMemo(() => {
    const a = { ...published, updatedAt: undefined };
    const b = { ...draft, updatedAt: undefined };
    return JSON.stringify(a) !== JSON.stringify(b);
  }, [published, draft]);

  const villageTitle = useMemo(() => {
    const raw = state.identity.namaDesa?.trim() || '';
    if (!raw || raw.toLowerCase() === 'website resmi desa') {
      return app.sebutanDesa;
    }
    return formatVillageDisplayName(raw, app.sebutanDesa);
  }, [state.identity.namaDesa, app.sebutanDesa]);

  const handleSave = () => {
    const saved = saveWebAppearance(draft);
    setPublished(cloneAppearance(saved));
    setDraft(cloneAppearance(saved));
    onNotify('Tampilan website berhasil disimpan dan diterapkan ke halaman publik.');
  };

  const handleDiscard = () => {
    setDraft(cloneAppearance(published));
    onNotify('Perubahan draf dibatalkan.');
  };

  const handleResetDefault = () => {
    const saved = resetWebAppearance();
    setPublished(cloneAppearance(saved));
    setDraft(cloneAppearance(saved));
    setExpandedSlideId(saved.slider.slides[0]?.id ?? null);
    onNotify('Tampilan website dikembalikan ke pengaturan awal.');
  };

  // --- Slider helpers ---
  const addSlide = () => {
    const newSlide: WebSlideItem = {
      id: `slide-${Date.now()}`,
      title: `Informasi Penting ${villageTitle}`,
      subtitle: 'Tambahkan ringkasan informasi atau pengumuman utama di sini.',
      imageUrl: '',
      buttonLabel: 'Selengkapnya',
      buttonUrl: '/',
      active: true,
    };
    setDraft((prev) => ({
      ...prev,
      slider: {
        ...prev.slider,
        slides: [...prev.slider.slides, newSlide],
      },
    }));
    setExpandedSlideId(newSlide.id);
  };

  const updateSlide = (id: string, partial: Partial<WebSlideItem>) => {
    setDraft((prev) => ({
      ...prev,
      slider: {
        ...prev.slider,
        slides: prev.slider.slides.map((s) => (s.id === id ? { ...s, ...partial } : s)),
      },
    }));
  };

  const deleteSlide = (id: string) => {
    setDraft((prev) => ({
      ...prev,
      slider: {
        ...prev.slider,
        slides: prev.slider.slides.filter((s) => s.id !== id),
      },
    }));
    if (expandedSlideId === id) setExpandedSlideId(null);
  };

  const moveSlide = (idx: number, dir: -1 | 1) => {
    setDraft((prev) => {
      const list = [...prev.slider.slides];
      const target = idx + dir;
      if (target < 0 || target >= list.length) return prev;
      [list[idx], list[target]] = [list[target], list[idx]];
      return { ...prev, slider: { ...prev.slider, slides: list } };
    });
  };

  const handleSlideImageUpload = (slideId: string, file?: File) => {
    if (!file) return;
    if (file.size > 1024 * 1024 * 2) {
      onNotify('Ukuran gambar maksimal 2 MB agar penyimpanan peramban tetap ringan.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        updateSlide(slideId, { imageUrl: reader.result });
      }
    };
    reader.readAsDataURL(file);
  };

  // --- Ticker helpers ---
  const addTickerItem = () => {
    const clean = newTickerText.trim();
    if (!clean) return;
    const item: WebTickerItem = {
      id: `tick-${Date.now()}`,
      text: clean,
      active: true,
    };
    setDraft((prev) => ({
      ...prev,
      ticker: {
        ...prev.ticker,
        items: [...prev.ticker.items, item],
      },
    }));
    setNewTickerText('');
  };

  const updateTickerItem = (id: string, partial: Partial<WebTickerItem>) => {
    setDraft((prev) => ({
      ...prev,
      ticker: {
        ...prev.ticker,
        items: prev.ticker.items.map((t) => (t.id === id ? { ...t, ...partial } : t)),
      },
    }));
  };

  const deleteTickerItem = (id: string) => {
    setDraft((prev) => ({
      ...prev,
      ticker: {
        ...prev.ticker,
        items: prev.ticker.items.filter((t) => t.id !== id),
      },
    }));
  };

  const moveTickerItem = (idx: number, dir: -1 | 1) => {
    setDraft((prev) => {
      const list = [...prev.ticker.items];
      const target = idx + dir;
      if (target < 0 || target >= list.length) return prev;
      [list[idx], list[target]] = [list[target], list[idx]];
      return { ...prev, ticker: { ...prev.ticker, items: list } };
    });
  };

  const previewRadius = getRadiusPx(draft.theme.cardRadius);
  const previewArticles = state.articles.slice(0, previewDevice === 'mobile' ? 2 : 4);

  const tabs: { id: AppearanceTab; label: string; icon: typeof Layers }[] = [
    { id: 'slider', label: 'Slider', icon: Layers },
    { id: 'teks-berjalan', label: 'Teks Berjalan', icon: Megaphone },
    { id: 'tema', label: 'Tema', icon: Palette },
  ];

  return (
    <div className="space-y-4">
      {/* Studio Top Bar */}
      <div className="flex flex-col gap-3 rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] px-4 py-3 sm:flex-row sm:items-center sm:justify-between shadow-[0_1px_3px_rgba(0,0,0,0.06)]">
        <div className="flex flex-wrap items-center gap-2.5">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${
              isDirty
                ? 'border-[#FDE68A] bg-[#FFFBEB] text-[#D97706]'
                : 'border-[#A7F3D0] bg-[#ECFDF5] text-[#059669]'
            }`}
          >
            <span
              className={`h-2 w-2 rounded-full ${
                isDirty ? 'bg-[#D97706]' : 'bg-[#059669]'
              }`}
              aria-hidden="true"
            />
            {isDirty ? 'Ada perubahan belum disimpan' : 'Sudah tersimpan di web publik'}
          </span>
          <span className="text-xs text-[#475569] hidden md:inline">
            Klik bagian pada pratinjau untuk langsung mengubah pengaturannya.
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleResetDefault}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#CBD5E1] bg-[#FFFFFF] px-3 text-xs font-semibold text-[#475569] hover:bg-[#F8FAFC] transition-colors"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Default</span>
          </button>
          <button
            type="button"
            onClick={handleDiscard}
            disabled={!isDirty}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#CBD5E1] bg-[#FFFFFF] px-3 text-xs font-semibold text-[#475569] hover:bg-[#F8FAFC] disabled:opacity-45 disabled:cursor-not-allowed transition-colors"
          >
            <Undo2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Batalkan</span>
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={!isDirty}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-[#0077B6] px-4 text-xs font-semibold text-white hover:bg-[#006399] disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            <Save className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Simpan &amp; Terapkan</span>
          </button>
        </div>
      </div>

      {/* Main Split Studio: Left Editor | Right Live Preview */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[410px_minmax(0,1fr)] items-start">
        {/* LEFT: Editor Panel */}
        <section className="overflow-hidden rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] shadow-[0_1px_3px_rgba(0,0,0,0.06)] xl:sticky xl:top-20">
          {/* Exact 3 tabs from user screenshot: Slider | Teks Berjalan | Tema */}
          <div className="grid grid-cols-3 border-b border-[#E2E8F0] bg-[#F8FAFC]">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex min-h-[46px] items-center justify-center gap-1.5 border-b-2 px-2 text-xs font-semibold transition-colors ${
                    isActive
                      ? 'border-[#0077B6] bg-[#FFFFFF] text-[#0077B6]'
                      : 'border-transparent text-[#475569] hover:bg-[#F0F7FF] hover:text-[#0077B6]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span className="truncate">{tab.label}</span>
                </button>
              );
            })}
          </div>

          <div className="max-h-[calc(100vh-220px)] overflow-y-auto p-4 sm:p-5 space-y-5">
            {/* === TAB 1: SLIDER === */}
            {activeTab === 'slider' && (
              <>
                <div className="flex items-center justify-between gap-3 rounded-lg border border-[#E2E8F0] bg-[#FAFCFF] px-3.5 py-3">
                  <div>
                    <p className="text-xs font-bold text-[#0F172A]">Tampilkan Slider</p>
                    <p className="text-[11px] text-[#475569]">Banner utama di halaman beranda publik</p>
                  </div>
                  <div className="inline-flex rounded-lg border border-[#CBD5E1] bg-white p-0.5">
                    {([true, false] as const).map((val) => (
                      <button
                        key={String(val)}
                        type="button"
                        onClick={() =>
                          setDraft((prev) => ({
                            ...prev,
                            slider: { ...prev.slider, enabled: val },
                          }))
                        }
                        className={`rounded-md px-3 py-1 text-[11px] font-semibold transition-colors ${
                          draft.slider.enabled === val
                            ? val
                              ? 'bg-[#059669] text-white'
                              : 'bg-[#475569] text-white'
                            : 'text-[#475569] hover:bg-[#F0F7FF]'
                        }`}
                      >
                        {val ? 'Ya' : 'Tidak'}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div>
                    <label className="block font-semibold text-[#0F172A] mb-1.5">
                      Autoplay
                    </label>
                    <div className="inline-flex w-full rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] p-0.5">
                      {([true, false] as const).map((val) => (
                        <button
                          key={String(val)}
                          type="button"
                          onClick={() =>
                            setDraft((prev) => ({
                              ...prev,
                              slider: { ...prev.slider, autoplay: val },
                            }))
                          }
                          className={`flex-1 rounded-md py-1.5 text-[11px] font-semibold transition-colors ${
                            draft.slider.autoplay === val
                              ? 'bg-[#0077B6] text-white'
                              : 'text-[#475569]'
                          }`}
                        >
                          {val ? 'Aktif' : 'Mati'}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <label className="block font-semibold text-[#0F172A] mb-1.5">
                      Interval (detik)
                    </label>
                    <select
                      value={draft.slider.intervalSec}
                      onChange={(e) =>
                        setDraft((prev) => ({
                          ...prev,
                          slider: { ...prev.slider, intervalSec: Number(e.target.value) || 5 },
                        }))
                      }
                      className="min-h-[34px] w-full rounded-lg border-[1.5px] border-[#CBD5E1] bg-white px-2.5 text-xs text-[#0F172A] focus:border-[#0077B6] focus:outline-none"
                    >
                      {[3, 5, 7, 10].map((sec) => (
                        <option key={sec} value={sec}>
                          {sec} detik
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="text-xs">
                  <label className="block font-semibold text-[#0F172A] mb-1.5">
                    Tinggi Banner Slider
                  </label>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(
                      [
                        { id: 'compact', label: 'Ringkas' },
                        { id: 'standard', label: 'Standar' },
                        { id: 'tall', label: 'Tinggi' },
                      ] as { id: SliderHeight; label: string }[]
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() =>
                          setDraft((prev) => ({
                            ...prev,
                            slider: { ...prev.slider, height: opt.id },
                          }))
                        }
                        className={`min-h-[34px] rounded-lg border text-[11px] font-semibold transition-colors ${
                          draft.slider.height === opt.id
                            ? 'border-[#0077B6] bg-[#0077B6] text-white'
                            : 'border-[#CBD5E1] bg-[#FFFFFF] text-[#475569] hover:bg-[#F0F7FF]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-[#475569]">
                      Daftar Slide ({draft.slider.slides.length})
                    </h3>
                    <button
                      type="button"
                      onClick={addSlide}
                      className="inline-flex items-center gap-1 rounded-lg bg-[#0077B6] px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-[#006399]"
                    >
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Tambah Slide</span>
                    </button>
                  </div>

                  {draft.slider.slides.length === 0 ? (
                    <p className="rounded-lg border border-dashed border-[#CBD5E1] py-6 text-center text-xs text-[#64748B]">
                      Belum ada slide banner.
                    </p>
                  ) : (
                    <div className="space-y-2.5">
                      {draft.slider.slides.map((slide, idx) => {
                        const isOpen = expandedSlideId === slide.id;
                        return (
                          <div
                            key={slide.id}
                            className="overflow-hidden rounded-lg border border-[#E2E8F0] bg-[#FFFFFF]"
                          >
                            <div className="flex items-center justify-between gap-2 bg-[#FAFCFF] px-3 py-2">
                              <button
                                type="button"
                                onClick={() => setExpandedSlideId(isOpen ? null : slide.id)}
                                className="min-w-0 flex-1 text-left"
                              >
                                <span className="block truncate text-xs font-semibold text-[#0F172A]">
                                  {idx + 1}. {slide.title || 'Slide Tanpa Judul'}
                                </span>
                                <span className="text-[10.5px] text-[#64748B]">
                                  {slide.active ? 'Aktif' : 'Disembunyikan'}
                                </span>
                              </button>
                              <div className="flex items-center gap-1 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => moveSlide(idx, -1)}
                                  disabled={idx === 0}
                                  aria-label="Geser naik"
                                  className="rounded p-1 text-[#475569] hover:bg-[#E0EFFF] disabled:opacity-30"
                                >
                                  <ArrowUp className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => moveSlide(idx, 1)}
                                  disabled={idx === draft.slider.slides.length - 1}
                                  aria-label="Geser turun"
                                  className="rounded p-1 text-[#475569] hover:bg-[#E0EFFF] disabled:opacity-30"
                                >
                                  <ArrowDown className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => updateSlide(slide.id, { active: !slide.active })}
                                  aria-label={slide.active ? 'Sembunyikan slide' : 'Tampilkan slide'}
                                  className={`rounded p-1 ${
                                    slide.active ? 'text-[#059669] hover:bg-[#ECFDF5]' : 'text-[#94A3B8] hover:bg-[#F1F5F9]'
                                  }`}
                                >
                                  {slide.active ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => deleteSlide(slide.id)}
                                  aria-label="Hapus slide"
                                  className="rounded p-1 text-[#DC2626] hover:bg-[#FEF2F2]"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </div>

                            {isOpen && (
                              <div className="space-y-2.5 border-t border-[#E2E8F0] p-3 text-xs">
                                <div>
                                  <label className="block font-semibold text-[#475569] mb-1">Judul</label>
                                  <input
                                    type="text"
                                    value={slide.title}
                                    onChange={(e) => updateSlide(slide.id, { title: e.target.value })}
                                    className="w-full rounded-lg border border-[#CBD5E1] px-2.5 py-1.5 text-xs text-[#0F172A]"
                                  />
                                </div>
                                <div>
                                  <label className="block font-semibold text-[#475569] mb-1">Deskripsi Singkat</label>
                                  <textarea
                                    rows={2}
                                    value={slide.subtitle}
                                    onChange={(e) => updateSlide(slide.id, { subtitle: e.target.value })}
                                    className="w-full rounded-lg border border-[#CBD5E1] px-2.5 py-1.5 text-xs text-[#0F172A]"
                                  />
                                </div>
                                <div className="grid grid-cols-2 gap-2">
                                  <div>
                                    <label className="block font-semibold text-[#475569] mb-1">Label Tombol</label>
                                    <input
                                      type="text"
                                      value={slide.buttonLabel}
                                      onChange={(e) => updateSlide(slide.id, { buttonLabel: e.target.value })}
                                      placeholder="Opsional"
                                      className="w-full rounded-lg border border-[#CBD5E1] px-2.5 py-1.5 text-xs text-[#0F172A]"
                                    />
                                  </div>
                                  <div>
                                    <label className="block font-semibold text-[#475569] mb-1">Tujuan Tautan</label>
                                    <input
                                      type="text"
                                      value={slide.buttonUrl}
                                      onChange={(e) => updateSlide(slide.id, { buttonUrl: e.target.value })}
                                      placeholder="/profil-desa"
                                      className="w-full rounded-lg border border-[#CBD5E1] px-2.5 py-1.5 font-mono text-[11px] text-[#0F172A]"
                                    />
                                  </div>
                                </div>
                                <div>
                                  <label className="block font-semibold text-[#475569] mb-1">
                                    Gambar Latar (Opsional)
                                  </label>
                                  <div className="flex items-center gap-2">
                                    <input
                                      type="text"
                                      value={slide.imageUrl.startsWith('data:') ? '(Foto diunggah)' : slide.imageUrl}
                                      onChange={(e) => updateSlide(slide.id, { imageUrl: e.target.value })}
                                      placeholder="Tempel URL gambar atau unggah..."
                                      readOnly={slide.imageUrl.startsWith('data:')}
                                      className="flex-1 rounded-lg border border-[#CBD5E1] px-2.5 py-1.5 text-[11px] text-[#0F172A]"
                                    />
                                    <label className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-2.5 py-1.5 text-[11px] font-semibold text-[#0077B6] hover:bg-[#F0F7FF]">
                                      <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                                      <span>Pilih</span>
                                      <input
                                        type="file"
                                        accept="image/*"
                                        className="hidden"
                                        onChange={(e) => handleSlideImageUpload(slide.id, e.target.files?.[0])}
                                      />
                                    </label>
                                    {slide.imageUrl && (
                                      <button
                                        type="button"
                                        onClick={() => updateSlide(slide.id, { imageUrl: '' })}
                                        className="rounded-lg border border-[#FECACA] px-2 py-1.5 text-[11px] font-semibold text-[#DC2626] hover:bg-[#FEF2F2]"
                                        title="Hapus gambar"
                                      >
                                        Hapus
                                      </button>
                                    )}
                                  </div>
                                  <p className="mt-1 text-[10px] text-[#64748B]">
                                    Kosongkan gambar untuk memakai gradasi warna tema otomatis.
                                  </p>
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </>
            )}

            {/* === TAB 2: TEKS BERJALAN === */}
            {activeTab === 'teks-berjalan' && (
              <>
                <div className="flex items-center justify-between gap-3 rounded-lg border border-[#E2E8F0] bg-[#FAFCFF] px-3.5 py-3">
                  <div>
                    <p className="text-xs font-bold text-[#0F172A]">Tampilkan Teks Berjalan</p>
                    <p className="text-[11px] text-[#475569]">Pita pengumuman tepat di bawah menu utama</p>
                  </div>
                  <div className="inline-flex rounded-lg border border-[#CBD5E1] bg-white p-0.5">
                    {([true, false] as const).map((val) => (
                      <button
                        key={String(val)}
                        type="button"
                        onClick={() =>
                          setDraft((prev) => ({
                            ...prev,
                            ticker: { ...prev.ticker, enabled: val },
                          }))
                        }
                        className={`rounded-md px-3 py-1 text-[11px] font-semibold transition-colors ${
                          draft.ticker.enabled === val
                            ? val
                              ? 'bg-[#059669] text-white'
                              : 'bg-[#475569] text-white'
                            : 'text-[#475569] hover:bg-[#F0F7FF]'
                        }`}
                      >
                        {val ? 'Ya' : 'Tidak'}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="text-xs">
                  <label className="block font-semibold text-[#0F172A] mb-1.5">
                    Label Pita Pengumuman
                  </label>
                  <input
                    type="text"
                    value={draft.ticker.badgeLabel}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        ticker: { ...prev.ticker, badgeLabel: e.target.value },
                      }))
                    }
                    placeholder="Info Desa"
                    className="w-full rounded-lg border-[1.5px] border-[#CBD5E1] px-3 py-2 text-xs text-[#0F172A] focus:border-[#0077B6] focus:outline-none"
                  />
                </div>

                <div className="text-xs">
                  <label className="block font-semibold text-[#0F172A] mb-1.5">
                    Kecepatan Gerak
                  </label>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(
                      [
                        { id: 'slow', label: 'Lambat' },
                        { id: 'normal', label: 'Normal' },
                        { id: 'fast', label: 'Cepat' },
                      ] as { id: TickerSpeed; label: string }[]
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() =>
                          setDraft((prev) => ({
                            ...prev,
                            ticker: { ...prev.ticker, speed: opt.id },
                          }))
                        }
                        className={`min-h-[34px] rounded-lg border text-[11px] font-semibold transition-colors ${
                          draft.ticker.speed === opt.id
                            ? 'border-[#0077B6] bg-[#0077B6] text-white'
                            : 'border-[#CBD5E1] bg-white text-[#475569] hover:bg-[#F0F7FF]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="text-xs">
                  <label className="block font-semibold text-[#0F172A] mb-1.5">
                    Gaya Warna Pita
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    {TICKER_PRESETS.map((p) => {
                      const active = draft.ticker.preset === p.id;
                      const previewBg = p.id === 'primary' ? draft.theme.primaryColor : p.barBg;
                      return (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() =>
                            setDraft((prev) => ({
                              ...prev,
                              ticker: { ...prev.ticker, preset: p.id as TickerPreset },
                            }))
                          }
                          className={`flex items-center gap-2 rounded-lg border px-2.5 py-2 text-left text-[11px] font-semibold transition-colors ${
                            active
                              ? 'border-[#0077B6] bg-[#F0F7FF] text-[#0077B6]'
                              : 'border-[#E2E8F0] bg-white text-[#475569] hover:bg-[#FAFCFF]'
                          }`}
                        >
                          <span
                            className="h-4 w-4 shrink-0 rounded-full border border-black/15"
                            style={{ backgroundColor: previewBg }}
                            aria-hidden="true"
                          />
                          <span className="truncate">{p.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-2.5 text-xs">
                  <label className="block font-bold uppercase tracking-wider text-[#475569]">
                    Daftar Pesan ({draft.ticker.items.length})
                  </label>

                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={newTickerText}
                      onChange={(e) => setNewTickerText(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          addTickerItem();
                        }
                      }}
                      placeholder="Tulis pengumuman baru..."
                      className="flex-1 rounded-lg border-[1.5px] border-[#CBD5E1] px-3 py-1.5 text-xs text-[#0F172A] focus:border-[#0077B6] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={addTickerItem}
                      className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-[#0077B6] px-3 py-1.5 font-semibold text-white hover:bg-[#006399]"
                    >
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Tambah</span>
                    </button>
                  </div>

                  <ul className="space-y-2">
                    {draft.ticker.items.map((item, idx) => (
                      <li
                        key={item.id}
                        className="rounded-lg border border-[#E2E8F0] bg-[#FAFCFF] p-2.5 space-y-2"
                      >
                        <textarea
                          rows={2}
                          value={item.text}
                          onChange={(e) => updateTickerItem(item.id, { text: e.target.value })}
                          className="w-full rounded-lg border border-[#CBD5E1] bg-white px-2.5 py-1.5 text-xs text-[#0F172A]"
                        />
                        <div className="flex items-center justify-between">
                          <span className="text-[10.5px] font-medium text-[#64748B]">
                            {item.active ? 'Ditampilkan' : 'Disembunyikan'}
                          </span>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => moveTickerItem(idx, -1)}
                              disabled={idx === 0}
                              className="rounded p-1 text-[#475569] hover:bg-[#E0EFFF] disabled:opacity-30"
                            >
                              <ArrowUp className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => moveTickerItem(idx, 1)}
                              disabled={idx === draft.ticker.items.length - 1}
                              className="rounded p-1 text-[#475569] hover:bg-[#E0EFFF] disabled:opacity-30"
                            >
                              <ArrowDown className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => updateTickerItem(item.id, { active: !item.active })}
                              className={`rounded p-1 ${
                                item.active ? 'text-[#059669] hover:bg-[#ECFDF5]' : 'text-[#94A3B8] hover:bg-[#E2E8F0]'
                              }`}
                            >
                              {item.active ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                            </button>
                            <button
                              type="button"
                              onClick={() => deleteTickerItem(item.id)}
                              className="rounded p-1 text-[#DC2626] hover:bg-[#FEF2F2]"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              </>
            )}

            {/* === TAB 3: TEMA === */}
            {activeTab === 'tema' && (
              <>
                <div className="space-y-2.5 text-xs">
                  <label className="block font-bold uppercase tracking-wider text-[#475569]">
                    Preset Tema Siap Pakai
                  </label>
                  <div className="space-y-2">
                    {THEME_PRESETS.map((preset) => {
                      const active =
                        draft.theme.presetId === preset.id &&
                        draft.theme.primaryColor.toLowerCase() === preset.primaryColor.toLowerCase();
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() =>
                            setDraft((prev) => ({
                              ...prev,
                              theme: {
                                ...prev.theme,
                                presetId: preset.id,
                                primaryColor: preset.primaryColor,
                                accentColor: preset.accentColor,
                                backgroundColor: preset.backgroundColor,
                                surfaceColor: preset.surfaceColor,
                              },
                            }))
                          }
                          className={`flex w-full items-center justify-between gap-3 rounded-lg border px-3 py-2.5 text-left transition-colors ${
                            active
                              ? 'border-[#0077B6] bg-[#F0F7FF]'
                              : 'border-[#E2E8F0] bg-white hover:bg-[#FAFCFF]'
                          }`}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="flex -space-x-1 shrink-0">
                              <span
                                className="h-5 w-5 rounded-full border-2 border-white shadow-xs"
                                style={{ backgroundColor: preset.primaryColor }}
                              />
                              <span
                                className="h-5 w-5 rounded-full border-2 border-white shadow-xs"
                                style={{ backgroundColor: preset.accentColor }}
                              />
                              <span
                                className="h-5 w-5 rounded-full border border-[#CBD5E1] shadow-xs"
                                style={{ backgroundColor: preset.backgroundColor }}
                              />
                            </div>
                            <div className="min-w-0">
                              <p className="font-bold text-[#0F172A] truncate">{preset.name}</p>
                              <p className="text-[11px] text-[#64748B] truncate">{preset.description}</p>
                            </div>
                          </div>
                          {active && (
                            <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#0077B6] text-white">
                              <Check className="h-3 w-3" aria-hidden="true" />
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-3 text-xs">
                  <label className="block font-bold uppercase tracking-wider text-[#475569]">
                    Kustomisasi Warna
                  </label>
                  <div className="grid grid-cols-2 gap-3">
                    {(
                      [
                        { key: 'primaryColor', label: 'Warna Utama' },
                        { key: 'accentColor', label: 'Warna Aksen' },
                        { key: 'backgroundColor', label: 'Latar Halaman' },
                        { key: 'surfaceColor', label: 'Warna Kartu' },
                      ] as const
                    ).map((item) => (
                      <label key={item.key} className="block space-y-1">
                        <span className="font-semibold text-[#475569]">{item.label}</span>
                        <div className="flex items-center gap-2 rounded-lg border border-[#CBD5E1] bg-white p-1.5">
                          <input
                            type="color"
                            value={draft.theme[item.key]}
                            onChange={(e) =>
                              setDraft((prev) => ({
                                ...prev,
                                theme: {
                                  ...prev.theme,
                                  presetId: 'custom',
                                  [item.key]: e.target.value,
                                },
                              }))
                            }
                            className="h-6 w-7 cursor-pointer rounded border-0 bg-transparent p-0"
                          />
                          <span className="font-mono text-[11px] uppercase text-[#0F172A]">
                            {draft.theme[item.key]}
                          </span>
                        </div>
                      </label>
                    ))}
                  </div>
                </div>

                <div className="text-xs">
                  <label className="block font-bold uppercase tracking-wider text-[#475569] mb-2">
                    Kelengkungan Sudut Kartu
                  </label>
                  <div className="grid grid-cols-3 gap-1.5">
                    {RADIUS_OPTIONS.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() =>
                          setDraft((prev) => ({
                            ...prev,
                            theme: { ...prev.theme, cardRadius: opt.id as CardRadius },
                          }))
                        }
                        className={`min-h-[36px] rounded-lg border text-[11px] font-semibold transition-colors ${
                          draft.theme.cardRadius === opt.id
                            ? 'border-[#0077B6] bg-[#0077B6] text-white'
                            : 'border-[#CBD5E1] bg-white text-[#475569] hover:bg-[#F0F7FF]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="text-xs">
                  <label className="block font-bold uppercase tracking-wider text-[#475569] mb-2">
                    Jenis Huruf (Font)
                  </label>
                  <select
                    value={draft.theme.fontFamily}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        theme: { ...prev.theme, fontFamily: e.target.value as WebFontFamily },
                      }))
                    }
                    className="min-h-[38px] w-full rounded-lg border-[1.5px] border-[#CBD5E1] bg-white px-3 text-xs font-semibold text-[#0F172A] focus:border-[#0077B6] focus:outline-none"
                  >
                    {FONT_OPTIONS.map((font) => (
                      <option key={font} value={font}>
                        {font}
                      </option>
                    ))}
                  </select>
                </div>
              </>
            )}
          </div>
        </section>

        {/* RIGHT: Live Village Website Preview (Lynk-style) */}
        <section className="overflow-hidden rounded-xl border border-[#E2E8F0] bg-[#E8EEF5] shadow-[0_2px_10px_rgba(15,23,42,0.06)]">
          {/* Preview Browser Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#CBD5E1] bg-[#FFFFFF] px-4 py-2.5">
            <div className="flex items-center gap-2 min-w-0">
              <div className="flex items-center gap-1.5" aria-hidden="true">
                <span className="h-2.5 w-2.5 rounded-full bg-[#FCA5A5]" />
                <span className="h-2.5 w-2.5 rounded-full bg-[#FDE68A]" />
                <span className="h-2.5 w-2.5 rounded-full bg-[#86EFAC]" />
              </div>
              <span className="ml-2 truncate rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-1 font-mono text-[11px] text-[#475569]">
                pratinjau://{state.identity.website || 'website-desa.local'}/
              </span>
            </div>

            <div className="flex items-center gap-2">
              <div className="inline-flex rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] p-0.5">
                <button
                  type="button"
                  onClick={() => setPreviewDevice('desktop')}
                  aria-label="Pratinjau Desktop"
                  className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                    previewDevice === 'desktop'
                      ? 'bg-[#0077B6] text-white'
                      : 'text-[#475569] hover:text-[#0F172A]'
                  }`}
                >
                  <Monitor className="h-3.5 w-3.5" aria-hidden="true" />
                  <span className="hidden sm:inline">Desktop</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewDevice('mobile')}
                  aria-label="Pratinjau HP"
                  className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                    previewDevice === 'mobile'
                      ? 'bg-[#0077B6] text-white'
                      : 'text-[#475569] hover:text-[#0F172A]'
                  }`}
                >
                  <Smartphone className="h-3.5 w-3.5" aria-hidden="true" />
                  <span className="hidden sm:inline">HP</span>
                </button>
              </div>
              <Link
                to="/"
                className="inline-flex min-h-[30px] items-center gap-1 rounded-lg border border-[#CBD5E1] bg-white px-2.5 text-[11px] font-semibold text-[#0077B6] hover:bg-[#F0F7FF]"
                title="Lihat halaman publik yang tersimpan saat ini"
              >
                <ExternalLink className="h-3 w-3" aria-hidden="true" />
                <span className="hidden sm:inline">Web Publik</span>
              </Link>
            </div>
          </div>

          {/* Live Rendered Village Website Frame */}
          <div className="p-3 sm:p-5 flex justify-center overflow-x-auto">
            <div
              className={`w-full overflow-hidden rounded-xl border border-[#CBD5E1] shadow-[0_8px_28px_rgba(15,23,42,0.12)] transition-all duration-300 ${
                previewDevice === 'mobile' ? 'max-w-[390px]' : 'max-w-full'
              }`}
              style={{
                backgroundColor: draft.theme.backgroundColor,
                fontFamily: `"${draft.theme.fontFamily}", ui-sans-serif, system-ui, sans-serif`,
              }}
            >
              {/* Preview Header (click to edit Tema) */}
              <div
                role="button"
                tabIndex={0}
                onClick={() => setActiveTab('tema')}
                onKeyDown={(e) => e.key === 'Enter' && setActiveTab('tema')}
                title="Klik untuk mengubah Tema"
                className={`group/zone relative cursor-pointer border-b border-[#E2E8F0] transition-all ${
                  activeTab === 'tema' ? 'ring-2 ring-inset ring-[#0077B6]/40' : ''
                }`}
                style={{ backgroundColor: draft.theme.surfaceColor }}
              >
                <span className="pointer-events-none absolute right-2 top-1.5 z-20 hidden rounded bg-[#0077B6] px-1.5 py-0.5 text-[9.5px] font-semibold text-white group-hover/zone:inline-block">
                  Ubah Tema
                </span>
                <div className={`flex items-center justify-between gap-3 ${previewDevice === 'mobile' ? 'px-3 py-2.5' : 'px-5 py-3'}`}>
                  <div className="flex items-center gap-2.5 min-w-0">
                    {state.identity.logoUrl ? (
                      <img
                        src={state.identity.logoUrl}
                        alt={villageTitle}
                        className="h-9 w-9 shrink-0 object-contain"
                      />
                    ) : (
                      <OpenSidLogo className="h-9 w-9 shrink-0" />
                    )}
                    <div className="min-w-0">
                      <p className="font-bold text-sm text-[#0F172A] truncate leading-tight">
                        {villageTitle}
                      </p>
                      <p className="text-[10.5px] text-[#475569] truncate">
                        {state.identity.subjudul}
                      </p>
                    </div>
                  </div>
                  {previewDevice === 'desktop' && (
                    <div className="flex items-center gap-1.5">
                      <div className="flex items-center gap-1.5 rounded-lg border border-[#CBD5E1] bg-white px-2.5 py-1.5 text-[11px] text-[#94A3B8] w-44">
                        <Search className="h-3 w-3" aria-hidden="true" />
                        <span>Cari berita...</span>
                      </div>
                      <span
                        className="inline-flex h-7 items-center rounded-lg px-3 text-[11px] font-semibold text-white"
                        style={{ backgroundColor: draft.theme.primaryColor }}
                      >
                        Cari
                      </span>
                    </div>
                  )}
                </div>

                {/* Preview Navbar */}
                <div
                  className="flex items-center gap-1.5 border-t border-[#E2E8F0] px-3 sm:px-5 py-2"
                  style={{ backgroundColor: draft.theme.surfaceColor }}
                >
                  <span
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-white"
                    style={{
                      backgroundColor: draft.theme.primaryColor,
                      borderRadius: previewRadius,
                    }}
                  >
                    <Home className="h-3 w-3" aria-hidden="true" />
                    <span>Beranda</span>
                  </span>
                  <span className="px-2.5 py-1 text-[11px] font-medium text-[#0F172A]">
                    Profil Desa
                  </span>
                  <span className="px-2.5 py-1 text-[11px] font-medium text-[#0F172A]">
                    Data Statistik
                  </span>
                </div>
              </div>

              {/* Preview Teks Berjalan (click to edit Teks Berjalan) */}
              <div
                role="button"
                tabIndex={0}
                onClick={() => setActiveTab('teks-berjalan')}
                onKeyDown={(e) => e.key === 'Enter' && setActiveTab('teks-berjalan')}
                className={`group/zone relative cursor-pointer ${
                  activeTab === 'teks-berjalan' ? 'ring-2 ring-inset ring-[#0077B6]/50' : ''
                }`}
                title="Klik untuk mengubah Teks Berjalan"
              >
                <span className="pointer-events-none absolute right-2 top-1 z-20 hidden rounded bg-[#0F172A]/85 px-1.5 py-0.5 text-[9.5px] font-semibold text-white group-hover/zone:inline-block">
                  Ubah Teks Berjalan
                </span>
                {draft.ticker.enabled && draft.ticker.items.some((i) => i.active && i.text.trim()) ? (
                  <PublicTickerBar
                    ticker={draft.ticker}
                    primaryColor={draft.theme.primaryColor}
                    compact
                  />
                ) : (
                  <div className="border-b border-dashed border-[#CBD5E1] bg-[#F8FAFC] px-4 py-1.5 text-center text-[10.5px] text-[#64748B]">
                    Teks berjalan disembunyikan (klik untuk mengaktifkan)
                  </div>
                )}
              </div>

              {/* Preview Main Body */}
              <div className={`${previewDevice === 'mobile' ? 'p-3 space-y-3' : 'p-5 space-y-5'}`}>
                {/* Preview Hero Slider (click to edit Slider) */}
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => setActiveTab('slider')}
                  onKeyDown={(e) => e.key === 'Enter' && setActiveTab('slider')}
                  className={`group/zone relative cursor-pointer ${
                    activeTab === 'slider' ? 'ring-2 ring-[#0077B6]/50' : ''
                  }`}
                  style={{ borderRadius: previewRadius }}
                  title="Klik untuk mengubah Slider"
                >
                  <span className="pointer-events-none absolute right-2 top-2 z-30 hidden rounded bg-[#0F172A]/85 px-2 py-0.5 text-[10px] font-semibold text-white group-hover/zone:inline-block">
                    Ubah Slider
                  </span>
                  {draft.slider.enabled && draft.slider.slides.some((s) => s.active) ? (
                    <PublicHeroSlider
                      slider={draft.slider}
                      theme={draft.theme}
                      villageTitle={villageTitle}
                      previewMode
                    />
                  ) : (
                    <div
                      className="flex min-h-[100px] items-center justify-center border border-dashed border-[#CBD5E1] bg-white/70 text-xs text-[#64748B]"
                      style={{ borderRadius: previewRadius }}
                    >
                      <span className="inline-flex items-center gap-1.5">
                        <ImageIcon className="h-4 w-4" aria-hidden="true" />
                        <span>Slider disembunyikan (klik untuk mengaktifkan)</span>
                      </span>
                    </div>
                  )}
                </div>

                {/* Preview Content Grid */}
                <div
                  className={`grid gap-4 items-start ${
                    previewDevice === 'mobile'
                      ? 'grid-cols-1'
                      : 'grid-cols-[minmax(0,1fr)_210px]'
                  }`}
                >
                  {/* News Preview */}
                  <div className="space-y-3">
                    <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-2">
                      <h3
                        className="pl-2.5 text-sm font-bold text-[#0F172A]"
                        style={{ borderLeft: `3px solid ${draft.theme.primaryColor}` }}
                      >
                        Berita Desa
                      </h3>
                      <span className="text-[10px] text-[#64748B]">
                        {state.articles.length} artikel
                      </span>
                    </div>

                    {previewArticles.length === 0 ? (
                      <div
                        className="border border-[#E2E8F0] p-6 text-center text-xs text-[#64748B]"
                        style={{
                          backgroundColor: draft.theme.surfaceColor,
                          borderRadius: previewRadius,
                        }}
                      >
                        <Newspaper className="mx-auto mb-1.5 h-6 w-6 opacity-40" aria-hidden="true" />
                        Belum ada berita yang diterbitkan.
                      </div>
                    ) : (
                      <div
                        className={`grid gap-3 ${
                          previewDevice === 'mobile' ? 'grid-cols-1' : 'grid-cols-2'
                        }`}
                      >
                        {previewArticles.map((art) => (
                          <article
                            key={art.id}
                            className="overflow-hidden border border-[#E2E8F0] shadow-[0_1px_2px_rgba(0,0,0,0.04)]"
                            style={{
                              backgroundColor: draft.theme.surfaceColor,
                              borderRadius: previewRadius,
                            }}
                          >
                            <div className="aspect-video w-full bg-[#F1F5F9] overflow-hidden flex items-center justify-center">
                              {art.imageUrl ? (
                                <img
                                  src={art.imageUrl}
                                  alt={art.title}
                                  className="h-full w-full object-cover"
                                />
                              ) : (
                                <Newspaper
                                  className="h-5 w-5 opacity-45"
                                  style={{ color: draft.theme.primaryColor }}
                                />
                              )}
                            </div>
                            <div className="p-2.5 space-y-1">
                              <span
                                className="inline-block rounded px-1.5 py-0.5 text-[9.5px] font-bold uppercase text-white"
                                style={{ backgroundColor: draft.theme.primaryColor }}
                              >
                                {art.category}
                              </span>
                              <p className="line-clamp-2 text-[11.5px] font-bold leading-snug text-[#0F172A]">
                                {art.title}
                              </p>
                              <p className="text-[10px] text-[#64748B]">
                                {formatArticleDate(art.date)}
                              </p>
                            </div>
                          </article>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Sidebar Widget Preview */}
                  <div className="space-y-3">
                    <div
                      className="border border-[#E2E8F0] p-3 shadow-[0_1px_2px_rgba(0,0,0,0.04)]"
                      style={{
                        backgroundColor: draft.theme.surfaceColor,
                        borderRadius: previewRadius,
                      }}
                    >
                      <h4
                        className="mb-2 pl-2 text-xs font-bold text-[#0F172A]"
                        style={{ borderLeft: `3px solid ${draft.theme.primaryColor}` }}
                      >
                        Statistik Penduduk
                      </h4>
                      <div className="space-y-1.5 text-[10.5px] text-[#475569]">
                        <div className="flex justify-between">
                          <span>Total Penduduk</span>
                          <strong className="font-mono text-[#0F172A]">
                            {formatNumberID(state.population.total)}
                          </strong>
                        </div>
                        <div className="flex justify-between">
                          <span>Kepala Keluarga</span>
                          <strong className="font-mono text-[#0F172A]">
                            {formatNumberID(state.population.kepalaKeluarga)}
                          </strong>
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-[#E2E8F0] overflow-hidden mt-2">
                          <div
                            className="h-full rounded-full"
                            style={{
                              width: '65%',
                              backgroundColor: draft.theme.accentColor,
                            }}
                          />
                        </div>
                      </div>
                    </div>

                    <div
                      className="border border-[#E2E8F0] p-3 shadow-[0_1px_2px_rgba(0,0,0,0.04)]"
                      style={{
                        backgroundColor: draft.theme.surfaceColor,
                        borderRadius: previewRadius,
                      }}
                    >
                      <h4
                        className="mb-2 pl-2 text-xs font-bold text-[#0F172A]"
                        style={{ borderLeft: `3px solid ${draft.theme.primaryColor}` }}
                      >
                        Galeri Desa
                      </h4>
                      <div className="grid grid-cols-3 gap-1">
                        {state.gallery.length > 0
                          ? state.gallery.slice(0, 3).map((g) => (
                              <img
                                key={g.id}
                                src={g.imageUrl}
                                alt={g.judul}
                                className="aspect-square w-full rounded object-cover"
                              />
                            ))
                          : [0, 1, 2].map((i) => (
                              <div
                                key={i}
                                className="aspect-square rounded bg-[#E2E8F0]/70"
                              />
                            ))}
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Preview Footer */}
              <div
                className="border-t border-[#E2E8F0] px-4 py-3 text-center text-[10px] text-[#64748B]"
                style={{ backgroundColor: draft.theme.surfaceColor }}
              >
                &copy; {new Date().getFullYear()} {villageTitle} &bull; {app.title}
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
