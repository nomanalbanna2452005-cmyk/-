import { useState } from 'react';
import {
  BookOpen,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  FileText,
  GraduationCap,
  MapPin,
  ShieldCheck,
  X,
} from 'lucide-react';
import { SPECIALTY_SYLLABUS, STUDY_REFERENCE_SHEETS } from '../data/syllabusData';
import type { MedicalSpecialty } from '../types';
import { ProtectedReferenceModal } from './ProtectedReferenceModal';

export interface SyllabusCourseTarget {
  id: string;
  kind: 'online' | 'inperson';
  title: string;
  category: MedicalSpecialty;
  level: string;
  unitsOrSeats: string;
  description: string;
  imageSrc: string;
  date?: string;
  place?: string;
  isUnlocked?: boolean;
  isPublished?: boolean;
  primaryActionLabel: string;
  onPrimaryAction: () => void;
}

interface CourseSyllabusModalProps {
  course: SyllabusCourseTarget;
  viewerName?: string;
  viewerEmail?: string;
  onClose: () => void;
}

export function CourseSyllabusModal({
  course,
  viewerName,
  viewerEmail,
  onClose,
}: CourseSyllabusModalProps) {
  const syllabus = SPECIALTY_SYLLABUS[course.category];
  const refSheet = STUDY_REFERENCE_SHEETS[course.category];
  const [openUnitIdx, setOpenUnitIdx] = useState<number>(0);
  const [showReference, setShowReference] = useState(false);

  return (
    <>
      <div
        className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-[#081e42]/70 backdrop-blur-sm overflow-y-auto"
        onClick={onClose}
      >
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="syllabus-modal-title"
          onClick={(e) => e.stopPropagation()}
          className="relative w-full max-w-[820px] my-auto rounded-[22px] border border-[var(--border)] bg-[var(--surface)] text-[var(--ink)] shadow-[var(--shadow-lg)] overflow-hidden animate-modal-enter"
        >
          {/* Hero Header */}
          <div className="relative h-[200px] sm:h-[220px] bg-[#0a2a4a] overflow-hidden">
            <img
              src={course.imageSrc}
              alt={course.title}
              className="w-full h-full object-cover opacity-85"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#061834] via-[#061834]/55 to-transparent" />
            <button
              type="button"
              aria-label="إغلاق تفاصيل الدورة"
              onClick={onClose}
              className="absolute top-4 left-4 w-9 h-9 rounded-[10px] inline-flex items-center justify-center bg-[#061834]/80 border border-white/25 text-white hover:bg-[var(--teal)] transition"
            >
              <X className="w-4 h-4" />
            </button>
            <div className="absolute inset-x-5 bottom-4 text-white flex flex-col gap-1">
              <div className="flex flex-wrap items-center gap-2 text-[0.76rem] font-bold text-[#7ee8dc]">
                <span>{course.kind === 'online' ? 'دورة إلكترونية (أونلاين)' : 'دورة وجاهية عملية'}</span>
                <span>·</span>
                <span>{course.level}</span>
                <span>·</span>
                <span>{course.unitsOrSeats}</span>
              </div>
              <h2 id="syllabus-modal-title" className="text-[1.3rem] sm:text-[1.55rem] font-extrabold leading-snug">
                {course.title}
              </h2>
            </div>
          </div>

          {/* Body */}
          <div className="p-5 sm:p-6 max-h-[60vh] overflow-y-auto flex flex-col gap-5">
            <p className="text-[0.94rem] text-[var(--muted)] leading-relaxed">{course.description}</p>

            {/* Quick Facts Row */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div className="flex items-center gap-2.5 p-3 rounded-xl border border-[var(--border)] bg-[var(--bg)]">
                <GraduationCap className="w-5 h-5 text-[var(--teal)] shrink-0" />
                <div className="min-w-0">
                  <span className="block text-[0.7rem] text-[var(--muted)] font-semibold">
                    المحاضر / الإشراف
                  </span>
                  <strong className="block text-[0.8rem] font-extrabold truncate">
                    {syllabus.instructorName}
                  </strong>
                </div>
              </div>
              <div className="flex items-center gap-2.5 p-3 rounded-xl border border-[var(--border)] bg-[var(--bg)]">
                <Clock className="w-5 h-5 text-[var(--ok)] shrink-0" />
                <div className="min-w-0">
                  <span className="block text-[0.7rem] text-[var(--muted)] font-semibold">
                    المدة التقديرية
                  </span>
                  <strong className="block text-[0.8rem] font-extrabold">
                    {syllabus.estimatedHours}
                  </strong>
                </div>
              </div>
              <div className="flex items-center gap-2.5 p-3 rounded-xl border border-[var(--border)] bg-[var(--bg)]">
                <ShieldCheck className="w-5 h-5 text-amber-500 shrink-0" />
                <div className="min-w-0">
                  <span className="block text-[0.7rem] text-[var(--muted)] font-semibold">
                    الشهادة والتوثيق
                  </span>
                  <strong className="block text-[0.8rem] font-extrabold">
                    شهادة رقمية قابلة للتحقق
                  </strong>
                </div>
              </div>
            </div>

            {course.kind === 'inperson' && (course.date || course.place) && (
              <div className="flex flex-wrap gap-4 p-3.5 rounded-xl bg-[var(--ok-bg)] border border-[var(--ok-border)] text-[0.84rem] font-bold">
                {course.date && (
                  <span className="inline-flex items-center gap-1.5 text-[var(--ink)]">
                    <Calendar className="w-4 h-4 text-[var(--teal)]" />
                    <span>{course.date}</span>
                  </span>
                )}
                {course.place && (
                  <span className="inline-flex items-center gap-1.5 text-[var(--ink)]">
                    <MapPin className="w-4 h-4 text-[var(--ok)]" />
                    <span>{course.place}</span>
                  </span>
                )}
              </div>
            )}

            {/* What you will learn */}
            <div className="flex flex-col gap-2.5">
              <h3 className="text-[1rem] font-extrabold text-[var(--ink)]">ماذا ستتعلّم في هذه الدورة؟</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {syllabus.outcomes.map((item) => (
                  <div
                    key={item}
                    className="flex items-start gap-2 p-2.5 rounded-xl border border-[var(--border)] bg-[var(--bg)] text-[0.83rem] font-semibold"
                  >
                    <CheckCircle2 className="w-4 h-4 text-[var(--ok)] shrink-0 mt-0.5" />
                    <span>{item}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Units Accordion */}
            <div className="flex flex-col gap-2">
              <h3 className="text-[1rem] font-extrabold text-[var(--ink)] flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-[var(--teal)]" />
                <span>منهج الدورة والوحدات ({syllabus.units.length})</span>
              </h3>
              {syllabus.units.map((unit, idx) => {
                const isOpen = openUnitIdx === idx;
                return (
                  <div
                    key={unit.title}
                    className="rounded-xl border border-[var(--border)] bg-[var(--bg)] overflow-hidden"
                  >
                    <button
                      type="button"
                      onClick={() => setOpenUnitIdx(isOpen ? -1 : idx)}
                      aria-expanded={isOpen}
                      className="w-full px-4 py-3 flex items-center justify-between gap-2 text-right hover:bg-[var(--surface-soft)] transition"
                    >
                      <span className="text-[0.88rem] font-extrabold text-[var(--ink)]">
                        {unit.title}
                      </span>
                      <div className="flex items-center gap-2 shrink-0 text-[0.76rem] font-bold text-[var(--muted)]">
                        <span>{unit.duration}</span>
                        {isOpen ? (
                          <ChevronUp className="w-4 h-4" />
                        ) : (
                          <ChevronDown className="w-4 h-4" />
                        )}
                      </div>
                    </button>
                    {isOpen && (
                      <ul className="px-5 pb-3.5 pt-1 flex flex-col gap-1.5 border-t border-[var(--border)]/70 text-[0.82rem] text-[var(--muted)] font-semibold">
                        {unit.topics.map((t) => (
                          <li key={t} className="flex items-center gap-2">
                            <span className="w-1.5 h-1.5 rounded-full bg-[var(--teal)] shrink-0" />
                            <span>{t}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Protected Reference Preview Button */}
            <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-2xl bg-[var(--surface-soft)] border border-[var(--border)]">
              <div className="flex items-center gap-2.5">
                <FileText className="w-5 h-5 text-[var(--teal)] shrink-0" />
                <div>
                  <strong className="block text-[0.88rem] font-extrabold">ملخص ومرجع سريع محمي</strong>
                  <span className="block text-[0.76rem] text-[var(--muted)]">
                    جداول وإرشادات طبية مركّزة لهذا التخصص للمطالعة داخل المنصة.
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowReference(true)}
                className="px-3.5 py-2 rounded-xl bg-[var(--surface)] border border-[var(--border-strong)] hover:border-[var(--teal)] text-[0.82rem] font-extrabold text-[var(--ink)] transition"
              >
                فتح الملخص المرجعي
              </button>
            </div>
          </div>

          {/* Sticky Action Footer */}
          <div className="p-4 sm:px-6 border-t border-[var(--border)] bg-[var(--bg)] flex flex-wrap items-center justify-between gap-3">
            <span className="text-[0.8rem] font-semibold text-[var(--muted)]">
              {course.kind === 'online'
                ? 'بعد الدفع يتم تفعيل هذه الدورة وحدها من الأدمن لحسابك.'
                : 'احجز مقعدك مباشرة أو تواصل عبر الواتساب للتأكيد.'}
            </span>
            <button
              type="button"
              onClick={() => {
                onClose();
                course.onPrimaryAction();
              }}
              className="px-5 py-2.5 rounded-xl bg-[var(--teal)] hover:bg-[var(--teal-hover)] text-white text-[0.9rem] font-extrabold transition"
            >
              {course.primaryActionLabel}
            </button>
          </div>
        </div>
      </div>

      {showReference && (
        <ProtectedReferenceModal
          sheet={refSheet}
          viewerName={viewerName}
          viewerEmail={viewerEmail}
          onClose={() => setShowReference(false)}
        />
      )}
    </>
  );
}
