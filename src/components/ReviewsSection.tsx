import { useState, type FormEvent } from 'react';
import { MessageSquareQuote, Star, X } from 'lucide-react';
import { CATEGORY_SHORT_LABELS } from '../data/siteData';
import {
  MEDICAL_SPECIALTIES,
  type CertificateCourseType,
  type MedicalSpecialty,
  type StudentReview,
} from '../types';
import { Reveal } from './Reveal';

interface ReviewsSectionProps {
  reviews: StudentReview[];
  myReview: StudentReview | null;
  user: { uid: string; displayName: string } | null;
  onRequireAuth: () => void;
  onSubmitReview: (payload: {
    name: string;
    specialty: MedicalSpecialty;
    courseType: CertificateCourseType;
    rating: number;
    comment: string;
  }) => Promise<void>;
}

export function ReviewsSection({
  reviews,
  myReview,
  user,
  onRequireAuth,
  onSubmitReview,
}: ReviewsSectionProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [name, setName] = useState(myReview?.name || user?.displayName || '');
  const [specialty, setSpecialty] = useState<MedicalSpecialty>(
    myReview?.specialty || MEDICAL_SPECIALTIES[0],
  );
  const [courseType, setCourseType] = useState<CertificateCourseType>(
    myReview?.courseType || 'online',
  );
  const [rating, setRating] = useState<number>(myReview?.rating || 5);
  const [comment, setComment] = useState(myReview?.comment || '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const avgRating =
    reviews.length > 0
      ? (reviews.reduce((acc, r) => acc + r.rating, 0) / reviews.length).toFixed(1)
      : null;

  const openModal = () => {
    if (!user) {
      onRequireAuth();
      return;
    }
    setName(myReview?.name || user.displayName || '');
    setSpecialty(myReview?.specialty || MEDICAL_SPECIALTIES[0]);
    setCourseType(myReview?.courseType || 'online');
    setRating(myReview?.rating || 5);
    setComment(myReview?.comment || '');
    setError('');
    setModalOpen(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (name.trim().length < 2) {
      setError('يرجى إدخال اسمك.');
      return;
    }
    if (comment.trim().length < 10) {
      setError('يرجى كتابة رأي أوضح (10 أحرف على الأقل).');
      return;
    }
    setBusy(true);
    setError('');
    try {
      await onSubmitReview({
        name: name.trim(),
        specialty,
        courseType,
        rating,
        comment: comment.trim(),
      });
      setModalOpen(false);
    } catch {
      setError('تعذّر إرسال التقييم حالياً، يرجى المحاولة مرة أخرى.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section
      aria-label="آراء وتقييمات الطلاب"
      className="max-w-[1200px] mx-auto px-4 sm:px-6 py-10 sm:py-14 border-t border-[var(--border)]"
    >
      <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
        <div>
          <h2 className="text-[1.45rem] sm:text-[1.75rem] font-extrabold text-[var(--ink)] flex items-center gap-2">
            <MessageSquareQuote className="w-6 h-6 text-[var(--teal)]" />
            <span>آراء وتقييمات الطلاب</span>
          </h2>
          <p className="text-[0.92rem] text-[var(--muted)] mt-1">
            {avgRating
              ? `متوسط تقييم الطلاب الموثّقين: ${avgRating} من 5 (${reviews.length} تقييم)`
              : 'تجارب حقيقية لطلاب المدرسة الطبية — تُنشر بعد مراجعة الإدارة لضمان المصداقية.'}
          </p>
        </div>

        <button
          type="button"
          onClick={openModal}
          className="px-4 py-2 rounded-xl bg-[var(--ok-bg)] border border-[var(--ok-border)] text-[var(--ok)] hover:border-[var(--teal)] text-[0.86rem] font-extrabold transition"
        >
          {myReview ? 'تعديل تقييمي' : 'شارك تجربتك معنا'}
        </button>
      </div>

      {myReview && myReview.status === 'pending' && (
        <div className="mb-4 p-3 rounded-xl bg-amber-500/10 border border-amber-400/40 text-amber-700 dark:text-amber-200 text-[0.82rem] font-bold">
          تقييمك وصل بنجاح وهو بانتظار موافقة الإدارة ليظهر للجميع.
        </div>
      )}

      {reviews.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--surface)] p-8 text-center flex flex-col items-center gap-2">
          <Star className="w-8 h-8 text-amber-400" />
          <p className="text-[0.95rem] font-extrabold text-[var(--ink)]">
            كن أول طالب يشارك تجربته في المدرسة الطبية
          </p>
          <p className="text-[0.84rem] text-[var(--muted)] max-w-[46ch]">
            تقييمك يساعد الطلاب الجدد في اختيار الدورة المناسبة بثقة ووضوح.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-5">
          {reviews.map((rev, idx) => (
            <Reveal key={rev.id} delayMs={idx * 70} className="h-full">
            <article
              className="h-full rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-6 shadow-[0_12px_32px_-22px_rgba(7,31,59,0.22)] dark:shadow-none flex flex-col gap-3.5 hover:border-[var(--teal)]/60 transition"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-0.5 text-amber-400" aria-label={`تقييم ${rev.rating} من 5`}>
                  {[1, 2, 3, 4, 5].map((star) => (
                    <Star
                      key={star}
                      className={`w-4 h-4 ${star <= rev.rating ? 'fill-current' : 'text-slate-300 dark:text-slate-600'}`}
                    />
                  ))}
                </div>
                <span className="text-[0.72rem] font-bold text-[var(--teal)]">
                  {rev.courseType === 'online' ? 'أونلاين' : 'وجاهي'} · {CATEGORY_SHORT_LABELS[rev.specialty]}
                </span>
              </div>
              <p className="text-[0.92rem] text-[var(--ink)] leading-[1.82] flex-1">
                «{rev.comment}»
              </p>
              <div className="pt-3 border-t border-[var(--border)] flex items-center justify-between text-[0.8rem]">
                <strong className="font-extrabold text-[var(--ink)]">{rev.name}</strong>
                <span className="text-[var(--muted)] font-semibold tabular-nums">{rev.createdAtLabel}</span>
              </div>
            </article>
            </Reveal>
          ))}
        </div>
      )}

      {modalOpen && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-[#081e42]/65 backdrop-blur-sm overflow-y-auto"
          onClick={() => setModalOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-[460px] my-auto rounded-[20px] border border-[var(--border)] bg-[var(--surface)] text-[var(--ink)] p-6 shadow-[var(--shadow-lg)] animate-modal-enter"
          >
            <button
              type="button"
              aria-label="إغلاق"
              onClick={() => setModalOpen(false)}
              className="absolute top-4 left-4 w-9 h-9 rounded-[10px] inline-flex items-center justify-center bg-[var(--surface-soft)] border border-[var(--border)] text-[var(--muted)]"
            >
              <X className="w-4 h-4" />
            </button>

            <h3 className="text-[1.2rem] font-extrabold mb-1 pl-10">شارك تقييمك للمدرسة الطبية</h3>
            <p className="text-[0.82rem] text-[var(--muted)] mb-4">
              تُراجع الإدارة التقييم قبل عرضه للجميع.
            </p>

            {error && (
              <div className="mb-3 p-3 rounded-xl bg-[var(--danger-bg)] border border-[var(--danger-border)] text-[var(--danger)] text-[0.82rem] font-bold">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="flex flex-col gap-3">
              <div className="flex flex-col gap-1">
                <span className="text-[0.83rem] font-bold">التقييم</span>
                <div className="flex items-center gap-1.5">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setRating(star)}
                      aria-label={`${star} نجوم`}
                      className="p-1 transition hover:scale-110"
                    >
                      <Star
                        className={`w-7 h-7 ${
                          star <= rating
                            ? 'text-amber-400 fill-current'
                            : 'text-slate-300 dark:text-slate-600'
                        }`}
                      />
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-col gap-1">
                <label htmlFor="rev-name" className="text-[0.83rem] font-bold">الاسم</label>
                <input
                  id="rev-name"
                  type="text"
                  required
                  minLength={2}
                  maxLength={80}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border-strong)] bg-[var(--bg)] dark:bg-[#071324]"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div className="flex flex-col gap-1">
                  <label htmlFor="rev-type" className="text-[0.83rem] font-bold">نوع الدورة</label>
                  <select
                    id="rev-type"
                    value={courseType}
                    onChange={(e) => setCourseType(e.target.value as CertificateCourseType)}
                    className="w-full px-3 py-2.5 rounded-xl border border-[var(--border-strong)] bg-[var(--bg)] dark:bg-[#071324]"
                  >
                    <option value="online">أونلاين</option>
                    <option value="inperson">وجاهي</option>
                  </select>
                </div>
                <div className="flex flex-col gap-1">
                  <label htmlFor="rev-spec" className="text-[0.83rem] font-bold">التخصص</label>
                  <select
                    id="rev-spec"
                    value={specialty}
                    onChange={(e) => setSpecialty(e.target.value as MedicalSpecialty)}
                    className="w-full px-3 py-2.5 rounded-xl border border-[var(--border-strong)] bg-[var(--bg)] dark:bg-[#071324]"
                  >
                    {MEDICAL_SPECIALTIES.map((sp) => (
                      <option key={sp} value={sp}>
                        {CATEGORY_SHORT_LABELS[sp]}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex flex-col gap-1">
                <label htmlFor="rev-comment" className="text-[0.83rem] font-bold">رأيك وتجربتك</label>
                <textarea
                  id="rev-comment"
                  required
                  rows={3}
                  minLength={10}
                  maxLength={400}
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder="اكتب رأيك الصادق حول الشرح، التنظيم، والفائدة العملية..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border-strong)] bg-[var(--bg)] dark:bg-[#071324]"
                />
              </div>

              <button
                type="submit"
                disabled={busy}
                className="w-full py-2.5 rounded-xl bg-[var(--teal)] hover:bg-[var(--teal-hover)] text-white font-bold text-[0.9rem] disabled:opacity-60 transition"
              >
                {busy ? 'جاري الإرسال...' : 'إرسال التقييم للمراجعة'}
              </button>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}
