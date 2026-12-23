import { type FormEvent, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  Download,
  FileText,
  KeyRound,
  Link2,
  Mail,
  Printer,
  RefreshCw,
  Save,
  Send,
  Settings2,
  Shuffle,
  Star,
  ThumbsUp,
  UserCheck,
  Users,
  XCircle,
} from 'lucide-react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import type { DataTableRecord } from './AdminDataTable';
import { ModuleSummaryCards } from './ModuleSummaryCards';
import { ADMIN_SIDEBAR_MENU } from '../data/adminMenu';
import { DEFAULT_CITIZEN_ACCOUNT } from '../data/initialSeed';
import { usePortal } from '../context/PortalContext';
import { formatArticleDate, formatNumberID } from '../utils/formatters';
import { downloadExcelTemplate } from '../utils/exportTemplate';
import { buildCombinedLaporanPendudukExcelOptions } from '../utils/laporanPendudukExport';
import { useAppSettings } from '../utils/appSettings';
import { useLivePopulationData } from '../utils/livePopulationData';
import {
  buildNextNomorSurat,
  generateLetterQrDataUrl,
  LETTER_CATEGORIES,
  printFormalLetterTemplate,
  resolveVillageLetterIdentity,
  useLetterTemplates,
  type PaperSize,
} from '../utils/letterTemplates';
import { FormalLetterPreview } from './FormalLetterPreview';
import {
  DEFAULT_APP_SETTINGS,
  DEFAULT_MANDIRI_SETTINGS,
  DISABLED_MODULES_KEY,
  SEBUTAN_DESA_OPTIONS,
  TIMEZONE_OPTIONS,
  emitSettingsUpdated,
  saveSettingsForKey,
} from '../utils/appSettings';

// === 1. Kehadiran -> Persetujuan Izin ===
export function PersetujuanIzinPanel({
  records,
  onUpdateStatus,
}: {
  records: DataTableRecord[];
  onUpdateStatus: (id: string, status: 'Aktif' | 'Tidak Aktif', note: string) => void;
}) {
  const approvedCount = records.filter((r) => r.status === 'Aktif').length;
  const pendingCount = records.length - approvedCount;
  const jenisCount = new Set(
    records.map((r) => r.fields?.jenis).filter((v): v is string => Boolean(v && v.trim()))
  ).size;

  return (
    <div className="space-y-3">
      <ModuleSummaryCards
        items={[
          {
            label: 'Total Pengajuan Izin',
            value: records.length,
            subtitle: 'sinkron dari pengajuan izin',
            accent: 'green',
          },
          {
            label: 'Disetujui',
            value: approvedCount,
            subtitle:
              records.length > 0
                ? `${Math.round((approvedCount / records.length) * 100)}% telah disetujui`
                : 'belum ada pengajuan',
            accent: 'blue',
            highlight: true,
          },
          {
            label: 'Menunggu / Ditahan',
            value: pendingCount,
            subtitle: 'perlu tindak lanjut admin',
            accent: pendingCount > 0 ? 'red' : 'slate',
          },
          {
            label: 'Jenis Izin',
            value: jenisCount,
            subtitle: 'ragam keperluan izin',
            accent: 'purple',
          },
        ]}
      />
      <section className="rounded-sm border border-slate-200 border-t-[3px] border-t-[#00c0ef] bg-white p-4 space-y-3">
      <div className="border-b border-slate-200 pb-2.5">
        <h2 className="text-sm font-bold text-slate-900">
          Daftar Persetujuan Izin Perangkat Desa
        </h2>
        <p className="text-xs text-slate-500 mt-0.5">
          Data tersinkron langsung dari sub-menu Pengajuan Izin.
        </p>
      </div>
      {records.length === 0 ? (
        <p className="py-10 text-center text-xs text-slate-500">
          Belum ada pengajuan izin perangkat desa.
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse border border-slate-200 text-xs">
            <thead className="bg-[#cfd4da] text-slate-800">
              <tr>
                <th className="border border-slate-200 px-3 py-2 text-left font-bold">NAMA</th>
                <th className="border border-slate-200 px-3 py-2 text-left font-bold">JENIS IZIN</th>
                <th className="border border-slate-200 px-3 py-2 text-left font-bold">TANGGAL</th>
                <th className="border border-slate-200 px-3 py-2 text-left font-bold">ALASAN</th>
                <th className="border border-slate-200 px-3 py-2 text-center font-bold">STATUS</th>
                <th className="border border-slate-200 px-3 py-2 text-center font-bold">AKSI</th>
              </tr>
            </thead>
            <tbody>
              {records.map((rec, idx) => {
                const approved = rec.status === 'Aktif';
                return (
                  <tr key={rec.id} className={idx % 2 === 1 ? 'bg-slate-100' : 'bg-white'}>
                    <td className="border border-slate-200 px-3 py-2 font-semibold text-slate-900">
                      {rec.nama}
                    </td>
                    <td className="border border-slate-200 px-3 py-2">
                      {rec.fields?.jenis || '-'}
                    </td>
                    <td className="border border-slate-200 px-3 py-2 font-mono tabular-nums whitespace-nowrap">
                      {rec.fields?.tanggal || rec.tanggal || '-'}
                    </td>
                    <td className="border border-slate-200 px-3 py-2 text-slate-600">
                      {rec.fields?.alasan || '-'}
                    </td>
                    <td className="border border-slate-200 px-3 py-2 text-center">
                      <span
                        className={`inline-block rounded-sm px-2 py-0.5 text-[10.5px] font-bold text-white ${
                          approved ? 'bg-[#00a65a]' : 'bg-[#f39c12]'
                        }`}
                      >
                        {approved ? 'Disetujui' : 'Menunggu'}
                      </span>
                    </td>
                    <td className="border border-slate-200 px-3 py-2">
                      <div className="flex items-center justify-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onUpdateStatus(rec.id, 'Aktif', 'Disetujui')}
                          className="inline-flex items-center gap-1 rounded-sm bg-[#00a65a] px-2 py-1 text-[11px] font-semibold text-white hover:bg-[#008d4c]"
                        >
                          <CheckCircle2 className="h-3 w-3" />
                          <span>Setujui</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onUpdateStatus(rec.id, 'Tidak Aktif', 'Ditolak / Menunggu')}
                          className="inline-flex items-center gap-1 rounded-sm bg-[#dd4b39] px-2 py-1 text-[11px] font-semibold text-white hover:bg-[#c23321]"
                        >
                          <XCircle className="h-3 w-3" />
                          <span>Tahan</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      </section>
    </div>
  );
}

// === 2. Hubung Warga -> Kirim Pesan ===
export function KirimPesanWargaPanel({ onNotify }: { onNotify: (m: string) => void }) {
  const [target, setTarget] = useState('Ketua RT/RW');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [history, setHistory] = useState<{ id: string; target: string; subject: string; date: string }[]>(() => {
    try {
      const saved = localStorage.getItem('opensid_hubung_warga_sent_v1');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const handleSend = (e: FormEvent) => {
    e.preventDefault();
    if (!subject.trim() || !body.trim()) return;
    const next = [
      { id: `msg-${Date.now()}`, target, subject: subject.trim(), date: new Date().toISOString().slice(0, 10) },
      ...history,
    ];
    setHistory(next);
    localStorage.setItem('opensid_hubung_warga_sent_v1', JSON.stringify(next));
    setSubject('');
    setBody('');
    onNotify(`Pesan berhasil dikirim ke grup "${target}".`);
  };

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 items-start">
      <section className="rounded-sm border border-slate-200 border-t-[3px] border-t-[#00c0ef] bg-white p-4">
        <h2 className="text-sm font-bold text-slate-900 pb-2 mb-3 border-b border-slate-200">
          Kirim Pesan Massal ke Warga
        </h2>
        <form onSubmit={handleSend} className="space-y-3 text-xs">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Grup Tujuan</label>
            <select
              value={target}
              onChange={(e) => setTarget(e.target.value)}
              className="w-full rounded-sm border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              <option>Ketua RT/RW</option>
              <option>BPD</option>
              <option>Kader PKK</option>
              <option>Perangkat Desa</option>
              <option>Semua Kontak Terdaftar</option>
            </select>
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Subjek Pesan</label>
            <input
              type="text"
              required
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Contoh: Undangan Kerja Bakti Minggu Pagi"
              className="w-full rounded-sm border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Isi Pesan</label>
            <textarea
              required
              rows={4}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              className="w-full rounded-sm border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 rounded-sm bg-[#00a65a] px-4 py-2 font-semibold text-white hover:bg-[#008d4c]"
          >
            <Send className="h-3.5 w-3.5" />
            <span>Kirim Pesan</span>
          </button>
        </form>
      </section>

      <section className="rounded-sm border border-slate-200 border-t-[3px] border-t-[#00c0ef] bg-white p-4">
        <h2 className="text-sm font-bold text-slate-900 pb-2 mb-3 border-b border-slate-200">
          Riwayat Pesan Terkirim ({history.length})
        </h2>
        {history.length === 0 ? (
          <p className="py-8 text-center text-xs text-slate-500">Belum ada pesan terkirim.</p>
        ) : (
          <ul className="divide-y divide-slate-100 text-xs">
            {history.map((item) => (
              <li key={item.id} className="py-2.5 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-semibold text-slate-900 truncate">{item.subject}</p>
                  <p className="text-slate-500">Tujuan: {item.target}</p>
                </div>
                <span className="font-mono text-[11px] text-slate-500 shrink-0">
                  {formatArticleDate(item.date)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

// === 3. Layanan Mandiri -> Kotak Pesan ===
export function KotakPesanPanel({ onNotify }: { onNotify: (m: string) => void }) {
  const [tab, setTab] = useState<'masuk' | 'keluar'>('masuk');
  const [replyText, setReplyText] = useState('');
  const [messages, setMessages] = useState<
    { id: string; direction: 'masuk' | 'keluar'; warga: string; subjek: string; isi: string; date: string }[]
  >(() => {
    try {
      const saved = localStorage.getItem('opensid_kotak_pesan_v1');
      if (saved) return JSON.parse(saved);
    } catch {
      // ignore
    }
    return [
      {
        id: 'kp-1',
        direction: 'masuk',
        warga: 'Budi Santoso (3507121504850001)',
        subjek: 'Pertanyaan Jadwal Pengambilan Surat Domisili',
        isi: 'Assalamualaikum, apakah surat keterangan domisili atas nama saya sudah dapat diambil hari ini?',
        date: '2026-12-16',
      },
      {
        id: 'kp-2',
        direction: 'keluar',
        warga: 'Budi Santoso (3507121504850001)',
        subjek: 'Re: Jadwal Pengambilan Surat Domisili',
        isi: 'Waalaikumsalam, surat sudah selesai ditandatangani dan dapat diambil di loket pelayanan pukul 08.00-15.00 WIB.',
        date: '2026-12-16',
      },
    ];
  });

  const shown = messages.filter((m) => m.direction === tab);

  const handleSendOut = (e: FormEvent) => {
    e.preventDefault();
    if (!replyText.trim()) return;
    const next = [
      {
        id: `kp-${Date.now()}`,
        direction: 'keluar' as const,
        warga: 'Budi Santoso (3507121504850001)',
        subjek: 'Balasan Operator Desa',
        isi: replyText.trim(),
        date: new Date().toISOString().slice(0, 10),
      },
      ...messages,
    ];
    setMessages(next);
    localStorage.setItem('opensid_kotak_pesan_v1', JSON.stringify(next));
    setReplyText('');
    setTab('keluar');
    onNotify('Balasan berhasil dikirim ke Kotak Keluar warga.');
  };

  const masukCount = messages.filter((m) => m.direction === 'masuk').length;
  const keluarCount = messages.filter((m) => m.direction === 'keluar').length;
  const wargaUnikCount = new Set(messages.map((m) => m.warga)).size;

  return (
    <div className="space-y-3">
      <ModuleSummaryCards
        items={[
          {
            label: 'Total Pesan',
            value: messages.length,
            subtitle: 'riwayat percakapan layanan',
            accent: 'green',
          },
          {
            label: 'Kotak Masuk',
            value: masukCount,
            subtitle: 'pesan dari warga',
            accent: 'blue',
            highlight: tab === 'masuk',
          },
          {
            label: 'Kotak Keluar',
            value: keluarCount,
            subtitle: 'balasan operator desa',
            accent: 'purple',
            highlight: tab === 'keluar',
          },
          {
            label: 'Warga Terhubung',
            value: wargaUnikCount,
            subtitle: 'pengirim / penerima unik',
            accent: 'amber',
          },
        ]}
      />
      <section className="rounded-sm border border-slate-200 border-t-[3px] border-t-[#00c0ef] bg-white p-4 space-y-4">
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-3">
        <button
          type="button"
          onClick={() => setTab('masuk')}
          className={`inline-flex items-center gap-1.5 rounded-sm px-3 py-1.5 text-xs font-semibold ${
            tab === 'masuk' ? 'bg-[#605ca8] text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
          }`}
        >
          <Mail className="h-3.5 w-3.5" />
          <span>Kotak Masuk ({messages.filter((m) => m.direction === 'masuk').length})</span>
        </button>
        <button
          type="button"
          onClick={() => setTab('keluar')}
          className={`inline-flex items-center gap-1.5 rounded-sm px-3 py-1.5 text-xs font-semibold ${
            tab === 'keluar' ? 'bg-[#605ca8] text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
          }`}
        >
          <Send className="h-3.5 w-3.5" />
          <span>Kotak Keluar ({messages.filter((m) => m.direction === 'keluar').length})</span>
        </button>
      </div>

      <div className="space-y-2.5">
        {shown.map((msg) => (
          <div key={msg.id} className="rounded-sm border border-slate-200 bg-slate-50 p-3 text-xs space-y-1">
            <div className="flex items-center justify-between gap-2">
              <span className="font-bold text-slate-900">{msg.subjek}</span>
              <span className="font-mono text-[11px] text-slate-500">{formatArticleDate(msg.date)}</span>
            </div>
            <p className="text-[11px] text-slate-500">{msg.warga}</p>
            <p className="text-slate-700 pt-1">{msg.isi}</p>
          </div>
        ))}
      </div>

      <form onSubmit={handleSendOut} className="border-t border-slate-200 pt-3 flex flex-wrap gap-2">
        <input
          type="text"
          value={replyText}
          onChange={(e) => setReplyText(e.target.value)}
          placeholder="Tulis balasan cepat ke warga..."
          className="flex-1 min-w-[200px] rounded-sm border border-slate-300 px-3 py-2 text-xs"
        />
        <button
          type="submit"
          className="rounded-sm bg-[#00a65a] px-4 py-2 text-xs font-semibold text-white hover:bg-[#008d4c]"
        >
          Kirim Balasan
        </button>
      </form>
      </section>
    </div>
  );
}

// === 4. Layanan Surat -> Cetak Surat (Template Resmi Profesional) ===
function cleanIdentityVal(value: string | undefined, fallback: string, banned: string[] = []): string {
  const trimmed = (value ?? '').trim();
  if (!trimmed || trimmed === '-' || banned.some((b) => trimmed.toLowerCase() === b.toLowerCase())) {
    return fallback;
  }
  return trimmed;
}

const SURAT_KODE_MAP: Record<string, string> = {
  'Surat Keterangan Domisili': '470',
  'Surat Keterangan Usaha': '503',
  'Surat Pengantar SKCK': '300',
  'Surat Keterangan Tidak Mampu': '401',
  'Surat Keterangan Kelahiran': '472.11',
};

const ROMAN_MONTHS = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];

export function CetakSuratPanel({ onNotify }: { onNotify: (m: string) => void }) {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { state, submitLetterRequest, updateLetterStatus } = usePortal();
  const { app } = useAppSettings();
  const { templates } = useLetterTemplates();
  const { residents } = useLivePopulationData();

  const activeTemplates = useMemo(
    () => templates.filter((t) => t.status === 'Aktif'),
    [templates]
  );
  const favoriteTemplates = useMemo(
    () => activeTemplates.filter((t) => t.favorit),
    [activeTemplates]
  );

  const requestedTemplateId = searchParams.get('template') ?? '';
  const requestedReqId = searchParams.get('reqId') ?? '';
  const activeIncomingReq = useMemo(
    () => (requestedReqId ? state.letterRequests.find((r) => r.id === requestedReqId) ?? null : null),
    [requestedReqId, state.letterRequests]
  );

  const [selectedTemplateId, setSelectedTemplateId] = useState<string>('');
  const [tanggalSurat, setTanggalSurat] = useState<string>(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [nomorSurat, setNomorSurat] = useState<string>('');
  const [lampiranText, setLampiranText] = useState<string>('');
  const [residentSearch, setResidentSearch] = useState('');
  const [selectedResidentId, setSelectedResidentId] = useState('');

  const [nik, setNik] = useState(DEFAULT_CITIZEN_ACCOUNT.nik);
  const [namaPemohon, setNamaPemohon] = useState(DEFAULT_CITIZEN_ACCOUNT.nama);
  const [tempatLahir, setTempatLahir] = useState('');
  const [tanggalLahir, setTanggalLahir] = useState('');
  const [jenisKelamin, setJenisKelamin] = useState<'Laki-laki' | 'Perempuan'>('Laki-laki');
  const [agama, setAgama] = useState('Islam');
  const [statusKawin, setStatusKawin] = useState('Kawin');
  const [pekerjaan, setPekerjaan] = useState('Wiraswasta');
  const [alamat, setAlamat] = useState(DEFAULT_CITIZEN_ACCOUNT.alamat);
  const [keperluan, setKeperluan] = useState('Persyaratan administrasi resmi');
  const [extraValues, setExtraValues] = useState<Record<string, string>>({});
  const [checkedReqs, setCheckedReqs] = useState<string[]>([]);
  const [penandatanganJabatan, setPenandatanganJabatan] = useState<'Kepala Desa' | 'Sekretaris Desa'>('Kepala Desa');
  const [paperSize, setPaperSize] = useState<PaperSize>('A4');
  const [showKop, setShowKop] = useState(true);
  const [showLogo, setShowLogo] = useState(true);
  const [showQrCode, setShowQrCode] = useState(true);
  const [showDualSignature, setShowDualSignature] = useState(false);
  const [savedTicket, setSavedTicket] = useState<string | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');

  const activeTemplate = useMemo(() => {
    const pool = activeTemplates.length > 0 ? activeTemplates : templates;
    return (
      pool.find((t) => t.id === selectedTemplateId) ??
      pool.find((t) => t.id === requestedTemplateId) ??
      pool[0]
    );
  }, [activeTemplates, templates, selectedTemplateId, requestedTemplateId]);

  useEffect(() => {
    if (requestedTemplateId && templates.some((t) => t.id === requestedTemplateId)) {
      setSelectedTemplateId(requestedTemplateId);
    }
  }, [requestedTemplateId, templates]);

  // Auto-load incoming request when opened via "Proses & Cetak" / "Cetak Ulang"
  useEffect(() => {
    if (!activeIncomingReq) return;
    setNik(activeIncomingReq.nik || '');
    setNamaPemohon(activeIncomingReq.namaPemohon || '');
    setKeperluan(activeIncomingReq.keperluan || '');
    setSavedTicket(activeIncomingReq.nomorTiket);
    const matchingTpl = templates.find(
      (t) =>
        t.nama.toLowerCase() === activeIncomingReq.jenisSurat.toLowerCase() ||
        activeIncomingReq.jenisSurat.toLowerCase().includes(t.nama.toLowerCase()) ||
        t.nama.toLowerCase().includes(activeIncomingReq.jenisSurat.toLowerCase())
    );
    if (matchingTpl) setSelectedTemplateId(matchingTpl.id);
    const matchingRes = residents.find((r) => r.nik && r.nik === activeIncomingReq.nik);
    if (matchingRes) {
      setSelectedResidentId(matchingRes.id);
      setTanggalLahir(matchingRes.tanggalLahir || '');
      setJenisKelamin(matchingRes.jk === 'P' ? 'Perempuan' : 'Laki-laki');
      if (matchingRes.agama) setAgama(matchingRes.agama);
      if (matchingRes.statusKawin) setStatusKawin(matchingRes.statusKawin);
      if (matchingRes.pekerjaan) setPekerjaan(matchingRes.pekerjaan);
      const addrParts = [
        matchingRes.alamat,
        matchingRes.dusun ? `Dusun ${matchingRes.dusun}` : '',
        matchingRes.rt || matchingRes.rw ? `RT ${matchingRes.rt || '-'} / RW ${matchingRes.rw || '-'}` : '',
      ].filter(Boolean);
      if (addrParts.length > 0) setAlamat(addrParts.join(', '));
    }
    onNotify(`Permohonan ${activeIncomingReq.nomorTiket} dimuat — siap dicetak.`);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeIncomingReq?.id]);

  useEffect(() => {
    if (!activeTemplate) return;
    setSelectedTemplateId(activeTemplate.id);
    setNomorSurat(
      buildNextNomorSurat(activeTemplate.kodeKlasifikasi, tanggalSurat, state.letterRequests.length)
    );
    setLampiranText(activeTemplate.lampiran ?? '');
    setPaperSize(activeTemplate.paperSize || 'A4');
    setShowKop(activeTemplate.tampilkanKop);
    setShowLogo(activeTemplate.tampilkanLogo);
    setShowQrCode(activeTemplate.tampilkanQrCode !== false);
    setShowDualSignature(activeTemplate.tampilkanTtdGanda);
    setCheckedReqs([]);
    setExtraValues((prev) => {
      const next: Record<string, string> = {};
      activeTemplate.extraFields.forEach((f) => {
        next[f.key] = prev[f.key] ?? '';
      });
      return next;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTemplate?.id]);

  const handleTemplateSelect = (nextId: string) => {
    setSelectedTemplateId(nextId);
    const nextTpl = templates.find((t) => t.id === nextId);
    if (nextTpl) {
      setNomorSurat(
        buildNextNomorSurat(nextTpl.kodeKlasifikasi, tanggalSurat, state.letterRequests.length)
      );
      setLampiranText(nextTpl.lampiran ?? '');
      setPaperSize(nextTpl.paperSize || 'A4');
      setShowKop(nextTpl.tampilkanKop);
      setShowLogo(nextTpl.tampilkanLogo);
      setShowQrCode(nextTpl.tampilkanQrCode !== false);
      setShowDualSignature(nextTpl.tampilkanTtdGanda);
      setCheckedReqs([]);
    }
  };

  const handleAutoNomor = () => {
    if (!activeTemplate) return;
    const nextNo = buildNextNomorSurat(
      activeTemplate.kodeKlasifikasi,
      tanggalSurat,
      state.letterRequests.length
    );
    setNomorSurat(nextNo);
    onNotify(`Nomor surat otomatis diperbarui: ${nextNo}`);
  };

  const handleDateChange = (nextDate: string) => {
    setTanggalSurat(nextDate);
    if (activeTemplate) {
      const parts = nomorSurat.split('/').map((s) => s.trim());
      if (parts.length === 5) {
        const d = new Date(nextDate);
        if (!Number.isNaN(d.getTime())) {
          parts[3] = ROMAN_MONTHS[d.getMonth()];
          parts[4] = String(d.getFullYear());
          setNomorSurat(parts.join(' / '));
          return;
        }
      }
      setNomorSurat(
        buildNextNomorSurat(activeTemplate.kodeKlasifikasi, nextDate, state.letterRequests.length)
      );
    }
  };

  const filteredResidents = useMemo(() => {
    const q = residentSearch.trim().toLowerCase();
    if (!q) return residents.slice(0, 25);
    return residents
      .filter(
        (r) =>
          r.nama.toLowerCase().includes(q) ||
          r.nik.toLowerCase().includes(q) ||
          r.dusun.toLowerCase().includes(q)
      )
      .slice(0, 25);
  }, [residents, residentSearch]);

  const handlePickResident = (resId: string) => {
    setSelectedResidentId(resId);
    const found = residents.find((r) => r.id === resId);
    if (!found) return;
    setNik(found.nik || '');
    setNamaPemohon(found.nama || '');
    setTanggalLahir(found.tanggalLahir || '');
    setJenisKelamin(found.jk === 'P' ? 'Perempuan' : 'Laki-laki');
    if (found.agama) setAgama(found.agama);
    if (found.statusKawin) setStatusKawin(found.statusKawin);
    if (found.pekerjaan) setPekerjaan(found.pekerjaan);
    const addrParts = [
      found.alamat,
      found.dusun ? `Dusun ${found.dusun}` : '',
      found.rt || found.rw ? `RT ${found.rt || '-'} / RW ${found.rw || '-'}` : '',
    ].filter(Boolean);
    if (addrParts.length > 0) setAlamat(addrParts.join(', '));
    onNotify(`Biodata "${found.nama}" berhasil dimuat dari data penduduk.`);
  };

  const vid = useMemo(
    () => resolveVillageLetterIdentity(state.identity, state.officials, app.sebutanDesa),
    [state.identity, state.officials, app.sebutanDesa]
  );
  const sebutanDesa = vid.sebutanDesa;
  const namaDesa = vid.namaDesaDisplay;
  const kecamatan = vid.kecamatan || '[Kecamatan]';
  const kabupaten = vid.kabupaten || '[Kabupaten]';
  const provinsi = vid.provinsi || '[Provinsi]';

  const tglLahirFormatted = tanggalLahir ? formatArticleDate(tanggalLahir) : '-';
  const tglSuratFormatted = tanggalSurat ? formatArticleDate(tanggalSurat) : formatArticleDate(new Date().toISOString().slice(0, 10));
  const locSuffix = [
    vid.namaDesa && !alamat.toLowerCase().includes(vid.namaDesa.toLowerCase())
      ? `${sebutanDesa} ${vid.namaDesa}`
      : '',
    vid.kecamatan && !alamat.toLowerCase().includes(vid.kecamatan.toLowerCase())
      ? `Kec. ${vid.kecamatan}`
      : '',
  ]
    .filter(Boolean)
    .join(', ');
  const alamatLengkap = `${alamat || '-'}${locSuffix ? `, ${locSuffix}` : ''}`;

  const templateVariables: Record<string, string> = useMemo(() => {
    const base: Record<string, string> = {
      nama: namaPemohon.trim(),
      nik: nik.trim(),
      ttl: `${tempatLahir.trim() || '-'}, ${tglLahirFormatted}`,
      jk: jenisKelamin,
      agama,
      status_kawin: statusKawin,
      pekerjaan: pekerjaan.trim(),
      alamat: alamat.trim(),
      sebutan_desa: sebutanDesa,
      nama_desa: namaDesa,
      kecamatan,
      kabupaten,
      provinsi,
      penandatangan:
        penandatanganJabatan === 'Kepala Desa'
          ? `Kepala ${sebutanDesa}`
          : `Sekretaris ${sebutanDesa} (atas nama Kepala ${sebutanDesa})`,
      nomor_surat: nomorSurat.trim(),
      tanggal_surat: tglSuratFormatted,
      keperluan: keperluan.trim(),
      masa_berlaku: activeTemplate?.masaBerlaku || '1 Bulan',
    };
    Object.entries(extraValues).forEach(([k, v]) => {
      base[k.toLowerCase()] = v.trim();
    });
    return base;
  }, [
    namaPemohon,
    nik,
    tempatLahir,
    tglLahirFormatted,
    jenisKelamin,
    agama,
    statusKawin,
    pekerjaan,
    alamat,
    sebutanDesa,
    namaDesa,
    kecamatan,
    kabupaten,
    provinsi,
    penandatanganJabatan,
    nomorSurat,
    tglSuratFormatted,
    keperluan,
    activeTemplate?.masaBerlaku,
    extraValues,
  ]);

  const biodataObj = {
    namaPemohon,
    nik,
    tempatTanggalLahir: `${tempatLahir || '-'}, ${tglLahirFormatted}`,
    jenisKelamin,
    agama,
    statusKawin,
    pekerjaan,
    alamatLengkap,
  };

  // Reactive scannable QR Code payload for authenticity verification
  useEffect(() => {
    if (!showQrCode || !activeTemplate) {
      setQrDataUrl('');
      return;
    }
    let cancelled = false;
    const payload = [
      `SURAT RESMI: ${activeTemplate.nama}`,
      `NOMOR: ${nomorSurat}`,
      `DESA: ${vid.fullVillageLabel}`,
      `PEMOHON: ${namaPemohon} (${nik})`,
      `TANGGAL: ${tglSuratFormatted}`,
      savedTicket ? `ARSIP: ${savedTicket}` : '',
    ]
      .filter(Boolean)
      .join('\n');
    generateLetterQrDataUrl(payload).then((url) => {
      if (!cancelled) setQrDataUrl(url);
    });
    return () => {
      cancelled = true;
    };
  }, [showQrCode, activeTemplate, nomorSurat, vid.fullVillageLabel, namaPemohon, nik, tglSuratFormatted, savedTicket]);

  const saveLetterToArchive = (): string | null => {
    if (!activeTemplate) return null;
    if (activeIncomingReq) {
      updateLetterStatus(activeIncomingReq.id, 'Siap Diambil');
      setSavedTicket(activeIncomingReq.nomorTiket);
      onNotify(
        `Permohonan ${activeIncomingReq.nomorTiket} diperbarui menjadi Siap Diambil.`
      );
      return activeIncomingReq.nomorTiket;
    }
    const created = submitLetterRequest({
      nik: nik.trim(),
      namaPemohon: namaPemohon.trim(),
      jenisSurat: activeTemplate.nama,
      keperluan: keperluan.trim(),
    });
    setSavedTicket(created.nomorTiket);
    onNotify(`Surat ${nomorSurat} (${created.nomorTiket}) disimpan ke Arsip Layanan.`);
    return created.nomorTiket;
  };

  const handleGenerate = (e: FormEvent) => {
    e.preventDefault();
    saveLetterToArchive();
  };

  const handlePrintFormal = (ticketOverride?: string | null) => {
    if (!activeTemplate) return;
    printFormalLetterTemplate({
      template: activeTemplate,
      nomorSurat,
      tanggalSuratFormatted: tglSuratFormatted,
      identity: state.identity,
      officials: state.officials,
      penandatanganJabatan,
      showKop,
      showLogo,
      showDualSignature,
      paperSize,
      biodata: biodataObj,
      variables: templateVariables,
      archiveTicket: ticketOverride !== undefined ? ticketOverride : savedTicket,
      lampiranText,
      qrDataUrl: showQrCode ? qrDataUrl : '',
    });
  };

  const handleSaveAndPrint = () => {
    const ticket = saveLetterToArchive();
    handlePrintFormal(ticket);
  };

  const groupedTemplates = useMemo(() => {
    const pool = activeTemplates.length > 0 ? activeTemplates : templates;
    return LETTER_CATEGORIES.map((cat) => ({
      cat,
      items: pool.filter((t) => t.kategori === cat),
    })).filter((g) => g.items.length > 0);
  }, [activeTemplates, templates]);

  if (!activeTemplate) {
    return (
      <section className="rounded-sm border border-[#d2d6de] bg-white p-6 text-center text-xs text-slate-600 space-y-3">
        <p>Belum ada template surat aktif. Silakan tambahkan atau aktifkan template di menu Pengaturan Surat.</p>
        <button
          type="button"
          onClick={() => navigate('/siteman/modul/layanan-surat/pengaturan-surat')}
          className="inline-flex items-center gap-1.5 rounded bg-[#3c8dbc] px-3 py-1.5 font-semibold text-white hover:bg-[#367fa9]"
        >
          <Settings2 className="h-3.5 w-3.5" />
          <span>Buka Pengaturan Surat</span>
        </button>
      </section>
    );
  }

  return (
    <div className="space-y-3">
      {!vid.isComplete && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-sm border border-amber-300 bg-amber-50 px-4 py-2.5 text-xs text-amber-900">
          <div className="flex items-start gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600 mt-0.5" />
            <div>
              <p className="font-semibold">
                Identitas {sebutanDesa} pada Kop Surat belum lengkap ({vid.missingFields.join(', ')}).
              </p>
              <p className="text-[11px] text-amber-800">
                Kop, nama {sebutanDesa.toLowerCase()}, logo, alamat, dan penandatangan pada surat otomatis mengikuti data di <strong>Info Desa → Identitas Desa</strong>.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => navigate('/siteman/identitas-desa/form')}
            className="shrink-0 rounded-[2px] bg-amber-600 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-amber-700"
          >
            Lengkapi Info Desa
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[410px_minmax(0,1fr)] items-start">
      {/* LEFT: Form Input */}
      <section className="rounded-sm border border-[#d2d6de] border-t-[3px] border-t-[#3c8dbc] bg-white p-4">
        <div className="flex items-center justify-between gap-2 pb-2 mb-3 border-b border-slate-200">
          <h2 className="text-sm font-bold text-slate-900">
            Form Cetak Surat Resmi
          </h2>
          <button
            type="button"
            onClick={() => navigate('/siteman/modul/layanan-surat/pengaturan-surat')}
            className="inline-flex items-center gap-1 rounded border border-slate-300 bg-slate-50 px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100"
          >
            <Settings2 className="h-3 w-3" />
            <span>Kelola Template</span>
          </button>
        </div>

        <form onSubmit={handleGenerate} className="space-y-2.5 text-xs">
          {activeIncomingReq && (
            <div className="flex items-center justify-between gap-2 rounded border border-sky-300 bg-sky-50 px-2.5 py-2 text-[11px] text-sky-900">
              <span>
                Memproses tiket <strong className="font-mono">{activeIncomingReq.nomorTiket}</strong> ({activeIncomingReq.status})
              </span>
              <button
                type="button"
                onClick={() => navigate('/siteman/modul/layanan-surat/cetak-permohonan')}
                className="underline hover:text-sky-700"
              >
                Surat Baru
              </button>
            </div>
          )}

          {/* 1-Click Favorite Letter Strip (OpenSID Favorit) */}
          {favoriteTemplates.length > 0 && (
            <div className="space-y-1">
              <p className="flex items-center gap-1 text-[10.5px] font-semibold uppercase tracking-wide text-slate-500">
                <Star className="h-3 w-3 fill-amber-400 text-amber-500" />
                <span>Akses Cepat Favorit</span>
              </p>
              <div className="flex flex-wrap gap-1">
                {favoriteTemplates.map((tpl) => {
                  const isActive = tpl.id === activeTemplate.id;
                  return (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => handleTemplateSelect(tpl.id)}
                      className={`rounded-[2px] border px-2 py-1 text-[11px] font-medium transition-colors ${
                        isActive
                          ? 'border-[#3c8dbc] bg-[#3c8dbc] text-white'
                          : 'border-slate-300 bg-white text-slate-700 hover:bg-sky-50'
                      }`}
                    >
                      {tpl.kodeSurat} · {tpl.nama.replace(/^Surat (Keterangan|Pengantar)\s+/i, '')}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div>
            <label className="block font-semibold text-slate-700 mb-1">
              Template Surat ({activeTemplates.length} aktif)
            </label>
            <select
              value={activeTemplate.id}
              onChange={(e) => handleTemplateSelect(e.target.value)}
              className="w-full rounded-[2px] border border-[#3c8dbc] bg-sky-50/40 px-2.5 py-1.5 font-medium text-slate-900"
            >
              {groupedTemplates.map((g) => (
                <optgroup key={g.cat} label={g.cat}>
                  {g.items.map((tpl) => (
                    <option key={tpl.id} value={tpl.id}>
                      {tpl.favorit ? '★ ' : ''}[{tpl.kodeSurat}] {tpl.nama}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
            <p className="mt-1 text-[10.5px] text-slate-500">
              Klasifikasi: <span className="font-mono">{activeTemplate.kodeKlasifikasi}</span> · Masa berlaku: {activeTemplate.masaBerlaku} · {activeTemplate.isSystem === false ? 'Surat Desa' : 'Surat Sistem'}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Nomor Surat <span className="text-[#DC2626]" aria-hidden="true">*</span>
              </label>
              <div className="flex gap-1">
                <input
                  type="text"
                  required
                  value={nomorSurat}
                  onChange={(e) => setNomorSurat(e.target.value)}
                  className="min-w-0 flex-1 rounded-[2px] border border-[#d2d6de] px-2 py-1.5 font-mono text-[11px]"
                />
                <button
                  type="button"
                  onClick={handleAutoNomor}
                  title="Buat Nomor Otomatis dari Arsip"
                  className="shrink-0 rounded-[2px] border border-[#d2d6de] bg-slate-50 px-2 text-slate-600 hover:bg-slate-100"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Tanggal Surat</label>
              <input
                type="date"
                value={tanggalSurat}
                onChange={(e) => handleDateChange(e.target.value)}
                className="w-full rounded-[2px] border border-[#d2d6de] px-2 py-1.5"
              />
            </div>
          </div>

          {/* Quick Resident Lookup */}
          {activeTemplate.includeBiodataTable && (
            <div className="rounded border border-emerald-200 bg-emerald-50/60 p-2.5 space-y-1.5">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-emerald-900">
                <UserCheck className="h-3.5 w-3.5" />
                <span>Ambil Data dari Kependudukan (Opsional)</span>
              </div>
              <input
                type="text"
                value={residentSearch}
                onChange={(e) => setResidentSearch(e.target.value)}
                placeholder="Cari nama / NIK / dusun..."
                className="w-full rounded-[2px] border border-emerald-300 bg-white px-2 py-1 text-[11px]"
              />
              <select
                value={selectedResidentId}
                onChange={(e) => handlePickResident(e.target.value)}
                className="w-full rounded-[2px] border border-emerald-300 bg-white px-2 py-1 text-[11px]"
              >
                <option value="">-- Pilih Penduduk --</option>
                {filteredResidents.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.nama} — {r.nik} ({r.dusun || 'Umum'})
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Nama Pemohon <span className="text-[#DC2626]" aria-hidden="true">*</span>
              </label>
              <input type="text" required value={namaPemohon} onChange={(e) => setNamaPemohon(e.target.value)} className="w-full rounded-[2px] border border-[#d2d6de] px-2.5 py-1.5" />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                NIK <span className="text-[#DC2626]" aria-hidden="true">*</span>
              </label>
              <input type="text" required value={nik} onChange={(e) => setNik(e.target.value)} className="w-full rounded-[2px] border border-[#d2d6de] px-2.5 py-1.5 font-mono" />
            </div>
          </div>

          {activeTemplate.includeBiodataTable && (
            <>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Tempat Lahir</label>
                  <input type="text" value={tempatLahir} onChange={(e) => setTempatLahir(e.target.value)} className="w-full rounded-[2px] border border-[#d2d6de] px-2.5 py-1.5" />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Tanggal Lahir</label>
                  <input type="date" value={tanggalLahir} onChange={(e) => setTanggalLahir(e.target.value)} className="w-full rounded-[2px] border border-[#d2d6de] px-2.5 py-1.5" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Jenis Kelamin</label>
                  <select value={jenisKelamin} onChange={(e) => setJenisKelamin(e.target.value as 'Laki-laki' | 'Perempuan')} className="w-full rounded-[2px] border border-[#d2d6de] bg-white px-2.5 py-1.5">
                    <option value="Laki-laki">Laki-laki</option>
                    <option value="Perempuan">Perempuan</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Agama</label>
                  <select value={agama} onChange={(e) => setAgama(e.target.value)} className="w-full rounded-[2px] border border-[#d2d6de] bg-white px-2.5 py-1.5">
                    <option>Islam</option>
                    <option>Kristen</option>
                    <option>Katholik</option>
                    <option>Hindu</option>
                    <option>Buddha</option>
                    <option>Konghucu</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Status Perkawinan</label>
                  <select value={statusKawin} onChange={(e) => setStatusKawin(e.target.value)} className="w-full rounded-[2px] border border-[#d2d6de] bg-white px-2.5 py-1.5">
                    <option>Belum Kawin</option>
                    <option>Kawin</option>
                    <option>Cerai Hidup</option>
                    <option>Cerai Mati</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Pekerjaan</label>
                  <input type="text" value={pekerjaan} onChange={(e) => setPekerjaan(e.target.value)} className="w-full rounded-[2px] border border-[#d2d6de] px-2.5 py-1.5" />
                </div>
              </div>
            </>
          )}

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Alamat Lengkap</label>
            <input type="text" value={alamat} onChange={(e) => setAlamat(e.target.value)} className="w-full rounded-[2px] border border-[#d2d6de] px-2.5 py-1.5" />
          </div>

          {/* Dynamic Extra Fields defined in Template */}
          {activeTemplate.extraFields.length > 0 && (
            <div className="rounded border border-slate-200 bg-slate-50 p-2.5 space-y-2">
              <p className="text-[11px] font-bold text-slate-700">
                Isian Khusus: {activeTemplate.nama}
              </p>
              {activeTemplate.extraFields.map((field) => (
                <div key={field.key}>
                  <label className="block font-semibold text-slate-700 mb-0.5 text-[11.5px]">
                    {field.label}{' '}
                    {field.required && <span className="text-[#DC2626]" aria-hidden="true">*</span>}
                  </label>
                  {field.type === 'textarea' ? (
                    <textarea
                      rows={2}
                      required={field.required}
                      value={extraValues[field.key] ?? ''}
                      placeholder={field.placeholder}
                      onChange={(e) =>
                        setExtraValues((prev) => ({ ...prev, [field.key]: e.target.value }))
                      }
                      className="w-full rounded-[2px] border border-[#d2d6de] bg-white px-2.5 py-1.5"
                    />
                  ) : (
                    <input
                      type={field.type === 'date' ? 'date' : 'text'}
                      required={field.required}
                      value={extraValues[field.key] ?? ''}
                      placeholder={field.placeholder}
                      onChange={(e) =>
                        setExtraValues((prev) => ({ ...prev, [field.key]: e.target.value }))
                      }
                      className="w-full rounded-[2px] border border-[#d2d6de] bg-white px-2.5 py-1.5"
                    />
                  )}
                </div>
              ))}
            </div>
          )}

          <div>
            <label className="block font-semibold text-slate-700 mb-1">
              Keperluan / Agenda Surat <span className="text-[#DC2626]" aria-hidden="true">*</span>
            </label>
            <textarea rows={2} required value={keperluan} onChange={(e) => setKeperluan(e.target.value)} className="w-full rounded-[2px] border border-[#d2d6de] px-2.5 py-1.5" />
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Lampiran (Opsional)</label>
            <input
              type="text"
              value={lampiranText}
              onChange={(e) => setLampiranText(e.target.value)}
              placeholder="Contoh: 1 (satu) berkas / Form F-2.01"
              className="w-full rounded-[2px] border border-[#d2d6de] px-2.5 py-1.5"
            />
          </div>

          {/* Checklist Persyaratan Dokumen (OpenSID Daftar Persyaratan) */}
          {activeTemplate.persyaratan && activeTemplate.persyaratan.length > 0 && (
            <div className="rounded border border-slate-200 bg-slate-50 p-2.5 space-y-1.5">
              <div className="flex items-center justify-between text-[11px] font-bold text-slate-700">
                <span className="inline-flex items-center gap-1">
                  <ClipboardCheck className="h-3.5 w-3.5 text-[#3c8dbc]" />
                  <span>Cek Persyaratan Pemohon</span>
                </span>
                <span className="font-mono text-[10.5px] text-slate-500">
                  {checkedReqs.length}/{activeTemplate.persyaratan.length} lengkap
                </span>
              </div>
              <div className="space-y-1">
                {activeTemplate.persyaratan.map((req) => (
                  <label key={req} className="flex items-center gap-2 text-[11px] text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={checkedReqs.includes(req)}
                      onChange={() =>
                        setCheckedReqs((prev) =>
                          prev.includes(req) ? prev.filter((x) => x !== req) : [...prev, req]
                        )
                      }
                    />
                    <span className={checkedReqs.includes(req) ? 'line-through text-slate-400' : ''}>
                      {req}
                    </span>
                  </label>
                ))}
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Penandatangan</label>
              <select value={penandatanganJabatan} onChange={(e) => setPenandatanganJabatan(e.target.value as 'Kepala Desa' | 'Sekretaris Desa')} className="w-full rounded-[2px] border border-[#d2d6de] bg-white px-2 py-1.5">
                <option value="Kepala Desa">Kepala {sebutanDesa}</option>
                <option value="Sekretaris Desa">a.n. Kepala — Sekretaris</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Ukuran Kertas</label>
              <select value={paperSize} onChange={(e) => setPaperSize(e.target.value as PaperSize)} className="w-full rounded-[2px] border border-[#d2d6de] bg-white px-2 py-1.5">
                <option value="A4">A4 (210 × 297 mm)</option>
                <option value="F4">F4 / Folio (215 × 330 mm)</option>
              </select>
            </div>
          </div>

          <div className="flex flex-wrap gap-x-3 gap-y-1 pt-1 text-[11px] text-slate-700">
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input type="checkbox" checked={showKop} onChange={(e) => setShowKop(e.target.checked)} />
              <span>Kop Surat</span>
            </label>
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input type="checkbox" checked={showLogo} disabled={!showKop} onChange={(e) => setShowLogo(e.target.checked)} />
              <span>Logo</span>
            </label>
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input type="checkbox" checked={showQrCode} onChange={(e) => setShowQrCode(e.target.checked)} />
              <span>QR Validasi</span>
            </label>
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input type="checkbox" checked={showDualSignature} onChange={(e) => setShowDualSignature(e.target.checked)} />
              <span>TTD Ganda</span>
            </label>
          </div>

          <div className="flex flex-wrap gap-2 pt-2">
            <button
              type="button"
              onClick={handleSaveAndPrint}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-[2px] bg-[#00a65a] px-3 py-2 font-semibold text-white hover:bg-[#008d4c]"
            >
              <Printer className="h-3.5 w-3.5" />
              <span>{activeIncomingReq ? 'Proses & Cetak' : 'Simpan & Cetak'} ({paperSize})</span>
            </button>
            <button
              type="button"
              onClick={() => handlePrintFormal()}
              className="inline-flex items-center justify-center gap-1.5 rounded-[2px] bg-[#605ca8] px-3 py-2 font-semibold text-white hover:bg-[#555299]"
            >
              <Printer className="h-3.5 w-3.5" />
              <span>Cetak Saja</span>
            </button>
            <button
              type="submit"
              title="Simpan ke Arsip Layanan tanpa mencetak"
              className="inline-flex items-center justify-center gap-1 rounded-[2px] border border-slate-300 bg-white px-2.5 py-2 font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Save className="h-3.5 w-3.5" />
              <span>Arsip</span>
            </button>
          </div>
        </form>
      </section>

      {/* RIGHT: Live Formal Letter Preview */}
      <section className="rounded-sm border border-[#d2d6de] bg-slate-100 p-4 sm:p-6 overflow-x-auto">
        <FormalLetterPreview
          template={activeTemplate}
          nomorSurat={nomorSurat}
          tanggalSuratFormatted={tglSuratFormatted}
          identity={state.identity}
          officials={state.officials}
          penandatanganJabatan={penandatanganJabatan}
          showKop={showKop}
          showLogo={showLogo}
          showDualSignature={showDualSignature}
          paperSize={paperSize}
          biodata={biodataObj}
          variables={templateVariables}
          archiveTicket={savedTicket}
          lampiranText={lampiranText}
          qrDataUrl={showQrCode ? qrDataUrl : ''}
        />
      </section>
      </div>
    </div>
  );
}

// === 5. Layanan Surat -> Panduan ===
export function PanduanSuratPanel() {
  const steps = [
    'Di menu Pengaturan Surat, tandai template yang paling sering dipakai dengan ikon Bintang (Favorit), bedakan Surat Sistem dan Surat Desa (gunakan ikon Salin untuk memodifikasi), serta atur Lampiran, QR Code Validasi, dan Daftar Persyaratan.',
    'Di tab Cetak Surat, klik tombol Akses Cepat Favorit untuk langsung memilih surat, tarik biodata penduduk otomatis, periksa checklist persyaratan warga, dan gunakan tombol Nomor Surat Otomatis.',
    'Dari tab Permohonan Surat Masuk, klik tombol Proses & Cetak pada tiket warga agar form langsung terisi otomatis dan status tiket berubah menjadi Siap Diambil setelah dicetak.',
    'Semua surat yang tersimpan tercatat rapi di Arsip Layanan lengkap dengan fitur pencarian, filter status, cetak ulang, dan unduh Excel.',
  ];
  return (
    <section className="rounded-sm border border-slate-200 border-t-[3px] border-t-[#00c0ef] bg-white p-5 space-y-3">
      <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2 border-b border-slate-200 pb-2">
        <FileText className="h-4 w-4 text-[#605ca8]" />
        <span>Panduan Sistem Template &amp; Penerbitan Layanan Surat</span>
      </h2>
      <ol className="list-decimal list-inside space-y-2 text-xs text-slate-700 leading-relaxed">
        {steps.map((s) => (
          <li key={s}>{s}</li>
        ))}
      </ol>
    </section>
  );
}

// === 6. OpenDK -> Sinkronisasi ===
interface OpenDkSyncEntry {
  lastSync: string;
  label: string;
  count?: number;
}

const OPENDK_SYNC_STATE_KEY = 'opensid_opendk_sync_state_v1';
const OPENDK_SETTINGS_KEY = 'opensid_opendk_settings_v1';

interface OpenDkSyncRowDef {
  no: number;
  id: string;
  label: string;
  mode: 'send' | 'send-download' | 'module';
  modulePath?: string;
}

const OPENDK_SYNC_ROWS: OpenDkSyncRowDef[] = [
  { no: 1, id: 'identitas-desa', label: 'Identitas Desa', mode: 'send' },
  { no: 2, id: 'penduduk', label: 'Penduduk', mode: 'send-download' },
  {
    no: 3,
    id: 'laporan-penduduk',
    label: 'Laporan Penduduk',
    mode: 'module',
    modulePath: '/siteman/identitas-desa?tab=pemerintah-desa&sub=penduduk-induk&book=sinkronisasi-laporan',
  },
  { no: 4, id: 'program-bantuan', label: 'Program Bantuan', mode: 'send-download' },
  {
    no: 5,
    id: 'laporan-apbdes',
    label: 'Laporan APBDes',
    mode: 'module',
    modulePath: '/siteman/modul/keuangan/laporan-apbdes',
  },
  { no: 6, id: 'pembangunan', label: 'Pembangunan', mode: 'send' },
];

export function SinkronisasiOpenDkPanel({ onNotify }: { onNotify: (m: string) => void }) {
  const navigate = useNavigate();
  const { state } = usePortal();
  const [activeTab, setActiveTab] = useState<'opendk' | 'pengaturan'>('opendk');

  const [settings, setSettings] = useState<{
    endpoint: string;
    kodeDesa: string;
    jadwal: string;
  }>(() => {
    try {
      const raw = localStorage.getItem(OPENDK_SETTINGS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        return {
          endpoint: String(parsed.endpoint || 'https://kecamatan.opendesa.id/api/v1'),
          kodeDesa: String(parsed.kodeDesa || state.identity.kodeDesa || ''),
          jadwal: String(parsed.jadwal || 'Manual'),
        };
      }
    } catch {
      // ignore
    }
    return {
      endpoint: 'https://kecamatan.opendesa.id/api/v1',
      kodeDesa: state.identity.kodeDesa || '',
      jadwal: 'Manual',
    };
  });

  const [syncMap, setSyncMap] = useState<Record<string, OpenDkSyncEntry>>(() => {
    try {
      const raw = localStorage.getItem(OPENDK_SYNC_STATE_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  });

  const [lastSync, setLastSync] = useState<string>(() => {
    return localStorage.getItem('opensid_opendk_last_sync') || 'Belum pernah disinkronkan';
  });

  const handleSendRow = (row: OpenDkSyncRowDef) => {
    const now = new Date().toLocaleString('id-ID');
    const nextMap: Record<string, OpenDkSyncEntry> = {
      ...syncMap,
      [row.id]: { lastSync: now, label: row.label },
    };
    setSyncMap(nextMap);
    setLastSync(now);
    try {
      localStorage.setItem(OPENDK_SYNC_STATE_KEY, JSON.stringify(nextMap));
      localStorage.setItem('opensid_opendk_last_sync', now);
    } catch {
      // ignore
    }
    onNotify(`Data "${row.label}" berhasil dikirim ke OpenDK.`);
  };

  const handleDownloadRow = (row: OpenDkSyncRowDef) => {
    if (row.id === 'penduduk') {
      downloadExcelTemplate(
        buildCombinedLaporanPendudukExcelOptions({
          filename: 'opendk-laporan-penduduk-gabungan',
          title: 'Laporan Penduduk Gabungan untuk OpenDK',
          periodeLabel: 'Semua Periode',
          identity: state.identity,
        })
      );
    } else {
      downloadExcelTemplate({
        filename: `opendk-${row.id}`,
        sheetName: row.label,
        title: `Ekspor ${row.label} untuk OpenDK`,
        identity: state.identity,
        headers: ['NO', 'MODUL', 'NAMA DESA', 'WAKTU UNDUH', 'STATUS'],
        rows: [
          [
            1,
            row.label,
            state.identity.namaDesa || 'Desa',
            new Date().toLocaleString('id-ID'),
            syncMap[row.id] ? 'Tersinkron' : 'Siap Kirim',
          ],
        ],
      });
    }
    onNotify(`Berkas Excel "${row.label}" berhasil diunduh.`);
  };

  const handleSaveSettings = (e: FormEvent) => {
    e.preventDefault();
    try {
      localStorage.setItem(OPENDK_SETTINGS_KEY, JSON.stringify(settings));
    } catch {
      // ignore
    }
    onNotify('Pengaturan koneksi OpenDK berhasil disimpan.');
  };

  const getLaporanSentCount = () => {
    try {
      const raw = localStorage.getItem('opensid_adm_penduduk_synclog_v1');
      if (!raw) return 0;
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return 0;
      return parsed.filter((x: { tanggalKirim?: string }) => Boolean(x?.tanggalKirim)).length;
    } catch {
      return 0;
    }
  };

  const laporanSentCount = getLaporanSentCount();

  return (
    <section className="rounded-sm border border-[#E2E8F0] bg-white shadow-[0_1px_3px_rgba(0,0,0,0.04)]">
      {/* Tabs (OpenDK | Pengaturan) matching screenshot */}
      <div className="flex items-center border-b border-[#E2E8F0] bg-[#F8FAFC]">
        <button
          type="button"
          onClick={() => setActiveTab('opendk')}
          className={`px-5 py-2.5 text-xs transition-colors border-r border-[#E2E8F0] ${
            activeTab === 'opendk'
              ? 'bg-white font-bold text-[#0F172A] border-t-[3px] border-t-[#3c8dbc] -mb-px'
              : 'text-[#334155] font-medium hover:bg-white/70 border-t-[3px] border-t-transparent'
          }`}
        >
          OpenDK
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('pengaturan')}
          className={`px-5 py-2.5 text-xs transition-colors border-r border-[#E2E8F0] ${
            activeTab === 'pengaturan'
              ? 'bg-white font-bold text-[#0F172A] border-t-[3px] border-t-[#3c8dbc] -mb-px'
              : 'text-[#334155] font-medium hover:bg-white/70 border-t-[3px] border-t-transparent'
          }`}
        >
          Pengaturan
        </button>
      </div>

      {activeTab === 'opendk' ? (
        <div className="p-3 overflow-x-auto">
          <table className="w-full min-w-[640px] border-collapse text-xs">
            <thead>
              <tr className="bg-[#D5D9E2] text-[10.5px] font-bold uppercase tracking-[0.02em] text-[#0F172A]">
                <th className="w-12 border border-white px-2 py-2.5 text-center">NO.</th>
                <th className="border border-white px-3 py-2.5 text-center">
                  KIRIM DATA OPENSID KE OPENDK
                </th>
                <th className="w-[235px] border border-white px-3 py-2.5 text-center">AKSI</th>
              </tr>
            </thead>
            <tbody>
              {OPENDK_SYNC_ROWS.map((row) => {
                const entry = syncMap[row.id];
                const isLaporan = row.id === 'laporan-penduduk';
                return (
                  <tr
                    key={row.id}
                    className="border-b border-[#E2E8F0] bg-white hover:bg-[#FAFCFF]"
                  >
                    <td className="border border-[#E2E8F0] px-2 py-2.5 text-center font-mono tabular-nums text-[#334155]">
                      {row.no}
                    </td>
                    <td className="border border-[#E2E8F0] px-3 py-2.5 text-[#334155]">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-medium text-[#0F172A]">{row.label}</span>
                        {isLaporan && laporanSentCount > 0 ? (
                          <span className="font-mono text-[10.5px] text-[#059669]">
                            {laporanSentCount} laporan terkirim
                          </span>
                        ) : entry?.lastSync ? (
                          <span className="font-mono text-[10.5px] text-[#64748B]">
                            Terakhir: {entry.lastSync}
                          </span>
                        ) : null}
                      </div>
                    </td>
                    <td className="border border-[#E2E8F0] px-3 py-2">
                      <div className="flex items-center gap-1.5">
                        {row.mode === 'module' ? (
                          <button
                            type="button"
                            onClick={() => row.modulePath && navigate(row.modulePath)}
                            className="inline-flex min-h-[30px] items-center gap-1.5 rounded-[3px] bg-[#f39c12] px-3 text-[11.5px] font-semibold text-white hover:bg-[#e08e0b] transition-colors"
                          >
                            <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Buka Modul</span>
                          </button>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={() => handleSendRow(row)}
                              className="inline-flex min-h-[30px] items-center gap-1.5 rounded-[3px] bg-[#6CA6CD] px-3 text-[11.5px] font-semibold text-white hover:bg-[#3c8dbc] transition-colors"
                            >
                              <Shuffle className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Kirim Data</span>
                            </button>
                            {row.mode === 'send-download' && (
                              <button
                                type="button"
                                onClick={() => handleDownloadRow(row)}
                                className="inline-flex min-h-[30px] items-center gap-1.5 rounded-[3px] bg-[#00a65a] px-3 text-[11.5px] font-semibold text-white hover:bg-[#008d4c] transition-colors"
                              >
                                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>Unduh Data</span>
                              </button>
                            )}
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <form onSubmit={handleSaveSettings} className="p-4 space-y-3.5 text-xs max-w-2xl">
          <div>
            <label className="mb-1 block font-semibold text-[#0F172A]">
              Alamat Server OpenDK Kecamatan
            </label>
            <input
              type="text"
              value={settings.endpoint}
              onChange={(e) => setSettings({ ...settings, endpoint: e.target.value })}
              className="w-full rounded-[3px] border border-[#CBD5E1] px-3 py-2 font-mono text-xs focus:border-[#3c8dbc] focus:outline-none"
            />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block font-semibold text-[#0F172A]">
                Kode Desa (Kemendagri)
              </label>
              <input
                type="text"
                value={settings.kodeDesa}
                onChange={(e) => setSettings({ ...settings, kodeDesa: e.target.value })}
                placeholder="Contoh: 32.13.05.2001"
                className="w-full rounded-[3px] border border-[#CBD5E1] px-3 py-2 font-mono text-xs focus:border-[#3c8dbc] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold text-[#0F172A]">Jadwal Sinkronisasi</label>
              <select
                value={settings.jadwal}
                onChange={(e) => setSettings({ ...settings, jadwal: e.target.value })}
                className="w-full rounded-[3px] border border-[#CBD5E1] bg-white px-3 py-2 text-xs focus:border-[#3c8dbc] focus:outline-none"
              >
                <option value="Manual">Manual</option>
                <option value="Harian">Harian</option>
                <option value="Mingguan">Mingguan</option>
                <option value="Bulanan">Bulanan</option>
              </select>
            </div>
          </div>
          <div className="flex items-center justify-between gap-2 rounded-[3px] border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2.5">
            <span className="text-[#475569]">Sinkronisasi Terakhir:</span>
            <span className="font-mono font-semibold text-[#0F172A]">{lastSync}</span>
          </div>
          <button
            type="submit"
            className="inline-flex min-h-[34px] items-center gap-1.5 rounded-[3px] bg-[#00a65a] px-4 text-xs font-semibold text-white hover:bg-[#008d4c] transition-colors"
          >
            <Save className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Simpan Pengaturan</span>
          </button>
        </form>
      )}
    </section>
  );
}

// === 7. Pengaturan -> Modul (Gabungan Status Modul + Aplikasi + Layanan Mandiri) ===
export function PengaturanModulPanel({ onNotify }: { onNotify: (m: string) => void }) {
  const [disabledIds, setDisabledIds] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(DISABLED_MODULES_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const toggle = (id: string, label: string) => {
    const next = disabledIds.includes(id)
      ? disabledIds.filter((item) => item !== id)
      : [...disabledIds, id];
    setDisabledIds(next);
    try {
      localStorage.setItem(DISABLED_MODULES_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
    emitSettingsUpdated();
    onNotify(`Status modul "${label}" diperbarui.`);
  };

  return (
    <div className="space-y-4">
      <section className="rounded-lg border border-[#E2E8F0] border-t-[3px] border-t-[#0077B6] bg-[#FFFFFF] p-4 shadow-[0_1px_3px_rgba(0,0,0,0.06),0_1px_2px_rgba(0,0,0,0.04)]">
        <div className="pb-2.5 mb-3 border-b border-[#E2E8F0] flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-[#0F172A]">
              Pengaturan Status Modul OpenSID
            </h2>
            <p className="mt-0.5 text-[11.5px] text-[#475569]">
              Aktifkan atau nonaktifkan modul yang tampil pada sidebar Administrator.
            </p>
          </div>
          <span className="rounded bg-[#F0F7FF] border border-[#90E0EF] px-2 py-0.5 font-mono text-[11px] font-semibold text-[#0077B6]">
            {ADMIN_SIDEBAR_MENU.length - disabledIds.length} / {ADMIN_SIDEBAR_MENU.length} Aktif
          </span>
        </div>
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3 text-xs">
          {ADMIN_SIDEBAR_MENU.map((mod) => {
            const active = !disabledIds.includes(mod.id);
            const isLocked = mod.id === 'beranda' || mod.id === 'pengaturan';
            return (
              <div
                key={mod.id}
                className="flex items-center justify-between rounded-lg border border-[#E2E8F0] px-3.5 py-2.5 bg-[#FAFCFF]"
              >
                <div>
                  <p className="font-semibold text-[#0F172A]">{mod.label}</p>
                  <p className="text-[11px] text-[#475569]">
                    {mod.children?.length ?? 1} sub-menu
                  </p>
                </div>
                <button
                  type="button"
                  disabled={isLocked}
                  title={isLocked ? 'Modul inti tidak dapat dinonaktifkan' : `Ubah status ${mod.label}`}
                  onClick={() => toggle(mod.id, mod.label)}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold text-white transition-colors ${
                    isLocked
                      ? 'cursor-not-allowed bg-[#059669]/75'
                      : active
                        ? 'bg-[#059669] hover:bg-[#047857]'
                        : 'bg-[#DC2626] hover:bg-[#B91C1C]'
                  }`}
                >
                  {active ? 'Aktif' : 'Nonaktif'}
                </button>
              </div>
            );
          })}
        </div>
      </section>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2 items-start">
        <PengaturanFormPanel
          storageKey="pengaturan/aplikasi"
          title="Pengaturan Aplikasi"
          subtitle="Mengatur identitas judul admin, zona waktu jam live, sebutan desa, dan mode pemeliharaan publik."
          fields={[
            {
              key: 'title',
              label: 'Judul Aplikasi Admin',
              defaultValue: DEFAULT_APP_SETTINGS.title,
              type: 'text',
              description: 'Tampil pada sidebar admin, halaman login admin, dan judul tab browser.',
            },
            {
              key: 'timezone',
              label: 'Zona Waktu',
              defaultValue: DEFAULT_APP_SETTINGS.timezone,
              type: 'select',
              options: TIMEZONE_OPTIONS,
              description: 'Digunakan otomatis oleh jam real-time pada portal publik.',
            },
            {
              key: 'sebutanDesa',
              label: 'Sebutan Desa',
              defaultValue: DEFAULT_APP_SETTINGS.sebutanDesa,
              type: 'select',
              options: SEBUTAN_DESA_OPTIONS,
              description: 'Menyesuaikan label Desa/Kelurahan/Nagari di portal, layanan, dan kop cetak.',
            },
            {
              key: 'maintenance',
              label: 'Mode Pemeliharaan',
              defaultValue: DEFAULT_APP_SETTINGS.maintenance,
              type: 'choice',
              options: ['Nonaktif', 'Aktif'],
              description: 'Saat Aktif, halaman publik menampilkan layar pemeliharaan sementara panel Admin tetap dapat diakses.',
            },
          ]}
          onNotify={onNotify}
        />

        <PengaturanFormPanel
          storageKey="layanan-mandiri/pengaturan-mandiri"
          title="Pengaturan Layanan Mandiri"
          subtitle="Perubahan tombol pilihan langsung diterapkan otomatis ke halaman publik dan akses warga."
          fields={[
            {
              key: 'tampilWeb',
              label: 'Tampilkan di Website Publik',
              defaultValue: DEFAULT_MANDIRI_SETTINGS.tampilWeb,
              type: 'choice',
              options: ['Ya', 'Tidak'],
              description: 'Jika Tidak, fitur Layanan Mandiri disembunyikan dari publik dan halaman warga tidak dapat dibuka.',
            },
            {
              key: 'daftarMandiri',
              label: 'Izinkan Pendaftaran Mandiri',
              defaultValue: DEFAULT_MANDIRI_SETTINGS.daftarMandiri,
              type: 'choice',
              options: ['Ya', 'Tidak'],
              description: 'Jika Tidak, fitur pendaftaran mandiri dan bantuan reset PIN mandiri dinonaktifkan.',
            },
            {
              key: 'pesanLogin',
              label: 'Teks Informasi Login',
              defaultValue: DEFAULT_MANDIRI_SETTINGS.pesanLogin,
              type: 'textarea',
              description: 'Ditampilkan pada panel kiri halaman masuk Layanan Mandiri.',
            },
          ]}
          onNotify={onNotify}
        />
      </div>
    </div>
  );
}

// === 8. Pengaturan -> QR Code ===
export function QrCodePanel({ onNotify }: { onNotify: (m: string) => void }) {
  const { state } = usePortal();
  const [content, setContent] = useState(
    typeof window !== 'undefined' ? window.location.origin : 'https://desa.id'
  );
  const cells = Array.from({ length: 49 }, (_, i) => {
    const code = content.charCodeAt(i % Math.max(1, content.length)) || 1;
    return (code * (i + 7)) % 3 !== 0;
  });

  return (
    <section className="rounded-sm border border-slate-200 border-t-[3px] border-t-[#00c0ef] bg-white p-5 max-w-xl space-y-4">
      <h2 className="text-sm font-bold text-slate-900 pb-2 border-b border-slate-200">
        Generator Kode QR Verifikasi Surat / Website
      </h2>
      <div className="space-y-2 text-xs">
        <label className="block font-semibold text-slate-700">Isi Tautan / Kode Verifikasi</label>
        <input
          type="text"
          value={content}
          onChange={(e) => setContent(e.target.value)}
          className="w-full rounded-sm border border-slate-300 px-3 py-2 font-mono text-xs"
        />
      </div>
      <div className="flex flex-wrap items-center gap-5 rounded-sm border border-slate-200 bg-slate-50 p-4">
        <div
          className="grid grid-cols-7 gap-0.5 bg-white p-2 border border-slate-300 w-32 h-32 shrink-0"
          aria-label="Pratinjau pola QR Code"
        >
          {cells.map((filled, idx) => (
            <span
              key={idx}
              className={filled ? 'bg-slate-900' : 'bg-white'}
            />
          ))}
        </div>
        <div className="space-y-2 text-xs">
          <p className="font-bold text-slate-900">{state.identity.namaDesa}</p>
          <p className="font-mono text-[11px] text-slate-600 break-all">{content}</p>
          <button
            type="button"
            onClick={() => {
              navigator.clipboard?.writeText(content);
              onNotify('Tautan QR Code disalin ke clipboard.');
            }}
            className="inline-flex items-center gap-1.5 rounded-sm bg-[#605ca8] px-3 py-1.5 font-semibold text-white hover:bg-[#555299]"
          >
            <Copy className="h-3.5 w-3.5" />
            <span>Salin Tautan</span>
          </button>
        </div>
      </div>
    </section>
  );
}

// === 9. Satu Data -> Token & Akses API ===
export function TokenSatuDataPanel({ onNotify }: { onNotify: (m: string) => void }) {
  const [role, setRole] = useState('Read Only');
  const [tokens, setTokens] = useState<{ id: string; label: string; role: string; token: string }[]>(() => {
    try {
      const saved = localStorage.getItem('opensid_satu_data_tokens_v1');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const generateToken = () => {
    const rand = Math.random().toString(36).slice(2, 12).toUpperCase();
    const next = [
      { id: `tk-${Date.now()}`, label: `Token ${tokens.length + 1}`, role, token: `OSD-${rand}-2607` },
      ...tokens,
    ];
    setTokens(next);
    localStorage.setItem('opensid_satu_data_tokens_v1', JSON.stringify(next));
    onNotify('Token API Satu Data baru berhasil dibuat.');
  };

  return (
    <section className="rounded-sm border border-slate-200 border-t-[3px] border-t-[#00c0ef] bg-white p-4 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
        <h2 className="text-sm font-bold text-slate-900">Token & Akses API Satu Data</h2>
        <div className="flex items-center gap-2 text-xs">
          <select value={role} onChange={(e) => setRole(e.target.value)} className="rounded-sm border border-slate-300 bg-white px-2.5 py-1.5">
            <option>Read Only</option>
            <option>Full Sync</option>
          </select>
          <button
            type="button"
            onClick={generateToken}
            className="inline-flex items-center gap-1.5 rounded-sm bg-[#00a65a] px-3 py-1.5 font-semibold text-white hover:bg-[#008d4c]"
          >
            <KeyRound className="h-3.5 w-3.5" />
            <span>Buat Token Baru</span>
          </button>
        </div>
      </div>

      {tokens.length === 0 ? (
        <p className="py-8 text-center text-xs text-slate-500">
          Belum ada token API. Tekan <strong>Buat Token Baru</strong> untuk integrasi Satu Data.
        </p>
      ) : (
        <ul className="divide-y divide-slate-100 text-xs">
          {tokens.map((t) => (
            <li key={t.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
              <div>
                <p className="font-semibold text-slate-900">{t.label} · {t.role}</p>
                <p className="font-mono text-slate-600">{t.token}</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(t.token);
                  onNotify(`Token ${t.label} disalin.`);
                }}
                className="inline-flex items-center gap-1 rounded-sm border border-slate-300 bg-white px-2.5 py-1 font-semibold text-slate-700 hover:bg-slate-50"
              >
                <Copy className="h-3 w-3" />
                <span>Salin</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

// === 10. Buku Tamu -> Data Kepuasan ===
export function DataKepuasanPanel({ onNotify }: { onNotify: (m: string) => void }) {
  const [counts, setCounts] = useState<Record<string, number>>(() => {
    try {
      const saved = localStorage.getItem('opensid_buku_tamu_kepuasan_v1');
      if (saved) return JSON.parse(saved);
    } catch {
      // ignore
    }
    return { 'Sangat Puas': 42, Puas: 28, Cukup: 6, Kurang: 2 };
  });

  const total = Math.max(1, Object.values(counts).reduce((a, b) => a + b, 0));

  const addVote = (label: string) => {
    const next = { ...counts, [label]: (counts[label] ?? 0) + 1 };
    setCounts(next);
    localStorage.setItem('opensid_buku_tamu_kepuasan_v1', JSON.stringify(next));
    onNotify(`Penilaian "${label}" berhasil dicatat.`);
  };

  const rawTotal = Object.values(counts).reduce((a, b) => a + b, 0);
  const puasTotal = (counts['Sangat Puas'] ?? 0) + (counts['Puas'] ?? 0);
  const accentOrder: Array<'green' | 'blue' | 'amber' | 'red'> = ['green', 'blue', 'amber', 'red'];

  return (
    <div className="space-y-3">
      <ModuleSummaryCards
        items={Object.entries(counts).map(([label, val], idx) => ({
          label,
          value: val,
          subtitle: `${Math.round((val / total) * 100)}% dari ${formatNumberID(rawTotal)} responden`,
          accent: accentOrder[idx % accentOrder.length],
          highlight: idx === 0,
        }))}
      />
      <section className="rounded-sm border border-slate-200 border-t-[3px] border-t-[#00c0ef] bg-white p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2">
          <div>
            <h2 className="text-sm font-bold text-slate-900">Indeks Kepuasan Pengunjung Buku Tamu</h2>
            <p className="text-xs text-slate-500">
              Total responden: {formatNumberID(rawTotal)} pengunjung · Tingkat kepuasan:{' '}
              <strong className="text-[#00a65a]">{Math.round((puasTotal / total) * 100)}%</strong>
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {Object.keys(counts).map((label) => (
            <button
              key={label}
              type="button"
              onClick={() => addVote(label)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#605ca8] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#555299] transition-colors"
            >
              <ThumbsUp className="h-3.5 w-3.5" />
              <span>+1 {label}</span>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}

// === 11. Statistik Pengunjung Website (Ditampilkan di Beranda Admin) ===
export function PengunjungPanel() {
  const days = [
    { label: 'Senin', count: 142 },
    { label: 'Selasa', count: 168 },
    { label: 'Rabu', count: 129 },
    { label: 'Kamis', count: 194 },
    { label: 'Jumat', count: 215 },
    { label: 'Sabtu', count: 176 },
    { label: 'Minggu', count: 151 },
  ];
  const max = Math.max(...days.map((d) => d.count));
  const total = days.reduce((sum, d) => sum + d.count, 0);
  const average = Math.round(total / days.length);
  const peakDay = days.find((d) => d.count === max)?.label ?? '-';

  return (
    <section className="rounded-lg border border-[#E2E8F0] bg-[#FFFFFF] p-5 sm:p-6 space-y-4 shadow-[0_1px_3px_rgba(0,0,0,0.06),0_1px_2px_rgba(0,0,0,0.04)]">
      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#E2E8F0] pb-3">
        <div>
          <h2 className="font-display text-[20px] font-semibold text-[#0F172A] flex items-center gap-2">
            <Users className="h-5 w-5 text-[#0077B6]" aria-hidden="true" />
            <span>Statistika Pengunjung Website</span>
          </h2>
          <p className="font-mono text-[11px] text-[#475569] mt-0.5">
            Ringkasan kunjungan 7 hari terakhir
          </p>
        </div>
        <span className="inline-flex items-center rounded-full border border-[#90E0EF] bg-[#F0F7FF] px-3 py-1 font-mono text-[11px] font-semibold text-[#0077B6] tabular-nums">
          Total: {formatNumberID(total)} kunjungan
        </span>
      </div>

      <div className="grid grid-cols-3 gap-2.5">
        <div className="rounded-lg border border-[#E2E8F0] bg-[#FAFCFF] px-3 py-2.5">
          <div className="text-[10.5px] font-medium text-[#475569]">Total Minggu Ini</div>
          <div className="mt-0.5 font-mono text-base font-bold tabular-nums text-[#0F172A]">
            {formatNumberID(total)}
          </div>
        </div>
        <div className="rounded-lg border border-[#E2E8F0] bg-[#FAFCFF] px-3 py-2.5">
          <div className="text-[10.5px] font-medium text-[#475569]">Rata-rata / Hari</div>
          <div className="mt-0.5 font-mono text-base font-bold tabular-nums text-[#0F172A]">
            {formatNumberID(average)}
          </div>
        </div>
        <div className="rounded-lg border border-[#E2E8F0] bg-[#FAFCFF] px-3 py-2.5">
          <div className="text-[10.5px] font-medium text-[#475569]">Puncak</div>
          <div className="mt-0.5 font-display text-sm font-bold text-[#0077B6] truncate">
            {peakDay}
          </div>
        </div>
      </div>

      <div className="space-y-2.5 pt-1">
        {days.map((d) => {
          const isPeak = d.count === max;
          return (
            <div key={d.label} className="space-y-1 text-xs">
              <div className="flex justify-between">
                <span className={`font-medium ${isPeak ? 'text-[#0077B6] font-semibold' : 'text-[#475569]'}`}>
                  {d.label}
                </span>
                <span className="font-mono tabular-nums font-semibold text-[#0F172A]">
                  {formatNumberID(d.count)}
                </span>
              </div>
              <div className="h-2.5 w-full rounded-full bg-[#F0F7FF] overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all ${
                    isPeak ? 'bg-[#0077B6]' : 'bg-[#48CAE4]'
                  }`}
                  style={{ width: `${Math.round((d.count / max) * 100)}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

// === 12. Pengaturan Form Umum (mendukung choose button, select, textarea, text) ===
export interface SettingFieldConfig {
  key: string;
  label: string;
  defaultValue: string;
  type?: 'text' | 'textarea' | 'select' | 'choice';
  options?: readonly string[];
  description?: string;
}

export function PengaturanFormPanel({
  storageKey,
  title,
  subtitle,
  fields,
  onNotify,
}: {
  storageKey: string;
  title: string;
  subtitle?: string;
  fields: SettingFieldConfig[];
  onNotify: (m: string) => void;
}) {
  const [values, setValues] = useState<Record<string, string>>(() => {
    const init: Record<string, string> = {};
    for (const f of fields) init[f.key] = f.defaultValue;
    try {
      const saved = localStorage.getItem(`opensid_cfg_${storageKey}`);
      if (saved) {
        const parsed = JSON.parse(saved) as Record<string, string>;
        return { ...init, ...parsed };
      }
    } catch {
      // ignore
    }
    return init;
  });

  const updateAndPersist = (key: string, nextVal: string, label: string, notifyNow = false) => {
    const updated = { ...values, [key]: nextVal };
    setValues(updated);
    if (notifyNow) {
      saveSettingsForKey(storageKey, updated);
      onNotify(`${label} diubah ke "${nextVal}".`);
    }
  };

  const handleSave = (e: FormEvent) => {
    e.preventDefault();
    saveSettingsForKey(storageKey, values);
    onNotify(`Pengaturan "${title}" berhasil disimpan dan diterapkan.`);
  };

  return (
    <section className="rounded-lg border border-[#E2E8F0] border-t-[3px] border-t-[#0077B6] bg-[#FFFFFF] p-4 sm:p-5 shadow-[0_1px_3px_rgba(0,0,0,0.06),0_1px_2px_rgba(0,0,0,0.04)]">
      <div className="pb-2.5 mb-4 border-b border-[#E2E8F0]">
        <h2 className="text-sm font-bold text-[#0F172A]">{title}</h2>
        {subtitle && (
          <p className="mt-0.5 text-[11.5px] text-[#475569]">{subtitle}</p>
        )}
      </div>

      <form onSubmit={handleSave} className="space-y-4 text-xs">
        {fields.map((f) => {
          const currentVal = values[f.key] ?? f.defaultValue;

          if (f.type === 'choice' && f.options && f.options.length > 0) {
            return (
              <div key={f.key} className="space-y-1.5">
                <label className="block font-semibold text-[#0F172A]">{f.label}</label>
                <div
                  role="radiogroup"
                  aria-label={f.label}
                  className="inline-flex rounded-lg border border-[#CBD5E1] bg-[#FAFCFF] p-1 gap-1"
                >
                  {f.options.map((opt) => {
                    const selected = currentVal === opt;
                    const isPositive = opt === 'Ya' || opt === 'Nonaktif';
                    const activeClass = isPositive
                      ? 'bg-[#059669] text-white shadow-xs'
                      : opt === 'Aktif'
                        ? 'bg-[#D97706] text-white shadow-xs'
                        : 'bg-[#DC2626] text-white shadow-xs';
                    return (
                      <button
                        key={opt}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        onClick={() => updateAndPersist(f.key, opt, f.label, true)}
                        className={`min-h-[38px] min-w-[84px] rounded-md px-4 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0077B6] ${
                          selected
                            ? activeClass
                            : 'text-[#475569] hover:bg-[#F0F7FF] hover:text-[#0077B6]'
                        }`}
                      >
                        {opt}
                      </button>
                    );
                  })}
                </div>
                {f.description && (
                  <p className="text-[11px] text-[#475569]">{f.description}</p>
                )}
              </div>
            );
          }

          if (f.type === 'select' && f.options && f.options.length > 0) {
            return (
              <div key={f.key} className="space-y-1">
                <label className="block font-semibold text-[#0F172A]">{f.label}</label>
                <select
                  value={currentVal}
                  onChange={(e) => updateAndPersist(f.key, e.target.value, f.label, false)}
                  className="min-h-[42px] w-full rounded-lg border border-[#CBD5E1] bg-[#FFFFFF] px-3 py-2 text-sm text-[#0F172A] focus:border-[#0077B6] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0077B6]"
                >
                  {f.options.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
                {f.description && (
                  <p className="text-[11px] text-[#475569]">{f.description}</p>
                )}
              </div>
            );
          }

          if (f.type === 'textarea') {
            return (
              <div key={f.key} className="space-y-1">
                <label className="block font-semibold text-[#0F172A]">{f.label}</label>
                <textarea
                  rows={3}
                  value={currentVal}
                  onChange={(e) => updateAndPersist(f.key, e.target.value, f.label, false)}
                  className="w-full rounded-lg border border-[#CBD5E1] bg-[#FFFFFF] px-3 py-2 text-sm text-[#0F172A] focus:border-[#0077B6] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0077B6]"
                />
                {f.description && (
                  <p className="text-[11px] text-[#475569]">{f.description}</p>
                )}
              </div>
            );
          }

          return (
            <div key={f.key} className="space-y-1">
              <label className="block font-semibold text-[#0F172A]">{f.label}</label>
              <input
                type="text"
                value={currentVal}
                onChange={(e) => updateAndPersist(f.key, e.target.value, f.label, false)}
                className="min-h-[42px] w-full rounded-lg border border-[#CBD5E1] bg-[#FFFFFF] px-3 py-2 text-sm text-[#0F172A] focus:border-[#0077B6] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0077B6]"
              />
              {f.description && (
                <p className="text-[11px] text-[#475569]">{f.description}</p>
              )}
            </div>
          );
        })}

        <div className="pt-1">
          <button
            type="submit"
            className="min-h-[42px] rounded-lg bg-[#0077B6] px-5 py-2 text-xs font-semibold text-white hover:bg-[#006399] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0077B6] focus-visible:ring-offset-2"
          >
            Simpan Pengaturan
          </button>
        </div>
      </form>
    </section>
  );
}
