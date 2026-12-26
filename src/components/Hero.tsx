import { CONTACT, HERO_IMAGE } from '../data/siteData';
import type { RequestStatus } from '../types';
import { FacebookIcon } from './Icons';

interface HeroProps {
  userStatus: RequestStatus | null;
  isAdmin: boolean;
  onPrimaryAction: () => void;
  onOpenInPerson?: () => void;
}

export function Hero({ userStatus, isAdmin, onPrimaryAction, onOpenInPerson }: HeroProps) {
  const isApproved = isAdmin || userStatus === 'approved';
  return (
    <section id="home" className="relative overflow-hidden bg-[#0a2347] text-white py-10 sm:py-14 lg:py-16 px-4 sm:px-6 border-b border-[var(--border)]">
      <img
        src={HERO_IMAGE}
        alt="خلفية المدرسة الطبية — ارتقاء أكاديمي"
        className="animate-hero-media absolute inset-0 w-full h-full object-cover object-[45%_22%] opacity-95 pointer-events-none select-none"
      />
      <div className="hero-overlay-gradient absolute inset-0 pointer-events-none" aria-hidden="true" />
      <div className="relative z-10 max-w-[1200px] mx-auto">
        <div className="animate-hero-card max-w-[520px] p-5 sm:p-7 rounded-[22px] bg-[#061830]/55 dark:bg-[#05142b]/65 border border-white/15 border-t-2 border-t-[var(--mint)]/75 backdrop-blur-md shadow-[0_24px_56px_-22px_rgba(0,0,0,0.6)] flex flex-col gap-3.5">
          <p className="text-[0.78rem] font-extrabold tracking-wide text-[var(--mint)]">
            المدرسة الطبية · ارتقاء أكاديمي
          </p>
          <h1 className="hero-text-shadow text-[clamp(1.65rem,3.3vw,2.65rem)] font-extrabold leading-[1.24] text-balance">
            تعلّم العلوم الطبية والمهارات السريرية بثقة ووضوح
          </h1>
          <p className="text-[0.95rem] sm:text-[1rem] leading-[1.75] text-white/92 max-w-[38em]">
            منصة تعليمية مخصصة بالكامل للمجال الطبي. تصفّح المنهج قبل الاشتراك في الدورات الإلكترونية أو احجز مقعدك في الدورات الوجاهية مع شهادات رقمية قابلة للتحقق.
          </p>
          <div className="flex flex-col gap-3 pt-2 w-full">
            <a
              href={CONTACT.facebookUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full min-h-[48px] inline-flex items-center justify-center gap-2.5 px-5 py-3 rounded-xl text-[0.92rem] bg-[#1877f2]/20 hover:bg-[#1877f2]/35 text-white font-extrabold border border-[#1877f2]/45 hover:border-[#4b9cff] whitespace-nowrap transition hover:-translate-y-0.5 shadow-sm"
            >
              <span className="w-6 h-6 rounded-md inline-flex items-center justify-center bg-[#1877f2] text-white shrink-0 shadow-sm">
                <FacebookIcon className="w-3.5 h-3.5" />
              </span>
              <span>صفحة فيسبوك الرسمية</span>
            </a>

            <div className={`grid gap-3 ${onOpenInPerson ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1'}`}>
              <button
                type="button"
                onClick={onPrimaryAction}
                className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 bg-[var(--mint)] hover:bg-white text-[#0a2a4a] font-extrabold text-[0.94rem] px-5 py-3 rounded-xl whitespace-nowrap transition hover:-translate-y-0.5 shadow-sm"
              >
                {isApproved ? 'الدورات الإلكترونية' : 'ابدأ بالدورات الإلكترونية'}
              </button>
              {onOpenInPerson && (
                <button
                  type="button"
                  onClick={onOpenInPerson}
                  className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 bg-white/15 hover:bg-white/25 text-white border border-white/30 font-extrabold text-[0.94rem] px-5 py-3 rounded-xl whitespace-nowrap transition hover:-translate-y-0.5 shadow-sm"
                >
                  الدورات الوجاهية
                </button>
              )}
            </div>
          </div>
          <p className="text-[0.82rem] text-slate-100/90 border-t border-white/20 pt-3.5">
            آلية الاشتراك: اختر الدورة واطّلع على المنهج ← حوّل الدفعة وأرفق الإشعار ← تفعيل فوري وشهادة موثّقة.
          </p>
        </div>
      </div>
    </section>
  );
}
