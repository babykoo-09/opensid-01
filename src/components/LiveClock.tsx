import { useEffect, useState } from 'react';
import { Calendar, Clock } from 'lucide-react';
import { getTimezoneMeta, useAppSettings } from '../utils/appSettings';

interface LiveClockProps {
  variant?: 'navbar' | 'strip';
}

export function LiveClock({ variant = 'navbar' }: LiveClockProps) {
  const { app } = useAppSettings();
  const { iana, label: tzLabel } = getTimezoneMeta(app.timezone);
  const [now, setNow] = useState<Date | null>(null);

  useEffect(() => {
    setNow(new Date());
    const timer = window.setInterval(() => {
      setNow(new Date());
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  const dateText = now
    ? new Intl.DateTimeFormat('id-ID', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
        timeZone: iana,
      }).format(now)
    : 'Memuat tanggal...';

  const timeText = now
    ? new Intl.DateTimeFormat('id-ID', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: false,
        timeZone: iana,
      })
        .format(now)
        .replace(/\./g, ':')
    : '--:--:--';

  if (variant === 'strip') {
    return (
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#475569]">
        <span className="inline-flex items-center gap-1.5 whitespace-nowrap tabular-nums">
          <Calendar className="h-3.5 w-3.5 text-[#0077B6]" aria-hidden="true" />
          <span>{dateText}</span>
        </span>
        <span className="inline-flex items-center gap-1.5 font-mono font-medium tabular-nums text-[#0F172A] whitespace-nowrap">
          <Clock className="h-3.5 w-3.5 text-[#0077B6]" aria-hidden="true" />
          <span>{timeText} {tzLabel}</span>
        </span>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-3 text-xs text-[#475569]">
      <span className="inline-flex items-center gap-1.5 whitespace-nowrap tabular-nums">
        <Calendar className="h-3.5 w-3.5 text-[#0077B6]" aria-hidden="true" />
        <span>{dateText}</span>
      </span>
      <span aria-hidden="true" className="text-[#CBD5E1]">|</span>
      <span className="inline-flex items-center gap-1.5 font-mono font-medium tabular-nums text-[#0F172A] whitespace-nowrap">
        <Clock className="h-3.5 w-3.5 text-[#0077B6]" aria-hidden="true" />
        <span>{timeText} {tzLabel}</span>
      </span>
    </div>
  );
}
