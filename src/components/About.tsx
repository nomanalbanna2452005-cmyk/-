import { BookOpenCheck, MessageCircle, ShieldCheck } from 'lucide-react';
import { Reveal } from './Reveal';

const FEATURES = [
  {
    icon: ShieldCheck,
    title: 'مراجعة الطلبات قبل الدخول',
    description: 'كل متقدم يُراجع طلبه من أدمن الصفحة قبل فتح محتوى الدورات الطبية.',
  },
  {
    icon: BookOpenCheck,
    title: 'محتوى طبي عملي مبسّط',
    description: 'دروس مرتبة ومباشرة تناسب طلبة التخصصات الصحية والمبتدئين.',
  },
  {
    icon: MessageCircle,
    title: 'تواصل مباشر',
    description: 'استفسار ومتابعة مستمرة عبر صفحتنا الرسمية على فيسبوك أو الواتساب.',
  },
];

export function About() {
  return (
    <section id="about" className="py-12 sm:py-16 px-4 sm:px-6 max-w-[1248px] mx-auto border-t border-[var(--border)]">
      <div className="grid grid-cols-1 lg:grid-cols-[1fr_1.15fr] gap-8 lg:gap-10 items-start">
        <Reveal>
          <h2 className="text-[clamp(1.45rem,3vw,2rem)] font-extrabold leading-[1.3]">
            من نحن
          </h2>
          <p className="text-[1.01rem] sm:text-[1.04rem] text-[var(--ink)] mt-3.5 mb-2.5 font-semibold">
            المدرسة الطبية منصة متخصصة في التعليم والتدريب الصحي العملي — من أساسيات التمريض والإسعافات الأولية إلى الصيدلة والتشريح.
          </p>
          <p className="text-[0.93rem] sm:text-[0.95rem] text-[var(--muted)]">
            نراجع طلبات الانضمام قبل فتح الدورات لضمان تجربة منظمة ومناسبة لكل طالب في المجال الطبي، كما نوفر دورات وجاهية بتسجيل مباشر عبر الموقع أو الواتساب.
          </p>
        </Reveal>

        <div className="flex flex-col divide-y divide-[var(--border)] border-y border-[var(--border)]">
          {FEATURES.map(({ icon: Icon, title, description }, idx) => (
            <Reveal key={title} delayMs={idx * 75}>
              <div className="group flex items-start gap-4 py-5 transition">
                <span className="w-11 h-11 rounded-xl shrink-0 inline-flex items-center justify-center bg-[var(--ok-bg)] text-[var(--ok)] border border-[var(--ok-border)] group-hover:bg-[var(--teal)] group-hover:text-white group-hover:border-[var(--teal)] transition">
                  <Icon className="w-[20px] h-[20px]" />
                </span>
                <div>
                  <h3 className="text-[1.02rem] font-extrabold text-[var(--ink)]">{title}</h3>
                  <p className="text-[0.89rem] text-[var(--muted)] mt-0.5 leading-relaxed">{description}</p>
                </div>
              </div>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
