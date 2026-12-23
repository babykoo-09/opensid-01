import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react';
import type { WebSliderConfig, WebThemeConfig } from '../utils/webAppearance';
import { getRadiusPx } from '../utils/webAppearance';

interface PublicHeroSliderProps {
  slider: WebSliderConfig;
  theme: WebThemeConfig;
  villageTitle?: string;
  previewMode?: boolean;
}

export function PublicHeroSlider({
  slider,
  theme,
  villageTitle = 'Desa',
  previewMode = false,
}: PublicHeroSliderProps) {
  const activeSlides = slider.slides.filter((s) => s.active);
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (index >= activeSlides.length) {
      setIndex(0);
    }
  }, [activeSlides.length, index]);

  useEffect(() => {
    if (!slider.enabled || !slider.autoplay || activeSlides.length <= 1) return;
    const ms = Math.max(2, slider.intervalSec || 5) * 1000;
    const timer = window.setInterval(() => {
      setIndex((prev) => (prev + 1) % activeSlides.length);
    }, ms);
    return () => window.clearInterval(timer);
  }, [slider.enabled, slider.autoplay, slider.intervalSec, activeSlides.length]);

  if (!slider.enabled || activeSlides.length === 0) return null;

  const safeIndex = index % activeSlides.length;
  const slide = activeSlides[safeIndex];
  const radius = getRadiusPx(theme.cardRadius);

  const heightClass = previewMode
    ? slider.height === 'compact'
      ? 'min-h-[140px]'
      : slider.height === 'tall'
        ? 'min-h-[220px]'
        : 'min-h-[180px]'
    : slider.height === 'compact'
      ? 'min-h-[190px] sm:min-h-[220px]'
      : slider.height === 'tall'
        ? 'min-h-[300px] sm:min-h-[380px]'
        : 'min-h-[240px] sm:min-h-[300px]';

  const handlePrev = (e: React.MouseEvent) => {
    e.stopPropagation();
    setIndex((prev) => (prev - 1 + activeSlides.length) % activeSlides.length);
  };

  const handleNext = (e: React.MouseEvent) => {
    e.stopPropagation();
    setIndex((prev) => (prev + 1) % activeSlides.length);
  };

  return (
    <section
      className={`group relative w-full overflow-hidden border border-[#E2E8F0] shadow-[0_2px_10px_rgba(15,23,42,0.06)] ${heightClass}`}
      style={{
        borderRadius: radius,
        background: `linear-gradient(125deg, ${theme.primaryColor} 0%, ${theme.primaryColor}E6 55%, ${theme.accentColor} 100%)`,
      }}
      aria-label="Sorotan Banner Desa"
    >
      {/* Optional Background Image */}
      {slide.imageUrl && (
        <>
          <img
            src={slide.imageUrl}
            alt={slide.title}
            referrerPolicy="no-referrer"
            className="absolute inset-0 h-full w-full object-cover"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0"
            style={{
              background: `linear-gradient(95deg, rgba(15,23,42,0.78) 0%, rgba(15,23,42,0.48) 55%, rgba(15,23,42,0.18) 100%)`,
            }}
          />
        </>
      )}

      {/* Decorative subtle geometric circles when no photo */}
      {!slide.imageUrl && (
        <>
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-12 -top-12 h-56 w-56 rounded-full bg-white/10"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-16 right-16 h-44 w-44 rounded-full bg-white/10"
          />
        </>
      )}

      {/* Content */}
      <div
        className={`relative z-10 flex h-full flex-col justify-center text-white ${
          previewMode ? 'px-5 py-6 sm:px-7' : 'px-6 py-8 sm:px-10 sm:py-10'
        } ${heightClass}`}
      >
        <div className="max-w-2xl space-y-2 sm:space-y-3">
          <span className="inline-flex items-center rounded-full bg-white/20 px-3 py-0.5 text-[10px] font-bold uppercase tracking-[0.12em] backdrop-blur-xs">
            {villageTitle}
          </span>
          <h2
            className={`font-bold leading-tight tracking-tight ${
              previewMode ? 'text-base sm:text-xl' : 'text-xl sm:text-3xl'
            }`}
            style={{ fontFamily: `"${theme.fontFamily}", ui-sans-serif, sans-serif` }}
          >
            {slide.title || 'Judul Slide Banner'}
          </h2>
          {slide.subtitle && (
            <p
              className={`text-white/90 leading-relaxed ${
                previewMode
                  ? 'text-[11px] sm:text-xs line-clamp-2'
                  : 'text-xs sm:text-sm max-w-xl'
              }`}
            >
              {slide.subtitle}
            </p>
          )}
          {slide.buttonLabel && (
            <div className="pt-1">
              {previewMode ? (
                <span
                  className="inline-flex items-center gap-1.5 rounded-lg bg-white px-3.5 py-1.5 text-[11px] font-bold shadow-xs"
                  style={{ color: theme.primaryColor }}
                >
                  <span>{slide.buttonLabel}</span>
                  <ArrowRight className="h-3 w-3" aria-hidden="true" />
                </span>
              ) : slide.buttonUrl.startsWith('http') ? (
                <a
                  href={slide.buttonUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-white px-4 text-xs font-bold shadow-xs hover:bg-slate-50 transition-colors"
                  style={{ color: theme.primaryColor }}
                >
                  <span>{slide.buttonLabel}</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              ) : (
                <Link
                  to={slide.buttonUrl || '/'}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-white px-4 text-xs font-bold shadow-xs hover:bg-slate-50 transition-colors"
                  style={{ color: theme.primaryColor }}
                >
                  <span>{slide.buttonLabel}</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Controls */}
      {activeSlides.length > 1 && (
        <>
          <button
            type="button"
            onClick={handlePrev}
            aria-label="Slide sebelumnya"
            className="absolute left-2.5 top-1/2 z-20 -translate-y-1/2 inline-flex h-8 w-8 items-center justify-center rounded-full bg-black/30 text-white backdrop-blur-xs transition-opacity hover:bg-black/50 sm:opacity-0 sm:group-hover:opacity-100"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={handleNext}
            aria-label="Slide berikutnya"
            className="absolute right-2.5 top-1/2 z-20 -translate-y-1/2 inline-flex h-8 w-8 items-center justify-center rounded-full bg-black/30 text-white backdrop-blur-xs transition-opacity hover:bg-black/50 sm:opacity-0 sm:group-hover:opacity-100"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
          <div className="absolute bottom-3 left-1/2 z-20 flex -translate-x-1/2 items-center gap-1.5">
            {activeSlides.map((s, idx) => (
              <button
                key={s.id}
                type="button"
                aria-label={`Pilih slide ${idx + 1}`}
                onClick={(e) => {
                  e.stopPropagation();
                  setIndex(idx);
                }}
                className={`h-2 rounded-full transition-all ${
                  idx === safeIndex ? 'w-6 bg-white' : 'w-2 bg-white/55 hover:bg-white/80'
                }`}
              />
            ))}
          </div>
        </>
      )}
    </section>
  );
}
