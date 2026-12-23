const HARI = [
  'Minggu',
  'Senin',
  'Selasa',
  'Rabu',
  'Kamis',
  'Jumat',
  'Sabtu',
];

const BULAN = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

export function formatIndonesianFullDate(date: Date): string {
  const dayName = HARI[date.getDay()];
  const day = date.getDate();
  const month = BULAN[date.getMonth()];
  const year = date.getFullYear();
  return `${dayName}, ${day} ${month} ${year}`;
}

export function formatArticleDate(isoDate: string): string {
  const parsed = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) {
    return isoDate;
  }
  const day = parsed.getDate();
  const month = BULAN[parsed.getMonth()];
  const year = parsed.getFullYear();
  return `${day} ${month} ${year}`;
}

export function formatNumberID(num: number): string {
  return new Intl.NumberFormat('id-ID').format(num);
}

export function padTwo(num: number): string {
  return String(num).padStart(2, '0');
}
