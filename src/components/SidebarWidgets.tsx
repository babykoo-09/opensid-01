import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BarChart3,
  ChevronRight,
  ExternalLink,
  Facebook,
  Image as ImageIcon,
  Instagram,
  Link2,
  MessageCircle,
  MessageSquare,
  ShieldCheck,
  UserCheck,
  Users,
  X,
  Youtube,
} from 'lucide-react';
import { usePortal } from '../context/PortalContext';
import type { GalleryItem } from '../data/initialSeed';
import { formatArticleDate, formatNumberID } from '../utils/formatters';
import { PetaDesa } from './PetaDesa';
import { useAppSettings } from '../utils/appSettings';

interface SidebarWidgetsProps {
  selectedCategory: string;
  onSelectCategory: (category: string) => void;
}

function WidgetCard({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-4 sm:p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
      <div className="mb-3.5 border-b border-[#E2E8F0] pb-2.5">
        <h3 className="font-display text-[15px] font-semibold tracking-tight text-[#0F172A]">
          {title}
        </h3>
      </div>
      {children}
    </section>
  );
}

export function SidebarWidgets({
  selectedCategory,
  onSelectCategory,
}: SidebarWidgetsProps) {
  const { state } = usePortal();
  const { isMandiriPublicVisible } = useAppSettings();
  const [selectedPhoto, setSelectedPhoto] = useState<GalleryItem | null>(null);
  const [socialNotice, setSocialNotice] = useState<string | null>(null);
  const noticeTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (noticeTimerRef.current !== null) {
        window.clearTimeout(noticeTimerRef.current);
      }
    };
  }, []);

  const maxAgeCount = Math.max(
    1,
    ...state.population.kelompokUsia.map((item) => item.jumlah)
  );

  const XBadgeIcon = ({
    className = 'h-4 w-4',
    'aria-hidden': ariaHidden = true,
  }: {
    className?: string;
    'aria-hidden'?: boolean | 'true' | 'false';
  }) => (
    <span
      className={`inline-flex items-center justify-center rounded-sm text-[11px] font-bold leading-none ${className}`}
      aria-hidden={ariaHidden}
    >
      X
    </span>
  );

  const socialItems = [
    { label: 'Facebook', url: state.socialLinks.facebook, icon: Facebook },
    { label: 'Instagram', url: state.socialLinks.instagram, icon: Instagram },
    { label: 'Twitter', url: state.socialLinks.twitter, icon: XBadgeIcon },
    { label: 'WhatsApp', url: state.socialLinks.whatsapp, icon: MessageCircle },
    { label: 'YouTube', url: state.socialLinks.youtube, icon: Youtube },
  ];

  const handleSocialClick = (label: string, url: string) => {
    if (!url) {
      setSocialNotice(`Tautan ${label} belum diatur oleh admin desa.`);
      if (noticeTimerRef.current !== null) {
        window.clearTimeout(noticeTimerRef.current);
      }
      noticeTimerRef.current = window.setTimeout(() => setSocialNotice(null), 3000);
      return;
    }
    setSocialNotice(null);
  };

  return (
    <aside className="space-y-4" aria-label="Sidebar informasi desa">
      {/* 1. Masuk */}
      <WidgetCard title="Masuk">
        <div className="grid grid-cols-1 gap-2.5">
          <Link
            to="/siteman"
            className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-[#0077B6] px-4 text-[14px] font-semibold text-white hover:bg-[#006399] active:bg-[#005280] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0077B6] focus-visible:ring-offset-2 focus-visible:ring-offset-[#FAFCFF]"
          >
            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            <span>Panel Admin</span>
          </Link>
          {isMandiriPublicVisible && (
            <Link
              to="/layanan-mandiri"
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg border-[1.5px] border-[#0077B6] bg-[#FFFFFF] px-4 text-[14px] font-semibold text-[#0077B6] hover:bg-[#F0F7FF] active:bg-[#E0EFFF] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0077B6] focus-visible:ring-offset-2 focus-visible:ring-offset-[#FAFCFF]"
            >
              <UserCheck className="h-4 w-4" aria-hidden="true" />
              <span>Layanan Mandiri</span>
            </Link>
          )}
        </div>
      </WidgetCard>

      {/* 2. Menu Kategori */}
      <WidgetCard title="Menu Kategori">
        <ul className="space-y-0.5">
          <li>
            <button
              type="button"
              onClick={() => onSelectCategory('Semua')}
              className={`flex min-h-[40px] w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0077B6] ${
                selectedCategory === 'Semua'
                  ? 'bg-[#F0F7FF] font-semibold text-[#0077B6]'
                  : 'text-[#0F172A] hover:bg-[#F0F7FF] hover:text-[#0077B6]'
              }`}
            >
              <span>Semua Kategori</span>
              <span className="font-mono text-xs font-medium tabular-nums text-[#475569]">
                {state.articles.length}
              </span>
            </button>
          </li>
          {state.categories.map((cat) => {
            const count = state.articles.filter(
              (a) => a.category.toLowerCase() === cat.name.toLowerCase()
            ).length;
            const active =
              selectedCategory.toLowerCase() === cat.name.toLowerCase();
            return (
              <li key={cat.id}>
                <button
                  type="button"
                  onClick={() => onSelectCategory(cat.name)}
                  className={`flex min-h-[40px] w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0077B6] ${
                    active
                      ? 'bg-[#F0F7FF] font-semibold text-[#0077B6]'
                      : 'text-[#0F172A] hover:bg-[#F0F7FF] hover:text-[#0077B6]'
                  }`}
                >
                  <span className="inline-flex items-center gap-1.5">
                    <ChevronRight
                      className={`h-3.5 w-3.5 ${
                        active ? 'text-[#0077B6]' : 'text-[#475569]'
                      }`}
                      aria-hidden="true"
                    />
                    <span>{cat.name}</span>
                  </span>
                  <span className="font-mono text-xs font-medium tabular-nums text-[#475569]">
                    {count}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </WidgetCard>

      {/* 3. Statistik */}
      <WidgetCard title="Statistik">
        <div className="mb-3 flex items-center justify-between">
          <span className="text-xs font-semibold text-[#475569]">
            Jumlah Penduduk
          </span>
          <span className="font-mono text-lg font-semibold tabular-nums text-[#0077B6]">
            {formatNumberID(state.population.total)}
          </span>
        </div>

        {state.population.total === 0 ? (
          <div className="rounded-lg border border-[#E2E8F0] bg-[#F0F7FF] p-3.5 text-center">
            <BarChart3
              className="mx-auto h-5 w-5 text-[#0077B6]"
              aria-hidden="true"
            />
            <p className="mt-1.5 text-xs text-[#475569]">
              Data statistik penduduk belum diisi.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {/* Gender breakdown */}
            <div className="grid grid-cols-3 gap-2 rounded-lg border border-[#E2E8F0] bg-[#F0F7FF] p-2.5 text-center">
              <div>
                <div className="text-[11px] font-medium text-[#475569]">Laki-laki</div>
                <div className="font-mono text-xs font-semibold tabular-nums text-[#0F172A]">
                  {formatNumberID(state.population.lakiLaki)}
                </div>
              </div>
              <div className="border-x border-[#CBD5E1]">
                <div className="text-[11px] font-medium text-[#475569]">Perempuan</div>
                <div className="font-mono text-xs font-semibold tabular-nums text-[#0F172A]">
                  {formatNumberID(state.population.perempuan)}
                </div>
              </div>
              <div>
                <div className="text-[11px] font-medium text-[#475569]">Total KK</div>
                <div className="font-mono text-xs font-semibold tabular-nums text-[#0F172A]">
                  {formatNumberID(state.population.kepalaKeluarga)}
                </div>
              </div>
            </div>

            {/* Age bar chart */}
            {state.population.kelompokUsia.length > 0 && (
              <div className="space-y-2 pt-1">
                {state.population.kelompokUsia.map((item) => {
                  const pct = Math.max(
                    4,
                    Math.round((item.jumlah / maxAgeCount) * 100)
                  );
                  return (
                    <div key={item.label} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-[#475569]">{item.label}</span>
                        <span className="font-mono tabular-nums font-medium text-[#0F172A]">
                          {formatNumberID(item.jumlah)}
                        </span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-[#E2E8F0]">
                        <div
                          className="h-full rounded-full bg-[#0077B6] transition-all duration-300"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </WidgetCard>

      {/* 4. Media Sosial */}
      <WidgetCard title="Media Sosial">
        <div className="grid grid-cols-5 gap-1.5">
          {socialItems.map(({ label, url, icon: Icon }) =>
            url ? (
              <a
                key={label}
                href={url}
                target="_blank"
                rel="noreferrer"
                className="flex flex-col items-center justify-center rounded-lg border border-[#E2E8F0] bg-[#F0F7FF] py-2 text-[#0077B6] hover:bg-[#E0EFFF] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0077B6]"
                aria-label={label}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
                <span className="mt-1 text-[9.5px] font-semibold truncate max-w-full px-0.5 text-[#0F172A]">
                  {label}
                </span>
              </a>
            ) : (
              <button
                key={label}
                type="button"
                onClick={() => handleSocialClick(label, url)}
                className="flex flex-col items-center justify-center rounded-lg border border-[#E2E8F0] bg-[#FAFCFF] py-2 text-[#475569] hover:text-[#0077B6] hover:bg-[#F0F7FF] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0077B6]"
                aria-label={`${label} belum diatur`}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
                <span className="mt-1 text-[9.5px] font-medium truncate max-w-full px-0.5">
                  {label}
                </span>
              </button>
            )
          )}
        </div>
        {socialNotice && (
          <p className="mt-2.5 text-xs text-[#0077B6] border border-[#90E0EF] bg-[#F0F7FF] rounded-lg px-2.5 py-1.5">
            {socialNotice}
          </p>
        )}
      </WidgetCard>

      {/* 5. Peta Wilayah Desa */}
      <WidgetCard title="Peta Wilayah Desa">
        <PetaDesa
          title="Peta Wilayah Desa"
          coordinates={state.identity.koordinat}
          polygon={state.identity.batasWilayah}
          variant="wilayah"
          villageName={state.identity.namaDesa}
        />
      </WidgetCard>

      {/* 6. Peta Lokasi Kantor */}
      <WidgetCard title="Peta Lokasi Kantor">
        <PetaDesa
          title="Peta Lokasi Kantor Desa"
          coordinates={state.identity.koordinat}
          variant="kantor"
          villageName={state.identity.namaDesa}
          address={state.identity.alamatKantor}
        />
      </WidgetCard>

      {/* 7. Sinergi Program */}
      <WidgetCard title="Sinergi Program">
        {state.synergies.length === 0 ? (
          <div className="rounded-lg border border-[#E2E8F0] bg-[#F0F7FF] p-3 text-center">
            <Link2
              className="mx-auto h-5 w-5 text-[#0077B6]"
              aria-hidden="true"
            />
            <p className="mt-1.5 text-xs text-[#475569]">
              Belum ada tautan sinergi program.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2">
            {state.synergies.map((syn) => (
              <a
                key={syn.id}
                href={syn.url}
                target="_blank"
                rel="noreferrer"
                className="flex flex-col justify-between rounded-lg border border-[#E2E8F0] bg-[#FFFFFF] p-2.5 hover:border-[#90E0EF] hover:bg-[#F0F7FF] transition-colors"
              >
                <span className="text-xs font-semibold text-[#0077B6] inline-flex items-center justify-between gap-1">
                  <span className="truncate">{syn.singkatan}</span>
                  <ExternalLink
                    className="h-3 w-3 shrink-0 text-[#475569]"
                    aria-hidden="true"
                  />
                </span>
                <span className="mt-1 text-[11px] text-[#475569] line-clamp-1">
                  {syn.nama}
                </span>
              </a>
            ))}
          </div>
        )}
      </WidgetCard>

      {/* 8. Galeri */}
      <WidgetCard title="Galeri">
        {state.gallery.length === 0 ? (
          <div className="rounded-lg border border-[#E2E8F0] bg-[#F0F7FF] p-3 text-center">
            <ImageIcon
              className="mx-auto h-5 w-5 text-[#0077B6]"
              aria-hidden="true"
            />
            <p className="mt-1.5 text-xs text-[#475569]">
              Belum ada foto pada galeri desa.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2">
            {state.gallery.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setSelectedPhoto(item)}
                className="group overflow-hidden rounded-lg text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0077B6]"
              >
                <div className="aspect-[16/10] w-full overflow-hidden rounded-lg border border-[#E2E8F0] bg-[#F0F7FF]">
                  <img
                    src={item.imageUrl}
                    alt={item.judul}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-105"
                    loading="lazy"
                  />
                </div>
                <p className="mt-1.5 text-[11.5px] font-medium text-[#0F172A] truncate group-hover:text-[#0077B6]">
                  {item.judul}
                </p>
              </button>
            ))}
          </div>
        )}
      </WidgetCard>

      {/* 9. Aparatur Desa */}
      <WidgetCard title="Aparatur Desa">
        {state.officials.length === 0 ? (
          <div className="rounded-lg border border-[#E2E8F0] bg-[#F0F7FF] p-3 text-center">
            <Users
              className="mx-auto h-5 w-5 text-[#0077B6]"
              aria-hidden="true"
            />
            <p className="mt-1.5 text-xs text-[#475569]">
              Daftar aparatur desa belum tersedia.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-[#E2E8F0]">
            {state.officials.map((off) => (
              <li key={off.id} className="py-2.5 first:pt-0 last:pb-0">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#0F172A] truncate">
                      {off.nama}
                    </p>
                    <p className="text-xs text-[#475569]">{off.jabatan}</p>
                  </div>
                  <span className="inline-flex shrink-0 items-center gap-1 rounded border border-[#A7F3D0] bg-[#ECFDF5] px-2 py-0.5 text-[11px] font-bold uppercase text-[#059669]">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#059669]" aria-hidden="true" />
                    {off.status}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </WidgetCard>

      {/* 10. Komentar */}
      <WidgetCard title="Komentar">
        {state.comments.length === 0 ? (
          <div className="rounded-lg border border-[#E2E8F0] bg-[#F0F7FF] p-3 text-center">
            <MessageSquare
              className="mx-auto h-5 w-5 text-[#0077B6]"
              aria-hidden="true"
            />
            <p className="mt-1.5 text-xs text-[#475569]">
              Belum ada komentar warga yang masuk.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-[#E2E8F0]">
            {state.comments.slice(0, 4).map((com) => (
              <li key={com.id} className="py-2.5 first:pt-0 last:pb-0">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-[#0F172A] truncate">
                    {com.author}
                  </span>
                  <span className="shrink-0 font-mono text-[11px] text-[#475569]">
                    {formatArticleDate(com.date)}
                  </span>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-[#475569] line-clamp-2">
                  {com.text}
                </p>
                <Link
                  to={`/artikel/${com.articleSlug}`}
                  className="mt-1 inline-block text-[11px] font-semibold text-[#0077B6] hover:underline line-clamp-1"
                >
                  {com.articleTitle}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </WidgetCard>

      {/* Gallery Lightbox Modal */}
      {selectedPhoto && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/60 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-label={selectedPhoto.judul}
          onClick={() => setSelectedPhoto(null)}
        >
          <div
            className="w-full max-w-xl overflow-hidden rounded-xl bg-[#FFFFFF] border border-[#E2E8F0] shadow-[0_12px_32px_rgba(0,0,0,0.08),0_4px_8px_rgba(0,0,0,0.04)]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#E2E8F0] px-4 py-3">
              <div>
                <h4 className="font-display text-sm font-bold text-[#0F172A]">
                  {selectedPhoto.judul}
                </h4>
                <p className="font-mono text-xs text-[#475569]">{selectedPhoto.tanggal}</p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedPhoto(null)}
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-[#475569] hover:bg-[#F0F7FF] hover:text-[#0077B6] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0077B6]"
                aria-label="Tutup foto"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <img
              src={selectedPhoto.imageUrl}
              alt={selectedPhoto.judul}
              referrerPolicy="no-referrer"
              className="w-full max-h-[70vh] object-contain bg-[#FAFCFF]"
            />
          </div>
        </div>
      )}
    </aside>
  );
}
