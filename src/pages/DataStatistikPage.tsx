import { Link, useNavigate } from 'react-router-dom';
import { BarChart3 } from 'lucide-react';
import { usePortal } from '../context/PortalContext';
import { Header } from '../components/Header';
import { Navbar } from '../components/Navbar';
import { SidebarWidgets } from '../components/SidebarWidgets';
import { Footer } from '../components/Footer';
import { PublicTickerBar } from '../components/PublicTickerBar';
import { formatNumberID } from '../utils/formatters';
import { getThemeCssVars, useWebAppearance } from '../utils/webAppearance';

export function DataStatistikPage() {
  const { state } = usePortal();
  const appearance = useWebAppearance();
  const navigate = useNavigate();

  const maxAge = Math.max(
    1,
    ...state.population.kelompokUsia.map((item) => item.jumlah)
  );
  const totalGender = Math.max(
    1,
    state.population.lakiLaki + state.population.perempuan
  );
  const malePct = Math.round((state.population.lakiLaki / totalGender) * 100);
  const femalePct = 100 - malePct;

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
            {/* Summary KPIs */}
            <section className="rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-5 sm:p-6 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
              <div className="mb-4 border-b border-[#E2E8F0] pb-3.5 flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-display text-[20px] font-bold tracking-tight text-[#0F172A]">
                  Data Statistik Kependudukan
                </h2>
                <Link
                  to="/"
                  className="text-xs font-semibold text-[#0077B6] hover:underline"
                >
                  Kembali ke Beranda
                </Link>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="rounded-lg border border-[#90E0EF] bg-[#F0F7FF] p-4">
                  <div className="text-xs font-semibold text-[#475569]">Total Penduduk</div>
                  <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-[#0077B6]">
                    {formatNumberID(state.population.total)}
                  </div>
                </div>
                <div className="rounded-lg border border-[#E2E8F0] bg-[#FAFCFF] p-4">
                  <div className="text-xs font-semibold text-[#475569]">Laki-laki</div>
                  <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-[#0F172A]">
                    {formatNumberID(state.population.lakiLaki)}
                  </div>
                </div>
                <div className="rounded-lg border border-[#E2E8F0] bg-[#FAFCFF] p-4">
                  <div className="text-xs font-semibold text-[#475569]">Perempuan</div>
                  <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-[#0F172A]">
                    {formatNumberID(state.population.perempuan)}
                  </div>
                </div>
                <div className="rounded-lg border border-[#E2E8F0] bg-[#FAFCFF] p-4">
                  <div className="text-xs font-semibold text-[#475569]">Kepala Keluarga</div>
                  <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-[#0F172A]">
                    {formatNumberID(state.population.kepalaKeluarga)}
                  </div>
                </div>
              </div>

              {state.population.total === 0 ? (
                <div className="mt-5 rounded-lg border border-[#E2E8F0] bg-[#F0F7FF] px-6 py-12 text-center">
                  <BarChart3 className="mx-auto h-7 w-7 text-[#0077B6]" aria-hidden="true" />
                  <p className="mt-2 font-display text-sm font-semibold text-[#0F172A]">
                    Maaf, belum ada data
                  </p>
                  <p className="mt-1 text-xs text-[#475569]">
                    Statistik kependudukan belum diisi. Muat contoh data dummy di beranda atau isi melalui panel Admin.
                  </p>
                </div>
              ) : (
                <div className="mt-6 space-y-6">
                  {/* Gender ratio bar */}
                  <div>
                    <div className="flex items-center justify-between text-xs font-semibold text-[#475569] mb-2">
                      <span className="inline-flex items-center gap-1.5">
                        <span className="h-2.5 w-2.5 rounded-full bg-[#0077B6]" aria-hidden="true" />
                        Laki-laki (<span className="font-mono tabular-nums">{malePct}%</span>)
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <span className="h-2.5 w-2.5 rounded-full bg-[#48CAE4]" aria-hidden="true" />
                        Perempuan (<span className="font-mono tabular-nums">{femalePct}%</span>)
                      </span>
                    </div>
                    <div className="flex h-3 w-full overflow-hidden rounded-full bg-[#E2E8F0]">
                      <div
                        className="bg-[#0077B6] transition-all duration-300"
                        style={{ width: `${malePct}%` }}
                      />
                      <div
                        className="bg-[#48CAE4] transition-all duration-300"
                        style={{ width: `${femalePct}%` }}
                      />
                    </div>
                  </div>

                  {/* Age groups */}
                  {state.population.kelompokUsia.length > 0 && (
                    <div>
                      <h3 className="font-display text-base font-semibold text-[#0F172A] mb-3">
                        Sebaran Berdasarkan Kelompok Usia
                      </h3>
                      <div className="space-y-3">
                        {state.population.kelompokUsia.map((item) => {
                          const pct = Math.max(
                            4,
                            Math.round((item.jumlah / maxAge) * 100)
                          );
                          return (
                            <div key={item.label} className="space-y-1">
                              <div className="flex items-center justify-between text-xs sm:text-sm">
                                <span className="text-[#475569]">{item.label}</span>
                                <span className="font-mono tabular-nums font-medium text-[#0F172A]">
                                  {formatNumberID(item.jumlah)} jiwa
                                </span>
                              </div>
                              <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#E2E8F0]">
                                <div
                                  className="h-full rounded-full bg-[#0077B6] transition-all duration-300"
                                  style={{ width: `${pct}%` }}
                                />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Dusun table */}
                  {state.population.dusun.length > 0 && (
                    <div>
                      <h3 className="font-display text-base font-semibold text-[#0F172A] mb-3">
                        Jumlah Penduduk per Dusun
                      </h3>
                      <div className="overflow-x-auto">
                        <table className="w-full text-left text-sm border border-[#E2E8F0] rounded-lg overflow-hidden">
                          <thead className="bg-[#F0F7FF]">
                            <tr className="border-b border-[#E2E8F0] text-xs font-semibold uppercase tracking-[0.04em] text-[#475569]">
                              <th className="px-4 py-2.5">No</th>
                              <th className="px-4 py-2.5">Nama Dusun</th>
                              <th className="px-4 py-2.5 text-right">Jumlah</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#E2E8F0]">
                            {state.population.dusun.map((d, idx) => (
                              <tr key={d.nama} className="hover:bg-[#F0F7FF]/60 transition-colors">
                                <td className="px-4 py-2.5 font-mono text-xs tabular-nums text-[#475569]">
                                  {idx + 1}
                                </td>
                                <td className="px-4 py-2.5 font-semibold text-[#0F172A]">
                                  {d.nama}
                                </td>
                                <td className="px-4 py-2.5 text-right font-mono text-xs tabular-nums font-medium text-[#0077B6]">
                                  {formatNumberID(d.jumlah)} jiwa
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}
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
