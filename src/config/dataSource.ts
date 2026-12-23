/**
 * Konfigurasi sumber data untuk modul eksternal (Status IDM & SDGs Desa).
 *
 * Ubah variabel `VITE_USE_DUMMY_DATA` di file `.env` menjadi `"false"` saat
 * aplikasi sudah online agar kembali menarik data langsung dari API Kemendesa.
 */
const rawFlag = import.meta.env.VITE_USE_DUMMY_DATA;

export const USE_DUMMY_DATA: boolean =
  typeof rawFlag === 'string'
    ? rawFlag.trim().toLowerCase() !== 'false'
    : true;

export const IDM_API_BASE = 'https://idm.kemendesa.go.id/open/api/desa/rumusan';
export const SDGS_API_BASE = 'https://sid.kemendesa.go.id/sdgs/searching/score-sdgs';
