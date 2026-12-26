import { Eye, ShieldCheck, UserCheck, Users } from 'lucide-react';
import { buildWhatsAppUrl, CONTACT } from '../data/siteData';
import { FacebookIcon, InstagramIcon, WhatsAppIcon } from './Icons';
import { Reveal } from './Reveal';

interface FooterProps {
  isAdmin?: boolean;
  totalVisits?: number | null;
  registeredCount?: number | null;
  signedInOnlineNow?: number | null;
  onlineNow?: number | null;
  onOpenVerify?: () => void;
}

export function Footer({
  isAdmin = false,
  totalVisits = null,
  registeredCount = null,
  signedInOnlineNow = null,
  onlineNow = null,
  onOpenVerify,
}: FooterProps) {
  return (
    <footer className="border-t-[3px] border-[var(--mint)] bg-[#0a2a4a] dark:bg-[#050d1a] text-white/90 py-6 px-4 sm:px-6 text-[0.88rem]">
      <Reveal>
      <div className="max-w-[1200px] mx-auto flex flex-col gap-5">
        {isAdmin && (
          <div className="rounded-2xl bg-white/[0.06] border border-white/15 p-4 sm:p-5 flex flex-col gap-4">
            <div className="inline-flex items-center gap-2 text-[0.82rem] font-extrabold text-[var(--mint)]">
              <ShieldCheck className="w-4 h-4 shrink-0" />
              <span>إحصائيات الموقع المباشرة (تظهر للإدارة فقط)</span>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="rounded-xl bg-white/[0.06] border border-white/10 px-3.5 py-3 flex items-center gap-3 min-w-0">
                <span className="w-9 h-9 rounded-lg bg-white/10 border border-white/15 inline-flex items-center justify-center text-[var(--mint)] shrink-0">
                  <Eye className="w-4 h-4" />
                </span>
                <div className="leading-tight min-w-0">
                  <span className="block text-[0.72rem] text-white/65 font-semibold truncate">
                    إجمالي الزوار
                  </span>
                  <strong className="text-[1.12rem] font-extrabold text-white tabular-nums">
                    {totalVisits !== null ? totalVisits.toLocaleString('en-US') : '...'}
                  </strong>
                </div>
              </div>

              <div className="rounded-xl bg-white/[0.06] border border-white/10 px-3.5 py-3 flex items-center gap-3 min-w-0">
                <span className="w-9 h-9 rounded-lg bg-sky-500/15 border border-sky-400/30 inline-flex items-center justify-center text-sky-300 shrink-0">
                  <Users className="w-4 h-4" />
                </span>
                <div className="leading-tight min-w-0">
                  <span className="block text-[0.72rem] text-white/65 font-semibold truncate">
                    المسجلون بالموقع
                  </span>
                  <strong className="text-[1.12rem] font-extrabold text-sky-200 tabular-nums">
                    {registeredCount !== null ? registeredCount.toLocaleString('en-US') : '...'}
                  </strong>
                </div>
              </div>

              <div className="rounded-xl bg-white/[0.06] border border-white/10 px-3.5 py-3 flex items-center gap-3 min-w-0">
                <span className="w-9 h-9 rounded-lg bg-cyan-500/15 border border-cyan-400/30 inline-flex items-center justify-center text-cyan-300 shrink-0">
                  <UserCheck className="w-4 h-4" />
                </span>
                <div className="leading-tight min-w-0">
                  <span className="block text-[0.72rem] text-white/65 font-semibold truncate">
                    مسجلون دخول الآن
                  </span>
                  <strong className="text-[1.12rem] font-extrabold text-cyan-200 tabular-nums">
                    {signedInOnlineNow !== null ? signedInOnlineNow.toLocaleString('en-US') : '...'}
                  </strong>
                </div>
              </div>

              <div className="rounded-xl bg-white/[0.06] border border-white/10 px-3.5 py-3 flex items-center gap-3 min-w-0">
                <span className="w-9 h-9 rounded-lg bg-emerald-500/15 border border-emerald-400/35 inline-flex items-center justify-center shrink-0">
                  <span className="relative flex h-2.5 w-2.5">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                    <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-400" />
                  </span>
                </span>
                <div className="leading-tight min-w-0">
                  <span className="block text-[0.72rem] text-white/65 font-semibold truncate">
                    متصلون الآن
                  </span>
                  <strong className="text-[1.12rem] font-extrabold text-emerald-300 tabular-nums">
                    {onlineNow !== null ? onlineNow.toLocaleString('en-US') : '...'}
                  </strong>
                </div>
              </div>
            </div>
          </div>
        )}

        <div className="flex flex-wrap justify-between items-center gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <span>© 2026 المدرسة الطبية — جميع الحقوق محفوظة</span>
            {onOpenVerify && (
              <button
                type="button"
                onClick={onOpenVerify}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-white/10 hover:bg-[var(--mint)] hover:text-[#0a2a4a] border border-white/20 text-[0.78rem] font-bold transition"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>التحقق من الشهادة</span>
              </button>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <a
              href={CONTACT.facebookUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-3 py-1.5 rounded-[11px] border border-white/15 bg-white/10 hover:border-[#1877f2] hover:bg-[#1877f2]/25 text-white text-[0.82rem] font-bold transition hover:-translate-y-0.5"
            >
              <span className="w-5 h-5 rounded inline-flex items-center justify-center bg-[#1877f2]">
                <FacebookIcon className="w-3.5 h-3.5" />
              </span>
              <span>فيسبوك</span>
            </a>
            <a
              href={CONTACT.instagramUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-3 py-1.5 rounded-[11px] border border-white/15 bg-white/10 hover:border-pink-500 hover:bg-pink-500/25 text-white text-[0.82rem] font-bold transition hover:-translate-y-0.5"
            >
              <span className="w-5 h-5 rounded inline-flex items-center justify-center bg-gradient-to-tr from-[#f58529] via-[#dd2a7b] to-[#515bd4]">
                <InstagramIcon className="w-3.5 h-3.5" />
              </span>
              <span>إنستغرام</span>
            </a>
            <a
              href={buildWhatsAppUrl()}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-3 py-1.5 rounded-[11px] border border-white/15 bg-white/10 hover:border-emerald-400 hover:bg-emerald-500/25 text-white text-[0.82rem] font-bold transition hover:-translate-y-0.5"
            >
              <span className="w-5 h-5 rounded inline-flex items-center justify-center bg-[#16a34a]">
                <WhatsAppIcon className="w-3.5 h-3.5" />
              </span>
              <span>واتساب</span>
            </a>
          </div>
        </div>

        {/* Public Designer Credit */}
        <div className="pt-4 border-t border-white/10 flex flex-col items-center gap-1.5 text-center text-[0.82rem] text-white/65">
          <span>
            تصميم وتطوير الموقع:{' '}
            <strong className="text-white/95 font-bold">
              نعمان اسامة البنا
            </strong>
          </span>
          <a
            href="https://wa.me/970597606979"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 text-white/75 hover:text-white transition"
          >
            <WhatsAppIcon className="w-3.5 h-3.5 text-[#22c55e] shrink-0" />
            <span dir="ltr" className="font-semibold tabular-nums">
              +970 59760 6979
            </span>
          </a>
        </div>
      </div>
      </Reveal>
    </footer>
  );
}
