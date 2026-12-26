import { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, Info, ArrowLeft, X } from 'lucide-react';
import type { AnnouncementLinkTarget, AnnouncementSettings } from '../types';

interface AnnouncementBannerProps {
  settings: AnnouncementSettings;
  onNavigateTarget: (target: Exclude<AnnouncementLinkTarget, ''>) => void;
}

const DISMISS_KEY = 'med_school_dismissed_announcement_v1';

export function AnnouncementBanner({
  settings,
  onNavigateTarget,
}: AnnouncementBannerProps) {
  const signature = `${settings.tone}:${settings.text.trim()}:${settings.linkLabel.trim()}:${settings.linkTarget}`;
  const [dismissedSig, setDismissedSig] = useState<string>(() => {
    try {
      return sessionStorage.getItem(DISMISS_KEY) || '';
    } catch {
      return '';
    }
  });

  useEffect(() => {
    try {
      setDismissedSig(sessionStorage.getItem(DISMISS_KEY) || '');
    } catch {
      setDismissedSig('');
    }
  }, [signature, settings.enabled]);

  if (!settings.enabled || !settings.text.trim() || dismissedSig === signature) {
    return null;
  }

  const handleDismiss = () => {
    setDismissedSig(signature);
    try {
      sessionStorage.setItem(DISMISS_KEY, signature);
    } catch {
      // ignore storage errors
    }
  };

  const toneClasses =
    settings.tone === 'ok'
      ? 'bg-emerald-500/12 border-emerald-500/30 text-emerald-900 dark:text-emerald-200'
      : settings.tone === 'warn'
        ? 'bg-amber-500/14 border-amber-500/35 text-amber-900 dark:text-amber-200'
        : 'bg-[#125db3]/10 border-[#125db3]/25 text-[#0b3d7a] dark:bg-[#1e74d8]/18 dark:border-[#38bdf8]/30 dark:text-[#cde8ff]';

  const Icon =
    settings.tone === 'ok' ? CheckCircle2 : settings.tone === 'warn' ? AlertTriangle : Info;

  return (
    <div
      role="region"
      aria-label="إعلان المنصة"
      className={`w-full border-b ${toneClasses} transition-colors`}
    >
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-2 flex items-center justify-between gap-3 text-[0.83rem] sm:text-[0.86rem]">
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <Icon className="w-4 h-4 shrink-0" />
          <p className="font-bold leading-snug truncate sm:whitespace-normal">{settings.text}</p>
          {settings.linkTarget && settings.linkLabel.trim() && (
            <button
              type="button"
              onClick={() => onNavigateTarget(settings.linkTarget as Exclude<AnnouncementLinkTarget, ''>)}
              className="hidden sm:inline-flex items-center gap-1 mr-1 px-2.5 py-0.5 rounded-lg bg-current/10 hover:bg-current/15 font-extrabold text-[0.78rem] whitespace-nowrap transition shrink-0"
            >
              <span>{settings.linkLabel.trim()}</span>
              <ArrowLeft className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          {settings.linkTarget && settings.linkLabel.trim() && (
            <button
              type="button"
              onClick={() => onNavigateTarget(settings.linkTarget as Exclude<AnnouncementLinkTarget, ''>)}
              className="sm:hidden inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-current/10 font-extrabold text-[0.74rem] whitespace-nowrap"
            >
              <span>{settings.linkLabel.trim()}</span>
            </button>
          )}
          <button
            type="button"
            onClick={handleDismiss}
            aria-label="إخفاء الإعلان"
            className="w-6 h-6 rounded-md inline-flex items-center justify-center hover:bg-current/15 transition"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
