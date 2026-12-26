import { useEffect, useState } from 'react';
import { FileText, ShieldCheck, X } from 'lucide-react';
import type { StudyReferenceSheet } from '../types';

interface ProtectedReferenceModalProps {
  sheet: StudyReferenceSheet;
  viewerName?: string;
  viewerEmail?: string;
  onClose: () => void;
}

const WATERMARK_SLOTS = [
  'top-4 right-6 -rotate-12',
  'top-1/3 left-8 -rotate-12',
  'bottom-1/3 right-10 -rotate-12',
  'bottom-8 left-10 -rotate-12',
];

export function ProtectedReferenceModal({
  sheet,
  viewerName,
  viewerEmail,
  onClose,
}: ProtectedReferenceModalProps) {
  const [slotIdx, setSlotIdx] = useState(0);
  const [shielded, setShielded] = useState(false);

  const watermarkLabel = [viewerName || 'المدرسة الطبية', viewerEmail || 'محتوى تعليمي محمي']
    .filter(Boolean)
    .join(' • ');

  useEffect(() => {
    document.body.classList.add('lesson-protection-active');
    const timer = window.setInterval(() => {
      setSlotIdx((prev) => (prev + 1) % WATERMARK_SLOTS.length);
    }, 3500);
    const onBlur = () => setShielded(true);
    const onFocus = () => setShielded(false);
    const onKey = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (k === 'escape') {
        onClose();
        return;
      }
      if (
        k === 'printscreen' ||
        ((e.ctrlKey || e.metaKey) && (k === 'p' || k === 's' || k === 'c' || k === 'u'))
      ) {
        e.preventDefault();
        setShielded(true);
        window.setTimeout(() => setShielded(false), 1800);
      }
    };
    window.addEventListener('blur', onBlur);
    window.addEventListener('focus', onFocus);
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.classList.remove('lesson-protection-active');
      window.clearInterval(timer);
      window.removeEventListener('blur', onBlur);
      window.removeEventListener('focus', onFocus);
      window.removeEventListener('keydown', onKey);
    };
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-[#041024]/80 backdrop-blur-sm overflow-y-auto"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="ref-sheet-title"
        onClick={(e) => e.stopPropagation()}
        onContextMenu={(e) => e.preventDefault()}
        onCopy={(e) => e.preventDefault()}
        onCut={(e) => e.preventDefault()}
        className="protected-video-zone relative w-full max-w-[780px] my-auto rounded-[22px] border border-[var(--border)] bg-[var(--surface)] text-[var(--ink)] shadow-2xl overflow-hidden animate-modal-enter"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 p-5 border-b border-[var(--border)] bg-[var(--bg)]">
          <div className="flex items-start gap-3">
            <span className="w-10 h-10 rounded-xl bg-[var(--ok-bg)] border border-[var(--ok-border)] text-[var(--ok)] inline-flex items-center justify-center shrink-0">
              <FileText className="w-5 h-5" />
            </span>
            <div>
              <h2 id="ref-sheet-title" className="text-[1.15rem] font-extrabold">
                {sheet.title}
              </h2>
              <p className="text-[0.8rem] text-[var(--muted)] mt-0.5">{sheet.subtitle}</p>
            </div>
          </div>
          <button
            type="button"
            aria-label="إغلاق المرجع"
            onClick={onClose}
            className="w-9 h-9 rounded-[10px] inline-flex items-center justify-center bg-[var(--surface)] border border-[var(--border)] text-[var(--muted)] hover:text-[var(--ink)]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Protected Content */}
        <div className="relative p-5 sm:p-6 max-h-[68vh] overflow-y-auto flex flex-col gap-5 select-none">
          {/* Dynamic watermark */}
          <div
            aria-hidden="true"
            className={`pointer-events-none fixed sm:absolute z-10 text-[0.72rem] font-extrabold text-[var(--teal)]/20 tracking-wide transition-all duration-700 ${WATERMARK_SLOTS[slotIdx]}`}
          >
            {watermarkLabel}
          </div>

          {shielded && (
            <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-2 bg-[#06152c]/95 text-white p-6 text-center">
              <ShieldCheck className="w-10 h-10 text-[var(--mint)]" />
              <p className="font-extrabold text-[1rem]">تم تفعيل حماية المرجع مؤقتاً</p>
              <p className="text-[0.84rem] text-white/75">
                المحتوى مخصّص للمطالعة داخل المنصة فقط لحماية حقوق المدرسة الطبية.
              </p>
            </div>
          )}

          {sheet.sections.map((section) => (
            <div
              key={section.heading}
              className="rounded-2xl border border-[var(--border)] bg-[var(--bg)] overflow-hidden"
            >
              <div className="px-4 py-3 bg-[var(--ok-bg)] border-b border-[var(--ok-border)]">
                <h3 className="text-[0.94rem] font-extrabold text-[var(--ok)]">
                  {section.heading}
                </h3>
              </div>
              <div className="divide-y divide-[var(--border)]">
                {section.rows.map((row) => (
                  <div
                    key={row.label}
                    className="px-4 py-3 flex flex-wrap items-baseline justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <span className="font-bold text-[0.88rem] text-[var(--ink)]">{row.label}</span>
                      {row.note && (
                        <span className="block text-[0.76rem] text-[var(--muted)] mt-0.5">
                          {row.note}
                        </span>
                      )}
                    </div>
                    <span className="text-[0.86rem] font-extrabold text-[var(--teal)]">
                      {row.value}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ))}

          <div className="flex items-center gap-2 p-3 rounded-xl bg-[var(--surface-soft)] border border-[var(--border)] text-[0.76rem] font-semibold text-[var(--muted)]">
            <ShieldCheck className="w-4 h-4 text-[var(--teal)] shrink-0" />
            <span>
              ملخص مرجعي محمي ضد النسخ والطباعة المباشرة — يمكنك الرجوع إليه في أي وقت من صفحة تفاصيل الدورة أو لوحة «دوراتي».
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
