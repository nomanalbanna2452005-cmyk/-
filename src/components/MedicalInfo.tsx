import { useState } from 'react';
import { Info, Layers, RefreshCw } from 'lucide-react';
import { FACT_IMAGES, MEDICAL_FACTS, MEDICAL_INFO_TABS } from '../data/siteData';
import type { MedicalFact } from '../types';
import { Reveal } from './Reveal';
import { StudyHub } from './StudyHub';

export function MedicalInfo() {
  const [sectionMode, setSectionMode] = useState<'facts' | 'study'>('facts');
  const [activeTab, setActiveTab] = useState<MedicalFact['category']>('general');
  const [spotlightIndex, setSpotlightIndex] = useState(0);

  const spotlightFact = MEDICAL_FACTS[spotlightIndex] || MEDICAL_FACTS[0];
  const visibleFacts = MEDICAL_FACTS.filter((f) => f.category === activeTab);

  const nextRandomTip = () => {
    setSpotlightIndex((prev) => {
      if (MEDICAL_FACTS.length <= 1) return 0;
      let next = Math.floor(Math.random() * MEDICAL_FACTS.length);
      if (next === prev) next = (prev + 1) % MEDICAL_FACTS.length;
      return next;
    });
  };

  return (
    <section id="medical-info" className="py-12 sm:py-16 px-4 sm:px-6 max-w-[1248px] mx-auto border-t border-[var(--border)]">
      <div className="flex flex-wrap justify-between items-end gap-4 mb-6">
        <div>
          <h2 className="text-[clamp(1.55rem,3vw,2rem)] font-extrabold leading-[1.3]">
            {sectionMode === 'facts' ? 'معلومات طبية عامة' : 'مركز المراجعة والاختبارات'}
          </h2>
          <p className="text-[var(--muted)] text-[0.95rem] mt-1">
            {sectionMode === 'facts'
              ? 'معلومات سريعة وموثوقة للطلاب والمهتمين بالمجال الصحي.'
              : 'بطاقات مراجعة تفاعلية وبنك أسئلة اختيار من متعدد لترسيخ المفاهيم الطبية.'}
          </p>
        </div>

        <div
          role="tablist"
          aria-label="أقسام المعرفة الطبية"
          className="inline-flex gap-1 p-1 rounded-xl bg-[var(--surface-soft)] border border-[var(--border)]"
        >
          <button
            type="button"
            role="tab"
            aria-selected={sectionMode === 'facts'}
            onClick={() => setSectionMode('facts')}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-[0.84rem] font-extrabold transition whitespace-nowrap ${
              sectionMode === 'facts'
                ? 'bg-[var(--teal)] text-white shadow-sm'
                : 'text-[var(--muted)] hover:text-[var(--ink)]'
            }`}
          >
            <Info className="w-4 h-4 shrink-0" />
            <span>معلومات طبية سريعة</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={sectionMode === 'study'}
            onClick={() => setSectionMode('study')}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-[0.84rem] font-extrabold transition whitespace-nowrap ${
              sectionMode === 'study'
                ? 'bg-[var(--teal)] text-white shadow-sm'
                : 'text-[var(--muted)] hover:text-[var(--ink)]'
            }`}
          >
            <Layers className="w-4 h-4 shrink-0" />
            <span>بطاقات المراجعة وبنك الأسئلة</span>
          </button>
        </div>
      </div>

      {sectionMode === 'study' ? (
        <StudyHub />
      ) : (
        <>

      <div className="flex flex-wrap justify-between items-center gap-3 mb-5">
        <div role="tablist" aria-label="تصنيفات المعلومات الطبية" className="flex flex-wrap gap-2">
          {MEDICAL_INFO_TABS.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(tab.id)}
                className={`px-3.5 py-2 rounded-[11px] text-[0.84rem] font-bold border transition ${
                  active
                    ? 'bg-[var(--teal)] border-[var(--teal)] text-white'
                    : 'bg-[var(--surface)] border-[var(--border)] text-[var(--muted)] hover:border-[var(--teal)] hover:text-[var(--ink)]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={nextRandomTip}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-[11px] text-[0.84rem] font-extrabold bg-[var(--ok-bg)] border border-[var(--ok-border)] text-[var(--ok)] hover:-translate-y-0.5 hover:shadow-sm transition whitespace-nowrap"
        >
          <RefreshCw className="w-4 h-4" />
          <span>معلومة عشوائية</span>
        </button>
      </div>

      {/* Spotlight banner */}
      <Reveal>
      <div className="flex flex-wrap items-center gap-4 mb-6 p-3.5 sm:p-4 rounded-[18px] bg-gradient-to-l from-[var(--ok-bg)] to-[var(--surface)] border border-[var(--ok-border)]">
        <div className="w-[112px] h-[80px] rounded-xl overflow-hidden shrink-0 border border-[var(--border)] bg-[#0a2a4a]">
          <img
            src={FACT_IMAGES[spotlightFact.imageKey]}
            alt={spotlightFact.question}
            className="w-full h-full object-cover block"
          />
        </div>
        <div className="flex-1 min-w-[220px] flex flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2">
            <strong className="text-[0.78rem] font-extrabold text-[var(--ok)]">
              معلومة اليوم · {spotlightFact.categoryLabel}
            </strong>
            <span className="text-[0.75rem] font-bold text-[var(--muted)]">
              ({spotlightFact.stat})
            </span>
          </div>
          <p className="text-[0.92rem] font-extrabold text-[var(--ink)] leading-[1.4]">
            {spotlightFact.question}
          </p>
          <p className="text-[0.88rem] font-bold text-[var(--ok)] leading-[1.4]">
            الإجابة: <span className="text-[var(--ink)] font-extrabold">{spotlightFact.answer}</span>
          </p>
        </div>
      </div>
      </Reveal>

      {/* Fact Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
        {visibleFacts.map((fact, idx) => (
          <Reveal key={fact.id} delayMs={Math.min(idx * 55, 275)} className="h-full">
          <article
            className="h-full group flex flex-col overflow-hidden rounded-[18px] bg-[var(--surface)] border border-[var(--border)] transition hover:-translate-y-1 hover:border-[var(--teal)] hover:shadow-[0_18px_36px_-18px_rgba(21,101,192,0.42)]"
          >
            <div className="med-info-scrim relative aspect-[4/3] w-full overflow-hidden bg-[#0a2a4a]">
              <img
                src={FACT_IMAGES[fact.imageKey]}
                alt={fact.question}
                className="w-full h-full object-cover block transition-transform duration-300 group-hover:scale-105"
              />
              <div className="absolute inset-x-3.5 bottom-3 z-[1] flex items-center justify-between gap-2.5">
                <span className="text-[0.74rem] font-extrabold text-[#7ee8dc] drop-shadow">
                  {fact.categoryLabel}
                </span>
                <span
                  dir="ltr"
                  className="text-[0.74rem] font-extrabold text-white px-2.5 py-1 rounded-lg bg-[#082044]/75 border border-white/25 backdrop-blur-sm tabular-nums"
                >
                  {fact.stat}
                </span>
              </div>
            </div>
            <div className="flex flex-col gap-3 flex-1 p-5">
              <h3 className="text-[1.02rem] font-extrabold text-[var(--ink)] leading-[1.45]">
                {fact.question}
              </h3>
              <div className="border-r-4 border-[var(--teal)] bg-[var(--ok-bg)] rounded-xl px-3.5 py-2.5">
                <span className="block text-[0.72rem] font-extrabold text-[var(--ok)] mb-0.5">
                  الإجابة السريعة
                </span>
                <p className="text-[0.9rem] font-extrabold text-[var(--ink)] leading-[1.45]">
                  {fact.answer}
                </p>
              </div>
              <p className="text-[0.87rem] text-[var(--muted)] leading-[1.7] mt-auto">
                {fact.description}
              </p>
            </div>
          </article>
          </Reveal>
        ))}
      </div>

      <p className="mt-5 text-[0.78rem] text-[var(--muted)] text-center">
        ملاحظة: هذه المعلومات للتوعية والتثقيف الطبي العام ولا تغني عن استشارة الطبيب المختص.
      </p>
        </>
      )}
    </section>
  );
}
