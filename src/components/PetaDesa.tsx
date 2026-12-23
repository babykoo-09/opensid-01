import { useEffect, useRef, useState } from 'react';
import { ExternalLink, MapPin, Maximize2, X } from 'lucide-react';
import type L from 'leaflet';

interface PetaDesaProps {
  title: string;
  coordinates: [number, number];
  polygon?: [number, number][];
  variant: 'wilayah' | 'kantor';
  villageName: string;
  address?: string;
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function LeafletCanvas({
  coordinates,
  polygon,
  variant,
  villageName,
  address,
  heightClass,
  interactive = true,
}: {
  coordinates: [number, number];
  polygon?: [number, number][];
  variant: 'wilayah' | 'kantor';
  villageName: string;
  address?: string;
  heightClass: string;
  interactive?: boolean;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const [mapReady, setMapReady] = useState(false);

  const coordKey = `${coordinates[0]},${coordinates[1]}`;
  const polyKey = polygon ? polygon.map((p) => p.join(',')).join('|') : '';

  useEffect(() => {
    let active = true;

    async function initMap() {
      if (!containerRef.current) return;
      const Leaflet = (await import('leaflet')).default;
      if (!active || !containerRef.current) return;

      // Destroy previous instance if coordinates changed
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }

      const map = Leaflet.map(containerRef.current, {
        center: coordinates,
        zoom: variant === 'wilayah' ? 14 : 15,
        zoomControl: interactive,
        scrollWheelZoom: interactive,
        attributionControl: false,
      });

      Leaflet.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
      }).addTo(map);

      if (variant === 'wilayah' && polygon && polygon.length >= 3) {
        const layer = Leaflet.polygon(polygon, {
          color: '#0077B6',
          weight: 2,
          fillColor: '#48CAE4',
          fillOpacity: 0.16,
        }).addTo(map);
        map.fitBounds(layer.getBounds(), { padding: [14, 14] });
        layer.bindPopup(`Wilayah ${escapeHtml(villageName)}`);
      } else {
        const pinIcon = Leaflet.divIcon({
          className: 'opensid-map-pin',
          html: `<div style="width:22px;height:22px;border-radius:9999px;background:#0077B6;border:3px solid #FFFFFF;box-shadow:0 2px 6px rgba(0,119,182,0.38);"></div>`,
          iconSize: [22, 22],
          iconAnchor: [11, 11],
        });
        const marker = Leaflet.marker(coordinates, { icon: pinIcon }).addTo(map);
        marker.bindPopup(
          `<strong>Kantor ${escapeHtml(villageName)}</strong>${address ? `<br/><span style="font-size:12px;">${escapeHtml(address)}</span>` : ''}`
        );
      }

      mapRef.current = map;
      setMapReady(true);

      // Ensure proper tile sizing after render inside flex/grid or modal
      window.setTimeout(() => {
        if (active && mapRef.current) {
          mapRef.current.invalidateSize();
        }
      }, 150);
    }

    initMap();

    return () => {
      active = false;
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
    };
  }, [coordKey, polyKey, variant, villageName, address, interactive]);

  return (
    <div className={`relative w-full overflow-hidden rounded-lg border border-[#E2E8F0] bg-[#F0F7FF] ${heightClass}`}>
      <div ref={containerRef} className="h-full w-full" />
      {!mapReady && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#F0F7FF] text-[#475569]">
          <MapPin className="h-5 w-5 text-[#0077B6]" aria-hidden="true" />
          <span className="mt-1.5 text-xs">Memuat peta...</span>
        </div>
      )}
    </div>
  );
}

export function PetaDesa({
  title,
  coordinates,
  polygon,
  variant,
  villageName,
  address,
}: PetaDesaProps) {
  const [modalOpen, setModalOpen] = useState(false);

  useEffect(() => {
    if (!modalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setModalOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [modalOpen]);

  const osmUrl = `https://www.openstreetmap.org/?mlat=${coordinates[0]}&mlon=${coordinates[1]}#map=15/${coordinates[0]}/${coordinates[1]}`;

  return (
    <div>
      <LeafletCanvas
        coordinates={coordinates}
        polygon={polygon}
        variant={variant}
        villageName={villageName}
        address={address}
        heightClass="h-[190px]"
        interactive={false}
      />

      {address && variant === 'kantor' && (
        <p className="mt-2.5 text-xs leading-relaxed text-[#475569]">
          {address}
        </p>
      )}

      <p className="mt-1.5 font-mono text-[11px] tabular-nums text-[#475569]">
        {coordinates[0].toFixed(5)}, {coordinates[1].toFixed(5)}
      </p>

      <div className="mt-3 flex items-center gap-2">
        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="inline-flex min-h-[38px] flex-1 items-center justify-center gap-1.5 rounded-lg border-[1.5px] border-[#0077B6] bg-[#FFFFFF] px-3 text-xs font-semibold text-[#0077B6] hover:bg-[#F0F7FF] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0077B6]"
        >
          <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Buka Peta</span>
        </button>
      </div>

      {/* Expanded Map Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/60 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-label={title}
          onClick={() => setModalOpen(false)}
        >
          <div
            className="w-full max-w-3xl overflow-hidden rounded-xl bg-[#FFFFFF] border border-[#E2E8F0] shadow-[0_12px_32px_rgba(0,0,0,0.08),0_4px_8px_rgba(0,0,0,0.04)]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#E2E8F0] px-5 py-3.5">
              <div>
                <h3 className="font-display text-base font-bold text-[#0F172A]">{title}</h3>
                <p className="font-mono text-xs text-[#475569]">
                  {villageName} · {coordinates[0].toFixed(5)}, {coordinates[1].toFixed(5)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-[#475569] hover:bg-[#F0F7FF] hover:text-[#0077B6] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0077B6]"
                aria-label="Tutup peta"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="p-4">
              <LeafletCanvas
                coordinates={coordinates}
                polygon={polygon}
                variant={variant}
                villageName={villageName}
                address={address}
                heightClass="h-[420px]"
                interactive
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E2E8F0] bg-[#F0F7FF] px-5 py-3">
              <span className="text-xs text-[#475569]">
                Peta dasar oleh OpenStreetMap
              </span>
              <div className="flex items-center gap-2">
                <a
                  href={osmUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border-[1.5px] border-[#0077B6] bg-[#FFFFFF] px-3.5 text-xs font-semibold text-[#0077B6] hover:bg-[#E0EFFF] transition-colors"
                >
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>OpenStreetMap</span>
                </a>
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="min-h-[38px] rounded-lg bg-[#0077B6] px-4 text-xs font-semibold text-white hover:bg-[#006399] transition-colors"
                >
                  Tutup
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
