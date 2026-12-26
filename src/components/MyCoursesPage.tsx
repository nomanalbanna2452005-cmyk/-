import { useState } from 'react';
import {
  Award,
  BookOpen,
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  ExternalLink,
  FileText,
  GraduationCap,
  MapPin,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react';
import { buildCourseWhatsAppUrl, COURSE_IMAGES } from '../data/siteData';
import { STUDY_REFERENCE_SHEETS } from '../data/syllabusData';
import {
  STATUS_LABELS,
  type CertificateRecord,
  type CourseQuiz,
  type CourseResource,
  type InPersonCourse,
  type InPersonRegistration,
  type MedicalSpecialty,
  type OnlineCourse,
  type QuizAttempt,
} from '../types';
import { CertificateCard } from './CertificateCard';
import { CourseQuizModal } from './CourseQuizModal';
import { WhatsAppIcon } from './Icons';
import { ProtectedLessonModal } from './ProtectedLessonModal';
import { ProtectedReferenceModal } from './ProtectedReferenceModal';

interface MyCoursesPageProps {
  user: { uid: string; email: string; displayName: string };
  onlineCourses: OnlineCourse[];
  approvedCourseIds: string[];
  requestedCourseIds: string[];
  isPendingRequest: boolean;
  lastActivatedAtLabel?: string;
  lastActivatedByName?: string;
  isAdmin: boolean;
  inPersonCourses: InPersonCourse[];
  inPersonRegs: InPersonRegistration[];
  certificates: CertificateRecord[];
  hoursCompleted: number;
  syncedProgress?: Record<string, number>;
  courseResources?: CourseResource[];
  courseQuizzes?: CourseQuiz[];
  quizAttempts?: QuizAttempt[];
  onSaveProgress?: (nextMap: Record<string, number>) => void;
  onSubmitQuizAttempt?: (result: {
    courseId: string;
    courseTitle: string;
    score: number;
    correctCount: number;
    totalQuestions: number;
    passed: boolean;
  }) => Promise<void>;
  onGoToCourses: () => void;
  onGoToVerify: (code: string) => void;
  onLogAttendance: (courseTitle: string, hours: number) => Promise<void>;
  onNotify: (msg: string) => void;
}

function getProgressKey(uid: string) {
  return `med_school_progress_v1_${uid}`;
}

function loadCourseProgress(uid: string): Record<string, number> {
  try {
    const raw = localStorage.getItem(getProgressKey(uid));
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return typeof parsed === 'object' && parsed ? parsed : {};
  } catch {
    return {};
  }
}

export function MyCoursesPage({
  user,
  onlineCourses,
  approvedCourseIds,
  requestedCourseIds,
  isPendingRequest,
  lastActivatedAtLabel,
  lastActivatedByName,
  isAdmin,
  inPersonCourses,
  inPersonRegs,
  certificates,
  hoursCompleted,
  syncedProgress,
  courseResources = [],
  courseQuizzes = [],
  quizAttempts = [],
  onSaveProgress,
  onSubmitQuizAttempt,
  onGoToCourses,
  onGoToVerify,
  onLogAttendance,
  onNotify,
}: MyCoursesPageProps) {
  const [localProgressMap, setLocalProgressMap] = useState<Record<string, number>>(() =>
    loadCourseProgress(user.uid),
  );
  const progressMap = syncedProgress ? { ...localProgressMap, ...syncedProgress } : localProgressMap;
  const [activeLessonCourse, setActiveLessonCourse] = useState<OnlineCourse | null>(null);
  const [activeRefSpecialty, setActiveRefSpecialty] = useState<MedicalSpecialty | null>(null);
  const [activeCert, setActiveCert] = useState<CertificateRecord | null>(null);
  const [activeQuiz, setActiveQuiz] = useState<CourseQuiz | null>(null);

  const unlockedOnline = isAdmin
    ? onlineCourses
    : onlineCourses.filter((c) => approvedCourseIds.includes(c.id));
  const pendingOnline =
    !isAdmin && isPendingRequest
      ? onlineCourses.filter(
          (c) => requestedCourseIds.includes(c.id) && !approvedCourseIds.includes(c.id),
        )
      : [];
  const myRegs = inPersonRegs.filter((r) => r.uid === user.uid);

  const updateProgress = (courseId: string, pct: number) => {
    const clamped = Math.max(0, Math.min(100, pct));
    const next = { ...progressMap, [courseId]: clamped };
    setLocalProgressMap(next);
    try {
      localStorage.setItem(getProgressKey(user.uid), JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
    onSaveProgress?.(next);
  };

  return (
    <section className="max-w-[1200px] mx-auto px-6 py-10 sm:py-12 flex flex-col gap-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[clamp(1.55rem,3vw,2.1rem)] font-extrabold text-[var(--ink)]">
            لوحة «دوراتي» وشهاداتي
          </h1>
          <p className="text-[0.94rem] text-[var(--muted)] mt-1">
            مكان واحد يجمع دوراتك المفعّلة، نسبة تقدّمك، المراجع المحمية، وشهادات الإتمام الموثّقة.
          </p>
        </div>
        <button
          type="button"
          onClick={onGoToCourses}
          className="px-4 py-2.5 rounded-xl bg-[var(--teal)] hover:bg-[var(--teal-hover)] text-white text-[0.86rem] font-extrabold transition"
        >
          تصفّح كل الدورات
        </button>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 flex items-center gap-3">
          <span className="w-11 h-11 rounded-xl bg-[var(--ok-bg)] border border-[var(--ok-border)] text-[var(--ok)] inline-flex items-center justify-center shrink-0">
            <BookOpen className="w-5 h-5" />
          </span>
          <div>
            <span className="block text-[0.74rem] text-[var(--muted)] font-semibold">دورات أونلاين مفعّلة</span>
            <strong className="text-[1.25rem] font-extrabold tabular-nums">{unlockedOnline.length}</strong>
          </div>
        </div>
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 flex items-center gap-3">
          <span className="w-11 h-11 rounded-xl bg-[var(--surface-soft)] border border-[var(--border)] text-[var(--teal)] inline-flex items-center justify-center shrink-0">
            <Users className="w-5 h-5" />
          </span>
          <div>
            <span className="block text-[0.74rem] text-[var(--muted)] font-semibold">تسجيلات وجاهية</span>
            <strong className="text-[1.25rem] font-extrabold tabular-nums">{myRegs.length}</strong>
          </div>
        </div>
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 flex items-center gap-3">
          <span className="w-11 h-11 rounded-xl bg-amber-500/15 border border-amber-400/35 text-amber-500 inline-flex items-center justify-center shrink-0">
            <Award className="w-5 h-5" />
          </span>
          <div>
            <span className="block text-[0.74rem] text-[var(--muted)] font-semibold">الشهادات الموثّقة</span>
            <strong className="text-[1.25rem] font-extrabold tabular-nums">{certificates.length}</strong>
          </div>
        </div>
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 flex items-center gap-3">
          <span className="w-11 h-11 rounded-xl bg-[var(--ok-bg)] border border-[var(--ok-border)] text-[var(--ok)] inline-flex items-center justify-center shrink-0">
            <GraduationCap className="w-5 h-5" />
          </span>
          <div>
            <span className="block text-[0.74rem] text-[var(--muted)] font-semibold">ساعات التعلّم</span>
            <strong className="text-[1.25rem] font-extrabold tabular-nums">{hoursCompleted}</strong>
          </div>
        </div>
      </div>

      {/* Certificates Section */}
      <div className="flex flex-col gap-3">
        <h2 className="text-[1.25rem] font-extrabold text-[var(--ink)] flex items-center gap-2">
          <Award className="w-5 h-5 text-amber-500" />
          <span>شهاداتي الرقمية ({certificates.length})</span>
        </h2>
        {certificates.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--surface)] p-6 text-center text-[var(--muted)] font-semibold text-[0.88rem]">
            لم تصدر شهادات لحسابك بعد — بعد إتمام الدورة (أونلاين أو وجاهي) تصدر الإدارة شهادتك الموثّقة برمز QR وتظهر هنا تلقائياً.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {certificates.map((cert) => (
              <div
                key={cert.certCode}
                className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 flex flex-col gap-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="text-[0.74rem] font-extrabold text-[var(--teal)]">
                      {cert.courseType === 'online' ? 'أونلاين' : 'وجاهي'} · {cert.issueDate}
                    </span>
                    <h3 className="text-[1.06rem] font-extrabold text-[var(--ink)] mt-0.5">
                      {cert.courseTitle}
                    </h3>
                  </div>
                  <span
                    className={`px-2.5 py-1 rounded-lg text-[0.7rem] font-extrabold ${
                      cert.revoked
                        ? 'bg-[var(--danger-bg)] text-[var(--danger)]'
                        : 'bg-[var(--ok-bg)] text-[var(--ok)]'
                    }`}
                  >
                    {cert.revoked ? 'ملغاة' : 'موثّقة'}
                  </span>
                </div>
                <div className="text-[0.78rem] text-[var(--muted)] font-bold" dir="ltr">
                  {cert.certCode}
                </div>
                <div className="flex flex-wrap gap-2 mt-auto pt-2 border-t border-[var(--border)]">
                  <button
                    type="button"
                    onClick={() => setActiveCert(cert)}
                    className="px-3.5 py-2 rounded-xl bg-[var(--teal)] hover:bg-[var(--teal-hover)] text-white text-[0.8rem] font-bold transition"
                  >
                    عرض وطباعة الشهادة
                  </button>
                  <button
                    type="button"
                    onClick={() => onGoToVerify(cert.certCode)}
                    className="px-3.5 py-2 rounded-xl bg-[var(--bg)] border border-[var(--border-strong)] hover:border-[var(--teal)] text-[var(--ink)] text-[0.8rem] font-bold transition inline-flex items-center gap-1"
                  >
                    <ShieldCheck className="w-3.5 h-3.5 text-[var(--ok)]" />
                    <span>صفحة التحقق</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Unlocked Online Courses */}
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-[1.25rem] font-extrabold text-[var(--ink)] flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-[var(--teal)]" />
            <span>دوراتي الإلكترونية المفعّلة ({unlockedOnline.length})</span>
          </h2>
          {!isAdmin && unlockedOnline.length > 0 && (lastActivatedAtLabel || lastActivatedByName) && (
            <span className="text-[0.76rem] font-bold text-[var(--muted)]">
              آخر تفعيل{lastActivatedAtLabel ? `: ${lastActivatedAtLabel}` : ''}
              {lastActivatedByName ? ` · بواسطة: ${lastActivatedByName}` : ''}
            </span>
          )}
        </div>

        {pendingOnline.length > 0 && (
          <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-400/40 text-amber-700 dark:text-amber-200 text-[0.84rem] font-bold flex items-center gap-2">
            <Clock className="w-4 h-4 shrink-0" />
            <span>
              لديك طلب قيد المراجعة لتفعيل: {pendingOnline.map((c) => c.title).join('، ')}
            </span>
          </div>
        )}

        {unlockedOnline.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--surface)] p-6 text-center text-[var(--muted)] font-semibold text-[0.88rem]">
            لا توجد دورات إلكترونية مفعّلة لحسابك حالياً. اختر الدورة المطلوبة من صفحة الدورات وقدّم إشعار الدفع.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {unlockedOnline.map((course) => {
              const pct = progressMap[course.id] ?? 0;
              const imgSrc = course.imageUrl || COURSE_IMAGES[course.imageKey];
              return (
                <article
                  key={course.id}
                  className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] overflow-hidden flex flex-col"
                >
                  <div className="flex gap-3 p-4">
                    <img
                      src={imgSrc}
                      alt={course.title}
                      className="w-24 h-20 rounded-xl object-cover shrink-0 bg-[#0a2a4a]"
                    />
                    <div className="min-w-0 flex-1 flex flex-col gap-1">
                      <span className="text-[0.74rem] font-bold text-[var(--ok)]">
                        {course.level} · {course.units}
                      </span>
                      <h3 className="text-[1.02rem] font-extrabold text-[var(--ink)] leading-snug">
                        {course.title}
                      </h3>
                      <span className="text-[0.74rem] font-semibold text-[var(--muted)]">
                        {course.lessonsPublished ? 'المحاضرات منشورة' : 'المحاضرات قريباً'}
                      </span>
                    </div>
                  </div>

                  {/* Progress Tracker */}
                  <div className="px-4 pb-3 flex flex-col gap-1.5">
                    <div className="flex items-center justify-between text-[0.76rem] font-bold">
                      <span className="text-[var(--muted)]">تقدّم المراجعة الذاتية</span>
                      <span className="text-[var(--ok)] tabular-nums">{pct}%</span>
                    </div>
                    <div className="h-2 rounded-full bg-[var(--surface-soft)] overflow-hidden">
                      <div
                        className="h-full bg-[var(--teal)] transition-all duration-300"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {[0, 25, 50, 75, 100].map((val) => (
                        <button
                          key={val}
                          type="button"
                          onClick={() => updateProgress(course.id, val)}
                          className={`px-2 py-0.5 rounded-md text-[0.7rem] font-bold border transition ${
                            pct === val
                              ? 'bg-[var(--teal)] text-white border-[var(--teal)]'
                              : 'bg-[var(--bg)] text-[var(--muted)] border-[var(--border)] hover:border-[var(--teal)]'
                          }`}
                        >
                          {val}%
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Subscriber-only PDF & Summaries Library */}
                  {(() => {
                    const docsForCourse = courseResources.filter((r) => r.courseId === course.id);
                    if (docsForCourse.length === 0) return null;
                    return (
                      <div className="mx-4 mb-3 p-3 rounded-xl bg-[var(--surface-soft)] border border-[var(--border)] flex flex-col gap-1.5">
                        <span className="text-[0.74rem] font-extrabold text-[var(--ink)] flex items-center gap-1.5">
                          <FileText className="w-3.5 h-3.5 text-[var(--teal)]" />
                          <span>مكتبة الملخصات وملفات PDF ({docsForCourse.length})</span>
                        </span>
                        {docsForCourse.map((res) => (
                          <a
                            key={res.id}
                            href={res.fileUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-[var(--surface)] border border-[var(--border)] hover:border-[var(--teal)] text-[0.78rem] font-bold text-[var(--ink)] transition"
                          >
                            <span className="truncate">{res.title}</span>
                            <ExternalLink className="w-3.5 h-3.5 text-[var(--teal)] shrink-0" />
                          </a>
                        ))}
                      </div>
                    );
                  })()}

                  <div className="px-4 py-3 border-t border-[var(--border)] bg-[var(--bg)] flex flex-wrap gap-2 mt-auto">
                    <button
                      type="button"
                      onClick={() => setActiveLessonCourse(course)}
                      className="px-3.5 py-2 rounded-xl bg-[#0a2a4a] dark:bg-[var(--teal)] hover:bg-[var(--teal-hover)] text-white text-[0.8rem] font-bold transition"
                    >
                      {course.lessonsPublished ? 'دخول المحاضرات' : 'معاينة نظام الدروس'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveRefSpecialty(course.category)}
                      className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-[var(--surface)] border border-[var(--border-strong)] hover:border-[var(--teal)] text-[0.8rem] font-bold transition"
                    >
                      <FileText className="w-3.5 h-3.5 text-[var(--teal)]" />
                      <span>المرجع المحمي</span>
                    </button>
                    {(() => {
                      const quiz = courseQuizzes.find(
                        (q) => q.courseId === course.id && q.enabled && q.questions.length > 0,
                      );
                      if (!quiz) return null;
                      const attempt = quizAttempts.find((a) => a.courseId === course.id);
                      return (
                        <button
                          type="button"
                          onClick={() => setActiveQuiz(quiz)}
                          className={`inline-flex items-center gap-1 px-3 py-2 rounded-xl border text-[0.8rem] font-bold transition ${
                            attempt?.passed
                              ? 'bg-[var(--ok-bg)] border-[var(--ok-border)] text-[var(--ok)]'
                              : 'bg-amber-500/12 border-amber-500/35 text-amber-700 dark:text-amber-300 hover:bg-amber-500/20'
                          }`}
                        >
                          <ClipboardCheck className="w-3.5 h-3.5" />
                          <span>
                            {attempt?.passed ? `اجتزت (${attempt.score}%)` : 'اختبار الدورة'}
                          </span>
                        </button>
                      );
                    })()}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      {/* In-Person Registrations */}
      <div className="flex flex-col gap-3">
        <h2 className="text-[1.25rem] font-extrabold text-[var(--ink)] flex items-center gap-2">
          <Users className="w-5 h-5 text-[var(--teal)]" />
          <span>تسجيلاتي في الدورات الوجاهية ({myRegs.length})</span>
        </h2>
        {myRegs.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--surface)] p-6 text-center text-[var(--muted)] font-semibold text-[0.88rem]">
            لم تسجّل في أي دورة وجاهية عبر المنصة بعد.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {myRegs.map((reg) => {
              const matchedCourse = inPersonCourses.find((c) => c.id === reg.courseId);
              return (
                <div
                  key={reg.id}
                  className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 flex flex-col gap-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <strong className="text-[1rem] font-extrabold text-[var(--ink)]">
                      {matchedCourse?.title || 'دورة وجاهية'}
                    </strong>
                    <span
                      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg text-[0.72rem] font-extrabold ${
                        reg.status === 'approved'
                          ? 'bg-[var(--ok-bg)] text-[var(--ok)]'
                          : reg.status === 'rejected'
                            ? 'bg-[var(--danger-bg)] text-[var(--danger)]'
                            : 'bg-amber-500/15 text-amber-600 dark:text-amber-300'
                      }`}
                    >
                      {reg.status === 'approved' && <CheckCircle2 className="w-3 h-3" />}
                      <span>{STATUS_LABELS[reg.status]}</span>
                    </span>
                  </div>
                  {matchedCourse && (
                    <div className="flex flex-col gap-1 text-[0.8rem] text-[var(--muted)] font-semibold">
                      <span className="inline-flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5 text-[var(--teal)]" />
                        {matchedCourse.date}
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-[var(--ok)]" />
                        {matchedCourse.place}
                      </span>
                    </div>
                  )}
                  {matchedCourse && (
                    <a
                      href={buildCourseWhatsAppUrl(matchedCourse)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-2 self-start inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#16a34a] hover:bg-[#15803d] text-white text-[0.78rem] font-bold transition"
                    >
                      <WhatsAppIcon className="w-3.5 h-3.5" />
                      <span>متابعة عبر الواتساب</span>
                    </a>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {activeLessonCourse && (
        <ProtectedLessonModal
          course={activeLessonCourse}
          viewerName={user.displayName}
          viewerEmail={user.email}
          onClose={() => setActiveLessonCourse(null)}
          onLogAttendance={onLogAttendance}
        />
      )}

      {activeRefSpecialty && (
        <ProtectedReferenceModal
          sheet={STUDY_REFERENCE_SHEETS[activeRefSpecialty]}
          viewerName={user.displayName}
          viewerEmail={user.email}
          onClose={() => setActiveRefSpecialty(null)}
        />
      )}

      {activeCert && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-[#041024]/80 backdrop-blur-sm overflow-y-auto"
          onClick={() => setActiveCert(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-[820px] my-auto bg-[var(--surface)] border border-[var(--border)] rounded-[22px] p-5 shadow-2xl"
          >
            <button
              type="button"
              aria-label="إغلاق الشهادة"
              onClick={() => setActiveCert(null)}
              className="absolute top-3 left-3 w-9 h-9 rounded-lg inline-flex items-center justify-center bg-[var(--bg)] border border-[var(--border)] text-[var(--muted)] hover:text-[var(--ink)] print:hidden"
            >
              <X className="w-4 h-4" />
            </button>
            <CertificateCard certificate={activeCert} onNotify={onNotify} />
          </div>
        </div>
      )}
      {activeQuiz && onSubmitQuizAttempt && (
        <CourseQuizModal
          quiz={activeQuiz}
          previousAttempt={quizAttempts.find((a) => a.courseId === activeQuiz.courseId) || null}
          onClose={() => setActiveQuiz(null)}
          onSubmitResult={onSubmitQuizAttempt}
        />
      )}
    </section>
  );
}
