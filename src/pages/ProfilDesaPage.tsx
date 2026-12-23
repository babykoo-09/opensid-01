import { Link, useNavigate } from 'react-router-dom';
import { Building2, Users } from 'lucide-react';
import { usePortal } from '../context/PortalContext';
import { Header } from '../components/Header';
import { Navbar } from '../components/Navbar';
import { SidebarWidgets } from '../components/SidebarWidgets';
import { Footer } from '../components/Footer';
import { PublicTickerBar } from '../components/PublicTickerBar';
import { getThemeCssVars, useWebAppearance } from '../utils/webAppearance';
import { useAppSettings } from '../utils/appSettings';

export function ProfilDesaPage() {
  const { state } = usePortal();
  const { app } = useAppSettings();
  const appearance = useWebAppearance();
  const navigate = useNavigate();

  const sebutan = app.sebutanDesa || 'Desa';

  const identityRows = [
    { label: `Nama ${sebutan}`, value: state.identity.namaDesa, mono: false },
    { label: `Kode ${sebutan}`, value: state.identity.kodeDesa, mono: true },
    { label: `Kode BPS ${sebutan}`, value: state.identity.kodeBpsDesa, mono: true },
    { label: 'Kecamatan', value: state.identity.kecamatan, mono: false },
    { label: 'Kabupaten', value: state.identity.kabupaten, mono: false },
    { label: 'Provinsi', value: state.identity.provinsi, mono: false },
    { label: `Alamat Kantor ${sebutan}`, value: state.identity.alamatKantor, mono: false },
    { label: `Kepala ${sebutan}`, value: state.identity.namaKepalaDesa, mono: false },
    { label: 'Luas Wilayah', value: state.identity.luasWilayah, mono: true },
    { label: 'Topografi', value: state.identity.topografi, mono: false },
    { label: 'Jam Layanan', value: state.identity.jamLayanan, mono: false },
  ];

  return (
    <div
      className="public-themed min-h-screen flex flex-col bg-[#FAFCFF]"
      style={getThemeCssVars(appearance.theme)}
    >
      <Header />
      <Navbar />
      <PublicTickerBar ticker={appearance.ticker} primaryColor={appearance.theme.primaryColor} />

      <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 sm:px-6 pt-5 pb-10">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_340px] items-start">
          <div className="min-w-0 space-y-5">
            {/* Identitas Umum */}
            <section className="rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-5 sm:p-6 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
              <div className="mb-4 border-b border-[#E2E8F0] pb-3.5 flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-display text-[20px] font-bold tracking-tight text-[#0F172A]">
                  Profil {sebutan}
                </h2>
                <Link
                  to="/"
                  className="text-xs font-semibold text-[#0077B6] hover:underline"
                >
                  Kembali ke Beranda
                </Link>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-sm border border-[#E2E8F0] rounded-lg overflow-hidden">
                  <tbody>
                    {identityRows.map((row, idx) => (
                      <tr
                        key={row.label}
                        className={
                          idx % 2 === 0
                            ? 'bg-[#FFFFFF] border-b border-[#E2E8F0] last:border-b-0'
                            : 'bg-[#F0F7FF]/60 border-b border-[#E2E8F0] last:border-b-0'
                        }
                      >
                        <th
                          scope="row"
                          className="w-1/3 min-w-[150px] px-4 py-2.5 text-left font-semibold text-[#475569]"
                        >
                          {row.label}
                        </th>
                        <td className="w-4 px-1 py-2.5 text-[#475569]">:</td>
                        <td
                          className={`px-4 py-2.5 text-[#0F172A] ${
                            row.mono ? 'font-mono tabular-nums text-[13px]' : ''
                          }`}
                        >
                          {row.value || '-'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            {/* Ekologi, Internet & Adat */}
            <section className="rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-5 sm:p-6 space-y-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
              <div className="border-b border-[#E2E8F0] pb-3.5">
                <h2 className="font-display text-[20px] font-bold tracking-tight text-[#0F172A]">
                  Ekologi, Internet &amp; Adat
                </h2>
              </div>

              {[
                {
                  title: 'EKOLOGI',
                  rows: [
                    { label: 'Jenis Tanah', value: state.identity.jenisTanah },
                    { label: 'Topografi', value: state.identity.topografi },
                    { label: 'Sumber Daya Alam', value: state.identity.sumberDayaAlam },
                    { label: 'Flora Fauna', value: state.identity.floraFauna },
                    { label: 'Rawan Bencana', value: state.identity.rawanBencana },
                    { label: 'Kearifan Lokal', value: state.identity.kearifanLokal },
                  ],
                },
                {
                  title: 'INTERNET',
                  rows: [
                    { label: 'Jenis Jaringan', value: state.identity.jenisJaringan },
                    { label: 'Provider Internet', value: state.identity.providerInternet },
                    { label: 'Cakupan Wilayah', value: state.identity.cakupanWilayahInternet },
                    { label: 'Kecepatan Internet', value: state.identity.kecepatanInternet },
                    { label: 'Akses Publik', value: state.identity.aksesPublikInternet },
                  ],
                },
                {
                  title: 'ADAT',
                  rows: [
                    { label: 'Status Desa', value: state.identity.statusDesaAdat || 'Adat' },
                    { label: 'Lembaga Adat', value: state.identity.lembagaAdat },
                    { label: 'Struktur Adat', value: state.identity.strukturAdat },
                    { label: 'Wilayah Adat', value: state.identity.wilayahAdat },
                    { label: 'Peraturan Adat', value: state.identity.peraturanAdat },
                    { label: 'Regulasi Penetapan Desa Adat', value: state.identity.regulasiDesaAdat },
                    {
                      label: 'Dokumen Regulasi Penetapan Desa Adat',
                      value: state.identity.dokumenRegulasiAdatNama,
                      downloadUrl: state.identity.dokumenRegulasiAdatUrl,
                    },
                  ],
                },
              ].map((group) => (
                <div key={group.title} className="overflow-x-auto">
                  <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-[#0077B6]">
                    {group.title}
                  </h3>
                  <table className="w-full text-sm border border-[#E2E8F0] rounded-lg overflow-hidden">
                    <tbody>
                      {group.rows.map((row, idx) => (
                        <tr
                          key={row.label}
                          className={
                            idx % 2 === 0
                              ? 'bg-[#FFFFFF] border-b border-[#E2E8F0] last:border-b-0'
                              : 'bg-[#F0F7FF]/60 border-b border-[#E2E8F0] last:border-b-0'
                          }
                        >
                          <th
                            scope="row"
                            className="w-1/3 min-w-[160px] px-4 py-2.5 text-left font-semibold text-[#475569]"
                          >
                            {row.label}
                          </th>
                          <td className="w-4 px-1 py-2.5 text-[#475569]">:</td>
                          <td className="px-4 py-2.5 text-[#0F172A]">
                            {'downloadUrl' in row && row.downloadUrl ? (
                              <a
                                href={row.downloadUrl}
                                download={row.value || 'regulasi-desa-adat'}
                                className="font-semibold text-[#0077B6] hover:underline"
                              >
                                {row.value || 'Unduh Dokumen Regulasi'}
                              </a>
                            ) : (
                              row.value || '-'
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ))}
            </section>

            {/* Visi Misi & Sejarah */}
            <section className="rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-5 sm:p-6 space-y-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
              <div className="border-b border-[#E2E8F0] pb-3.5">
                <h2 className="font-display text-[20px] font-bold tracking-tight text-[#0F172A]">
                  Visi, Misi &amp; Sejarah
                </h2>
              </div>

              {!state.identity.visi && !state.identity.misi && !state.identity.sejarah ? (
                <div className="rounded-lg border border-[#E2E8F0] bg-[#F0F7FF] px-6 py-10 text-center">
                  <Building2 className="mx-auto h-7 w-7 text-[#0077B6]" aria-hidden="true" />
                  <p className="mt-2 font-display text-sm font-semibold text-[#0F172A]">
                    Profil desa belum dilengkapi
                  </p>
                  <p className="mt-1 text-xs text-[#475569]">
                    Perbarui visi, misi, dan sejarah desa melalui panel Admin &rsaquo; Info Desa &rsaquo; Identitas Desa.
                  </p>
                </div>
              ) : (
                <div className="space-y-4 text-sm leading-relaxed text-[#0F172A]">
                  {state.identity.visi && (
                    <div>
                      <h3 className="font-display font-bold text-[#0F172A] mb-1">Visi</h3>
                      <p className="text-[#475569]">{state.identity.visi}</p>
                    </div>
                  )}
                  {state.identity.misi && (
                    <div>
                      <h3 className="font-display font-bold text-[#0F172A] mb-1">Misi</h3>
                      <p className="whitespace-pre-line text-[#475569]">{state.identity.misi}</p>
                    </div>
                  )}
                  {state.identity.sejarah && (
                    <div>
                      <h3 className="font-display font-bold text-[#0F172A] mb-1">Sejarah Singkat</h3>
                      <p className="text-[#475569]">{state.identity.sejarah}</p>
                    </div>
                  )}
                </div>
              )}
            </section>

            {/* Aparatur Desa */}
            <section className="rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-5 sm:p-6 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
              <div className="mb-4 border-b border-[#E2E8F0] pb-3.5">
                <h2 className="font-display text-[20px] font-bold tracking-tight text-[#0F172A]">
                  Aparatur {sebutan}
                </h2>
              </div>

              {state.officials.length === 0 ? (
                <div className="rounded-lg border border-dashed border-[#CBD5E1] bg-[#F8FAFC] px-6 py-10 text-center">
                  <Users className="mx-auto h-7 w-7 text-[#0077B6]" aria-hidden="true" />
                  <p className="mt-2 text-sm text-[#475569]">
                    Daftar aparatur {sebutan.toLowerCase()} belum tersedia.
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm border border-[#E2E8F0] rounded-lg overflow-hidden">
                    <thead className="bg-[#F0F7FF]">
                      <tr className="border-b border-[#E2E8F0] text-xs font-semibold uppercase tracking-[0.04em] text-[#475569]">
                        <th className="py-2.5 px-4">Nama</th>
                        <th className="py-2.5 px-4">Jabatan</th>
                        <th className="py-2.5 px-4">NIAP</th>
                        <th className="py-2.5 px-4">Kehadiran</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E2E8F0]">
                      {state.officials.map((off) => {
                        const statusColor =
                          off.status === 'Hadir'
                            ? 'text-[#059669]'
                            : off.status === 'Dinas Luar'
                              ? 'text-[#B45309]'
                              : 'text-[#64748B]';
                        return (
                          <tr key={off.id} className="hover:bg-[#F8FAFC] transition-colors">
                            <td className="py-3 px-4 font-semibold text-[#0F172A]">
                              {off.nama}
                            </td>
                            <td className="py-3 px-4 text-[#475569]">{off.jabatan}</td>
                            <td className="py-3 px-4 font-mono text-xs tabular-nums text-[#475569]">
                              {off.niap}
                            </td>
                            <td className={`py-3 px-4 text-xs font-semibold ${statusColor}`}>
                              {off.status}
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

          <div className="min-w-0">
            <SidebarWidgets
              selectedCategory="Semua"
              onSelectCategory={(cat) =>
                navigate('/', { state: { selectedCategory: cat } })
              }
            />
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
