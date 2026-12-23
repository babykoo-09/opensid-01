import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import type { Official, VillageIdentity } from '../data/initialSeed';
import { formatVillageDisplayName, loadAppSettings } from './appSettings';

export const LETTER_TEMPLATES_STORAGE_KEY = 'opensid_letter_templates_v1';
export const LETTER_TEMPLATES_UPDATED_EVENT = 'opensid:letter-templates-updated';

export type LetterCategory =
  | 'Kependudukan'
  | 'Usaha & Ekonomi'
  | 'Sosial & Kesejahteraan'
  | 'Pengantar & Hukum'
  | 'Perkawinan & Keluarga'
  | 'Umum & Kedinasan';

export const LETTER_CATEGORIES: LetterCategory[] = [
  'Kependudukan',
  'Usaha & Ekonomi',
  'Sosial & Kesejahteraan',
  'Pengantar & Hukum',
  'Perkawinan & Keluarga',
  'Umum & Kedinasan',
];

export type PaperSize = 'A4' | 'F4';

export interface TemplateExtraField {
  key: string;
  label: string;
  type: 'text' | 'textarea' | 'date';
  placeholder?: string;
  required?: boolean;
}

export interface LetterTemplate {
  id: string;
  kodeSurat: string;
  kodeKlasifikasi: string;
  nama: string;
  kategori: LetterCategory;
  masaBerlaku: string;
  jenis: 'TinyMCE' | 'RTF / Sistem';
  status: 'Aktif' | 'Tidak Aktif';
  paperSize: PaperSize;
  tampilkanKop: boolean;
  tampilkanLogo: boolean;
  includeBiodataTable: boolean;
  tampilkanTtdGanda: boolean;
  labelTtdKiri?: string;
  judulHeader: string;
  paragrafPembuka: string;
  paragrafIsi: string;
  paragrafPenutup: string;
  tembusan?: string;
  extraFields: TemplateExtraField[];
  /** OpenSID-inspired Master Surat attributes */
  isSystem?: boolean;
  favorit?: boolean;
  persyaratan?: string[];
  lampiran?: string;
  tampilkanQrCode?: boolean;
  updatedAt?: string;
}

export const COMMON_REQUIREMENT_OPTIONS: string[] = [
  'Fotokopi KTP Elektronik',
  'Fotokopi Kartu Keluarga (KK)',
  'Surat Pengantar RT / RW',
  'Pas Foto 3×4 (2 lembar)',
  'Fotokopi Akta Kelahiran',
  'Fotokopi Buku Nikah / Akta Nikah',
  'Surat Keterangan Rumah Sakit / Bidan',
  'Surat Pernyataan / Bermaterai',
  'Bukti Lunas PBB Tahun Berjalan',
];

const DEFAULT_SYSTEM_FAVORITES = new Set(['S-01', 'S-02', 'S-03', 'S-04']);

const DEFAULT_REQUIREMENTS_BY_CODE: Record<string, string[]> = {
  'S-01': ['Fotokopi KTP Elektronik', 'Fotokopi Kartu Keluarga (KK)', 'Surat Pengantar RT / RW'],
  'S-02': ['Fotokopi KTP Elektronik', 'Fotokopi Kartu Keluarga (KK)', 'Surat Pengantar RT / RW'],
  'S-03': ['Fotokopi KTP Elektronik', 'Fotokopi Kartu Keluarga (KK)', 'Surat Pengantar RT / RW', 'Pas Foto 3×4 (2 lembar)'],
  'S-04': ['Fotokopi KTP Elektronik', 'Fotokopi Kartu Keluarga (KK)', 'Surat Pengantar RT / RW'],
  'S-05': ['Fotokopi KTP Elektronik', 'Fotokopi Kartu Keluarga (KK)', 'Fotokopi Buku Nikah / Akta Nikah', 'Surat Keterangan Rumah Sakit / Bidan'],
  'S-06': ['Fotokopi KTP Elektronik', 'Fotokopi Kartu Keluarga (KK)', 'Surat Pengantar RT / RW'],
  'S-07': ['Fotokopi KTP Elektronik', 'Fotokopi Kartu Keluarga (KK)', 'Surat Pengantar RT / RW'],
  'S-08': ['Fotokopi KTP Elektronik', 'Fotokopi Kartu Keluarga (KK)', 'Fotokopi Akta Kelahiran', 'Pas Foto 3×4 (2 lembar)', 'Surat Pengantar RT / RW'],
  'S-09': ['Fotokopi KTP Elektronik', 'Fotokopi Kartu Keluarga (KK)', 'Surat Pengantar RT / RW'],
  'S-10': ['Fotokopi KTP Elektronik', 'Fotokopi Kartu Keluarga (KK)'],
  'S-11': ['Fotokopi KTP Elektronik', 'Fotokopi Kartu Keluarga (KK)', 'Surat Pernyataan / Bermaterai'],
  'S-12': [],
};

function normalizeLetterTemplate(t: LetterTemplate): LetterTemplate {
  const isDefaultId = DEFAULT_LETTER_TEMPLATES.some((d) => d.id === t.id);
  const code = (t.kodeSurat || '').toUpperCase();
  return {
    ...t,
    isSystem: typeof t.isSystem === 'boolean' ? t.isSystem : isDefaultId,
    favorit: typeof t.favorit === 'boolean' ? t.favorit : DEFAULT_SYSTEM_FAVORITES.has(code),
    persyaratan: Array.isArray(t.persyaratan)
      ? t.persyaratan
      : (DEFAULT_REQUIREMENTS_BY_CODE[code] ?? ['Fotokopi KTP Elektronik', 'Fotokopi Kartu Keluarga (KK)']),
    lampiran: typeof t.lampiran === 'string' ? t.lampiran : '',
    tampilkanQrCode: typeof t.tampilkanQrCode === 'boolean' ? t.tampilkanQrCode : true,
  };
}

export interface TemplateVariableDef {
  token: string;
  label: string;
  group: 'Penduduk' | 'Desa' | 'Surat';
}

export const STANDARD_TEMPLATE_VARIABLES: TemplateVariableDef[] = [
  { token: '[nama]', label: 'Nama Pemohon', group: 'Penduduk' },
  { token: '[nik]', label: 'NIK', group: 'Penduduk' },
  { token: '[ttl]', label: 'Tempat/Tgl Lahir', group: 'Penduduk' },
  { token: '[jk]', label: 'Jenis Kelamin', group: 'Penduduk' },
  { token: '[agama]', label: 'Agama', group: 'Penduduk' },
  { token: '[status_kawin]', label: 'Status Kawin', group: 'Penduduk' },
  { token: '[pekerjaan]', label: 'Pekerjaan', group: 'Penduduk' },
  { token: '[alamat]', label: 'Alamat Lengkap', group: 'Penduduk' },
  { token: '[sebutan_desa]', label: 'Desa/Kelurahan', group: 'Desa' },
  { token: '[nama_desa]', label: 'Nama Desa', group: 'Desa' },
  { token: '[kecamatan]', label: 'Kecamatan', group: 'Desa' },
  { token: '[kabupaten]', label: 'Kabupaten', group: 'Desa' },
  { token: '[provinsi]', label: 'Provinsi', group: 'Desa' },
  { token: '[penandatangan]', label: 'Jabatan TTD', group: 'Desa' },
  { token: '[nomor_surat]', label: 'Nomor Surat', group: 'Surat' },
  { token: '[tanggal_surat]', label: 'Tanggal Surat', group: 'Surat' },
  { token: '[keperluan]', label: 'Keperluan', group: 'Surat' },
  { token: '[masa_berlaku]', label: 'Masa Berlaku', group: 'Surat' },
];

export const ROMAN_MONTHS = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];

export const DEFAULT_LETTER_TEMPLATES: LetterTemplate[] = [
  {
    id: 'ps-1',
    kodeSurat: 'S-01',
    kodeKlasifikasi: '470',
    nama: 'Surat Keterangan Domisili',
    kategori: 'Kependudukan',
    masaBerlaku: '3 Bulan',
    jenis: 'TinyMCE',
    status: 'Aktif',
    paperSize: 'A4',
    tampilkanKop: true,
    tampilkanLogo: true,
    includeBiodataTable: true,
    tampilkanTtdGanda: false,
    judulHeader: 'SURAT KETERANGAN DOMISILI',
    paragrafPembuka:
      'Yang bertanda tangan di bawah ini [penandatangan] [sebutan_desa] [nama_desa], Kecamatan [kecamatan], Kabupaten [kabupaten], dengan ini menerangkan dengan sebenarnya bahwa:',
    paragrafIsi:
      'Berdasarkan keterangan dari Ketua RT/RW setempat dan buku administrasi kependudukan kami, nama tersebut di atas adalah benar-benar penduduk yang berdomisili tetap dan bertempat tinggal di alamat [alamat], [sebutan_desa] [nama_desa], Kecamatan [kecamatan], Kabupaten [kabupaten].\n\nSurat keterangan domisili ini diberikan untuk keperluan: [keperluan].',
    paragrafPenutup:
      'Demikian surat keterangan ini dibuat dengan sebenarnya agar dapat dipergunakan sebagaimana mestinya.',
    extraFields: [],
  },
  {
    id: 'ps-2',
    kodeSurat: 'S-02',
    kodeKlasifikasi: '503',
    nama: 'Surat Keterangan Usaha',
    kategori: 'Usaha & Ekonomi',
    masaBerlaku: '6 Bulan',
    jenis: 'TinyMCE',
    status: 'Aktif',
    paperSize: 'A4',
    tampilkanKop: true,
    tampilkanLogo: true,
    includeBiodataTable: true,
    tampilkanTtdGanda: false,
    judulHeader: 'SURAT KETERANGAN USAHA',
    paragrafPembuka:
      'Yang bertanda tangan di bawah ini [penandatangan] [sebutan_desa] [nama_desa], Kecamatan [kecamatan], Kabupaten [kabupaten], dengan ini menerangkan bahwa:',
    paragrafIsi:
      'Nama tersebut di atas adalah benar warga [sebutan_desa] [nama_desa] yang sampai saat dikeluarkannya surat ini memiliki dan menjalankan kegiatan usaha sebagai berikut:\n\nNama / Jenis Usaha : [nama_usaha]\nBidang Usaha : [bidang_usaha]\nAlamat Usaha : [alamat_usaha]\nMulai Usaha : [lama_usaha]\n\nSurat keterangan usaha ini berlaku selama [masa_berlaku] sejak tanggal diterbitkan dan dibuat untuk keperluan: [keperluan].',
    paragrafPenutup:
      'Demikian surat keterangan usaha ini dibuat dengan sebenarnya untuk dapat dipergunakan sebagaimana mestinya.',
    extraFields: [
      { key: 'nama_usaha', label: 'Nama / Jenis Usaha', type: 'text', placeholder: 'Contoh: Warung Sembako Berkah', required: true },
      { key: 'bidang_usaha', label: 'Bidang Usaha', type: 'text', placeholder: 'Contoh: Perdagangan / Kuliner / Jasa' },
      { key: 'alamat_usaha', label: 'Alamat Lokasi Usaha', type: 'text', placeholder: 'Dusun / RT / RW' },
      { key: 'lama_usaha', label: 'Tahun Mulai / Lama Usaha', type: 'text', placeholder: 'Contoh: Sejak Tahun 2021' },
    ],
  },
  {
    id: 'ps-3',
    kodeSurat: 'S-03',
    kodeKlasifikasi: '300',
    nama: 'Surat Pengantar SKCK',
    kategori: 'Pengantar & Hukum',
    masaBerlaku: '1 Bulan',
    jenis: 'TinyMCE',
    status: 'Aktif',
    paperSize: 'A4',
    tampilkanKop: true,
    tampilkanLogo: true,
    includeBiodataTable: true,
    tampilkanTtdGanda: true,
    labelTtdKiri: 'Pemohon / Yang Bersangkutan',
    judulHeader: 'SURAT PENGANTAR SKCK',
    paragrafPembuka:
      'Yang bertanda tangan di bawah ini [penandatangan] [sebutan_desa] [nama_desa], Kecamatan [kecamatan], Kabupaten [kabupaten], menerangkan dengan sebenarnya bahwa:',
    paragrafIsi:
      'Sepanjang pengetahuan kami dan berdasarkan catatan lingkungan RT/RW setempat, nama tersebut di atas adalah benar penduduk [sebutan_desa] [nama_desa] yang berkelakuan baik, tidak pernah tersangkut perkara pidana/kriminal, serta tidak pernah mengganggu ketertiban umum di masyarakat.\n\nSurat pengantar ini ditujukan kepada [instansi_tujuan] untuk keperluan: [keperluan].',
    paragrafPenutup:
      'Demikian surat pengantar ini dibuat dengan sebenarnya untuk dapat dipergunakan sebagaimana mestinya.',
    extraFields: [
      { key: 'instansi_tujuan', label: 'Instansi Kepolisian Tujuan', type: 'text', placeholder: 'Contoh: Polsek / Polres setempat' },
    ],
  },
  {
    id: 'ps-4',
    kodeSurat: 'S-04',
    kodeKlasifikasi: '401',
    nama: 'Surat Keterangan Tidak Mampu',
    kategori: 'Sosial & Kesejahteraan',
    masaBerlaku: '3 Bulan',
    jenis: 'TinyMCE',
    status: 'Aktif',
    paperSize: 'A4',
    tampilkanKop: true,
    tampilkanLogo: true,
    includeBiodataTable: true,
    tampilkanTtdGanda: true,
    labelTtdKiri: 'Pemohon / Kepala Keluarga',
    judulHeader: 'SURAT KETERANGAN TIDAK MAMPU',
    paragrafPembuka:
      'Yang bertanda tangan di bawah ini [penandatangan] [sebutan_desa] [nama_desa], Kecamatan [kecamatan], Kabupaten [kabupaten], menerangkan dengan sebenarnya bahwa:',
    paragrafIsi:
      'Berdasarkan data sosial kemasyarakatan dan keterangan Ketua RT/RW setempat, nama tersebut di atas adalah benar warga [sebutan_desa] [nama_desa] yang termasuk keluarga kurang mampu (prasejahtera), dengan perkiraan penghasilan rata-rata [penghasilan] per bulan dan jumlah tanggungan [tanggungan] jiwa.\n\nSurat keterangan tidak mampu ini dibuat untuk keperluan: [keperluan] pada [instansi_tujuan].',
    paragrafPenutup:
      'Demikian surat keterangan ini dibuat dengan sebenarnya agar dapat dipergunakan sebagaimana mestinya.',
    extraFields: [
      { key: 'penghasilan', label: 'Perkiraan Penghasilan / Bulan', type: 'text', placeholder: 'Contoh: Rp 1.000.000' },
      { key: 'tanggungan', label: 'Jumlah Tanggungan Keluarga', type: 'text', placeholder: 'Contoh: 4' },
      { key: 'instansi_tujuan', label: 'Ditujukan Kepada', type: 'text', placeholder: 'Contoh: RSUD / Sekolah / Universitas' },
    ],
  },
  {
    id: 'ps-5',
    kodeSurat: 'S-05',
    kodeKlasifikasi: '472.11',
    nama: 'Surat Keterangan Kelahiran',
    kategori: 'Perkawinan & Keluarga',
    masaBerlaku: 'Tidak Terbatas',
    jenis: 'TinyMCE',
    status: 'Aktif',
    paperSize: 'A4',
    tampilkanKop: true,
    tampilkanLogo: true,
    includeBiodataTable: false,
    tampilkanTtdGanda: false,
    judulHeader: 'SURAT KETERANGAN KELAHIRAN',
    paragrafPembuka:
      'Yang bertanda tangan di bawah ini [penandatangan] [sebutan_desa] [nama_desa], Kecamatan [kecamatan], Kabupaten [kabupaten], menerangkan dengan sebenarnya bahwa telah lahir seorang anak:',
    paragrafIsi:
      'Nama Lengkap Anak : [nama_anak]\nJenis Kelamin : [jk_anak]\nAnak Ke- : [anak_ke]\nHari / Tanggal Lahir : [tgl_lahir_anak]\nTempat Lahir : [tempat_lahir_anak]\n\nAnak tersebut adalah benar buah hati dari pasangan suami istri:\nNama Ayah : [nama_ayah]\nNama Ibu : [nama_ibu]\nAlamat Orang Tua : [alamat], [sebutan_desa] [nama_desa], Kec. [kecamatan], Kab. [kabupaten].\n\nSurat keterangan kelahiran ini diterbitkan untuk keperluan: [keperluan].',
    paragrafPenutup:
      'Demikian surat keterangan kelahiran ini dibuat atas dasar yang sebenarnya agar dapat dipergunakan sebagaimana mestinya.',
    extraFields: [
      { key: 'nama_anak', label: 'Nama Lengkap Anak', type: 'text', required: true },
      { key: 'jk_anak', label: 'Jenis Kelamin Anak', type: 'text', placeholder: 'Laki-laki / Perempuan' },
      { key: 'anak_ke', label: 'Anak Ke-', type: 'text', placeholder: 'Contoh: 1 (Pertama)' },
      { key: 'tgl_lahir_anak', label: 'Hari / Tanggal Lahir Anak', type: 'text', placeholder: 'Contoh: Senin, 14 Desember 2026' },
      { key: 'tempat_lahir_anak', label: 'Tempat Lahir Anak', type: 'text', placeholder: 'Contoh: Puskesmas / Rumah Bersalin' },
      { key: 'nama_ayah', label: 'Nama Ayah Kandung', type: 'text' },
      { key: 'nama_ibu', label: 'Nama Ibu Kandung', type: 'text' },
    ],
  },
  {
    id: 'ps-6',
    kodeSurat: 'S-06',
    kodeKlasifikasi: '472.12',
    nama: 'Surat Keterangan Kematian',
    kategori: 'Kependudukan',
    masaBerlaku: 'Tidak Terbatas',
    jenis: 'TinyMCE',
    status: 'Aktif',
    paperSize: 'A4',
    tampilkanKop: true,
    tampilkanLogo: true,
    includeBiodataTable: true,
    tampilkanTtdGanda: false,
    judulHeader: 'SURAT KETERANGAN KEMATIAN',
    paragrafPembuka:
      'Yang bertanda tangan di bawah ini [penandatangan] [sebutan_desa] [nama_desa], Kecamatan [kecamatan], Kabupaten [kabupaten], menerangkan dengan sebenarnya bahwa:',
    paragrafIsi:
      'Nama tersebut di atas adalah benar warga [sebutan_desa] [nama_desa] yang telah meninggal dunia pada:\n\nHari / Tanggal : [tgl_meninggal]\nPukul : [jam_meninggal]\nTempat Meninggal : [tempat_meninggal]\nSebab Kematian : [sebab_kematian]\n\nSurat keterangan ini dibuat atas laporan dari: [nama_pelapor] untuk keperluan: [keperluan].',
    paragrafPenutup:
      'Demikian surat keterangan kematian ini dibuat dengan sebenarnya untuk dapat dipergunakan sebagaimana mestinya.',
    extraFields: [
      { key: 'tgl_meninggal', label: 'Hari / Tanggal Meninggal', type: 'text', placeholder: 'Contoh: Jumat, 18 Desember 2026', required: true },
      { key: 'jam_meninggal', label: 'Pukul Meninggal', type: 'text', placeholder: 'Contoh: 06.30 WIB' },
      { key: 'tempat_meninggal', label: 'Tempat Meninggal', type: 'text', placeholder: 'Rumah / RSUD' },
      { key: 'sebab_kematian', label: 'Penyebab Kematian', type: 'text', placeholder: 'Sakit / Usia Lanjut' },
      { key: 'nama_pelapor', label: 'Nama Pelapor & Hubungan', type: 'text', placeholder: 'Contoh: Budi (Anak Kandung)' },
    ],
  },
  {
    id: 'ps-7',
    kodeSurat: 'S-07',
    kodeKlasifikasi: '474.2',
    nama: 'Surat Keterangan Belum Menikah',
    kategori: 'Perkawinan & Keluarga',
    masaBerlaku: '3 Bulan',
    jenis: 'TinyMCE',
    status: 'Aktif',
    paperSize: 'A4',
    tampilkanKop: true,
    tampilkanLogo: true,
    includeBiodataTable: true,
    tampilkanTtdGanda: true,
    labelTtdKiri: 'Yang Bersangkutan',
    judulHeader: 'SURAT KETERANGAN BELUM MENIKAH',
    paragrafPembuka:
      'Yang bertanda tangan di bawah ini [penandatangan] [sebutan_desa] [nama_desa], Kecamatan [kecamatan], Kabupaten [kabupaten], menerangkan dengan sebenarnya bahwa:',
    paragrafIsi:
      'Berdasarkan catatan administrasi kependudukan [sebutan_desa] [nama_desa] dan pernyataan yang bersangkutan, nama tersebut di atas sampai saat dikeluarkannya surat ini berstatus BELUM PERNAH MENIKAH (Lajang).\n\nSurat keterangan ini dibuat untuk keperluan: [keperluan].',
    paragrafPenutup:
      'Demikian surat keterangan ini dibuat dengan sebenarnya untuk dapat dipergunakan sebagaimana mestinya.',
    extraFields: [],
  },
  {
    id: 'ps-8',
    kodeSurat: 'S-08',
    kodeKlasifikasi: '474.2',
    nama: 'Surat Pengantar Nikah (Model N1)',
    kategori: 'Perkawinan & Keluarga',
    masaBerlaku: '3 Bulan',
    jenis: 'TinyMCE',
    status: 'Aktif',
    paperSize: 'F4',
    tampilkanKop: true,
    tampilkanLogo: true,
    includeBiodataTable: true,
    tampilkanTtdGanda: false,
    judulHeader: 'SURAT PENGANTAR PERKAWINAN',
    paragrafPembuka:
      'Yang bertanda tangan di bawah ini [penandatangan] [sebutan_desa] [nama_desa], Kecamatan [kecamatan], Kabupaten [kabupaten], menerangkan dengan sesungguhnya bahwa:',
    paragrafIsi:
      'Bahwa benar yang bersangkutan adalah penduduk [sebutan_desa] [nama_desa], anak sah dari:\nNama Ayah : [nama_ayah]\nNama Ibu : [nama_ibu]\nStatus Perkawinan Sebelumnya : [status_sebelumnya]\n\nSurat pengantar perkawinan ini diterbitkan sebagai persyaratan pencatatan nikah pada [kua_tujuan] untuk keperluan: [keperluan].',
    paragrafPenutup:
      'Demikian surat pengantar ini dibuat dengan mengingat sumpah jabatan dan untuk dapat dipergunakan sebagaimana mestinya.',
    extraFields: [
      { key: 'nama_ayah', label: 'Nama Lengkap Ayah', type: 'text', required: true },
      { key: 'nama_ibu', label: 'Nama Lengkap Ibu', type: 'text', required: true },
      { key: 'status_sebelumnya', label: 'Status Sebelumnya', type: 'text', placeholder: 'Jejaka / Perawan / Duda / Janda' },
      { key: 'kua_tujuan', label: 'KUA / Kantor Catatan Sipil Tujuan', type: 'text', placeholder: 'KUA Kecamatan setempat' },
    ],
  },
  {
    id: 'ps-9',
    kodeSurat: 'S-09',
    kodeKlasifikasi: '475',
    nama: 'Surat Keterangan Pindah Domisili',
    kategori: 'Kependudukan',
    masaBerlaku: '1 Bulan',
    jenis: 'TinyMCE',
    status: 'Aktif',
    paperSize: 'A4',
    tampilkanKop: true,
    tampilkanLogo: true,
    includeBiodataTable: true,
    tampilkanTtdGanda: true,
    labelTtdKiri: 'Pemohon Pindah',
    judulHeader: 'SURAT KETERANGAN PINDAH DOMISILI',
    paragrafPembuka:
      'Yang bertanda tangan di bawah ini [penandatangan] [sebutan_desa] [nama_desa], Kecamatan [kecamatan], Kabupaten [kabupaten], menerangkan dengan sebenarnya bahwa:',
    paragrafIsi:
      'Nama tersebut di atas adalah penduduk [sebutan_desa] [nama_desa] yang telah mengajukan permohonan pindah tempat tinggal dengan rincian sebagai berikut:\n\nAlamat Tujuan Pindah : [alamat_tujuan]\nAlasan Pindah : [alasan_pindah]\nJumlah Pengikut : [jumlah_pengikut] orang\n\nSurat keterangan pindah ini diberikan untuk keperluan: [keperluan].',
    paragrafPenutup:
      'Demikian surat keterangan pindah domisili ini dibuat untuk dapat dipergunakan sebagaimana mestinya.',
    extraFields: [
      { key: 'alamat_tujuan', label: 'Alamat Tujuan Pindah', type: 'textarea', required: true, placeholder: 'Jalan/Dusun, Desa/Kel, Kec, Kab/Kota, Provinsi' },
      { key: 'alasan_pindah', label: 'Alasan Pindah', type: 'text', placeholder: 'Pekerjaan / Keluarga / Pendidikan' },
      { key: 'jumlah_pengikut', label: 'Jumlah Pengikut', type: 'text', placeholder: 'Contoh: 0 (Pindah sendiri)' },
    ],
  },
  {
    id: 'ps-10',
    kodeSurat: 'S-10',
    kodeKlasifikasi: '471',
    nama: 'Surat Keterangan Kehilangan',
    kategori: 'Pengantar & Hukum',
    masaBerlaku: '1 Bulan',
    jenis: 'TinyMCE',
    status: 'Aktif',
    paperSize: 'A4',
    tampilkanKop: true,
    tampilkanLogo: true,
    includeBiodataTable: true,
    tampilkanTtdGanda: true,
    labelTtdKiri: 'Pelapor / Pemohon',
    judulHeader: 'SURAT KETERANGAN KEHILANGAN',
    paragrafPembuka:
      'Yang bertanda tangan di bawah ini [penandatangan] [sebutan_desa] [nama_desa], Kecamatan [kecamatan], Kabupaten [kabupaten], menerangkan bahwa telah datang melapor seorang warga:',
    paragrafIsi:
      'Yang bersangkutan melaporkan telah kehilangan barang/dokumen berupa: [barang_hilang], yang diperkirakan hilang pada tanggal [tgl_kehilangan] di sekitar [lokasi_kehilangan].\n\nSurat keterangan ini diterbitkan sebagai pengantar pelaporan resmi untuk keperluan: [keperluan].',
    paragrafPenutup:
      'Demikian surat keterangan kehilangan ini dibuat dengan sebenarnya untuk dapat dipergunakan sebagaimana mestinya.',
    extraFields: [
      { key: 'barang_hilang', label: 'Barang / Dokumen yang Hilang', type: 'textarea', required: true, placeholder: 'Sebutkan rincian barang/nomor dokumen' },
      { key: 'tgl_kehilangan', label: 'Perkiraan Tanggal Kejadian', type: 'text', placeholder: 'Contoh: 15 Desember 2026' },
      { key: 'lokasi_kehilangan', label: 'Perkiraan Lokasi Kejadian', type: 'text', placeholder: 'Contoh: Jalan Raya / Pasar' },
    ],
  },
  {
    id: 'ps-11',
    kodeSurat: 'S-11',
    kodeKlasifikasi: '412',
    nama: 'Surat Keterangan Beda Nama / Identitas',
    kategori: 'Kependudukan',
    masaBerlaku: '6 Bulan',
    jenis: 'TinyMCE',
    status: 'Aktif',
    paperSize: 'A4',
    tampilkanKop: true,
    tampilkanLogo: true,
    includeBiodataTable: true,
    tampilkanTtdGanda: false,
    judulHeader: 'SURAT KETERANGAN BEDA IDENTITAS',
    paragrafPembuka:
      'Yang bertanda tangan di bawah ini [penandatangan] [sebutan_desa] [nama_desa], Kecamatan [kecamatan], Kabupaten [kabupaten], menerangkan dengan sebenarnya bahwa:',
    paragrafIsi:
      'Terdapat perbedaan penulisan data identitas atas nama yang bersangkutan pada dua dokumen berbeda, yaitu:\n\nData pada Dokumen Pertama : [dokumen_satu]\nData pada Dokumen Kedua : [dokumen_dua]\n\nSetelah dilakukan pengecekan dan keterangan pihak terkait, kami menyatakan bahwa kedua identitas tersebut di atas adalah benar milik SATU ORANG YANG SAMA, yaitu [nama].\n\nSurat keterangan ini dibuat untuk keperluan: [keperluan].',
    paragrafPenutup:
      'Demikian surat keterangan ini dibuat dengan sebenarnya untuk dapat dipergunakan sebagaimana mestinya.',
    extraFields: [
      { key: 'dokumen_satu', label: 'Data pada Dokumen 1 (e.g. KTP/KK)', type: 'text', required: true },
      { key: 'dokumen_dua', label: 'Data pada Dokumen 2 (e.g. Ijazah/Buku Nikah)', type: 'text', required: true },
    ],
  },
  {
    id: 'ps-12',
    kodeSurat: 'S-12',
    kodeKlasifikasi: '005',
    nama: 'Surat Undangan Resmi Desa',
    kategori: 'Umum & Kedinasan',
    masaBerlaku: '1 Bulan',
    jenis: 'TinyMCE',
    status: 'Aktif',
    paperSize: 'A4',
    tampilkanKop: true,
    tampilkanLogo: true,
    includeBiodataTable: false,
    tampilkanTtdGanda: false,
    judulHeader: 'UNDANGAN',
    paragrafPembuka:
      'Dengan hormat,\nKepada Yth. [kepada_yth] di Tempat.',
    paragrafIsi:
      'Dalam rangka [nama_acara], dengan ini kami mengharapkan kehadiran Bapak/Ibu/Saudara/i pada kegiatan yang insya Allah akan dilaksanakan pada:\n\nHari / Tanggal : [hari_acara]\nWaktu : [waktu_acara]\nTempat : [tempat_acara]\nAgenda : [keperluan]\n\nMengingat pentingnya acara tersebut, dimohon kehadiran tepat pada waktunya.',
    paragrafPenutup:
      'Demikian undangan ini kami sampaikan. Atas perhatian dan kehadirannya kami ucapkan terima kasih.',
    tembusan: '1. Arsip Pemerintah Desa\n2. BPD / Ketua RT-RW setempat',
    extraFields: [
      { key: 'kepada_yth', label: 'Kepada Yth. (Penerima)', type: 'text', placeholder: 'Contoh: Bapak/Ibu Ketua RT/RW & Tokoh Masyarakat', required: true },
      { key: 'nama_acara', label: 'Nama Acara / Musyawarah', type: 'text', placeholder: 'Contoh: Musyawarah Perencanaan Pembangunan Desa (Musrenbangdes)', required: true },
      { key: 'hari_acara', label: 'Hari / Tanggal Acara', type: 'text', placeholder: 'Contoh: Selasa, 22 Desember 2026' },
      { key: 'waktu_acara', label: 'Waktu Pelaksanaan', type: 'text', placeholder: 'Contoh: 09.00 WIB s.d. selesai' },
      { key: 'tempat_acara', label: 'Tempat Pelaksanaan', type: 'text', placeholder: 'Contoh: Balai Desa' },
    ],
  },
];

export function emitLetterTemplatesUpdated(): void {
  if (typeof window === 'undefined') return;
  try {
    window.dispatchEvent(new CustomEvent(LETTER_TEMPLATES_UPDATED_EVENT));
  } catch {
    // ignore
  }
}

export function loadLetterTemplates(): LetterTemplate[] {
  const defaults = DEFAULT_LETTER_TEMPLATES.map(normalizeLetterTemplate);
  if (typeof window === 'undefined') return defaults;
  try {
    const raw = window.localStorage.getItem(LETTER_TEMPLATES_STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed) || parsed.length === 0) return defaults;
    return (parsed as LetterTemplate[]).map(normalizeLetterTemplate);
  } catch {
    return defaults;
  }
}

export function saveLetterTemplates(next: LetterTemplate[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(LETTER_TEMPLATES_STORAGE_KEY, JSON.stringify(next));
    emitLetterTemplatesUpdated();
  } catch {
    // ignore storage errors
  }
}

export function useLetterTemplates(): {
  templates: LetterTemplate[];
  setTemplates: (next: LetterTemplate[]) => void;
  restoreDefaults: () => number;
} {
  const [templates, setTemplatesState] = useState<LetterTemplate[]>(() => loadLetterTemplates());

  useEffect(() => {
    const handleSync = () => setTemplatesState(loadLetterTemplates());
    window.addEventListener(LETTER_TEMPLATES_UPDATED_EVENT, handleSync);
    window.addEventListener('storage', handleSync);
    return () => {
      window.removeEventListener(LETTER_TEMPLATES_UPDATED_EVENT, handleSync);
      window.removeEventListener('storage', handleSync);
    };
  }, []);

  const setTemplates = (next: LetterTemplate[]) => {
    setTemplatesState(next);
    saveLetterTemplates(next);
  };

  const restoreDefaults = (): number => {
    const existingIds = new Set(templates.map((t) => t.id));
    const existingCodes = new Set(templates.map((t) => t.kodeSurat.toUpperCase()));
    const missing = DEFAULT_LETTER_TEMPLATES.filter(
      (def) => !existingIds.has(def.id) && !existingCodes.has(def.kodeSurat.toUpperCase())
    );
    if (missing.length > 0) {
      setTemplates([...templates, ...missing]);
    }
    return missing.length;
  };

  return { templates, setTemplates, restoreDefaults };
}

export function buildDefaultNomorSurat(kodeKlasifikasi: string, dateIso?: string): string {
  return buildNextNomorSurat(kodeKlasifikasi, dateIso, 0);
}

/**
 * Generates sequential automatic letter number using the current archive count
 * (mirroring OpenSID's penomoran surat otomatis).
 */
export function buildNextNomorSurat(
  kodeKlasifikasi: string,
  dateIso?: string,
  existingCount = 0
): string {
  const d = dateIso ? new Date(dateIso) : new Date();
  const safeDate = Number.isNaN(d.getTime()) ? new Date() : d;
  const roman = ROMAN_MONTHS[safeDate.getMonth()];
  const year = safeDate.getFullYear();
  const seq = String(Math.max(1, existingCount + 1)).padStart(3, '0');
  return `${kodeKlasifikasi || '470'} / ${seq} / DS / ${roman} / ${year}`;
}

export async function generateLetterQrDataUrl(payload: string): Promise<string> {
  try {
    return await QRCode.toDataURL(payload, {
      width: 140,
      margin: 1,
      errorCorrectionLevel: 'M',
      color: { dark: '#0f172a', light: '#ffffff' },
    });
  } catch {
    return '';
  }
}

export function interpolateTemplateText(templateText: string, values: Record<string, string>): string {
  if (!templateText) return '';
  return templateText.replace(/\[([a-z0-9_]+)\]/gi, (match, rawKey: string) => {
    const key = rawKey.toLowerCase();
    if (Object.prototype.hasOwnProperty.call(values, key)) {
      const val = values[key]?.trim();
      return val && val.length > 0 ? val : '-';
    }
    return match;
  });
}

function escapeHtml(value: string | number | null | undefined): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatParagraphsHtml(text: string): string {
  if (!text.trim()) return '';
  const blocks = text
    .replace(/\r\n/g, '\n')
    .split(/\n{2,}/)
    .map((b) => b.trim())
    .filter(Boolean);

  return blocks
    .map((block) => {
      const lines = block.split('\n');
      const isKeyValueList =
        lines.length >= 2 && lines.every((line) => line.includes(':') && line.indexOf(':') < 34);
      if (isKeyValueList) {
        const rows = lines
          .map((line) => {
            const idx = line.indexOf(':');
            const lbl = line.slice(0, idx).trim();
            const val = line.slice(idx + 1).trim();
            return `<tr><td class="kv-lbl">${escapeHtml(lbl)}</td><td class="kv-sep">:</td><td class="kv-val">${escapeHtml(val || '-')}</td></tr>`;
          })
          .join('');
        return `<table class="kv-table"><tbody>${rows}</tbody></table>`;
      }
      return `<p class="body-para">${lines.map((l) => escapeHtml(l)).join('<br />')}</p>`;
    })
    .join('\n');
}

export interface FormalLetterPrintOptions {
  template: LetterTemplate;
  nomorSurat: string;
  tanggalSuratFormatted: string;
  identity: Partial<VillageIdentity>;
  officials: Official[];
  penandatanganJabatan: 'Kepala Desa' | 'Sekretaris Desa';
  showKop: boolean;
  showLogo: boolean;
  showDualSignature: boolean;
  paperSize: PaperSize;
  biodata: {
    namaPemohon: string;
    nik: string;
    tempatTanggalLahir: string;
    jenisKelamin: string;
    agama: string;
    statusKawin: string;
    pekerjaan: string;
    alamatLengkap: string;
  };
  variables: Record<string, string>;
  archiveTicket?: string | null;
  lampiranText?: string;
  qrDataUrl?: string;
}

const BANNED_PLACEHOLDERS = new Set([
  '',
  '-',
  '--',
  'n/a',
  'website resmi desa',
  'alamat kantor desa belum diatur',
  'belum diatur',
]);

function stripPlaceholder(val: string | undefined): string {
  const trimmed = (val ?? '').trim();
  if (!trimmed || BANNED_PLACEHOLDERS.has(trimmed.toLowerCase())) return '';
  return trimmed;
}

function stripLeadingPrefix(value: string, prefixes: string[]): string {
  let out = value.trim();
  const lower = out.toLowerCase();
  for (const prefix of prefixes) {
    if (lower.startsWith(prefix)) {
      out = out.slice(prefix.length).trim();
      break;
    }
  }
  return out;
}

export interface ResolvedVillageLetterIdentity {
  isComplete: boolean;
  missingFields: string[];
  sebutanDesa: string;
  namaDesa: string;
  namaDesaDisplay: string;
  fullVillageLabel: string;
  kabupaten: string;
  kabupatenHeading: string;
  kecamatan: string;
  kecamatanHeading: string;
  provinsi: string;
  alamatKantor: string;
  kodePos: string;
  telepon: string;
  email: string;
  website: string;
  contactLine1: string;
  contactLine2: string;
  logoUrl: string;
  kepalaDesa: string;
  nipKepalaDesa: string;
  sekretarisDesa: string;
  niapSekdes: string;
}

/**
 * Normalizes village identity directly from Info Desa (`state.identity`) and
 * `state.officials` so every village using this admin prints its own accurate
 * Kop Surat, Logo, address, contacts, and officials with no `-` placeholders
 * or duplicate prefixes (e.g. `Desa Desa`, `Kabupaten Kabupaten`).
 */
export function resolveVillageLetterIdentity(
  identity: Partial<VillageIdentity>,
  officials: Official[],
  configuredSebutanDesa?: string
): ResolvedVillageLetterIdentity {
  const sebutanDesa = stripPlaceholder(configuredSebutanDesa) || 'Desa';
  const rawDesa = stripPlaceholder(identity.namaDesa);
  const namaDesa = rawDesa
    ? stripLeadingPrefix(rawDesa, ['desa ', 'kelurahan ', 'nagari ', 'kampung ', 'gampong ', 'pekon '])
    : '';
  const namaDesaDisplay = namaDesa || `[Nama ${sebutanDesa}]`;
  const fullVillageLabel = namaDesa
    ? formatVillageDisplayName(namaDesa, sebutanDesa)
    : `${sebutanDesa} [Belum Diatur]`;

  const rawKab = stripPlaceholder(identity.kabupaten);
  const isKota = /^kota\s+/i.test(rawKab);
  const kabupaten = rawKab
    ? stripLeadingPrefix(rawKab, ['kabupaten ', 'kab. ', 'kab ', 'kota '])
    : '';
  const kabupatenHeading = kabupaten
    ? `PEMERINTAH ${isKota ? 'KOTA' : 'KABUPATEN'} ${kabupaten.toUpperCase()}`
    : '';

  const rawKec = stripPlaceholder(identity.kecamatan);
  const kecamatan = rawKec
    ? stripLeadingPrefix(rawKec, ['kecamatan ', 'kec. ', 'kec '])
    : '';
  const kecamatanHeading = kecamatan ? `KECAMATAN ${kecamatan.toUpperCase()}` : '';

  const provinsi = stripPlaceholder(identity.provinsi);
  const alamatKantor = stripPlaceholder(identity.alamatKantor);
  const kodePos = stripPlaceholder(identity.kodePos);
  const telepon = stripPlaceholder(identity.telepon) || stripPlaceholder(identity.nomorPonsel);
  const email = stripPlaceholder(identity.email);
  const website = stripPlaceholder(identity.website);
  const logoUrl = stripPlaceholder(identity.logoUrl);

  const rawKepala = stripPlaceholder(identity.namaKepalaDesa);
  const kepalaDesa = rawKepala || `[Nama Kepala ${sebutanDesa}]`;
  const nipKepalaDesa = stripPlaceholder(identity.nipKepalaDesa);

  const sekdesObj = officials.find((o) => o.jabatan.toLowerCase().includes('sekretaris'));
  const sekretarisDesa = stripPlaceholder(sekdesObj?.nama) || `[Nama Sekretaris ${sebutanDesa}]`;
  const niapSekdes = stripPlaceholder(sekdesObj?.niap);

  const contactLine1 = [alamatKantor, kodePos ? `Kode Pos ${kodePos}` : '']
    .filter(Boolean)
    .join(' · ');
  const contactLine2 = [
    telepon ? `Telp. ${telepon}` : '',
    email ? `Email: ${email}` : '',
    website ? `Web: ${website}` : '',
  ]
    .filter(Boolean)
    .join(' · ');

  const missingFields: string[] = [];
  if (!namaDesa) missingFields.push(`Nama ${sebutanDesa}`);
  if (!kecamatan) missingFields.push('Kecamatan');
  if (!kabupaten) missingFields.push('Kabupaten/Kota');
  if (!alamatKantor) missingFields.push('Alamat Kantor');

  return {
    isComplete: Boolean(namaDesa && kecamatan && kabupaten),
    missingFields,
    sebutanDesa,
    namaDesa,
    namaDesaDisplay,
    fullVillageLabel,
    kabupaten,
    kabupatenHeading,
    kecamatan,
    kecamatanHeading,
    provinsi,
    alamatKantor,
    kodePos,
    telepon,
    email,
    website,
    contactLine1,
    contactLine2,
    logoUrl,
    kepalaDesa,
    nipKepalaDesa,
    sekretarisDesa,
    niapSekdes,
  };
}

/**
 * Generates an official formal village letter in A4 or F4/Folio size and
 * prints it through an isolated hidden iframe without window.open.
 */
export function printFormalLetterTemplate(options: FormalLetterPrintOptions): void {
  const app = loadAppSettings();
  const {
    template,
    nomorSurat,
    tanggalSuratFormatted,
    identity,
    officials,
    penandatanganJabatan,
    showKop,
    showLogo,
    showDualSignature,
    paperSize,
    biodata,
    variables,
    archiveTicket,
    lampiranText,
    qrDataUrl,
  } = options;

  const vid = resolveVillageLetterIdentity(identity, officials, app.sebutanDesa);
  const {
    sebutanDesa,
    namaDesaDisplay,
    fullVillageLabel,
    kabupatenHeading,
    kecamatanHeading,
    kecamatan,
    contactLine1,
    contactLine2,
    logoUrl,
    kepalaDesa,
    nipKepalaDesa,
    sekretarisDesa,
    niapSekdes,
  } = vid;

  const logoMarkup = showLogo
    ? logoUrl
      ? `<img src="${escapeHtml(logoUrl)}" alt="Logo ${escapeHtml(fullVillageLabel)}" class="kop-logo" />`
      : `<svg class="kop-logo-svg" viewBox="0 0 64 72" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
          <path d="M32 3L6 14V34C6 51.5 17.5 64 32 69C46.5 64 58 51.5 58 34V14L32 3Z" stroke="#0f172a" stroke-width="3" fill="#f8fafc"/>
          <path d="M32 9L12 18V33.5C12 47.2 21 57.5 32 62C43 57.5 52 47.2 52 33.5V18L32 9Z" stroke="#0f172a" stroke-width="1.5" fill="none"/>
          <polygon points="32,16 36,26 47,26 38,33 41.5,43 32,37 22.5,43 26,33 17,26 28,26" fill="#0f172a"/>
          <path d="M19 48H45" stroke="#0f172a" stroke-width="2"/>
          <path d="M23 52H41" stroke="#0f172a" stroke-width="1.5"/>
        </svg>`
    : '';

  const addressHtml =
    contactLine1 || contactLine2
      ? `<p class="kop-addr">${[contactLine1, contactLine2]
          .filter(Boolean)
          .map((line) => escapeHtml(line))
          .join('<br />')}</p>`
      : '';

  const kopHtml = showKop
    ? `
      <header class="kop">
        ${showLogo ? `<div class="kop-logo-wrap">${logoMarkup}</div>` : ''}
        <div class="kop-text ${showLogo ? 'with-logo' : ''}">
          ${kabupatenHeading ? `<p class="kop-kab">${escapeHtml(kabupatenHeading)}</p>` : ''}
          ${kecamatanHeading ? `<p class="kop-kec">${escapeHtml(kecamatanHeading)}</p>` : ''}
          <h1 class="kop-desa">PEMERINTAH ${escapeHtml(sebutanDesa.toUpperCase())} ${escapeHtml(namaDesaDisplay.toUpperCase())}</h1>
          ${addressHtml}
        </div>
      </header>
      <div class="kop-rule"></div>`
    : '';

  const biodataHtml = template.includeBiodataTable
    ? `<table class="biodata-table">
        <tbody>
          ${([
            ['Nama Lengkap', biodata.namaPemohon || '-', true],
            ['NIK', biodata.nik || '-', false],
            ['Tempat / Tanggal Lahir', biodata.tempatTanggalLahir || '-', false],
            ['Jenis Kelamin', biodata.jenisKelamin || '-', false],
            ['Agama', biodata.agama || '-', false],
            ['Status Perkawinan', biodata.statusKawin || '-', false],
            ['Pekerjaan', biodata.pekerjaan || '-', false],
            ['Alamat', biodata.alamatLengkap || '-', false],
          ] as [string, string, boolean][])
            .map(
              ([lbl, val, isBold]) =>
                `<tr><td class="bd-lbl">${escapeHtml(lbl)}</td><td class="bd-sep">:</td><td class="bd-val ${isBold ? 'bold-upper' : ''}">${escapeHtml(val)}</td></tr>`
            )
            .join('')}
        </tbody>
      </table>`
    : '';

  const pembukaHtml = formatParagraphsHtml(interpolateTemplateText(template.paragrafPembuka, variables));
  const isiHtml = formatParagraphsHtml(interpolateTemplateText(template.paragrafIsi, variables));
  const penutupHtml = formatParagraphsHtml(interpolateTemplateText(template.paragrafPenutup, variables));

  const tembusanLines = (template.tembusan ?? '')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

  const tembusanHtml =
    tembusanLines.length > 0
      ? `<div class="tembusan">
          <p class="tembusan-title">Tembusan:</p>
          ${tembusanLines.map((l) => `<p class="tembusan-line">${escapeHtml(l)}</p>`).join('')}
        </div>`
      : '';

  const signerTitle =
    penandatanganJabatan === 'Kepala Desa'
      ? `Kepala ${sebutanDesa} ${namaDesaDisplay}`
      : `Sekretaris ${sebutanDesa}`;
  const signerName = penandatanganJabatan === 'Kepala Desa' ? kepalaDesa : sekretarisDesa;
  const signerId =
    penandatanganJabatan === 'Kepala Desa'
      ? nipKepalaDesa
        ? `NIP. ${nipKepalaDesa}`
        : ''
      : niapSekdes
        ? `NIAP. ${niapSekdes}`
        : '';

  const footerLoc = kecamatan ? `, Kec. ${kecamatan}` : '';
  const qrImgHtml = qrDataUrl
    ? `<div class="qr-box">
        <img src="${escapeHtml(qrDataUrl)}" alt="QR Validasi Surat" class="qr-img" />
        <p class="qr-cap">Scan Validasi</p>
      </div>`
    : '';

  const leftColHtml = showDualSignature
    ? `<div class="sig-col">
        <p class="sig-spacer-date">&nbsp;</p>
        <p class="sig-role">${escapeHtml(template.labelTtdKiri || 'Pemohon / Yang Bersangkutan')}</p>
        <div class="sig-space"></div>
        <p class="sig-name">${escapeHtml(biodata.namaPemohon || '( ............................ )')}</p>
      </div>`
    : `<div class="sig-note-wrap">
        ${qrImgHtml}
        <div class="sig-note">
          ${archiveTicket ? `<p>No. Arsip: <span class="mono">${escapeHtml(archiveTicket)}</span></p>` : ''}
          <p>Dokumen resmi Pemerintah ${escapeHtml(fullVillageLabel)}${escapeHtml(footerLoc)}.</p>
          ${qrDataUrl ? '<p>Keaslian surat dapat diverifikasi melalui QR Code di samping.</p>' : ''}
        </div>
      </div>`;

  const namaDesa = namaDesaDisplay;

  const pageSizeCss = paperSize === 'F4' ? '215mm 330mm' : 'A4 portrait';

  const html = `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <title>${escapeHtml(template.judulHeader || template.nama)} - ${escapeHtml(biodata.namaPemohon || fullVillageLabel)}</title>
  <style>
    @page { size: ${pageSizeCss}; margin: 16mm 20mm 16mm 20mm; }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 0;
      font-family: "Times New Roman", Times, Georgia, serif;
      font-size: 11.5pt;
      line-height: 1.55;
      color: #0f172a;
      background: #ffffff;
    }
    .kop {
      display: flex;
      align-items: center;
      gap: 14px;
      padding-bottom: 8px;
      border-bottom: 3px solid #0f172a;
    }
    .kop-logo-wrap { width: 76px; flex-shrink: 0; display: flex; justify-content: center; align-items: center; }
    .kop-logo { max-width: 72px; max-height: 76px; object-fit: contain; }
    .kop-logo-svg { width: 64px; height: 72px; }
    .kop-text { flex: 1; text-align: center; line-height: 1.25; }
    .kop-text.with-logo { padding-right: 48px; }
    .kop-kab, .kop-kec { margin: 0; font-size: 12pt; font-weight: 700; letter-spacing: 0.05em; }
    .kop-desa { margin: 2px 0 3px; font-size: 16pt; font-weight: 700; letter-spacing: 0.06em; }
    .kop-addr { margin: 0; font-family: Arial, sans-serif; font-size: 8.5pt; color: #334155; line-height: 1.35; }
    .kop-rule { border-top: 1px solid #0f172a; margin-top: 2px; margin-bottom: 18px; }
    .letter-head { text-align: center; margin-bottom: 18px; }
    .letter-title {
      margin: 0;
      font-size: 13.5pt;
      font-weight: 700;
      text-transform: uppercase;
      text-decoration: underline;
      text-underline-offset: 4px;
      letter-spacing: 0.04em;
    }
    .letter-number { margin: 4px 0 0; font-family: "Courier New", Courier, monospace; font-size: 10.5pt; }
    .body-para { margin: 0 0 11px; text-align: justify; text-indent: 32px; }
    .biodata-table { width: 100%; border-collapse: collapse; margin: 10px 0 14px 20px; font-size: 11.5pt; }
    .biodata-table td { padding: 2px 4px; vertical-align: top; }
    .bd-lbl { width: 195px; }
    .bd-sep { width: 14px; text-align: center; }
    .bd-val.bold-upper { font-weight: 700; text-transform: uppercase; }
    .kv-table { width: calc(100% - 20px); border-collapse: collapse; margin: 8px 0 12px 20px; font-size: 11.5pt; }
    .kv-table td { padding: 2px 4px; vertical-align: top; }
    .kv-lbl { width: 195px; }
    .kv-sep { width: 14px; text-align: center; }
    .signature-section {
      margin-top: 34px;
      display: grid;
      grid-template-columns: 1fr 250px;
      gap: 24px;
      align-items: end;
      page-break-inside: avoid;
    }
    .sig-col { text-align: center; font-size: 11pt; line-height: 1.35; }
    .sig-date, .sig-spacer-date, .sig-an, .sig-role, .sig-name, .sig-nip { margin: 0; }
    .sig-an { font-size: 10.5pt; margin-top: 2px; }
    .sig-role { font-weight: 700; margin-top: 2px; }
    .sig-space { height: 68px; }
    .sig-name { font-weight: 700; text-decoration: underline; text-transform: uppercase; }
    .sig-nip { font-size: 10pt; font-family: Arial, sans-serif; margin-top: 2px; }
    .sig-note-wrap { display: flex; align-items: center; gap: 10px; }
    .qr-box { text-align: center; flex-shrink: 0; }
    .qr-img { width: 68px; height: 68px; border: 1px solid #cbd5e1; padding: 2px; background: #fff; }
    .qr-cap { margin: 1px 0 0; font-family: Arial, sans-serif; font-size: 7pt; color: #475569; }
    .qr-dual { margin-top: 10px; display: flex; align-items: center; gap: 8px; font-family: Arial, sans-serif; font-size: 8pt; color: #475569; }
    .sig-note { font-family: Arial, sans-serif; font-size: 8.5pt; color: #64748b; line-height: 1.4; }
    .sig-note p { margin: 0; }
    .letter-lamp { margin: 2px 0 0; font-family: Arial, sans-serif; font-size: 9.5pt; color: #334155; }
    .mono { font-family: "Courier New", Courier, monospace; font-weight: 700; color: #334155; }
    .tembusan { margin-top: 20px; font-size: 9.5pt; line-height: 1.4; page-break-inside: avoid; }
    .tembusan p { margin: 0; }
    .tembusan-title { font-weight: 700; text-decoration: underline; margin-bottom: 2px !important; }
  </style>
</head>
<body>
  ${kopHtml}
  <div class="letter-head">
    <h2 class="letter-title">${escapeHtml(template.judulHeader || template.nama)}</h2>
    <p class="letter-number">Nomor: ${escapeHtml(nomorSurat)}</p>
    ${lampiranText?.trim() ? `<p class="letter-lamp">Lampiran: ${escapeHtml(lampiranText.trim())}</p>` : ''}
  </div>

  ${pembukaHtml}
  ${biodataHtml}
  ${isiHtml}
  ${penutupHtml}

  <div class="signature-section">
    ${leftColHtml}
    <div class="sig-col">
      <p class="sig-date">${escapeHtml(namaDesa)}, ${escapeHtml(tanggalSuratFormatted)}</p>
      ${penandatanganJabatan === 'Sekretaris Desa' ? `<p class="sig-an">a.n. Kepala ${escapeHtml(sebutanDesa)} ${escapeHtml(namaDesa)}</p>` : ''}
      <p class="sig-role">${escapeHtml(signerTitle)}</p>
      <div class="sig-space"></div>
      <p class="sig-name">${escapeHtml(signerName)}</p>
      ${signerId ? `<p class="sig-nip">${escapeHtml(signerId)}</p>` : ''}
    </div>
  </div>
  ${showDualSignature && qrDataUrl ? `<div class="qr-dual"><img src="${escapeHtml(qrDataUrl)}" alt="QR Validasi Surat" class="qr-img" /><div><p style="margin:0;font-weight:700;color:#0f172a;">QR Validasi Surat Resmi</p>${archiveTicket ? `<p style="margin:0;">No. Arsip: <span class="mono">${escapeHtml(archiveTicket)}</span></p>` : ''}<p style="margin:0;">Pemerintah ${escapeHtml(fullVillageLabel)}</p></div></div>` : ''}
  ${tembusanHtml}
</body>
</html>`;

  const iframe = document.createElement('iframe');
  iframe.setAttribute('aria-hidden', 'true');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  iframe.style.visibility = 'hidden';
  document.body.appendChild(iframe);

  const cleanup = () => {
    window.setTimeout(() => {
      if (iframe.parentNode) {
        iframe.parentNode.removeChild(iframe);
      }
    }, 1000);
  };

  const doc = iframe.contentWindow?.document;
  if (!doc) {
    cleanup();
    window.print();
    return;
  }

  doc.open();
  doc.write(html);
  doc.close();

  window.setTimeout(() => {
    try {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
    } catch {
      window.print();
    } finally {
      cleanup();
    }
  }, 220);
}
