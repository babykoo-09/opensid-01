import { Megaphone } from 'lucide-react';
import {
  TICKER_PRESETS,
  type WebTickerConfig,
  getTickerDurationSec,
} from '../utils/webAppearance';

interface PublicTickerBarProps {
  ticker: WebTickerConfig;
  primaryColor?: string;
  compact?: boolean;
}

export function PublicTickerBar({
  ticker,
  primaryColor = '#0077B6',
  compact = false,
}: PublicTickerBarProps) {
  if (!ticker.enabled) return null;

  const activeItems = ticker.items.filter((i) => i.active && i.text.trim());
  if (activeItems.length === 0) return null;

  const preset = TICKER_PRESETS.find((p) => p.id === ticker.preset) ?? TICKER_PRESETS[0];
  const barBg =
    preset.id === 'primary' ? primaryColor : preset.barBg;
  const badgeBg =
    preset.id === 'soft' ? primaryColor : preset.badgeBg;
  const durationSec = getTickerDurationSec(ticker.speed);

  const combinedText = activeItems.map((item) => item.text.trim()).join('   •   ');

  return (
    <div
      className="w-full overflow-hidden border-b"
      style={{
        backgroundColor: barBg,
        color: preset.barText,
        borderColor: preset.border,
      }}
      role="region"
      aria-label="Informasi teks berjalan"
    >
      <div
        className={`mx-auto flex w-full max-w-[1440px] items-center gap-3 ${
          compact ? 'px-3 py-1.5 text-[11px]' : 'px-4 sm:px-6 py-2 text-xs'
        }`}
      >
        <span
          className="inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-0.5 font-bold uppercase tracking-wider text-[10px]"
          style={{
            backgroundColor: badgeBg,
            color: preset.badgeText,
          }}
        >
          <Megaphone className="h-3 w-3 shrink-0" aria-hidden="true" />
          <span>{ticker.badgeLabel || 'Info Desa'}</span>
        </span>

        <div className="relative flex-1 overflow-hidden whitespace-nowrap">
          <div
            className="inline-block whitespace-nowrap will-change-transform hover:[animation-play-state:paused]"
            style={{
              animation: `webTickerScroll ${durationSec}s linear infinite`,
            }}
          >
            <span className="pr-16 font-medium">{combinedText}</span>
            <span className="pr-16 font-medium" aria-hidden="true">
              {combinedText}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
