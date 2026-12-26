import { useState } from 'react';
import { Award, CheckCircle2, RotateCcw, X, XCircle } from 'lucide-react';
import type { CourseQuiz, QuizAttempt } from '../types';

interface CourseQuizModalProps {
  quiz: CourseQuiz;
  previousAttempt?: QuizAttempt | null;
  onClose: () => void;
  onSubmitResult: (result: {
    courseId: string;
    courseTitle: string;
    score: number;
    correctCount: number;
    totalQuestions: number;
    passed: boolean;
  }) => Promise<void>;
}

export function CourseQuizModal({
  quiz,
  previousAttempt,
  onClose,
  onSubmitResult,
}: CourseQuizModalProps) {
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [submitted, setSubmitted] = useState(false);
  const [saving, setSaving] = useState(false);
  const [lastResult, setLastResult] = useState<{
    score: number;
    correctCount: number;
    totalQuestions: number;
    passed: boolean;
  } | null>(null);

  const total = quiz.questions.length;
  const answeredCount = quiz.questions.filter((q) => answers[q.id] !== undefined).length;

  const handleSubmit = async () => {
    if (answeredCount < total || total === 0) return;
    let correctCount = 0;
    quiz.questions.forEach((q) => {
      if (answers[q.id] === q.correctIndex) correctCount += 1;
    });
    const score = Math.round((correctCount / total) * 100);
    const passed = score >= quiz.passScore;

    setSaving(true);
    try {
      await onSubmitResult({
        courseId: quiz.courseId,
        courseTitle: quiz.courseTitle,
        score,
        correctCount,
        totalQuestions: total,
        passed,
      });
      setLastResult({ score, correctCount, totalQuestions: total, passed });
      setSubmitted(true);
    } finally {
      setSaving(false);
    }
  };

  const handleRetry = () => {
    setAnswers({});
    setSubmitted(false);
    setLastResult(null);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5"
    >
      <div className="w-full max-w-[680px] max-h-[calc(100dvh-32px)] rounded-3xl border border-[var(--border-strong)] bg-[var(--surface)] text-[var(--ink)] shadow-2xl flex flex-col overflow-hidden animate-modal-enter">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-5 py-4 bg-[#0a2a4a] dark:bg-[#0f294a] text-white shrink-0">
          <div className="min-w-0">
            <h2 className="text-[1.02rem] font-extrabold truncate">
              اختبار الدورة: {quiz.courseTitle}
            </h2>
            <p className="text-[0.76rem] text-white/80 mt-0.5">
              {total} أسئلة · نسبة الاجتياز المطلوبة: {quiz.passScore}%
              {previousAttempt ? ` · أفضل نتيجة سابقة: ${previousAttempt.score}%` : ''}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق الاختبار"
            className="w-8 h-8 rounded-lg bg-white/15 hover:bg-white/25 inline-flex items-center justify-center shrink-0 transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 flex flex-col gap-4">
          {submitted && lastResult && (
            <div
              className={`rounded-2xl border p-4 flex flex-wrap items-center justify-between gap-3 ${
                lastResult.passed
                  ? 'bg-[var(--ok-bg)] border-[var(--ok-border)] text-[var(--ok)]'
                  : 'bg-rose-500/10 border-rose-500/35 text-rose-700 dark:text-rose-300'
              }`}
            >
              <div className="flex items-center gap-3">
                {lastResult.passed ? (
                  <Award className="w-9 h-9 shrink-0" />
                ) : (
                  <XCircle className="w-9 h-9 shrink-0" />
                )}
                <div>
                  <strong className="block text-[1rem] font-extrabold">
                    {lastResult.passed ? 'مبروك! لقد اجتزت الاختبار بنجاح' : 'لم تصل لنسبة الاجتياز بعد'}
                  </strong>
                  <span className="text-[0.84rem] font-bold">
                    نتيجتك: {lastResult.score}% ({lastResult.correctCount} من {lastResult.totalQuestions} إجابة صحيحة)
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={handleRetry}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[var(--surface)] border border-current/25 text-[0.82rem] font-extrabold"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>إعادة المحاولة</span>
              </button>
            </div>
          )}

          {quiz.questions.map((q, idx) => {
            const picked = answers[q.id];
            return (
              <div
                key={q.id}
                className="rounded-2xl border border-[var(--border)] bg-[var(--surface-soft)] p-4 flex flex-col gap-2.5"
              >
                <h3 className="text-[0.92rem] font-extrabold text-[var(--ink)] leading-relaxed">
                  <span className="text-[var(--teal)] ml-1.5">{idx + 1}.</span>
                  {q.question}
                </h3>
                <div className="flex flex-col gap-2">
                  {q.options.map((opt, optIdx) => {
                    const isSelected = picked === optIdx;
                    const isCorrect = optIdx === q.correctIndex;
                    let cls =
                      'border-[var(--border)] bg-[var(--surface)] text-[var(--ink)] hover:border-[var(--teal)]';
                    if (submitted) {
                      if (isCorrect) {
                        cls = 'border-emerald-500 bg-emerald-500/12 text-emerald-800 dark:text-emerald-200';
                      } else if (isSelected && !isCorrect) {
                        cls = 'border-rose-500 bg-rose-500/12 text-rose-700 dark:text-rose-300';
                      }
                    } else if (isSelected) {
                      cls = 'border-[var(--teal)] bg-[var(--teal)]/10 text-[var(--teal)]';
                    }

                    return (
                      <button
                        key={optIdx}
                        type="button"
                        disabled={submitted}
                        onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: optIdx }))}
                        className={`w-full text-right px-3.5 py-2.5 rounded-xl border text-[0.86rem] font-bold flex items-center justify-between gap-2 transition ${cls}`}
                      >
                        <span>{opt}</span>
                        {submitted && isCorrect && <CheckCircle2 className="w-4 h-4 shrink-0" />}
                        {submitted && isSelected && !isCorrect && <XCircle className="w-4 h-4 shrink-0" />}
                      </button>
                    );
                  })}
                </div>
                {submitted && q.explanation && (
                  <p className="mt-1 px-3 py-2 rounded-xl bg-[var(--surface)] border border-[var(--border)] text-[0.8rem] text-[var(--muted)] leading-relaxed">
                    <strong className="text-[var(--ink)] ml-1">التوضيح:</strong>
                    {q.explanation}
                  </p>
                )}
              </div>
            );
          })}
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-[var(--border)] bg-[var(--bg)] flex items-center justify-between gap-3 shrink-0">
          <span className="text-[0.8rem] font-bold text-[var(--muted)] tabular-nums">
            تمت الإجابة عن {answeredCount} من {total}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="h-10 px-4 rounded-xl border border-[var(--border-strong)] text-[0.84rem] font-bold hover:bg-[var(--surface-soft)] transition"
            >
              إغلاق
            </button>
            {!submitted && (
              <button
                type="button"
                disabled={answeredCount < total || saving}
                onClick={() => void handleSubmit()}
                className="h-10 px-5 rounded-xl bg-[var(--teal)] hover:bg-[var(--teal-hover)] disabled:opacity-50 text-white text-[0.84rem] font-extrabold transition"
              >
                {saving ? 'جاري التقييم...' : 'إرسال الإجابات'}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
