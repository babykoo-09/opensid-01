import type { Official, VillageIdentity } from '../data/initialSeed';
import { useAppSettings } from '../utils/appSettings';
import {
  interpolateTemplateText,
  resolveVillageLetterIdentity,
  type LetterTemplate,
  type PaperSize,
} from '../utils/letterTemplates';
import { OpenSidLogo } from './OpenSidLogo';

interface FormalLetterPreviewProps {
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

function FormattedBlocks({ text }: { text: string }) {
  if (!text.trim()) return null;
  const blocks = text
    .replace(/\r\n/g, '\n')
    .split(/\n{2,}/)
    .map((b) => b.trim())
    .filter(Boolean);

  return (
    <>
      {blocks.map((block, bIdx) => {
        const lines = block.split('\n');
        const isKv =
          lines.length >= 2 && lines.every((l) => l.includes(':') && l.indexOf(':') < 34);
        if (isKv) {
          return (
            <table key={`kv-${bIdx}`} className="w-[calc(100%-1.5rem)] text-[12.5px] leading-[1.6] my-2 ml-6">
              <tbody>
                {lines.map((line, lIdx) => {
                  const sepIdx = line.indexOf(':');
                  const lbl = line.slice(0, sepIdx).trim();
                  const val = line.slice(sepIdx + 1).trim();
                  return (
                    <tr key={`row-${bIdx}-${lIdx}`}>
                      <td className="w-[185px] py-0.5 align-top">{lbl}</td>
                      <td className="w-4 py-0.5 align-top text-center">:</td>
                      <td className="py-0.5 align-top">{val || '-'}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          );
        }
        return (
          <p key={`p-${bIdx}`} className="text-[12.5px] leading-[1.7] text-justify indent-8">
            {lines.map((line, lIdx) => (
              <span key={`l-${bIdx}-${lIdx}`}>
                {line}
                {lIdx < lines.length - 1 && <br />}
              </span>
            ))}
          </p>
        );
      })}
    </>
  );
}

export function FormalLetterPreview({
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
}: FormalLetterPreviewProps) {
  const { app } = useAppSettings();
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
  const namaDesa = namaDesaDisplay;

  const pembukaText = interpolateTemplateText(template.paragrafPembuka, variables);
  const isiText = interpolateTemplateText(template.paragrafIsi, variables);
  const penutupText = interpolateTemplateText(template.paragrafPenutup, variables);
  const tembusanLines = (template.tembusan ?? '')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

  return (
    <article
      className={`mx-auto min-w-[600px] max-w-[794px] bg-white px-10 py-9 text-slate-900 shadow-md border border-slate-200 font-serif ${
        paperSize === 'F4' ? 'min-h-[1040px]' : 'min-h-[920px]'
      }`}
    >
      {/* Official Kop Surat */}
      {showKop && (
        <>
          <header className="flex items-center gap-4 pb-2.5 border-b-[3px] border-slate-900">
            {showLogo && (
              <div className="h-[74px] w-[74px] shrink-0 flex items-center justify-center">
                {logoUrl ? (
                  <img
                    src={logoUrl}
                    alt={`Lambang ${fullVillageLabel}`}
                    className="h-[72px] w-[72px] object-contain"
                  />
                ) : (
                  <OpenSidLogo className="h-[64px] w-[64px]" />
                )}
              </div>
            )}
            <div className={`flex-1 text-center leading-tight ${showLogo ? 'pr-8' : ''}`}>
              {kabupatenHeading && (
                <p className="text-[13px] font-semibold uppercase tracking-[0.06em]">
                  {kabupatenHeading}
                </p>
              )}
              {kecamatanHeading && (
                <p className="text-[13px] font-semibold uppercase tracking-[0.06em]">
                  {kecamatanHeading}
                </p>
              )}
              <h1 className="text-[19px] font-bold uppercase tracking-[0.07em] mt-0.5">
                Pemerintah {sebutanDesa} {namaDesa}
              </h1>
              {(contactLine1 || contactLine2) && (
                <p className="mt-1 text-[10.5px] font-sans text-slate-700 leading-snug">
                  {contactLine1}
                  {contactLine1 && contactLine2 && <br />}
                  {contactLine2}
                </p>
              )}
            </div>
          </header>
          <div className="border-t border-slate-900 mt-[2px] mb-6" />
        </>
      )}

      {/* Letter Title & Number */}
      <div className="text-center mb-6">
        <h2 className="text-[15.5px] font-bold uppercase underline underline-offset-4 tracking-wide">
          {template.judulHeader || template.nama}
        </h2>
        <p className="mt-1 text-[12px] font-sans">
          Nomor: <span className="font-mono font-semibold">{nomorSurat}</span>
        </p>
        {lampiranText?.trim() && (
          <p className="mt-0.5 text-[11px] font-sans text-slate-700">
            Lampiran: {lampiranText.trim()}
          </p>
        )}
      </div>

      {/* Body Content */}
      <div className="space-y-3 text-[12.5px] leading-[1.7]">
        <FormattedBlocks text={pembukaText} />

        {template.includeBiodataTable && (
          <table className="w-[calc(100%-1.5rem)] text-[12.5px] leading-[1.6] my-2 ml-6">
            <tbody>
              {[
                ['Nama Lengkap', biodata.namaPemohon || '-', true],
                ['NIK', biodata.nik || '-', false],
                ['Tempat / Tanggal Lahir', biodata.tempatTanggalLahir || '-', false],
                ['Jenis Kelamin', biodata.jenisKelamin || '-', false],
                ['Agama', biodata.agama || '-', false],
                ['Status Perkawinan', biodata.statusKawin || '-', false],
                ['Pekerjaan', biodata.pekerjaan || '-', false],
                ['Alamat', biodata.alamatLengkap || '-', false],
              ].map(([label, val, bold]) => (
                <tr key={String(label)}>
                  <td className="w-[185px] py-0.5 align-top">{label}</td>
                  <td className="w-4 py-0.5 align-top text-center">:</td>
                  <td className={`py-0.5 align-top ${bold ? 'font-bold uppercase' : ''}`}>{val}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        <FormattedBlocks text={isiText} />
        <FormattedBlocks text={penutupText} />
      </div>

      {/* Signatures */}
      <footer className="mt-11 grid grid-cols-[1fr_240px] items-end gap-6 text-[12px]">
        {showDualSignature ? (
          <div className="text-center leading-snug">
            <p className="text-[11.5px]">&nbsp;</p>
            <p className="font-semibold">
              {template.labelTtdKiri || 'Pemohon / Yang Bersangkutan'}
            </p>
            <div className="h-[72px]" />
            <p className="font-bold underline uppercase tracking-wide">
              {biodata.namaPemohon || '( ........................ )'}
            </p>
          </div>
        ) : (
          <div className="flex items-center gap-3 font-sans text-[10px] text-slate-500 leading-relaxed">
            {qrDataUrl && (
              <div className="shrink-0 text-center">
                <img
                  src={qrDataUrl}
                  alt="QR Validasi Surat"
                  className="h-[68px] w-[68px] border border-slate-300 bg-white p-0.5"
                />
                <p className="mt-0.5 text-[8.5px] text-slate-500">Scan Validasi</p>
              </div>
            )}
            <div>
              {archiveTicket && (
                <p>
                  No. Registrasi Arsip:{' '}
                  <strong className="font-mono text-slate-700">{archiveTicket}</strong>
                </p>
              )}
              <p>Dokumen resmi diterbitkan melalui sistem layanan administrasi</p>
              <p>
                Pemerintah {fullVillageLabel}{kecamatan ? `, Kec. ${kecamatan}` : ''}.
              </p>
              {qrDataUrl && (
                <p className="text-[9.5px] text-slate-600">
                  Keaslian surat dapat diverifikasi melalui QR Code di samping.
                </p>
              )}
            </div>
          </div>
        )}

        <div className="text-center leading-snug">
          <p>
            {namaDesa}, {tanggalSuratFormatted}
          </p>
          {penandatanganJabatan === 'Sekretaris Desa' && (
            <p className="text-[11.5px]">
              a.n. Kepala {sebutanDesa} {namaDesa}
            </p>
          )}
          <p className="font-semibold">
            {penandatanganJabatan === 'Kepala Desa'
              ? `Kepala ${sebutanDesa} ${namaDesa}`
              : `Sekretaris ${sebutanDesa}`}
          </p>
          <div className="h-[72px]" />
          <p className="font-bold underline uppercase tracking-wide">
            {penandatanganJabatan === 'Kepala Desa' ? kepalaDesa : sekretarisDesa}
          </p>
          {penandatanganJabatan === 'Kepala Desa' && nipKepalaDesa && (
            <p className="text-[11px] font-sans mt-0.5">NIP. {nipKepalaDesa}</p>
          )}
          {penandatanganJabatan === 'Sekretaris Desa' && niapSekdes && (
            <p className="text-[11px] font-sans mt-0.5">NIAP. {niapSekdes}</p>
          )}
        </div>
      </footer>

      {showDualSignature && qrDataUrl && (
        <div className="mt-4 flex items-center gap-2.5 font-sans text-[10px] text-slate-600">
          <img
            src={qrDataUrl}
            alt="QR Validasi Surat"
            className="h-[58px] w-[58px] border border-slate-300 bg-white p-0.5"
          />
          <div className="leading-snug">
            <p className="font-bold text-slate-800">QR Validasi Surat Resmi</p>
            {archiveTicket && (
              <p>
                No. Arsip: <strong className="font-mono">{archiveTicket}</strong>
              </p>
            )}
            <p>Pemerintah {fullVillageLabel}</p>
          </div>
        </div>
      )}

      {tembusanLines.length > 0 && (
        <div className="mt-6 text-[10.5px] leading-snug text-slate-800">
          <p className="font-bold underline mb-0.5">Tembusan:</p>
          {tembusanLines.map((line, idx) => (
            <p key={idx}>{line}</p>
          ))}
        </div>
      )}
    </article>
  );
}
