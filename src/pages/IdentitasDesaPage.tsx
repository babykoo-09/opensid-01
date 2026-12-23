import { type ChangeEvent, type FormEvent, useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowLeftCircle,
  Check,
  Edit3,
  ExternalLink,
  Lock,
  Map as MapIcon,
  MapPin,
  RotateCcw,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type L from 'leaflet';
import { AdminLayout } from '../components/AdminLayout';
import { useDesaAktif, usePortal } from '../context/PortalContext';
import { OpenSidLogo } from '../components/OpenSidLogo';
import { WilayahAdministratifPanel } from '../components/WilayahAdministratifPanel';
import { StatusDesaPanel } from '../components/StatusDesaPanel';
import { LembagaDesaPanel } from '../components/LembagaDesaPanel';
import { PendaftaranKerjasamaPanel } from '../components/PendaftaranKerjasamaPanel';
import { PemerintahDesaTabsPanel } from '../components/PemerintahDesaTabsPanel';
import {
  type SelectedDesaWilayah,
  WilayahDesaSelector,
} from '../components/WilayahDesaSelector';
import {
  assignKepalaDesaFromPenduduk,
  usePemerintahDesa,
} from '../utils/pemerintahDesaRepository';
import defaultKantorImage from '../assets/images/desa_kantor_balai_1797654589789.jpg';

type InfoDesaSection =
  | 'identitas-desa'
  | 'wilayah-administratif'
  | 'pemerintah-desa'
  | 'status-desa'
  | 'lembaga-desa'
  | 'pendaftaran-kerjasama';

const SECTION_LABELS: Record<InfoDesaSection, string> = {
  'identitas-desa': 'Identitas Desa',
  'wilayah-administratif': 'Wilayah Administratif',
  'pemerintah-desa': 'Pemerintah Desa',
  'status-desa': 'Status Desa',
  'lembaga-desa': 'Lembaga Desa',
  'pendaftaran-kerjasama': 'Pendaftaran Kerjasama',
};

const DEFAULT_KANTOR_IMAGE = defaultKantorImage;

/**
 * Interactive Leaflet editor modal for Lokasi Kantor Desa & Peta Wilayah Desa
 */
function InteractiveMapEditor({
  mode,
  coordinates,
  polygon,
  villageName,
  onSaveCoords,
  onSavePolygon,
  onClose,
}: {
  mode: 'kantor' | 'wilayah';
  coordinates: [number, number];
  polygon: [number, number][];
  villageName: string;
  onSaveCoords: (coords: [number, number]) => void;
  onSavePolygon: (poly: [number, number][]) => void;
  onClose: () => void;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const overlayRef = useRef<L.LayerGroup | null>(null);
  const [lat, setLat] = useState(coordinates[0]);
  const [lng, setLng] = useState(coordinates[1]);
  const [polyPoints, setPolyPoints] = useState<[number, number][]>(polygon);
  const [mapReady, setMapReady] = useState(false);

  useEffect(() => {
    let active = true;

    async function init() {
      if (!containerRef.current) return;
      const Leaflet = (await import('leaflet')).default;
      if (!active || !containerRef.current) return;

      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }

      const map = Leaflet.map(containerRef.current, {
        center: coordinates,
        zoom: mode === 'wilayah' ? 14 : 15,
        attributionControl: false,
      });

      Leaflet.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
      }).addTo(map);

      const group = Leaflet.layerGroup().addTo(map);
      overlayRef.current = group;

      map.on('click', (e: L.LeafletMouseEvent) => {
        const clickedLat = Number(e.latlng.lat.toFixed(6));
        const clickedLng = Number(e.latlng.lng.toFixed(6));
        if (mode === 'kantor') {
          setLat(clickedLat);
          setLng(clickedLng);
        } else {
          setPolyPoints((prev) => [...prev, [clickedLat, clickedLng]]);
        }
      });

      mapRef.current = map;
      setMapReady(true);

      window.setTimeout(() => {
        if (active && mapRef.current) {
          mapRef.current.invalidateSize();
        }
      }, 160);
    }

    init();

    return () => {
      active = false;
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
      overlayRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode]);

  useEffect(() => {
    let active = true;
    async function syncOverlay() {
      if (!mapReady || !overlayRef.current) return;
      const Leaflet = (await import('leaflet')).default;
      if (!active || !overlayRef.current) return;

      overlayRef.current.clearLayers();

      if (mode === 'kantor') {
        const pinIcon = Leaflet.divIcon({
          className: 'opensid-office-pin',
          html: `<div style="width:24px;height:24px;border-radius:9999px;background:#dd4b39;border:3px solid #ffffff;box-shadow:0 2px 8px rgba(0,0,0,0.4);"></div>`,
          iconSize: [24, 24],
          iconAnchor: [12, 12],
        });
        const marker = Leaflet.marker([lat, lng], {
          icon: pinIcon,
          draggable: true,
        }).addTo(overlayRef.current);
        marker.on('dragend', () => {
          const p = marker.getLatLng();
          setLat(Number(p.lat.toFixed(6)));
          setLng(Number(p.lng.toFixed(6)));
        });
        marker.bindPopup(`<strong>Lokasi Kantor ${villageName}</strong><br/>${lat}, ${lng}`);
      } else {
        if (polyPoints.length >= 2) {
          Leaflet.polygon(polyPoints, {
            color: '#3c8dbc',
            weight: 2.5,
            fillColor: '#00c0ef',
            fillOpacity: 0.2,
          }).addTo(overlayRef.current);
        }
        polyPoints.forEach((pt, idx) => {
          Leaflet.circleMarker(pt, {
            radius: 5,
            color: '#dd4b39',
            fillColor: '#fff',
            fillOpacity: 1,
            weight: 2,
          })
            .bindTooltip(`Titik ${idx + 1}`, { direction: 'top' })
            .addTo(overlayRef.current!);
        });
      }
    }
    syncOverlay();
    return () => {
      active = false;
    };
  }, [mapReady, mode, lat, lng, polyPoints, villageName]);

  const handleSave = () => {
    if (mode === 'kantor') {
      if (Number.isFinite(lat) && Number.isFinite(lng)) {
        onSaveCoords([lat, lng]);
      }
    } else {
      onSavePolygon(polyPoints);
    }
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={mode === 'kantor' ? 'Lokasi Kantor Desa' : 'Peta Wilayah Desa'}
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl overflow-hidden rounded border border-slate-300 bg-white shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between bg-[#605ca8] px-4 py-3 text-white">
          <div className="flex items-center gap-2">
            {mode === 'kantor' ? (
              <MapPin className="h-4 w-4" aria-hidden="true" />
            ) : (
              <MapIcon className="h-4 w-4" aria-hidden="true" />
            )}
            <h2 className="text-sm font-bold">
              {mode === 'kantor' ? 'Lokasi Kantor Desa' : 'Peta Wilayah Desa'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded p-1 hover:bg-white/20"
            aria-label="Tutup peta"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-4 space-y-3">
          <p className="text-xs text-slate-600">
            {mode === 'kantor'
              ? 'Klik pada peta atau seret penanda merah untuk menentukan koordinat kantor desa.'
              : 'Klik pada peta untuk menambahkan titik batas wilayah desa.'}
          </p>

          <div className="relative h-[380px] w-full overflow-hidden rounded border border-slate-300 bg-slate-100">
            <div ref={containerRef} className="h-full w-full" />
            {!mapReady && (
              <div className="absolute inset-0 flex items-center justify-center bg-slate-100 text-xs text-slate-500">
                Memuat peta wilayah...
              </div>
            )}
          </div>

          {mode === 'kantor' ? (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Latitude
                </label>
                <input
                  type="number"
                  step="any"
                  value={lat}
                  onChange={(e) => setLat(Number(e.target.value))}
                  className="w-full rounded-sm border border-[#d2d6de] px-3 py-1.5 font-mono text-xs tabular-nums focus:border-[#3c8dbc] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Longitude
                </label>
                <input
                  type="number"
                  step="any"
                  value={lng}
                  onChange={(e) => setLng(Number(e.target.value))}
                  className="w-full rounded-sm border border-[#d2d6de] px-3 py-1.5 font-mono text-xs tabular-nums focus:border-[#3c8dbc] focus:outline-none"
                />
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
              <span>
                Jumlah titik batas:{' '}
                <strong className="font-mono tabular-nums text-slate-900">
                  {polyPoints.length}
                </strong>
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPolyPoints((prev) => prev.slice(0, -1))}
                  disabled={polyPoints.length === 0}
                  className="inline-flex items-center gap-1 rounded-sm border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                >
                  <RotateCcw className="h-3 w-3" aria-hidden="true" />
                  <span>Hapus Titik Terakhir</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPolyPoints([])}
                  disabled={polyPoints.length === 0}
                  className="inline-flex items-center gap-1 rounded-sm border border-red-200 bg-red-50 px-2.5 py-1 text-xs font-medium text-red-700 hover:bg-red-100 disabled:opacity-50"
                >
                  <Trash2 className="h-3 w-3" aria-hidden="true" />
                  <span>Kosongkan Poligon</span>
                </button>
              </div>
            </div>
          )}
        </div>

        <div className="flex items-center justify-between border-t border-slate-200 bg-[#f9fafc] px-4 py-3">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1.5 rounded-sm bg-[#dd4b39] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#c23321]"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Batal</span>
          </button>
          <button
            type="button"
            onClick={handleSave}
            className="inline-flex items-center gap-1.5 rounded-sm bg-[#00c0ef] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#00a7d0]"
          >
            <Check className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Simpan</span>
          </button>
        </div>
      </div>
    </div>
  );
}

interface IdentitasDesaPageProps {
  defaultView?: 'view' | 'form';
}

export function IdentitasDesaPage({ defaultView = 'view' }: IdentitasDesaPageProps) {
  const { state, updateIdentity } = usePortal();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const tabParam = searchParams.get('tab') as InfoDesaSection | null;
  const viewParam = searchParams.get('view');
  const activeSection: InfoDesaSection =
    tabParam && tabParam in SECTION_LABELS ? tabParam : 'identitas-desa';

  const isFormMode =
    activeSection === 'identitas-desa' &&
    (defaultView === 'form' || viewParam === 'form');

  const { desaAktif } = useDesaAktif();
  const isDesaLocked = desaAktif.hasKodeDesa && desaAktif.hasNamedDesa;
  const {
    pendudukList: pemdesPendudukList,
    activeKepalaDesa,
  } = usePemerintahDesa(desaAktif.kode_desa);
  const [selectedKadesPendudukId, setSelectedKadesPendudukId] = useState<string>(
    () => activeKepalaDesa?.pendudukId || ''
  );

  const [formTab, setFormTab] = useState<'umum' | 'profil'>('umum');
  const [mapModalType, setMapModalType] = useState<'kantor' | 'wilayah' | null>(null);
  const [notice, setNotice] = useState('');
  const [noticeError, setNoticeError] = useState('');

  // File input refs matching OpenSID browse button workflow
  const logoInputRef = useRef<HTMLInputElement | null>(null);
  const kantorInputRef = useRef<HTMLInputElement | null>(null);
  const regulasiAdatInputRef = useRef<HTMLInputElement | null>(null);
  const [logoFileName, setLogoFileName] = useState('');
  const [kantorFileName, setKantorFileName] = useState('');

  const buildInitialForm = () => {
    const id = state.identity;
    const rawName = id.namaDesa === 'Website Resmi Desa' ? '' : id.namaDesa;
    return {
      namaDesa: rawName,
      kodeDesa: id.kodeDesa === '-' ? '' : id.kodeDesa,
      kodeBpsDesa: id.kodeBpsDesa === '-' ? '' : id.kodeBpsDesa,
      kodePos: id.kodePos === '-' ? '' : id.kodePos,
      namaKepalaDesa: id.namaKepalaDesa === '-' ? '' : id.namaKepalaDesa,
      nipKepalaDesa: id.nipKepalaDesa === '-' ? '' : id.nipKepalaDesa,
      alamatKantor:
        id.alamatKantor === 'Alamat kantor desa belum diatur' ? '' : id.alamatKantor,
      email: id.email === '-' ? '' : id.email,
      telepon: id.telepon === '-' ? '' : id.telepon,
      nomorPonsel: id.nomorPonsel ?? '',
      website: id.website ?? '',
      kecamatan: id.kecamatan === '-' ? '' : id.kecamatan,
      kodeKecamatan: id.kodeKecamatan === '-' ? '' : id.kodeKecamatan ?? '',
      namaCamat: id.namaCamat === '-' ? '' : id.namaCamat ?? '',
      nipCamat: id.nipCamat ?? '',
      kabupaten: id.kabupaten === '-' ? '' : id.kabupaten,
      kodeKabupaten: id.kodeKabupaten === '-' ? '' : id.kodeKabupaten ?? '',
      provinsi: id.provinsi === '-' ? '' : id.provinsi,
      kodeProvinsi: id.kodeProvinsi === '-' ? '' : id.kodeProvinsi ?? '',
      kontakNama: id.kontakNama ?? '',
      kontakHp: id.kontakHp ?? '',
      kontakJabatan: id.kontakJabatan ?? '',
      logoUrl: id.logoUrl ?? '',
      dimensiLogo: id.dimensiLogo ?? '',
      kantorUrl: id.kantorUrl ?? '',
      luasWilayah: id.luasWilayah === '-' ? '' : id.luasWilayah,
      topografi: id.topografi === '-' ? '' : id.topografi,
      jamLayanan: id.jamLayanan ?? 'Senin - Jumat, 08:00 - 15:00 WIB',
      visi: id.visi ?? '',
      misi: id.misi ?? '',
      sejarah: id.sejarah ?? '',
      lat: String(id.koordinat[0]),
      lng: String(id.koordinat[1]),
      // Ekologi
      jenisTanah: id.jenisTanah ?? '',
      sumberDayaAlam: id.sumberDayaAlam ?? '',
      floraFauna: id.floraFauna ?? '',
      rawanBencana: id.rawanBencana ?? '',
      kearifanLokal: id.kearifanLokal ?? '',
      // Internet
      jenisJaringan: id.jenisJaringan ?? '',
      providerInternet: id.providerInternet ?? '',
      cakupanWilayahInternet: id.cakupanWilayahInternet ?? '',
      kecepatanInternet: id.kecepatanInternet ?? '',
      aksesPublikInternet: id.aksesPublikInternet ?? '',
      // Adat
      statusDesaAdat: id.statusDesaAdat || 'Adat',
      lembagaAdat: id.lembagaAdat ?? '',
      strukturAdat: id.strukturAdat ?? '',
      wilayahAdat: id.wilayahAdat ?? '',
      peraturanAdat: id.peraturanAdat ?? '',
      regulasiDesaAdat: id.regulasiDesaAdat ?? '',
      dokumenRegulasiAdatNama: id.dokumenRegulasiAdatNama ?? '',
      dokumenRegulasiAdatUrl: id.dokumenRegulasiAdatUrl ?? '',
    };
  };

  const [form, setForm] = useState(buildInitialForm);
  const [statusMode, setStatusMode] = useState<'idm' | 'sdgs'>('idm');
  const [lembagaHeader, setLembagaHeader] = useState<{
    title: string;
    breadcrumb: string[];
  }>({
    title: 'Pengelolaan Lembaga Desa',
    breadcrumb: ['Pengelolaan Lembaga Desa'],
  });
  const handleLembagaTitleChange = useCallback(
    (title: string, breadcrumb: string[]) => {
      setLembagaHeader({ title, breadcrumb });
    },
    []
  );

  useEffect(() => {
    setForm(buildInitialForm());
    setLogoFileName('');
    setKantorFileName('');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isFormMode, state.identity]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMapModalType(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  const showNotice = (msg: string) => {
    setNoticeError('');
    setNotice(msg);
    window.setTimeout(() => setNotice(''), 4000);
  };

  const showError = (msg: string) => {
    setNotice('');
    setNoticeError(msg);
    window.setTimeout(() => setNoticeError(''), 4000);
  };

  const openFormView = () => {
    navigate('/siteman/identitas-desa/form');
  };

  const backToDataView = () => {
    navigate('/siteman/identitas-desa');
  };

  const handleImageUpload = (
    e: ChangeEvent<HTMLInputElement>,
    field: 'logoUrl' | 'kantorUrl'
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      showError('Berkas harus berupa gambar (PNG, JPG, WebP, atau SVG).');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      showError('Ukuran gambar maksimal 2 MB agar dapat disimpan di browser.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      if (result) {
        setForm((prev) => ({ ...prev, [field]: result }));
        if (field === 'logoUrl') setLogoFileName(file.name);
        else setKantorFileName(file.name);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleRegulasiDocUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      showError('Ukuran dokumen maksimal 2 MB agar dapat disimpan di browser.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      if (result) {
        setForm((prev) => ({
          ...prev,
          dokumenRegulasiAdatNama: file.name,
          dokumenRegulasiAdatUrl: result,
        }));
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSelectDesa = (desa: SelectedDesaWilayah) => {
    setForm((prev) => ({
      ...prev,
      namaDesa: desa.namaDesa,
      kodeDesa: desa.kodeDesa || prev.kodeDesa,
      kodeBpsDesa: desa.kodeBpsDesa || desa.kodeDesa || prev.kodeBpsDesa,
      kodePos: desa.kodePos || prev.kodePos,
      kecamatan: desa.namaKecamatan || prev.kecamatan,
      kodeKecamatan: desa.kodeKecamatan || prev.kodeKecamatan,
      kabupaten: desa.namaKabupaten || prev.kabupaten,
      kodeKabupaten: desa.kodeKabupaten || prev.kodeKabupaten,
      provinsi: desa.namaProvinsi || prev.provinsi,
      kodeProvinsi: desa.kodeProvinsi || prev.kodeProvinsi,
      lat: String(desa.koordinat[0]),
      lng: String(desa.koordinat[1]),
    }));
  };

  const handleSubmitForm = (e: FormEvent) => {
    e.preventDefault();
    const locked = state.identity;
    const cleanName = isDesaLocked ? locked.namaDesa : form.namaDesa.trim();
    const cleanKodeDesa = isDesaLocked ? locked.kodeDesa : form.kodeDesa.trim() || '-';
    const cleanKec = isDesaLocked ? locked.kecamatan : form.kecamatan.trim();
    const cleanKodeKec = isDesaLocked ? locked.kodeKecamatan || '-' : form.kodeKecamatan.trim() || '-';
    const cleanKab = isDesaLocked ? locked.kabupaten : form.kabupaten.trim();
    const cleanKodeKab = isDesaLocked ? locked.kodeKabupaten || '-' : form.kodeKabupaten.trim() || '-';
    const cleanProv = isDesaLocked ? locked.provinsi : form.provinsi.trim();
    const cleanKodeProv = isDesaLocked ? locked.kodeProvinsi || '-' : form.kodeProvinsi.trim() || '-';

    const generatedSubtitle =
      cleanKec && cleanKab && cleanProv && cleanKec !== '-' && cleanKab !== '-' && cleanProv !== '-'
        ? `Kec. ${cleanKec}, Kab. ${cleanKab}, ${cleanProv}`
        : state.identity.subjudul;

    const parsedLat = Number(form.lat);
    const parsedLng = Number(form.lng);
    const nextCoords: [number, number] =
      Number.isFinite(parsedLat) &&
      Number.isFinite(parsedLng) &&
      parsedLat !== 0 &&
      parsedLng !== 0
        ? [parsedLat, parsedLng]
        : state.identity.koordinat;

    updateIdentity({
      namaDesa: cleanName || 'Website Resmi Desa',
      kodeDesa: cleanKodeDesa,
      kodeBpsDesa: form.kodeBpsDesa.trim() || '-',
      kodePos: form.kodePos.trim() || '-',
      namaKepalaDesa: form.namaKepalaDesa.trim() || '-',
      nipKepalaDesa: form.nipKepalaDesa.trim() || '-',
      alamatKantor: form.alamatKantor.trim() || 'Alamat kantor desa belum diatur',
      email: form.email.trim() || '-',
      telepon: form.telepon.trim() || '-',
      nomorPonsel: form.nomorPonsel.trim(),
      website: form.website.trim(),
      kecamatan: cleanKec || '-',
      kodeKecamatan: cleanKodeKec,
      namaCamat: form.namaCamat.trim() || '-',
      nipCamat: form.nipCamat.trim(),
      kabupaten: cleanKab || '-',
      kodeKabupaten: cleanKodeKab,
      provinsi: cleanProv || '-',
      kodeProvinsi: cleanKodeProv,
      subjudul: generatedSubtitle,
      kontakNama: form.kontakNama.trim(),
      kontakHp: form.kontakHp.trim(),
      kontakJabatan: form.kontakJabatan.trim(),
      logoUrl: form.logoUrl,
      dimensiLogo: form.dimensiLogo.trim(),
      kantorUrl: form.kantorUrl,
      luasWilayah: form.luasWilayah.trim() || '-',
      topografi: form.topografi.trim() || '-',
      jamLayanan: form.jamLayanan.trim() || 'Senin - Jumat, 08:00 - 15:00 WIB',
      visi: form.visi.trim(),
      misi: form.misi.trim(),
      sejarah: form.sejarah.trim(),
      koordinat: nextCoords,
      jenisTanah: form.jenisTanah.trim(),
      sumberDayaAlam: form.sumberDayaAlam.trim(),
      floraFauna: form.floraFauna.trim(),
      rawanBencana: form.rawanBencana.trim(),
      kearifanLokal: form.kearifanLokal.trim(),
      jenisJaringan: form.jenisJaringan.trim(),
      providerInternet: form.providerInternet.trim(),
      cakupanWilayahInternet: form.cakupanWilayahInternet.trim(),
      kecepatanInternet: form.kecepatanInternet.trim(),
      aksesPublikInternet: form.aksesPublikInternet.trim(),
      statusDesaAdat: form.statusDesaAdat.trim() || 'Adat',
      lembagaAdat: form.lembagaAdat.trim(),
      strukturAdat: form.strukturAdat.trim(),
      wilayahAdat: form.wilayahAdat.trim(),
      peraturanAdat: form.peraturanAdat.trim(),
      regulasiDesaAdat: form.regulasiDesaAdat.trim(),
      dokumenRegulasiAdatNama: form.dokumenRegulasiAdatNama.trim(),
      dokumenRegulasiAdatUrl: form.dokumenRegulasiAdatUrl,
    });

    const chosenPenduduk =
      pemdesPendudukList.find((p) => p.id === selectedKadesPendudukId) ??
      (form.namaKepalaDesa.trim()
        ? pemdesPendudukList.find(
            (p) =>
              p.nama.trim().toLowerCase() === form.namaKepalaDesa.trim().toLowerCase()
          )
        : undefined);

    if (chosenPenduduk) {
      assignKepalaDesaFromPenduduk({
        penduduk: chosenPenduduk,
        nip: form.nipKepalaDesa.trim(),
        kodeDesa: cleanKodeDesa !== '-' ? cleanKodeDesa : desaAktif.kode_desa,
      });
    }

    navigate('/siteman/identitas-desa');
    showNotice(
      chosenPenduduk
        ? `Data identitas desa disimpan & Kepala Desa "${chosenPenduduk.nama}" tersinkron dengan Kependudukan dan Pemerintah Desa.`
        : 'Data identitas desa berhasil disimpan.'
    );
  };

  const activeLabel = SECTION_LABELS[activeSection];
  const parsedDimensi = Number(form.dimensiLogo);
  const logoPreviewPx =
    Number.isFinite(parsedDimensi) && parsedDimensi >= 48 && parsedDimensi <= 180
      ? parsedDimensi
      : 112;

  const displayVillageCombo =
    form.namaDesa && form.kecamatan && form.kabupaten && form.provinsi
      ? `${form.namaDesa} - ${form.kecamatan} - ${form.kabupaten} - ${form.provinsi}`
      : form.namaDesa || 'Pilih Nama Desa';

  const effectiveKantorImg = state.identity.kantorUrl || DEFAULT_KANTOR_IMAGE;
  const formKantorImg = form.kantorUrl || DEFAULT_KANTOR_IMAGE;

  const pageTitle =
    activeSection === 'wilayah-administratif'
      ? 'Wilayah Administratif Dusun'
      : activeSection === 'status-desa'
        ? statusMode === 'idm'
          ? 'Status IDM Desa'
          : 'Status SDGS Desa'
        : activeSection === 'lembaga-desa'
          ? lembagaHeader.title
          : activeLabel;

  const breadcrumbList = isFormMode
    ? ['Identitas Desa', 'Ubah Data']
    : activeSection === 'wilayah-administratif'
      ? ['Wilayah Administratif Dusun']
      : activeSection === 'status-desa'
        ? [statusMode === 'idm' ? 'Status IDM Desa' : 'Status SDGS Desa']
        : activeSection === 'lembaga-desa'
          ? lembagaHeader.breadcrumb
          : ['Info Desa', activeLabel];

  return (
    <AdminLayout
      title={pageTitle}
      subtitle={isFormMode ? 'Ubah Data' : undefined}
      breadcrumb={breadcrumbList}
      activeGroupId="info-desa"
    >
      {notice && (
        <div className="flex items-center justify-between rounded-sm border border-[#00a65a] bg-[#00a65a] px-4 py-2.5 text-xs sm:text-sm font-medium text-white shadow-xs">
          <span>{notice}</span>
          <button
            type="button"
            onClick={() => setNotice('')}
            className="text-white/80 hover:text-white"
            aria-label="Tutup pemberitahuan"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {noticeError && (
        <div className="flex items-center justify-between rounded-sm border border-[#dd4b39] bg-[#dd4b39] px-4 py-2.5 text-xs sm:text-sm font-medium text-white shadow-xs">
          <span>{noticeError}</span>
          <button
            type="button"
            onClick={() => setNoticeError('')}
            className="text-white/80 hover:text-white"
            aria-label="Tutup pesan kesalahan"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* =====================================================================
          MODE 1: IDENTITAS DESA — UBAH DATA (demosid.opendesa.id/identitas_desa/form)
          ===================================================================== */}
      {activeSection === 'identitas-desa' && isFormMode && (
        <form
          onSubmit={handleSubmitForm}
          className="grid grid-cols-1 gap-4 lg:grid-cols-[270px_minmax(0,1fr)] xl:grid-cols-[300px_minmax(0,1fr)] items-start"
        >
          {/* LEFT COLUMN: Lambang Desa & Kantor Desa */}
          <div className="space-y-4">
            {/* Box 1: Lambang Desa */}
            <div className="rounded-sm border border-[#d2d6de] border-t-[3px] border-t-[#3c8dbc] bg-white shadow-xs">
              <div className="p-4 flex flex-col items-center text-center">
                <div
                  className="flex items-center justify-center rounded-sm border border-slate-200 bg-white p-2 overflow-hidden"
                  style={{ width: logoPreviewPx, height: logoPreviewPx }}
                >
                  {form.logoUrl ? (
                    <img
                      src={form.logoUrl}
                      alt="Pratinjau Lambang Desa"
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-contain"
                    />
                  ) : (
                    <OpenSidLogo className="h-full w-full" />
                  )}
                </div>

                <h3 className="mt-3 text-[13px] font-bold text-[#333]">
                  Lambang Desa
                </h3>
                <p className="mt-0.5 text-[11px] font-semibold text-[#dd4b39]">
                  (Kosongkan, jika logo tidak berubah)
                </p>

                <div className="mt-4 w-full text-left">
                  <label
                    htmlFor="dimensi-logo-input"
                    className="block text-[12px] font-bold text-[#333] mb-1"
                  >
                    Dimensi logo (persegi)
                  </label>
                  <input
                    id="dimensi-logo-input"
                    type="number"
                    min={48}
                    max={512}
                    value={form.dimensiLogo}
                    onChange={(e) =>
                      setForm({ ...form, dimensiLogo: e.target.value })
                    }
                    placeholder="Kosongkan jika ingin dimensi bawaan"
                    className="w-full rounded-none border border-[#d2d6de] bg-white px-2.5 py-1.5 text-[12px] text-[#333] placeholder:text-[#999] focus:border-[#3c8dbc] focus:outline-none"
                  />
                </div>

                <div className="mt-2.5 w-full">
                  <input
                    ref={logoInputRef}
                    type="file"
                    accept="image/*"
                    onChange={(e) => handleImageUpload(e, 'logoUrl')}
                    className="hidden"
                  />
                  <div className="flex w-full">
                    <input
                      type="text"
                      readOnly
                      value={logoFileName}
                      placeholder=""
                      onClick={() => logoInputRef.current?.click()}
                      className="min-w-0 flex-1 cursor-pointer rounded-none border border-r-0 border-[#d2d6de] bg-[#f9fafc] px-2.5 py-1.5 text-[12px] text-[#555] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => logoInputRef.current?.click()}
                      title="Pilih berkas lambang desa"
                      aria-label="Pilih berkas lambang desa"
                      className="inline-flex h-[32px] w-[34px] shrink-0 items-center justify-center rounded-none bg-[#00c0ef] text-white hover:bg-[#00a7d0] transition-colors"
                    >
                      <Search className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                  {form.logoUrl && (
                    <button
                      type="button"
                      onClick={() => {
                        setForm((prev) => ({ ...prev, logoUrl: '' }));
                        setLogoFileName('');
                      }}
                      className="mt-1.5 text-[11px] font-medium text-[#dd4b39] hover:underline"
                    >
                      Kembalikan ke lambang bawaan
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Box 2: Kantor Desa */}
            <div className="rounded-sm border border-[#d2d6de] border-t-[3px] border-t-[#3c8dbc] bg-white shadow-xs">
              <div className="p-4 flex flex-col items-center text-center">
                <div className="w-full overflow-hidden border border-[#d2d6de] bg-slate-100 aspect-[4/3]">
                  <img
                    src={formKantorImg}
                    alt="Pratinjau Kantor Desa"
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />
                </div>

                <h3 className="mt-3 text-[13px] font-bold text-[#333]">
                  Kantor Desa
                </h3>
                <p className="mt-0.5 text-[11px] font-semibold text-[#dd4b39]">
                  (Kosongkan, jika kantor Desa tidak berubah)
                </p>

                <div className="mt-4 w-full">
                  <input
                    ref={kantorInputRef}
                    type="file"
                    accept="image/*"
                    onChange={(e) => handleImageUpload(e, 'kantorUrl')}
                    className="hidden"
                  />
                  <div className="flex w-full">
                    <input
                      type="text"
                      readOnly
                      value={kantorFileName}
                      placeholder=""
                      onClick={() => kantorInputRef.current?.click()}
                      className="min-w-0 flex-1 cursor-pointer rounded-none border border-r-0 border-[#d2d6de] bg-[#f9fafc] px-2.5 py-1.5 text-[12px] text-[#555] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => kantorInputRef.current?.click()}
                      title="Pilih foto kantor desa"
                      aria-label="Pilih foto kantor desa"
                      className="inline-flex h-[32px] w-[34px] shrink-0 items-center justify-center rounded-none bg-[#00c0ef] text-white hover:bg-[#00a7d0] transition-colors"
                    >
                      <Search className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                  {form.kantorUrl && (
                    <button
                      type="button"
                      onClick={() => {
                        setForm((prev) => ({ ...prev, kantorUrl: '' }));
                        setKantorFileName('');
                      }}
                      className="mt-1.5 text-[11px] font-medium text-[#dd4b39] hover:underline"
                    >
                      Kembalikan ke foto kantor bawaan
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* RIGHT COLUMN: Tabs Umum | Profil */}
          <div className="rounded-sm border border-[#d2d6de] bg-white shadow-xs">
            {/* Nav Tabs */}
            <div className="flex items-center border-b border-[#f4f4f4] bg-[#fafafa]">
              <button
                type="button"
                onClick={() => setFormTab('umum')}
                className={`px-4 py-2.5 text-[13px] font-medium transition-colors ${
                  formTab === 'umum'
                    ? 'border-t-[3px] border-t-[#3c8dbc] border-r border-r-[#f4f4f4] bg-white text-[#444] -mb-px'
                    : 'border-t-[3px] border-t-transparent text-[#666] hover:text-[#333]'
                }`}
              >
                Umum
              </button>
              <button
                type="button"
                onClick={() => setFormTab('profil')}
                className={`px-4 py-2.5 text-[13px] font-medium transition-colors ${
                  formTab === 'profil'
                    ? 'border-t-[3px] border-t-[#3c8dbc] border-x border-x-[#f4f4f4] bg-white text-[#444] -mb-px'
                    : 'border-t-[3px] border-t-transparent text-[#666] hover:text-[#333]'
                }`}
              >
                Profil
              </button>
            </div>

            {/* Header Button inside tab body */}
            <div className="border-b border-[#f4f4f4] px-4 py-3">
              <button
                type="button"
                onClick={backToDataView}
                className="inline-flex items-center gap-1.5 rounded-sm bg-[#00c0ef] px-3 py-1.5 text-[12px] font-medium text-white hover:bg-[#00a7d0] transition-colors"
              >
                <ArrowLeftCircle className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Kembali Ke Data Identitas Desa</span>
              </button>
            </div>

            {/* Form Fields */}
            <div className="px-4 py-4 sm:px-5 space-y-2.5">
              {formTab === 'umum' ? (
                <>
                  {/* Nama Desa (Terkunci otomatis setelah identitas tersimpan) */}
                  <div className="grid grid-cols-1 sm:grid-cols-[200px_minmax(0,1fr)] md:grid-cols-[220px_minmax(0,1fr)] gap-1.5 sm:gap-4 items-start">
                    <label className="text-[12px] font-bold text-[#333] sm:pt-1.5 flex items-center gap-1.5">
                      <span>Nama Desa</span>
                      {isDesaLocked && (
                        <Lock className="h-3.5 w-3.5 text-slate-500" aria-label="Terkunci" />
                      )}
                    </label>
                    <div className="space-y-1">
                      <WilayahDesaSelector
                        displayValue={displayVillageCombo}
                        onSelect={handleSelectDesa}
                        disabled={isDesaLocked}
                      />
                      {isDesaLocked && (
                        <p className="text-[11px] text-slate-500">
                          Nama desa &amp; wilayah telah dikunci setelah identitas tersimpan dan tidak dapat diubah sesuka hati.
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Kode Desa */}
                  <div className="grid grid-cols-1 sm:grid-cols-[200px_minmax(0,1fr)] md:grid-cols-[220px_minmax(0,1fr)] gap-1.5 sm:gap-4 items-center">
                    <label
                      htmlFor="kode-desa"
                      className="text-[12px] font-bold text-[#333]"
                    >
                      Kode Desa
                    </label>
                    <input
                      id="kode-desa"
                      type="text"
                      value={form.kodeDesa}
                      readOnly={isDesaLocked}
                      disabled={isDesaLocked}
                      onChange={(e) => setForm({ ...form, kodeDesa: e.target.value })}
                      placeholder="Kode Desa"
                      className={`w-full max-w-[240px] rounded-none border border-[#d2d6de] bg-[#eeeeee] px-2.5 py-1.5 text-[12px] font-mono tabular-nums text-[#333] ${
                        isDesaLocked
                          ? 'cursor-not-allowed text-slate-600'
                          : 'focus:bg-white focus:border-[#3c8dbc] focus:outline-none'
                      }`}
                    />
                  </div>

                  {/* Kode BPS Desa */}
                  <div className="grid grid-cols-1 sm:grid-cols-[200px_minmax(0,1fr)] md:grid-cols-[220px_minmax(0,1fr)] gap-1.5 sm:gap-4 items-center">
                    <label
                      htmlFor="kode-bps-desa"
                      className="text-[12px] font-bold text-[#333]"
                    >
                      Kode BPS Desa
                    </label>
                    <input
                      id="kode-bps-desa"
                      type="text"
                      value={form.kodeBpsDesa}
                      onChange={(e) =>
                        setForm({ ...form, kodeBpsDesa: e.target.value })
                      }
                      placeholder="Kode BPS Desa"
                      className="w-full max-w-[240px] rounded-none border border-[#d2d6de] bg-white px-2.5 py-1.5 text-[12px] font-mono tabular-nums text-[#333] focus:border-[#3c8dbc] focus:outline-none"
                    />
                  </div>

                  {/* Kode Pos Desa */}
                  <div className="grid grid-cols-1 sm:grid-cols-[200px_minmax(0,1fr)] md:grid-cols-[220px_minmax(0,1fr)] gap-1.5 sm:gap-4 items-center">
                    <label
                      htmlFor="kode-pos-desa"
                      className="text-[12px] font-bold text-[#333]"
                    >
                      Kode Pos Desa
                    </label>
                    <input
                      id="kode-pos-desa"
                      type="text"
                      value={form.kodePos}
                      onChange={(e) => setForm({ ...form, kodePos: e.target.value })}
                      placeholder="Kode Pos Desa"
                      className="w-full max-w-[240px] rounded-none border border-[#d2d6de] bg-white px-2.5 py-1.5 text-[12px] font-mono tabular-nums text-[#333] focus:border-[#3c8dbc] focus:outline-none"
                    />
                  </div>

                  {/* Kepala Desa */}
                  <div className="grid grid-cols-1 sm:grid-cols-[200px_minmax(0,1fr)] md:grid-cols-[220px_minmax(0,1fr)] gap-1.5 sm:gap-4 items-start">
                    <label
                      htmlFor="kepala-desa"
                      className="text-[12px] font-bold text-[#333] sm:pt-1.5"
                    >
                      Kepala Desa
                    </label>
                    <div className="space-y-1.5">
                      <select
                        value={selectedKadesPendudukId}
                        onChange={(e) => {
                          const pid = e.target.value;
                          setSelectedKadesPendudukId(pid);
                          if (!pid) return;
                          const matched = pemdesPendudukList.find((p) => p.id === pid);
                          if (!matched) return;
                          setForm((prev) => ({
                            ...prev,
                            namaKepalaDesa: matched.nama,
                            nipKepalaDesa: prev.nipKepalaDesa || matched.nipdPemerintahDesa || matched.nik,
                          }));
                        }}
                        aria-label="Pilih Kepala Desa dari Data Penduduk"
                        className="w-full rounded-none border border-[#3c8dbc]/60 bg-[#f0f7fc] px-2.5 py-1.5 text-[12px] text-[#1e3a5f] focus:border-[#3c8dbc] focus:outline-none"
                      >
                        <option value="">
                          {pemdesPendudukList.length > 0
                            ? '-- Pilih Kepala Desa dari Warga Terdaftar (Kependudukan) --'
                            : '-- Belum ada data warga (tambahkan di Kependudukan / Pemerintah Desa) --'}
                        </option>
                        {pemdesPendudukList.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.nik} — {p.nama} ({p.dusun || 'Tanpa Dusun'}
                            {p.isPemerintahDesa && p.jabatanPemerintahDesa
                              ? ` · ${p.jabatanPemerintahDesa}`
                              : ''}
                            )
                          </option>
                        ))}
                      </select>
                      <input
                        id="kepala-desa"
                        type="text"
                        readOnly={Boolean(selectedKadesPendudukId)}
                        value={form.namaKepalaDesa}
                        onChange={(e) => {
                          setSelectedKadesPendudukId('');
                          setForm({ ...form, namaKepalaDesa: e.target.value });
                        }}
                        placeholder="Nama Kepala Desa"
                        className={`w-full rounded-none border border-[#d2d6de] px-2.5 py-1.5 text-[12px] text-[#333] focus:border-[#3c8dbc] focus:outline-none ${
                          selectedKadesPendudukId
                            ? 'bg-[#f4f7f9] text-[#334155]'
                            : 'bg-[#eeeeee] focus:bg-white'
                        }`}
                      />
                      {activeKepalaDesa?.nik && activeKepalaDesa.nama === form.namaKepalaDesa ? (
                        <p className="text-[11px] font-medium text-[#008d4c]">
                          Tersinkron dengan Pemerintah Desa &amp; Kependudukan (NIK{' '}
                          <span className="font-mono">{activeKepalaDesa.nik}</span>).
                        </p>
                      ) : selectedKadesPendudukId ? (
                        <p className="text-[11px] font-medium text-[#0073b7]">
                          Warga dipilih. Saat disimpan, otomatis ditetapkan sebagai Kepala Desa aktif
                          di Buku Pemerintah Desa &amp; Kependudukan.
                        </p>
                      ) : form.namaKepalaDesa.trim() && form.namaKepalaDesa.trim() !== '-' ? (
                        <p className="text-[11px] text-[#b45309]">
                          Nama ini belum terhubung ke data warga Kependudukan / Pemerintah Desa.{' '}
                          <Link
                            to="/siteman/identitas-desa?tab=pemerintah-desa"
                            className="font-semibold underline hover:text-[#92400e]"
                          >
                            Daftarkan di Pemerintah Desa
                          </Link>
                          .
                        </p>
                      ) : null}
                    </div>
                  </div>

                  {/* NIP Kepala Desa */}
                  <div className="grid grid-cols-1 sm:grid-cols-[200px_minmax(0,1fr)] md:grid-cols-[220px_minmax(0,1fr)] gap-1.5 sm:gap-4 items-center">
                    <label
                      htmlFor="nip-kepala-desa"
                      className="text-[12px] font-bold text-[#333]"
                    >
                      NIP Kepala Desa
                    </label>
                    <input
                      id="nip-kepala-desa"
                      type="text"
                      value={form.nipKepalaDesa}
                      onChange={(e) =>
                        setForm({ ...form, nipKepalaDesa: e.target.value })
                      }
                      placeholder="NIP Kepala Desa"
                      className="w-full rounded-none border border-[#d2d6de] bg-[#eeeeee] px-2.5 py-1.5 text-[12px] font-mono tabular-nums text-[#333] focus:bg-white focus:border-[#3c8dbc] focus:outline-none"
                    />
                  </div>

                  {/* Alamat Kantor Desa */}
                  <div className="grid grid-cols-1 sm:grid-cols-[200px_minmax(0,1fr)] md:grid-cols-[220px_minmax(0,1fr)] gap-1.5 sm:gap-4 items-start">
                    <label
                      htmlFor="alamat-kantor-desa"
                      className="text-[12px] font-bold text-[#333] sm:pt-1.5"
                    >
                      Alamat Kantor Desa
                    </label>
                    <textarea
                      id="alamat-kantor-desa"
                      rows={3}
                      value={form.alamatKantor}
                      onChange={(e) =>
                        setForm({ ...form, alamatKantor: e.target.value })
                      }
                      placeholder="Alamat Kantor Desa"
                      className="w-full rounded-none border border-[#d2d6de] bg-white px-2.5 py-1.5 text-[12px] text-[#333] focus:border-[#3c8dbc] focus:outline-none"
                    />
                  </div>

                  {/* E-Mail Desa */}
                  <div className="grid grid-cols-1 sm:grid-cols-[200px_minmax(0,1fr)] md:grid-cols-[220px_minmax(0,1fr)] gap-1.5 sm:gap-4 items-center">
                    <label
                      htmlFor="email-desa"
                      className="text-[12px] font-bold text-[#333]"
                    >
                      E-Mail Desa
                    </label>
                    <input
                      id="email-desa"
                      type="text"
                      value={form.email}
                      onChange={(e) => setForm({ ...form, email: e.target.value })}
                      placeholder="E-Mail Desa"
                      className="w-full rounded-none border border-[#d2d6de] bg-white px-2.5 py-1.5 text-[12px] text-[#333] focus:border-[#3c8dbc] focus:outline-none"
                    />
                  </div>

                  {/* Nomor Telepon Desa */}
                  <div className="grid grid-cols-1 sm:grid-cols-[200px_minmax(0,1fr)] md:grid-cols-[220px_minmax(0,1fr)] gap-1.5 sm:gap-4 items-center">
                    <label
                      htmlFor="telepon-desa"
                      className="text-[12px] font-bold text-[#333]"
                    >
                      Nomor Telepon Desa
                    </label>
                    <input
                      id="telepon-desa"
                      type="text"
                      value={form.telepon}
                      onChange={(e) => setForm({ ...form, telepon: e.target.value })}
                      placeholder="Telepon Desa"
                      className="w-full rounded-none border border-[#d2d6de] bg-white px-2.5 py-1.5 text-[12px] text-[#333] focus:border-[#3c8dbc] focus:outline-none"
                    />
                  </div>

                  {/* Nomor Ponsel Desa */}
                  <div className="grid grid-cols-1 sm:grid-cols-[200px_minmax(0,1fr)] md:grid-cols-[220px_minmax(0,1fr)] gap-1.5 sm:gap-4 items-center">
                    <label
                      htmlFor="ponsel-desa"
                      className="text-[12px] font-bold text-[#333]"
                    >
                      Nomor Ponsel Desa
                    </label>
                    <input
                      id="ponsel-desa"
                      type="text"
                      value={form.nomorPonsel}
                      onChange={(e) =>
                        setForm({ ...form, nomorPonsel: e.target.value })
                      }
                      placeholder="Nomor Ponsel"
                      className="w-full rounded-none border border-[#d2d6de] bg-white px-2.5 py-1.5 text-[12px] text-[#333] focus:border-[#3c8dbc] focus:outline-none"
                    />
                  </div>

                  {/* Website Desa */}
                  <div className="grid grid-cols-1 sm:grid-cols-[200px_minmax(0,1fr)] md:grid-cols-[220px_minmax(0,1fr)] gap-1.5 sm:gap-4 items-center">
                    <label
                      htmlFor="website-desa"
                      className="text-[12px] font-bold text-[#333]"
                    >
                      Website Desa
                    </label>
                    <input
                      id="website-desa"
                      type="text"
                      value={form.website}
                      onChange={(e) => setForm({ ...form, website: e.target.value })}
                      placeholder="Website Desa"
                      className="w-full rounded-none border border-[#d2d6de] bg-white px-2.5 py-1.5 text-[12px] text-[#333] focus:border-[#3c8dbc] focus:outline-none"
                    />
                  </div>

                  {/* Nama Kecamatan */}
                  <div className="grid grid-cols-1 sm:grid-cols-[200px_minmax(0,1fr)] md:grid-cols-[220px_minmax(0,1fr)] gap-1.5 sm:gap-4 items-center">
                    <label
                      htmlFor="nama-kecamatan"
                      className="text-[12px] font-bold text-[#333]"
                    >
                      Nama Kecamatan
                    </label>
                    <input
                      id="nama-kecamatan"
                      type="text"
                      value={form.kecamatan}
                      readOnly={isDesaLocked}
                      disabled={isDesaLocked}
                      onChange={(e) =>
                        setForm({ ...form, kecamatan: e.target.value })
                      }
                      placeholder="Nama Kecamatan"
                      className={`w-full rounded-none border border-[#d2d6de] bg-[#eeeeee] px-2.5 py-1.5 text-[12px] text-[#333] ${
                        isDesaLocked
                          ? 'cursor-not-allowed text-slate-600'
                          : 'focus:bg-white focus:border-[#3c8dbc] focus:outline-none'
                      }`}
                    />
                  </div>

                  {/* Kode Kecamatan */}
                  <div className="grid grid-cols-1 sm:grid-cols-[200px_minmax(0,1fr)] md:grid-cols-[220px_minmax(0,1fr)] gap-1.5 sm:gap-4 items-center">
                    <label
                      htmlFor="kode-kecamatan"
                      className="text-[12px] font-bold text-[#333]"
                    >
                      Kode Kecamatan
                    </label>
                    <input
                      id="kode-kecamatan"
                      type="text"
                      value={form.kodeKecamatan}
                      readOnly={isDesaLocked}
                      disabled={isDesaLocked}
                      onChange={(e) =>
                        setForm({ ...form, kodeKecamatan: e.target.value })
                      }
                      placeholder="Kode Kecamatan"
                      className={`w-full max-w-[240px] rounded-none border border-[#d2d6de] bg-[#eeeeee] px-2.5 py-1.5 text-[12px] font-mono tabular-nums text-[#333] ${
                        isDesaLocked
                          ? 'cursor-not-allowed text-slate-600'
                          : 'focus:bg-white focus:border-[#3c8dbc] focus:outline-none'
                      }`}
                    />
                  </div>

                  {/* Nama Camat */}
                  <div className="grid grid-cols-1 sm:grid-cols-[200px_minmax(0,1fr)] md:grid-cols-[220px_minmax(0,1fr)] gap-1.5 sm:gap-4 items-center">
                    <label
                      htmlFor="nama-camat"
                      className="text-[12px] font-bold text-[#333]"
                    >
                      Nama Camat
                    </label>
                    <input
                      id="nama-camat"
                      type="text"
                      value={form.namaCamat}
                      onChange={(e) =>
                        setForm({ ...form, namaCamat: e.target.value })
                      }
                      placeholder="Nama Camat"
                      className="w-full rounded-none border border-[#d2d6de] bg-white px-2.5 py-1.5 text-[12px] text-[#333] focus:border-[#3c8dbc] focus:outline-none"
                    />
                  </div>

                  {/* NIP Camat */}
                  <div className="grid grid-cols-1 sm:grid-cols-[200px_minmax(0,1fr)] md:grid-cols-[220px_minmax(0,1fr)] gap-1.5 sm:gap-4 items-center">
                    <label
                      htmlFor="nip-camat"
                      className="text-[12px] font-bold text-[#333]"
                    >
                      NIP Camat
                    </label>
                    <input
                      id="nip-camat"
                      type="text"
                      value={form.nipCamat}
                      onChange={(e) =>
                        setForm({ ...form, nipCamat: e.target.value })
                      }
                      placeholder="NIP Camat"
                      className="w-full max-w-[440px] rounded-none border border-[#d2d6de] bg-white px-2.5 py-1.5 text-[12px] font-mono tabular-nums text-[#333] focus:border-[#3c8dbc] focus:outline-none"
                    />
                  </div>

                  {/* Nama Kabupaten */}
                  <div className="grid grid-cols-1 sm:grid-cols-[200px_minmax(0,1fr)] md:grid-cols-[220px_minmax(0,1fr)] gap-1.5 sm:gap-4 items-center">
                    <label
                      htmlFor="nama-kabupaten"
                      className="text-[12px] font-bold text-[#333]"
                    >
                      Nama Kabupaten
                    </label>
                    <input
                      id="nama-kabupaten"
                      type="text"
                      value={form.kabupaten}
                      readOnly={isDesaLocked}
                      disabled={isDesaLocked}
                      onChange={(e) =>
                        setForm({ ...form, kabupaten: e.target.value })
                      }
                      placeholder="Nama Kabupaten"
                      className={`w-full rounded-none border border-[#d2d6de] bg-[#eeeeee] px-2.5 py-1.5 text-[12px] text-[#333] ${
                        isDesaLocked
                          ? 'cursor-not-allowed text-slate-600'
                          : 'focus:bg-white focus:border-[#3c8dbc] focus:outline-none'
                      }`}
                    />
                  </div>

                  {/* Kode Kabupaten */}
                  <div className="grid grid-cols-1 sm:grid-cols-[200px_minmax(0,1fr)] md:grid-cols-[220px_minmax(0,1fr)] gap-1.5 sm:gap-4 items-center">
                    <label
                      htmlFor="kode-kabupaten"
                      className="text-[12px] font-bold text-[#333]"
                    >
                      Kode Kabupaten
                    </label>
                    <input
                      id="kode-kabupaten"
                      type="text"
                      value={form.kodeKabupaten}
                      readOnly={isDesaLocked}
                      disabled={isDesaLocked}
                      onChange={(e) =>
                        setForm({ ...form, kodeKabupaten: e.target.value })
                      }
                      placeholder="Kode Kabupaten"
                      className={`w-full max-w-[240px] rounded-none border border-[#d2d6de] bg-[#eeeeee] px-2.5 py-1.5 text-[12px] font-mono tabular-nums text-[#333] ${
                        isDesaLocked
                          ? 'cursor-not-allowed text-slate-600'
                          : 'focus:bg-white focus:border-[#3c8dbc] focus:outline-none'
                      }`}
                    />
                  </div>

                  {/* Nama Provinsi */}
                  <div className="grid grid-cols-1 sm:grid-cols-[200px_minmax(0,1fr)] md:grid-cols-[220px_minmax(0,1fr)] gap-1.5 sm:gap-4 items-center">
                    <label
                      htmlFor="nama-provinsi"
                      className="text-[12px] font-bold text-[#333]"
                    >
                      Nama Provinsi
                    </label>
                    <input
                      id="nama-provinsi"
                      type="text"
                      value={form.provinsi}
                      readOnly={isDesaLocked}
                      disabled={isDesaLocked}
                      onChange={(e) =>
                        setForm({ ...form, provinsi: e.target.value })
                      }
                      placeholder="Nama Provinsi"
                      className={`w-full rounded-none border border-[#d2d6de] bg-[#eeeeee] px-2.5 py-1.5 text-[12px] text-[#333] ${
                        isDesaLocked
                          ? 'cursor-not-allowed text-slate-600'
                          : 'focus:bg-white focus:border-[#3c8dbc] focus:outline-none'
                      }`}
                    />
                  </div>

                  {/* Kode Provinsi */}
                  <div className="grid grid-cols-1 sm:grid-cols-[200px_minmax(0,1fr)] md:grid-cols-[220px_minmax(0,1fr)] gap-1.5 sm:gap-4 items-center">
                    <label
                      htmlFor="kode-provinsi"
                      className="text-[12px] font-bold text-[#333]"
                    >
                      Kode Provinsi
                    </label>
                    <input
                      id="kode-provinsi"
                      type="text"
                      value={form.kodeProvinsi}
                      readOnly={isDesaLocked}
                      disabled={isDesaLocked}
                      onChange={(e) =>
                        setForm({ ...form, kodeProvinsi: e.target.value })
                      }
                      placeholder="Kode Provinsi"
                      className={`w-full max-w-[240px] rounded-none border border-[#d2d6de] bg-[#eeeeee] px-2.5 py-1.5 text-[12px] font-mono tabular-nums text-[#333] ${
                        isDesaLocked
                          ? 'cursor-not-allowed text-slate-600'
                          : 'focus:bg-white focus:border-[#3c8dbc] focus:outline-none'
                      }`}
                    />
                  </div>

                  {/* KONTAK PEMBERITAHUAN section */}
                  <div className="pt-4 pb-1 border-b border-[#f4f4f4]">
                    <h3 className="text-[13px] font-bold tracking-wide text-[#333]">
                      KONTAK PEMBERITAHUAN
                    </h3>
                  </div>

                  {/* Nama Pemerintah Desa */}
                  <div className="grid grid-cols-1 sm:grid-cols-[200px_minmax(0,1fr)] md:grid-cols-[220px_minmax(0,1fr)] gap-1.5 sm:gap-4 items-center pt-1">
                    <label
                      htmlFor="kontak-nama"
                      className="text-[12px] font-bold text-[#333]"
                    >
                      Nama Pemerintah Desa
                    </label>
                    <input
                      id="kontak-nama"
                      type="text"
                      value={form.kontakNama}
                      onChange={(e) =>
                        setForm({ ...form, kontakNama: e.target.value })
                      }
                      placeholder="staff desa"
                      className="w-full rounded-none border border-[#d2d6de] bg-white px-2.5 py-1.5 text-[12px] text-[#333] focus:border-[#3c8dbc] focus:outline-none"
                    />
                  </div>

                  {/* No. HP/WA */}
                  <div className="grid grid-cols-1 sm:grid-cols-[200px_minmax(0,1fr)] md:grid-cols-[220px_minmax(0,1fr)] gap-1.5 sm:gap-4 items-center">
                    <label
                      htmlFor="kontak-hp"
                      className="text-[12px] font-bold text-[#333]"
                    >
                      No. HP/WA
                    </label>
                    <input
                      id="kontak-hp"
                      type="text"
                      value={form.kontakHp}
                      onChange={(e) =>
                        setForm({ ...form, kontakHp: e.target.value })
                      }
                      placeholder="082123456789"
                      className="w-full rounded-none border border-[#d2d6de] bg-white px-2.5 py-1.5 text-[12px] font-mono tabular-nums text-[#333] focus:border-[#3c8dbc] focus:outline-none"
                    />
                  </div>

                  {/* Jabatan */}
                  <div className="grid grid-cols-1 sm:grid-cols-[200px_minmax(0,1fr)] md:grid-cols-[220px_minmax(0,1fr)] gap-1.5 sm:gap-4 items-center">
                    <label
                      htmlFor="kontak-jabatan"
                      className="text-[12px] font-bold text-[#333]"
                    >
                      Jabatan
                    </label>
                    <input
                      id="kontak-jabatan"
                      type="text"
                      value={form.kontakJabatan}
                      onChange={(e) =>
                        setForm({ ...form, kontakJabatan: e.target.value })
                      }
                      placeholder="Staff"
                      className="w-full rounded-none border border-[#d2d6de] bg-white px-2.5 py-1.5 text-[12px] text-[#333] focus:border-[#3c8dbc] focus:outline-none"
                    />
                  </div>
                </>
              ) : (
                <>
                  {/* PROFIL TAB: EKOLOGI, INTERNET, ADAT */}
                  <div className="pb-1.5 border-b border-[#e2e8f0]">
                    <h3 className="text-[13px] font-bold uppercase tracking-wide text-[#0077B6]">
                      EKOLOGI
                    </h3>
                  </div>

                  {[
                    { id: 'jenis-tanah', label: 'Jenis Tanah', key: 'jenisTanah' as const, placeholder: 'Contoh: Tanah Vulkanik / Lempung Subur' },
                    { id: 'topografi', label: 'Topografi', key: 'topografi' as const, placeholder: 'Contoh: Dataran rendah / dataran tinggi / persawahan terasering' },
                    { id: 'sumber-daya-alam', label: 'Sumber Daya Alam', key: 'sumberDayaAlam' as const, placeholder: 'Contoh: Lahan pertanian, hutan bambu, mata air pegunungan' },
                    { id: 'flora-fauna', label: 'Flora Fauna', key: 'floraFauna' as const, placeholder: 'Contoh: Bambu petung, kopi robusta, burung kutilang' },
                    { id: 'rawan-bencana', label: 'Rawan Bencana', key: 'rawanBencana' as const, placeholder: 'Contoh: Longsor ringan saat curah hujan tinggi / Tidak ada' },
                    { id: 'kearifan-lokal', label: 'Kearifan Lokal', key: 'kearifanLokal' as const, placeholder: 'Contoh: Gotong royong bersih dusun dan sedekah bumi' },
                  ].map((field) => (
                    <div
                      key={field.id}
                      className="grid grid-cols-1 sm:grid-cols-[200px_minmax(0,1fr)] md:grid-cols-[230px_minmax(0,1fr)] gap-1.5 sm:gap-4 items-center"
                    >
                      <label htmlFor={field.id} className="text-[12px] font-bold text-[#333]">
                        {field.label}
                      </label>
                      <input
                        id={field.id}
                        type="text"
                        value={form[field.key]}
                        onChange={(e) =>
                          setForm({ ...form, [field.key]: e.target.value })
                        }
                        placeholder={field.placeholder}
                        className="w-full rounded-none border border-[#d2d6de] bg-white px-2.5 py-1.5 text-[12px] text-[#333] focus:border-[#3c8dbc] focus:outline-none"
                      />
                    </div>
                  ))}

                  <div className="pt-3 pb-1.5 border-b border-[#e2e8f0]">
                    <h3 className="text-[13px] font-bold uppercase tracking-wide text-[#0077B6]">
                      INTERNET
                    </h3>
                  </div>

                  {[
                    { id: 'jenis-jaringan', label: 'Jenis Jaringan', key: 'jenisJaringan' as const, placeholder: 'Contoh: Fiber Optik, 4G LTE, VSAT' },
                    { id: 'provider-internet', label: 'Provider Internet', key: 'providerInternet' as const, placeholder: 'Contoh: IndiHome, Telkomsel, XL Axiata' },
                    { id: 'cakupan-wilayah-internet', label: 'Cakupan Wilayah', key: 'cakupanWilayahInternet' as const, placeholder: 'Contoh: Seluruh dusun terjangkau sinyal 4G' },
                    { id: 'kecepatan-internet', label: 'Kecepatan Internet', key: 'kecepatanInternet' as const, placeholder: 'Contoh: 50 Mbps di kantor desa' },
                    { id: 'akses-publik-internet', label: 'Akses Publik', key: 'aksesPublikInternet' as const, placeholder: 'Contoh: Wi-Fi gratis di Balai Desa & Taman Baca' },
                  ].map((field) => (
                    <div
                      key={field.id}
                      className="grid grid-cols-1 sm:grid-cols-[200px_minmax(0,1fr)] md:grid-cols-[230px_minmax(0,1fr)] gap-1.5 sm:gap-4 items-center"
                    >
                      <label htmlFor={field.id} className="text-[12px] font-bold text-[#333]">
                        {field.label}
                      </label>
                      <input
                        id={field.id}
                        type="text"
                        value={form[field.key]}
                        onChange={(e) =>
                          setForm({ ...form, [field.key]: e.target.value })
                        }
                        placeholder={field.placeholder}
                        className="w-full rounded-none border border-[#d2d6de] bg-white px-2.5 py-1.5 text-[12px] text-[#333] focus:border-[#3c8dbc] focus:outline-none"
                      />
                    </div>
                  ))}

                  <div className="pt-3 pb-1.5 border-b border-[#e2e8f0]">
                    <h3 className="text-[13px] font-bold uppercase tracking-wide text-[#0077B6]">
                      ADAT
                    </h3>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-[200px_minmax(0,1fr)] md:grid-cols-[230px_minmax(0,1fr)] gap-1.5 sm:gap-4 items-center">
                    <label htmlFor="status-desa-adat" className="text-[12px] font-bold text-[#333]">
                      Status Desa
                    </label>
                    <select
                      id="status-desa-adat"
                      value={form.statusDesaAdat}
                      onChange={(e) =>
                        setForm({ ...form, statusDesaAdat: e.target.value })
                      }
                      className="w-full max-w-[260px] rounded-none border border-[#d2d6de] bg-white px-2.5 py-1.5 text-[12px] text-[#333] focus:border-[#3c8dbc] focus:outline-none"
                    >
                      <option value="Adat">Adat</option>
                      <option value="Non Adat">Non Adat</option>
                      <option value="Desa Dinas">Desa Dinas</option>
                    </select>
                  </div>

                  {[
                    { id: 'lembaga-adat', label: 'Lembaga Adat', key: 'lembagaAdat' as const, placeholder: 'Contoh: Lembaga Adat Desa' },
                    { id: 'struktur-adat', label: 'Struktur Adat', key: 'strukturAdat' as const, placeholder: 'Contoh: Pemangku Adat, Tetua Dusun, Juru Kunci' },
                    { id: 'wilayah-adat', label: 'Wilayah Adat', key: 'wilayahAdat' as const, placeholder: 'Contoh: Meliputi dusun / wilayah adat tertentu' },
                    { id: 'peraturan-adat', label: 'Peraturan Adat', key: 'peraturanAdat' as const, placeholder: 'Contoh: Tata tertib gotong royong & pelestarian mata air' },
                    { id: 'regulasi-desa-adat', label: 'Regulasi Penetapan Desa Adat', key: 'regulasiDesaAdat' as const, placeholder: 'Contoh: Perda Kabupaten Nomor ... Tahun ...' },
                  ].map((field) => (
                    <div
                      key={field.id}
                      className="grid grid-cols-1 sm:grid-cols-[200px_minmax(0,1fr)] md:grid-cols-[230px_minmax(0,1fr)] gap-1.5 sm:gap-4 items-center"
                    >
                      <label htmlFor={field.id} className="text-[12px] font-bold text-[#333]">
                        {field.label}
                      </label>
                      <input
                        id={field.id}
                        type="text"
                        value={form[field.key]}
                        onChange={(e) =>
                          setForm({ ...form, [field.key]: e.target.value })
                        }
                        placeholder={field.placeholder}
                        className="w-full rounded-none border border-[#d2d6de] bg-white px-2.5 py-1.5 text-[12px] text-[#333] focus:border-[#3c8dbc] focus:outline-none"
                      />
                    </div>
                  ))}

                  <div className="grid grid-cols-1 sm:grid-cols-[200px_minmax(0,1fr)] md:grid-cols-[230px_minmax(0,1fr)] gap-1.5 sm:gap-4 items-start">
                    <label
                      htmlFor="dokumen-regulasi-adat"
                      className="text-[12px] font-bold text-[#333] sm:pt-1.5"
                    >
                      Dokumen Regulasi Penetapan Desa Adat
                    </label>
                    <div className="space-y-2">
                      <input
                        ref={regulasiAdatInputRef}
                        id="dokumen-regulasi-adat"
                        type="file"
                        accept=".pdf,.doc,.docx,.jpg,.jpeg,.png"
                        onChange={handleRegulasiDocUpload}
                        className="hidden"
                      />
                      <div className="flex flex-wrap items-center gap-2">
                        <input
                          type="text"
                          value={form.dokumenRegulasiAdatNama}
                          onChange={(e) =>
                            setForm({ ...form, dokumenRegulasiAdatNama: e.target.value })
                          }
                          placeholder="Belum ada dokumen diunggah"
                          className="flex-1 min-w-[200px] rounded-none border border-[#d2d6de] bg-white px-2.5 py-1.5 text-[12px] text-[#333] focus:border-[#3c8dbc] focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => regulasiAdatInputRef.current?.click()}
                          className="inline-flex items-center gap-1.5 rounded-sm bg-[#0077B6] px-3 py-1.5 text-[12px] font-semibold text-white hover:bg-[#006399] transition-colors"
                        >
                          <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Unggah Dokumen</span>
                        </button>
                        {(form.dokumenRegulasiAdatNama || form.dokumenRegulasiAdatUrl) && (
                          <button
                            type="button"
                            onClick={() =>
                              setForm({
                                ...form,
                                dokumenRegulasiAdatNama: '',
                                dokumenRegulasiAdatUrl: '',
                              })
                            }
                            className="inline-flex items-center gap-1 rounded-sm bg-[#dd4b39] px-2.5 py-1.5 text-[12px] font-semibold text-white hover:bg-[#c23321] transition-colors"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Hapus</span>
                          </button>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-500">
                        Format yang didukung: PDF, DOC, DOCX, JPG, atau PNG (maksimal 2 MB).
                      </p>
                    </div>
                  </div>
                </>
              )}
            </div>

            {/* Footer Action Bar: Batal (left) & Simpan (right) */}
            <div className="flex items-center justify-between border-t border-[#f4f4f4] bg-white px-4 py-3 sm:px-5">
              <button
                type="button"
                onClick={backToDataView}
                className="inline-flex items-center gap-1.5 rounded-sm bg-[#dd4b39] px-3.5 py-1.5 text-[12px] font-semibold text-white hover:bg-[#c23321] transition-colors"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Batal</span>
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-sm bg-[#00c0ef] px-4 py-1.5 text-[12px] font-semibold text-white hover:bg-[#00a7d0] transition-colors"
              >
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Simpan</span>
              </button>
            </div>
          </div>
        </form>
      )}

      {/* =====================================================================
          MODE 2: IDENTITAS DESA — DATA VIEW (demosid.opendesa.id/identitas_desa)
          ===================================================================== */}
      {activeSection === 'identitas-desa' && !isFormMode && (
        <section className="rounded-sm border border-[#d2d6de] border-t-[3px] border-t-[#3c8dbc] bg-white shadow-xs overflow-hidden">
          {/* Action Toolbar matching OpenSID button colors */}
          <div className="flex flex-wrap items-center gap-2 border-b border-[#f4f4f4] bg-[#fafafa] px-4 py-3">
            <button
              type="button"
              onClick={openFormView}
              className="inline-flex items-center gap-1.5 rounded-sm bg-[#f39c12] px-3 py-1.5 text-[12px] font-semibold text-white hover:bg-[#e08e0b] transition-colors"
            >
              <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Ubah Data Desa</span>
            </button>
            <button
              type="button"
              onClick={() => setMapModalType('kantor')}
              className="inline-flex items-center gap-1.5 rounded-sm bg-[#605ca8] px-3 py-1.5 text-[12px] font-semibold text-white hover:bg-[#555299] transition-colors"
            >
              <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Lokasi Kantor Desa</span>
            </button>
            <button
              type="button"
              onClick={() => setMapModalType('wilayah')}
              className="inline-flex items-center gap-1.5 rounded-sm bg-[#3c8dbc] px-3 py-1.5 text-[12px] font-semibold text-white hover:bg-[#357ca5] transition-colors"
            >
              <MapIcon className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Peta Wilayah Desa</span>
            </button>
            <Link
              to="/profil-desa"
              className="inline-flex items-center gap-1.5 rounded-sm border border-[#d2d6de] bg-white px-3 py-1.5 text-[12px] font-medium text-[#333] hover:bg-slate-50 transition-colors"
            >
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Lihat Profil Publik</span>
            </Link>
          </div>

          {/* Kantor Desa Hero Banner with centered Lambang Desa */}
          <div className="relative h-[220px] sm:h-[260px] w-full overflow-hidden bg-slate-900">
            <img
              src={effectiveKantorImg}
              alt={`Kantor ${state.identity.namaDesa}`}
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover"
            />
            <div className="absolute inset-0 bg-slate-900/55 flex flex-col items-center justify-center px-4 text-center text-white">
              <div className="h-[88px] w-[88px] sm:h-[100px] sm:w-[100px] rounded bg-white/95 p-2 shadow-md flex items-center justify-center">
                {state.identity.logoUrl ? (
                  <img
                    src={state.identity.logoUrl}
                    alt={`Lambang ${state.identity.namaDesa}`}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-contain"
                  />
                ) : (
                  <OpenSidLogo className="h-full w-full" />
                )}
              </div>
              <h2 className="mt-3 text-lg sm:text-xl font-bold uppercase tracking-wide drop-shadow">
                {state.identity.namaDesa}
              </h2>
              <p className="mt-0.5 text-xs sm:text-sm text-white/90 drop-shadow">
                Kecamatan {state.identity.kecamatan} Kabupaten {state.identity.kabupaten}{' '}
                Provinsi {state.identity.provinsi}
              </p>
            </div>
          </div>

          {/* Complete OpenSID Data Table */}
          <div className="p-4 sm:p-5 overflow-x-auto">
            <table className="w-full border-collapse border border-[#d2d6de] text-[12.5px]">
              <tbody>
                {/* DESA */}
                <tr className="bg-[#dce6f0]">
                  <th
                    colSpan={3}
                    className="border border-[#d2d6de] px-3 py-2 text-left text-[12px] font-bold uppercase tracking-wide text-[#2c3e50]"
                  >
                    DESA
                  </th>
                </tr>
                {[
                  { label: 'Nama Desa', value: state.identity.namaDesa },
                  { label: 'Kode Desa', value: state.identity.kodeDesa, mono: true },
                  { label: 'Kode BPS Desa', value: state.identity.kodeBpsDesa, mono: true },
                  { label: 'Kode Pos Desa', value: state.identity.kodePos, mono: true },
                  { label: 'Nama Kepala Desa', value: state.identity.namaKepalaDesa },
                  { label: 'NIP Kepala Desa', value: state.identity.nipKepalaDesa, mono: true },
                  { label: 'Alamat Kantor Desa', value: state.identity.alamatKantor },
                  { label: 'E-Mail Desa', value: state.identity.email },
                  { label: 'Nomor Telepon Desa', value: state.identity.telepon, mono: true },
                  {
                    label: 'Nomor Ponsel Desa',
                    value: state.identity.nomorPonsel || '-',
                    mono: true,
                  },
                  {
                    label: 'Website Desa',
                    value: state.identity.website || '-',
                  },
                ].map((row, idx) => (
                  <tr key={row.label} className={idx % 2 === 1 ? 'bg-[#f9fafc]' : 'bg-white'}>
                    <th
                      scope="row"
                      className="w-[260px] border border-[#d2d6de] px-3 py-2 text-left font-medium text-[#333]"
                    >
                      {row.label}
                    </th>
                    <td className="w-6 border border-[#d2d6de] px-2 py-2 text-center text-slate-400">
                      :
                    </td>
                    <td
                      className={`border border-[#d2d6de] px-3 py-2 text-[#222] ${
                        row.mono ? 'font-mono tabular-nums text-[12px]' : ''
                      }`}
                    >
                      <div>{row.value || '-'}</div>
                      {row.label === 'Nama Kepala Desa' &&
                        row.value &&
                        row.value !== '-' &&
                        (activeKepalaDesa?.nik ? (
                          <div className="mt-0.5 text-[11px] font-medium text-[#008d4c]">
                            Terdaftar di Kependudukan &amp; Pemerintah Desa · NIK{' '}
                            <span className="font-mono">{activeKepalaDesa.nik}</span>
                          </div>
                        ) : (
                          <div className="mt-0.5 text-[11px] text-[#b45309]">
                            Belum terhubung ke data Kependudukan / Pemerintah Desa —{' '}
                            <Link
                              to="/siteman/identitas-desa?tab=pemerintah-desa"
                              className="font-semibold underline hover:text-[#92400e]"
                            >
                              Sinkronkan di Pemerintah Desa
                            </Link>
                          </div>
                        ))}
                    </td>
                  </tr>
                ))}

                {/* KECAMATAN */}
                <tr className="bg-[#dce6f0]">
                  <th
                    colSpan={3}
                    className="border border-[#d2d6de] px-3 py-2 text-left text-[12px] font-bold uppercase tracking-wide text-[#2c3e50]"
                  >
                    KECAMATAN
                  </th>
                </tr>
                {[
                  { label: 'Nama Kecamatan', value: state.identity.kecamatan },
                  {
                    label: 'Kode Kecamatan',
                    value: state.identity.kodeKecamatan || '-',
                    mono: true,
                  },
                  { label: 'Nama Camat', value: state.identity.namaCamat || '-' },
                  {
                    label: 'NIP Camat',
                    value: state.identity.nipCamat || '-',
                    mono: true,
                  },
                ].map((row, idx) => (
                  <tr key={row.label} className={idx % 2 === 1 ? 'bg-[#f9fafc]' : 'bg-white'}>
                    <th
                      scope="row"
                      className="border border-[#d2d6de] px-3 py-2 text-left font-medium text-[#333]"
                    >
                      {row.label}
                    </th>
                    <td className="border border-[#d2d6de] px-2 py-2 text-center text-slate-400">
                      :
                    </td>
                    <td
                      className={`border border-[#d2d6de] px-3 py-2 text-[#222] ${
                        row.mono ? 'font-mono tabular-nums text-[12px]' : ''
                      }`}
                    >
                      {row.value || '-'}
                    </td>
                  </tr>
                ))}

                {/* KABUPATEN */}
                <tr className="bg-[#dce6f0]">
                  <th
                    colSpan={3}
                    className="border border-[#d2d6de] px-3 py-2 text-left text-[12px] font-bold uppercase tracking-wide text-[#2c3e50]"
                  >
                    KABUPATEN
                  </th>
                </tr>
                {[
                  { label: 'Nama Kabupaten', value: state.identity.kabupaten },
                  {
                    label: 'Kode Kabupaten',
                    value: state.identity.kodeKabupaten || '-',
                    mono: true,
                  },
                ].map((row, idx) => (
                  <tr key={row.label} className={idx % 2 === 1 ? 'bg-[#f9fafc]' : 'bg-white'}>
                    <th
                      scope="row"
                      className="border border-[#d2d6de] px-3 py-2 text-left font-medium text-[#333]"
                    >
                      {row.label}
                    </th>
                    <td className="border border-[#d2d6de] px-2 py-2 text-center text-slate-400">
                      :
                    </td>
                    <td
                      className={`border border-[#d2d6de] px-3 py-2 text-[#222] ${
                        row.mono ? 'font-mono tabular-nums text-[12px]' : ''
                      }`}
                    >
                      {row.value || '-'}
                    </td>
                  </tr>
                ))}

                {/* PROVINSI */}
                <tr className="bg-[#dce6f0]">
                  <th
                    colSpan={3}
                    className="border border-[#d2d6de] px-3 py-2 text-left text-[12px] font-bold uppercase tracking-wide text-[#2c3e50]"
                  >
                    PROVINSI
                  </th>
                </tr>
                {[
                  { label: 'Nama Provinsi', value: state.identity.provinsi },
                  {
                    label: 'Kode Provinsi',
                    value: state.identity.kodeProvinsi || '-',
                    mono: true,
                  },
                ].map((row, idx) => (
                  <tr key={row.label} className={idx % 2 === 1 ? 'bg-[#f9fafc]' : 'bg-white'}>
                    <th
                      scope="row"
                      className="border border-[#d2d6de] px-3 py-2 text-left font-medium text-[#333]"
                    >
                      {row.label}
                    </th>
                    <td className="border border-[#d2d6de] px-2 py-2 text-center text-slate-400">
                      :
                    </td>
                    <td
                      className={`border border-[#d2d6de] px-3 py-2 text-[#222] ${
                        row.mono ? 'font-mono tabular-nums text-[12px]' : ''
                      }`}
                    >
                      {row.value || '-'}
                    </td>
                  </tr>
                ))}

                {/* KONTAK PEMBERITAHUAN */}
                <tr className="bg-[#dce6f0]">
                  <th
                    colSpan={3}
                    className="border border-[#d2d6de] px-3 py-2 text-left text-[12px] font-bold uppercase tracking-wide text-[#2c3e50]"
                  >
                    KONTAK PEMBERITAHUAN
                  </th>
                </tr>
                {[
                  {
                    label: 'Nama Pemerintah Desa',
                    value: state.identity.kontakNama || '-',
                  },
                  {
                    label: 'No. HP/WA',
                    value: state.identity.kontakHp || '-',
                    mono: true,
                  },
                  {
                    label: 'Jabatan',
                    value: state.identity.kontakJabatan || '-',
                  },
                ].map((row, idx) => (
                  <tr key={row.label} className={idx % 2 === 1 ? 'bg-[#f9fafc]' : 'bg-white'}>
                    <th
                      scope="row"
                      className="border border-[#d2d6de] px-3 py-2 text-left font-medium text-[#333]"
                    >
                      {row.label}
                    </th>
                    <td className="border border-[#d2d6de] px-2 py-2 text-center text-slate-400">
                      :
                    </td>
                    <td
                      className={`border border-[#d2d6de] px-3 py-2 text-[#222] ${
                        row.mono ? 'font-mono tabular-nums text-[12px]' : ''
                      }`}
                    >
                      {row.value || '-'}
                    </td>
                  </tr>
                ))}

                {/* EKOLOGI */}
                <tr className="bg-[#dce6f0]">
                  <th
                    colSpan={3}
                    className="border border-[#d2d6de] px-3 py-2 text-left text-[12px] font-bold uppercase tracking-wide text-[#2c3e50]"
                  >
                    EKOLOGI
                  </th>
                </tr>
                {[
                  { label: 'Jenis Tanah', value: state.identity.jenisTanah || '-' },
                  { label: 'Topografi', value: state.identity.topografi || '-' },
                  { label: 'Sumber Daya Alam', value: state.identity.sumberDayaAlam || '-' },
                  { label: 'Flora Fauna', value: state.identity.floraFauna || '-' },
                  { label: 'Rawan Bencana', value: state.identity.rawanBencana || '-' },
                  { label: 'Kearifan Lokal', value: state.identity.kearifanLokal || '-' },
                ].map((row, idx) => (
                  <tr key={row.label} className={idx % 2 === 1 ? 'bg-[#f9fafc]' : 'bg-white'}>
                    <th
                      scope="row"
                      className="border border-[#d2d6de] px-3 py-2 text-left align-top font-medium text-[#333]"
                    >
                      {row.label}
                    </th>
                    <td className="border border-[#d2d6de] px-2 py-2 text-center align-top text-slate-400">
                      :
                    </td>
                    <td className="border border-[#d2d6de] px-3 py-2 text-[#222]">
                      {row.value}
                    </td>
                  </tr>
                ))}

                {/* INTERNET */}
                <tr className="bg-[#dce6f0]">
                  <th
                    colSpan={3}
                    className="border border-[#d2d6de] px-3 py-2 text-left text-[12px] font-bold uppercase tracking-wide text-[#2c3e50]"
                  >
                    INTERNET
                  </th>
                </tr>
                {[
                  { label: 'Jenis Jaringan', value: state.identity.jenisJaringan || '-' },
                  { label: 'Provider Internet', value: state.identity.providerInternet || '-' },
                  { label: 'Cakupan Wilayah', value: state.identity.cakupanWilayahInternet || '-' },
                  { label: 'Kecepatan Internet', value: state.identity.kecepatanInternet || '-' },
                  { label: 'Akses Publik', value: state.identity.aksesPublikInternet || '-' },
                ].map((row, idx) => (
                  <tr key={row.label} className={idx % 2 === 1 ? 'bg-[#f9fafc]' : 'bg-white'}>
                    <th
                      scope="row"
                      className="border border-[#d2d6de] px-3 py-2 text-left align-top font-medium text-[#333]"
                    >
                      {row.label}
                    </th>
                    <td className="border border-[#d2d6de] px-2 py-2 text-center align-top text-slate-400">
                      :
                    </td>
                    <td className="border border-[#d2d6de] px-3 py-2 text-[#222]">
                      {row.value}
                    </td>
                  </tr>
                ))}

                {/* ADAT */}
                <tr className="bg-[#dce6f0]">
                  <th
                    colSpan={3}
                    className="border border-[#d2d6de] px-3 py-2 text-left text-[12px] font-bold uppercase tracking-wide text-[#2c3e50]"
                  >
                    ADAT
                  </th>
                </tr>
                {[
                  { label: 'Status Desa', value: state.identity.statusDesaAdat || 'Adat' },
                  { label: 'Lembaga Adat', value: state.identity.lembagaAdat || '-' },
                  { label: 'Struktur Adat', value: state.identity.strukturAdat || '-' },
                  { label: 'Wilayah Adat', value: state.identity.wilayahAdat || '-' },
                  { label: 'Peraturan Adat', value: state.identity.peraturanAdat || '-' },
                  { label: 'Regulasi Penetapan Desa Adat', value: state.identity.regulasiDesaAdat || '-' },
                ].map((row, idx) => (
                  <tr key={row.label} className={idx % 2 === 1 ? 'bg-[#f9fafc]' : 'bg-white'}>
                    <th
                      scope="row"
                      className="border border-[#d2d6de] px-3 py-2 text-left align-top font-medium text-[#333]"
                    >
                      {row.label}
                    </th>
                    <td className="border border-[#d2d6de] px-2 py-2 text-center align-top text-slate-400">
                      :
                    </td>
                    <td className="border border-[#d2d6de] px-3 py-2 text-[#222]">
                      {row.value}
                    </td>
                  </tr>
                ))}
                <tr className="bg-white">
                  <th
                    scope="row"
                    className="border border-[#d2d6de] px-3 py-2 text-left align-top font-medium text-[#333]"
                  >
                    Dokumen Regulasi Penetapan Desa Adat
                  </th>
                  <td className="border border-[#d2d6de] px-2 py-2 text-center align-top text-slate-400">
                    :
                  </td>
                  <td className="border border-[#d2d6de] px-3 py-2 text-[#222]">
                    {state.identity.dokumenRegulasiAdatUrl ? (
                      <a
                        href={state.identity.dokumenRegulasiAdatUrl}
                        download={state.identity.dokumenRegulasiAdatNama || 'regulasi-desa-adat'}
                        className="font-semibold text-[#0077B6] hover:underline"
                      >
                        {state.identity.dokumenRegulasiAdatNama || 'Unduh Dokumen Regulasi'}
                      </a>
                    ) : (
                      state.identity.dokumenRegulasiAdatNama || '-'
                    )}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* =====================================================================
          OTHER INFO DESA SUB-MENUS
          ===================================================================== */}
      {activeSection === 'wilayah-administratif' && <WilayahAdministratifPanel />}

      {activeSection === 'pemerintah-desa' && <PemerintahDesaTabsPanel />}

      {activeSection === 'status-desa' && (
        <StatusDesaPanel onModeChange={setStatusMode} />
      )}

      {activeSection === 'lembaga-desa' && (
        <LembagaDesaPanel onTitleChange={handleLembagaTitleChange} />
      )}

      {activeSection === 'pendaftaran-kerjasama' && <PendaftaranKerjasamaPanel />}

      {/* Interactive Map Modal (Lokasi Kantor Desa & Peta Wilayah Desa) */}
      {mapModalType && (
        <InteractiveMapEditor
          mode={mapModalType}
          coordinates={state.identity.koordinat}
          polygon={state.identity.batasWilayah}
          villageName={state.identity.namaDesa}
          onSaveCoords={(coords) => {
            updateIdentity({ koordinat: coords });
            showNotice(
              `Lokasi kantor desa diperbarui ke ${coords[0].toFixed(5)}, ${coords[1].toFixed(5)}.`
            );
          }}
          onSavePolygon={(poly) => {
            updateIdentity({ batasWilayah: poly });
            showNotice(
              `Batas wilayah desa berhasil diperbarui (${poly.length} titik).`
            );
          }}
          onClose={() => setMapModalType(null)}
        />
      )}
    </AdminLayout>
  );
}
