import { useEffect, useState } from 'react';
import { OpenSidLogo } from './OpenSidLogo';

interface OpenSidLoaderProps {
  villageName?: string;
  subtitle?: string;
  durationMs?: number;
  onComplete?: () => void;
  variant?: 'splash' | 'inline';
}

const STAGES = [
  { at: 0, text: 'Memuat konfigurasi sistem desa...' },
  { at: 42, text: 'Menyiapkan data layanan dan statistik...' },
  { at: 78, text: 'Membuka portal resmi OpenSID...' },
];

export function OpenSidLoader({
  villageName = 'Website Resmi Desa',
  subtitle = 'Sistem Informasi Desa',
  durationMs = 1200,
  onComplete,
  variant = 'splash',
}: OpenSidLoaderProps) {
  const [progress, setProgress] = useState(0);
  const [fading, setFading] = useState(false);

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced) {
      setProgress(100);
      const t = window.setTimeout(() => {
        onComplete?.();
      }, 150);
      return () => window.clearTimeout(t);
    }

    const start = performance.now();
    let rafId = 0;
    let finishTimer = 0;
    let doneTimer = 0;

    const tick = (now: number) => {
      const elapsed = now - start;
      const ratio = Math.min(1, elapsed / durationMs);
      // Smooth ease-out curve so progress feels brisk then settles calmly
      const eased = 1 - Math.pow(1 - ratio, 2.4);
      setProgress(Math.round(eased * 100));

      if (ratio < 1) {
        rafId = window.requestAnimationFrame(tick);
      } else {
        finishTimer = window.setTimeout(() => {
          setFading(true);
          doneTimer = window.setTimeout(() => {
            onComplete?.();
          }, 280);
        }, 120);
      }
    };

    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(finishTimer);
      window.clearTimeout(doneTimer);
    };
  }, [durationMs, onComplete]);

  const currentStage =
    [...STAGES].reverse().find((s) => progress >= s.at)?.text ?? STAGES[0].text;

  const wrapperClass =
    variant === 'splash'
      ? `fixed inset-0 z-[500] flex flex-col items-center justify-between bg-[#FAFCFF] px-6 py-8 transition-opacity duration-300 ${
          fading ? 'opacity-0 pointer-events-none' : 'opacity-100'
        }`
      : 'flex min-h-[360px] w-full flex-col items-center justify-center rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] px-6 py-12 shadow-[0_1px_3px_rgba(0,0,0,0.06),0_1px_2px_rgba(0,0,0,0.04)]';

  return (
    <div
      className={wrapperClass}
      role="status"
      aria-live="polite"
      aria-label="Memuat portal OpenSID"
    >
      {/* Top subtle bar */}
      {variant === 'splash' && (
        <div className="w-full max-w-5xl flex items-center justify-between text-xs font-medium text-[#475569]">
          <span className="truncate">{villageName}</span>
          <span className="font-mono tabular-nums text-[#0077B6]">v2607.0.1</span>
        </div>
      )}

      {/* Center Emblem & Progress */}
      <div className="flex w-full max-w-sm flex-col items-center text-center">
        <div className="relative flex h-20 w-20 items-center justify-center rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] shadow-[0_1px_3px_rgba(0,0,0,0.06),0_1px_2px_rgba(0,0,0,0.04)]">
          <OpenSidLogo className="h-14 w-14" />
        </div>

        <h1 className="mt-5 font-display text-[26px] font-bold leading-tight tracking-[0.01em] text-[#0F172A]">
          Open<span className="text-[#0077B6]">SID</span>
        </h1>
        <p className="mt-1 text-sm font-medium text-[#475569]">{subtitle}</p>
        {villageName && villageName !== 'Website Resmi Desa' && (
          <p className="mt-0.5 text-xs text-[#475569]">{villageName}</p>
        )}

        {/* Compositor-friendly Med Blue progress bar */}
        <div className="mt-7 w-full">
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#E2E8F0]">
            <div
              className="h-full w-full origin-left rounded-full bg-[#0077B6] transition-transform duration-75 ease-out"
              style={{ transform: `scaleX(${Math.max(0.04, progress / 100)})` }}
            />
          </div>
          <div className="mt-2.5 flex items-center justify-between text-xs text-[#475569]">
            <span className="truncate pr-3">{currentStage}</span>
            <span className="shrink-0 font-mono font-medium tabular-nums text-[#0F172A]">
              {progress}%
            </span>
          </div>
        </div>
      </div>

      {/* Bottom Colophon */}
      {variant === 'splash' && (
        <div className="w-full max-w-5xl border-t border-[#E2E8F0] pt-4 text-center text-xs text-[#475569]">
          Sistem Informasi Desa &middot; Portal Resmi Pemerintahan Desa
        </div>
      )}
    </div>
  );
}
