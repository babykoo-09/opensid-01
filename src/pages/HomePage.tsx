import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { Database, RotateCcw } from 'lucide-react';
import { usePortal } from '../context/PortalContext';
import { Header } from '../components/Header';
import { Navbar } from '../components/Navbar';
import { PublicTickerBar } from '../components/PublicTickerBar';
import { PublicHeroSlider } from '../components/PublicHeroSlider';
import { BeritaSection } from '../components/BeritaSection';
import { SidebarWidgets } from '../components/SidebarWidgets';
import { Footer } from '../components/Footer';
import { formatVillageDisplayName, useAppSettings } from '../utils/appSettings';
import { getThemeCssVars, useWebAppearance } from '../utils/webAppearance';

export function HomePage() {
  const { state, loadDummyData, resetToFreshInstall } = usePortal();
  const { app } = useAppSettings();
  const appearance = useWebAppearance();
  const location = useLocation();
  const incomingCategory = (location.state as { selectedCategory?: string } | null)?.selectedCategory;
  const [selectedCategory, setSelectedCategory] = useState<string>(incomingCategory ?? 'Semua');
  const [searchQuery, setSearchQuery] = useState<string>('');

  const villageTitle = formatVillageDisplayName(state.identity.namaDesa, app.sebutanDesa);

  useEffect(() => {
    if (incomingCategory) {
      setSelectedCategory(incomingCategory);
    }
  }, [incomingCategory]);

  const handleResetFilters = () => {
    setSelectedCategory('Semua');
    setSearchQuery('');
  };

  const handleLoadDummy = () => {
    loadDummyData();
    handleResetFilters();
  };

  const handleResetFresh = () => {
    resetToFreshInstall();
    handleResetFilters();
  };

  return (
    <div
      className="public-themed min-h-screen flex flex-col bg-[#FAFCFF] text-[#0F172A]"
      style={getThemeCssVars(appearance.theme)}
    >
      <Header
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        onSearchSubmit={(q) => setSearchQuery(q)}
      />

      <Navbar onResetFilter={handleResetFilters} />

      <PublicTickerBar
        ticker={appearance.ticker}
        primaryColor={appearance.theme.primaryColor}
      />

      <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 sm:px-6 pt-5 pb-8 space-y-6">
        {/* Hero Slider controlled from Admin Web -> Tampilan */}
        <PublicHeroSlider
          slider={appearance.slider}
          theme={appearance.theme}
          villageTitle={villageTitle}
        />

        {/* Single soft info demo mode banner */}
        <div className="flex flex-col gap-3 rounded-lg border border-[#90E0EF] bg-[#F0F7FF] px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs sm:text-sm text-[#475569]">
            {state.mode === 'fresh' ? (
              <span>
                Tampilan saat ini:{' '}
                <strong className="font-semibold text-[#0F172A]">
                  Kondisi Awal
                </strong>
                . Belum ada data desa yang diisi.
              </span>
            ) : (
              <span>
                Tampilan saat ini:{' '}
                <strong className="font-semibold text-[#0F172A]">
                  Contoh Data ({state.identity.namaDesa})
                </strong>
                . Data tersimpan lokal di peramban.
              </span>
            )}
          </p>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {state.mode === 'fresh' ? (
              <button
                type="button"
                onClick={handleLoadDummy}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border-[1.5px] border-[#0077B6] bg-[#FFFFFF] px-3.5 text-xs font-semibold text-[#0077B6] hover:bg-[#E0EFFF] transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0077B6] focus-visible:ring-offset-2 focus-visible:ring-offset-[#F0F7FF]"
              >
                <Database className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Muat Contoh Data Dummy</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={handleResetFresh}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border-[1.5px] border-[#0077B6] bg-[#FFFFFF] px-3.5 text-xs font-semibold text-[#0077B6] hover:bg-[#E0EFFF] transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0077B6] focus-visible:ring-offset-2 focus-visible:ring-offset-[#F0F7FF]"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Reset ke Kondisi Awal</span>
              </button>
            )}
          </div>
        </div>

        {/* 2-Column Content-First Layout */}
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_340px] items-start">
          <div className="min-w-0">
            <BeritaSection
              articles={state.articles}
              categories={state.categories}
              selectedCategory={selectedCategory}
              searchQuery={searchQuery}
              onSelectCategory={setSelectedCategory}
              onClearFilters={handleResetFilters}
            />
          </div>

          <div className="min-w-0">
            <SidebarWidgets
              selectedCategory={selectedCategory}
              onSelectCategory={(cat) => {
                setSelectedCategory(cat);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
            />
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
