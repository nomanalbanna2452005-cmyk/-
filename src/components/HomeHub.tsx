import { Activity, ArrowLeft, BookOpen, Info, Wallet } from 'lucide-react';
import { Reveal } from './Reveal';

export type HubDestination = 'specialties' | 'courses' | 'payment' | 'info';

interface HomeHubProps {
  onlineCount: number;
  inPersonCount: number;
  onNavigate: (view: HubDestination) => void;
}

const HUB_ITEMS: Array<{
  view: HubDestination;
  title: string;
  description: string;
  actionLabel: string;
  icon: typeof Activity;
  iconClass: string;
}> = [
  {
    view: 'specialties',
    title: 'التخصصات الطبية',
    description: 'استعرض المسارات الطبية المتاحة واختر التخصص المناسب لتصفية الدورات تلقائياً.',
    actionLabel: 'استعراض التخصصات',
    icon: Activity,
    iconClass: 'bg-[var(--ok-bg)] border-[var(--ok-border)] text-[var(--ok)]',
  },
  {
    view: 'courses',
    title: 'الدورات التدريبية',
    description: 'تصفّح الدورات الإلكترونية (الأونلاين) والدورات الوجاهية الحضورية في قسم واحد منظّم.',
    actionLabel: 'دخول قسم الدورات',
    icon: BookOpen,
    iconClass: 'bg-[var(--surface-soft)] border-[var(--border)] text-[var(--teal)]',
  },
  {
    view: 'payment',
    title: 'طرق الدفع والاشتراك',
    description: 'بيانات التحويل الرسمية عبر جوال باي، بال باي، وبنك فلسطين لتفعيل الدورات.',
    actionLabel: 'عرض طرق الدفع',
    icon: Wallet,
    iconClass: 'bg-[var(--surface-soft)] border-[var(--border)] text-[var(--ink)]',
  },
  {
    view: 'info',
    title: 'معلومات طبية',
    description: 'محتوى وإرشادات طبية مختصرة وموثوقة تساعدك خلال دراستك وتدريبك العملي.',
    actionLabel: 'قراءة المعلومات',
    icon: Info,
    iconClass: 'bg-[var(--ok-bg)] border-[var(--ok-border)] text-[var(--ok)]',
  },
];

export function HomeHub({ onlineCount, inPersonCount, onNavigate }: HomeHubProps) {
  return (
    <section
      aria-label="أقسام المنصة"
      className="max-w-[1200px] mx-auto px-6 py-12 sm:py-14"
    >
      <div className="flex flex-wrap items-end justify-between gap-3 mb-7">
        <div>
          <h2 className="text-[1.45rem] sm:text-[1.75rem] font-extrabold text-[var(--ink)]">
            تصفّح أقسام المنصة
          </h2>
          <p className="text-[0.92rem] text-[var(--muted)] mt-1">
            اختر القسم المطلوب للوصول المباشر بدون تمرير طويل.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('courses')}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[var(--teal)] hover:bg-[var(--teal-hover)] text-white text-[0.86rem] font-bold transition shadow-sm"
        >
          <span>كل الدورات ({onlineCount + inPersonCount})</span>
          <ArrowLeft className="w-4 h-4" />
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {HUB_ITEMS.map(({ view, title, description, actionLabel, icon: Icon, iconClass }, idx) => (
          <Reveal key={view} delayMs={idx * 65} className="h-full">
            <button
              type="button"
              onClick={() => onNavigate(view)}
              className="w-full h-full group text-right rounded-[20px] border border-[var(--border)] bg-[var(--surface)] p-5 shadow-[0_12px_32px_-22px_rgba(7,31,59,0.28)] dark:shadow-none hover:border-[var(--teal)] hover:-translate-y-1 transition duration-200 flex flex-col gap-3.5"
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  className={`w-11 h-11 rounded-xl border inline-flex items-center justify-center shrink-0 transition group-hover:scale-105 ${iconClass}`}
                >
                  <Icon className="w-5 h-5" />
                </span>
                {view === 'courses' && (
                  <span className="text-[0.74rem] font-bold text-[var(--muted)] tabular-nums whitespace-nowrap">
                    {onlineCount} أونلاين · {inPersonCount} وجاهي
                  </span>
                )}
              </div>

              <div className="flex-1">
                <h3 className="text-[1.06rem] font-extrabold text-[var(--ink)] group-hover:text-[var(--teal)] transition">
                  {title}
                </h3>
                <p className="text-[0.85rem] text-[var(--muted)] mt-1.5 leading-relaxed">
                  {description}
                </p>
              </div>

              <span className="inline-flex items-center gap-1.5 text-[0.82rem] font-extrabold text-[var(--teal)] pt-2.5 border-t border-[var(--border)]">
                <span>{actionLabel}</span>
                <ArrowLeft className="w-3.5 h-3.5 transition-transform group-hover:-translate-x-1" />
              </span>
            </button>
          </Reveal>
        ))}
      </div>
    </section>
  );
}
