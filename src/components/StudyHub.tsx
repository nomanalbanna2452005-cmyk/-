import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  HelpCircle,
  Layers,
  RotateCcw,
  Shuffle,
  XCircle,
} from 'lucide-react';
import { CATEGORY_SHORT_LABELS } from '../data/siteData';
import { FLASHCARD_BANK, QUIZ_BANK } from '../data/syllabusData';
import { MEDICAL_SPECIALTIES, type MedicalSpecialty } from '../types';

const MASTERED_STORAGE_KEY = 'med_school_mastered_cards_v1';

function loadMasteredIds(): Set<string> {
  try {
    const raw = localStorage.getItem(MASTERED_STORAGE_KEY);
    if (!raw) return new Set();
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? new Set(arr.map(String)) : new Set();
  } catch {
    return new Set();
  }
}

export function StudyHub() {
  const [mode, setMode] = useState<'flashcards' | 'quiz'>('flashcards');
  const [specialty, setSpecialty] = useState<'all' | MedicalSpecialty>('all');

  // Flashcards state
  const [masteredIds, setMasteredIds] = useState<Set<string>>(() => loadMasteredIds());
  const [cardIndex, setCardIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [shuffleSeed, setShuffleSeed] = useState(0);

  // Quiz state
  const [qIndex, setQIndex] = useState(0);
  const [selectedOpt, setSelectedOpt] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [finished, setFinished] = useState(false);

  const visibleCards = useMemo(() => {
    const base =
      specialty === 'all'
        ? FLASHCARD_BANK
        : FLASHCARD_BANK.filter((c) => c.specialty === specialty);
    if (shuffleSeed === 0) return base;
    return [...base].sort((a, b) => {
      const ha = (a.id.charCodeAt(a.id.length - 1) * 31 + shuffleSeed * 17) % 97;
      const hb = (b.id.charCodeAt(b.id.length - 1) * 31 + shuffleSeed * 17) % 97;
      return ha - hb;
    });
  }, [specialty, shuffleSeed]);

  const visibleQuestions = useMemo(
    () =>
      specialty === 'all' ? QUIZ_BANK : QUIZ_BANK.filter((q) => q.specialty === specialty),
    [specialty],
  );

  const safeCard = visibleCards[cardIndex % Math.max(visibleCards.length, 1)];
  const currentQ = visibleQuestions[qIndex % Math.max(visibleQuestions.length, 1)];

  const toggleMastered = (id: string) => {
    setMasteredIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      try {
        localStorage.setItem(MASTERED_STORAGE_KEY, JSON.stringify([...next]));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  const resetQuiz = () => {
    setQIndex(0);
    setSelectedOpt(null);
    setScore(0);
    setFinished(false);
  };

  const handleSpecialtyChange = (next: 'all' | MedicalSpecialty) => {
    setSpecialty(next);
    setCardIndex(0);
    setFlipped(false);
    resetQuiz();
  };

  const masteredInView = visibleCards.filter((c) => masteredIds.has(c.id)).length;

  return (
    <div className="flex flex-col gap-5">
      {/* Mode Switch + Specialty Filter */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex gap-1 p-1 rounded-xl bg-[var(--surface-soft)] border border-[var(--border)]">
          <button
            type="button"
            onClick={() => setMode('flashcards')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-[0.84rem] font-extrabold transition ${
              mode === 'flashcards'
                ? 'bg-[var(--teal)] text-white shadow-sm'
                : 'text-[var(--muted)] hover:text-[var(--ink)]'
            }`}
          >
            <Layers className="w-4 h-4" />
            <span>بطاقات المراجعة</span>
          </button>
          <button
            type="button"
            onClick={() => setMode('quiz')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-[0.84rem] font-extrabold transition ${
              mode === 'quiz'
                ? 'bg-[var(--teal)] text-white shadow-sm'
                : 'text-[var(--muted)] hover:text-[var(--ink)]'
            }`}
          >
            <HelpCircle className="w-4 h-4" />
            <span>بنك الأسئلة ({visibleQuestions.length})</span>
          </button>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {(['all', ...MEDICAL_SPECIALTIES] as const).map((sp) => (
            <button
              key={sp}
              type="button"
              onClick={() => handleSpecialtyChange(sp)}
              className={`px-3 py-1.5 rounded-lg text-[0.8rem] font-bold border transition ${
                specialty === sp
                  ? 'bg-[var(--ok-bg)] border-[var(--teal)] text-[var(--ok)]'
                  : 'bg-[var(--surface)] border-[var(--border)] text-[var(--muted)] hover:text-[var(--ink)]'
              }`}
            >
              {CATEGORY_SHORT_LABELS[sp]}
            </button>
          ))}
        </div>
      </div>

      {mode === 'flashcards' && safeCard ? (
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-7 flex flex-col gap-5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[0.82rem] font-bold text-[var(--muted)]">
            <span>
              البطاقة {(cardIndex % visibleCards.length) + 1} من {visibleCards.length} · متقنة:{' '}
              <strong className="text-[var(--ok)]">{masteredInView}</strong>
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setShuffleSeed((s) => s + 1);
                  setCardIndex(0);
                  setFlipped(false);
                }}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg)] hover:border-[var(--teal)] text-[var(--ink)] text-[0.78rem]"
              >
                <Shuffle className="w-3.5 h-3.5" />
                <span>خلط البطاقات</span>
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setFlipped((f) => !f)}
            className={`w-full min-h-[220px] rounded-2xl border-2 p-6 sm:p-8 flex flex-col items-center justify-center text-center gap-3 transition-all duration-300 ${
              flipped
                ? 'border-[var(--teal)] bg-[var(--ok-bg)]'
                : 'border-[var(--border-strong)] bg-[var(--bg)] hover:border-[var(--teal)]'
            }`}
          >
            <span className="text-[0.74rem] font-extrabold text-[var(--teal)]">
              {flipped ? 'الإجابة والشرح' : `${CATEGORY_SHORT_LABELS[safeCard.specialty]} · ${safeCard.tag}`}
            </span>
            <p className="text-[1.12rem] sm:text-[1.28rem] font-extrabold text-[var(--ink)] leading-relaxed max-w-[44ch]">
              {flipped ? safeCard.back : safeCard.front}
            </p>
            <span className="text-[0.76rem] font-semibold text-[var(--muted)] mt-1">
              {flipped ? 'اضغط للرجوع إلى السؤال' : 'اضغط لإظهار الإجابة'}
            </span>
          </button>

          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <button
              type="button"
              onClick={() => {
                setFlipped(false);
                setCardIndex((prev) => (prev - 1 + visibleCards.length) % visibleCards.length);
              }}
              className="px-4 py-2 rounded-xl border border-[var(--border-strong)] bg-[var(--bg)] text-[0.84rem] font-bold hover:border-[var(--teal)] transition"
            >
              السابقة
            </button>

            <button
              type="button"
              onClick={() => {
                toggleMastered(safeCard.id);
              }}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-[0.84rem] font-extrabold border transition ${
                masteredIds.has(safeCard.id)
                  ? 'bg-[#16a34a] text-white border-[#16a34a]'
                  : 'bg-[var(--surface-soft)] text-[var(--ink)] border-[var(--border-strong)] hover:border-[var(--ok)]'
              }`}
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>{masteredIds.has(safeCard.id) ? 'تم إتقانها ✓' : 'تحديد كـ متقنة'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setFlipped(false);
                setCardIndex((prev) => (prev + 1) % visibleCards.length);
              }}
              className="px-4 py-2 rounded-xl bg-[var(--teal)] hover:bg-[var(--teal-hover)] text-white text-[0.84rem] font-bold transition"
            >
              التالية
            </button>
          </div>
        </div>
      ) : finished ? (
        <div className="rounded-2xl border border-[var(--ok-border)] bg-[var(--ok-bg)] p-8 text-center flex flex-col items-center gap-3">
          <CheckCircle2 className="w-12 h-12 text-[var(--ok)]" />
          <h3 className="text-[1.3rem] font-extrabold text-[var(--ink)]">
            أتممت الاختبار بنجاح!
          </h3>
          <p className="text-[1rem] font-bold text-[var(--ok)]">
            نتيجتك: {score} من {visibleQuestions.length} ({Math.round((score / Math.max(visibleQuestions.length, 1)) * 100)}%)
          </p>
          <button
            type="button"
            onClick={resetQuiz}
            className="mt-2 inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[var(--teal)] hover:bg-[var(--teal-hover)] text-white text-[0.88rem] font-extrabold transition"
          >
            <RotateCcw className="w-4 h-4" />
            <span>إعادة المحاولة</span>
          </button>
        </div>
      ) : (
        currentQ && (
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-7 flex flex-col gap-4">
            <div className="flex items-center justify-between text-[0.82rem] font-bold text-[var(--muted)]">
              <span>
                السؤال {qIndex + 1} من {visibleQuestions.length} · {CATEGORY_SHORT_LABELS[currentQ.specialty]}
              </span>
              <span className="text-[var(--ok)]">النقاط: {score}</span>
            </div>

            <div className="h-2 rounded-full bg-[var(--surface-soft)] overflow-hidden">
              <div
                className="h-full bg-[var(--teal)] transition-all duration-300"
                style={{ width: `${((qIndex + 1) / Math.max(visibleQuestions.length, 1)) * 100}%` }}
              />
            </div>

            <h3 className="text-[1.08rem] sm:text-[1.18rem] font-extrabold text-[var(--ink)] leading-relaxed pt-1">
              {currentQ.question}
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {currentQ.options.map((opt, idx) => {
                const answered = selectedOpt !== null;
                const isSelected = selectedOpt === idx;
                const isCorrect = idx === currentQ.correctIndex;
                let cls =
                  'border-[var(--border-strong)] bg-[var(--bg)] text-[var(--ink)] hover:border-[var(--teal)]';
                if (answered) {
                  if (isCorrect) {
                    cls = 'border-[#16a34a] bg-emerald-500/15 text-[var(--ink)]';
                  } else if (isSelected && !isCorrect) {
                    cls = 'border-rose-500 bg-rose-500/15 text-[var(--ink)]';
                  } else {
                    cls = 'border-[var(--border)] bg-[var(--bg)] text-[var(--muted)] opacity-70';
                  }
                }
                return (
                  <button
                    key={opt}
                    type="button"
                    disabled={answered}
                    onClick={() => {
                      setSelectedOpt(idx);
                      if (idx === currentQ.correctIndex) setScore((s) => s + 1);
                    }}
                    className={`flex items-center justify-between gap-2 p-3.5 rounded-xl border-2 text-right text-[0.88rem] font-bold transition ${cls}`}
                  >
                    <span>{opt}</span>
                    {answered && isCorrect && <CheckCircle2 className="w-4 h-4 text-[#16a34a] shrink-0" />}
                    {answered && isSelected && !isCorrect && <XCircle className="w-4 h-4 text-rose-500 shrink-0" />}
                  </button>
                );
              })}
            </div>

            {selectedOpt !== null && (
              <div className="p-3.5 rounded-xl bg-[var(--ok-bg)] border border-[var(--ok-border)] text-[0.86rem] font-semibold text-[var(--ink)] flex flex-col gap-3">
                <p>
                  <strong className="text-[var(--ok)]">التوضيح الطبي: </strong>
                  {currentQ.explanation}
                </p>
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => {
                      if (qIndex + 1 >= visibleQuestions.length) {
                        setFinished(true);
                      } else {
                        setQIndex((prev) => prev + 1);
                        setSelectedOpt(null);
                      }
                    }}
                    className="px-4 py-2 rounded-xl bg-[var(--teal)] hover:bg-[var(--teal-hover)] text-white text-[0.84rem] font-extrabold transition"
                  >
                    {qIndex + 1 >= visibleQuestions.length ? 'عرض النتيجة النهائية' : 'السؤال التالي'}
                  </button>
                </div>
              </div>
            )}
          </div>
        )
      )}
    </div>
  );
}
