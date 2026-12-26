import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  Award,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  ExternalLink,
  FileText,
  Megaphone,
  PauseCircle,
  Pencil,
  PlayCircle,
  Plus,
  Save,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import type {
  AnnouncementLinkTarget,
  AnnouncementSettings,
  AnnouncementTone,
  CourseQuiz,
  CourseQuizQuestion,
  CourseResource,
  CourseResourceType,
  OnlineCourse,
  QuizAttempt,
} from '../types';

interface CourseContentPanelProps {
  onlineCourses: OnlineCourse[];
  resources: CourseResource[];
  quizzes: CourseQuiz[];
  quizAttempts: QuizAttempt[];
  announcement: AnnouncementSettings;
  onSaveResource: (payload: {
    id?: string;
    courseId: string;
    courseTitle: string;
    title: string;
    description: string;
    fileUrl: string;
    fileType: CourseResourceType;
  }) => Promise<void>;
  onDeleteResource: (resourceId: string) => Promise<void>;
  onSaveQuiz: (quiz: Omit<CourseQuiz, 'updatedByUid' | 'updatedAtLabel'>) => Promise<void>;
  onDeleteQuiz: (courseId: string) => Promise<void>;
  onSaveAnnouncement: (settings: AnnouncementSettings) => Promise<void>;
  onNotify: (msg: string) => void;
}

const RESOURCE_TYPE_LABELS: Record<CourseResourceType, string> = {
  pdf: 'ملف PDF / دوسية',
  slides: 'عرض شرائح',
  sheet: 'جدول / ملخص سريع',
  link: 'مرجع خارجي',
};

function makeId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

function isSafeHttpsUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw.trim());
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function CourseContentPanel({
  onlineCourses,
  resources,
  quizzes,
  quizAttempts,
  announcement,
  onSaveResource,
  onDeleteResource,
  onSaveQuiz,
  onDeleteQuiz,
  onSaveAnnouncement,
  onNotify,
}: CourseContentPanelProps) {
  const [subTab, setSubTab] = useState<'resources' | 'quizzes' | 'announcement'>('resources');

  // --- Resources State ---
  const [editingResId, setEditingResId] = useState<string | null>(null);
  const [resCourseId, setResCourseId] = useState(onlineCourses[0]?.id || '');
  const [resTitle, setResTitle] = useState('');
  const [resDesc, setResDesc] = useState('');
  const [resUrl, setResUrl] = useState('');
  const [resType, setResType] = useState<CourseResourceType>('pdf');
  const [resBusy, setResBusy] = useState(false);
  const [resError, setResError] = useState('');
  const [resFilterCourse, setResFilterCourse] = useState('all');
  const [confirmDeleteRes, setConfirmDeleteRes] = useState<string | null>(null);

  useEffect(() => {
    if (!resCourseId && onlineCourses[0]?.id) {
      setResCourseId(onlineCourses[0].id);
    }
  }, [onlineCourses, resCourseId]);

  // --- Quiz Editor State ---
  const [quizCourseId, setQuizCourseId] = useState(onlineCourses[0]?.id || '');
  const existingQuiz = useMemo(
    () => quizzes.find((q) => q.courseId === quizCourseId) || null,
    [quizzes, quizCourseId],
  );
  const [quizEnabled, setQuizEnabled] = useState<boolean>(existingQuiz?.enabled ?? true);
  const [quizPassScore, setQuizPassScore] = useState<number>(existingQuiz?.passScore ?? 70);
  const [quizQuestions, setQuizQuestions] = useState<CourseQuizQuestion[]>(
    existingQuiz?.questions || [],
  );
  const [quizBusy, setQuizBusy] = useState(false);
  const [quizError, setQuizError] = useState('');
  const [confirmDeleteQuiz, setConfirmDeleteQuiz] = useState(false);

  useEffect(() => {
    if (!quizCourseId && onlineCourses[0]?.id) {
      setQuizCourseId(onlineCourses[0].id);
    }
  }, [onlineCourses, quizCourseId]);

  useEffect(() => {
    const found = quizzes.find((q) => q.courseId === quizCourseId);
    setQuizEnabled(found?.enabled ?? true);
    setQuizPassScore(found?.passScore ?? 70);
    setQuizQuestions(
      found?.questions ? found.questions.map((q) => ({ ...q, options: [...q.options] })) : [],
    );
    setQuizError('');
    setConfirmDeleteQuiz(false);
  }, [quizCourseId, quizzes]);

  // --- Announcement State ---
  const [annEnabled, setAnnEnabled] = useState(announcement.enabled);
  const [annText, setAnnText] = useState(announcement.text);
  const [annTone, setAnnTone] = useState<AnnouncementTone>(announcement.tone);
  const [annLinkLabel, setAnnLinkLabel] = useState(announcement.linkLabel);
  const [annLinkTarget, setAnnLinkTarget] = useState<AnnouncementLinkTarget>(announcement.linkTarget);
  const [annBusy, setAnnBusy] = useState(false);
  const [confirmDeleteAnn, setConfirmDeleteAnn] = useState(false);

  useEffect(() => {
    setAnnEnabled(announcement.enabled);
    setAnnText(announcement.text);
    setAnnTone(announcement.tone);
    setAnnLinkLabel(announcement.linkLabel);
    setAnnLinkTarget(announcement.linkTarget);
  }, [announcement]);

  const visibleResources = useMemo(() => {
    if (resFilterCourse === 'all') return resources;
    return resources.filter((r) => r.courseId === resFilterCourse);
  }, [resources, resFilterCourse]);

  const attemptsForCourse = useMemo(
    () => quizAttempts.filter((a) => a.courseId === quizCourseId),
    [quizAttempts, quizCourseId],
  );

  const handleAddResource = async (e: FormEvent) => {
    e.preventDefault();
    const course = onlineCourses.find((c) => c.id === resCourseId);
    if (!course) {
      setResError('اختر دورة إلكترونية أولاً.');
      return;
    }
    if (resTitle.trim().length < 2) {
      setResError('اكتب عنوان الملف أو الملخص (حرفان على الأقل).');
      return;
    }
    if (!isSafeHttpsUrl(resUrl)) {
      setResError('أدخل رابطاً آمناً يبدأ بـ https:// (مثل رابط Google Drive أو Dropbox أو PDF مباشر).');
      return;
    }
    setResBusy(true);
    setResError('');
    try {
      await onSaveResource({
        id: editingResId || undefined,
        courseId: course.id,
        courseTitle: course.title,
        title: resTitle.trim().slice(0, 140),
        description: resDesc.trim().slice(0, 300),
        fileUrl: resUrl.trim().slice(0, 800),
        fileType: resType,
      });
      setEditingResId(null);
      setResTitle('');
      setResDesc('');
      setResUrl('');
    } catch {
      setResError('تعذّر حفظ الملف. تحقّق من البيانات وحاول مجدداً.');
    } finally {
      setResBusy(false);
    }
  };

  const handleStartEditResource = (r: CourseResource) => {
    setEditingResId(r.id);
    setResCourseId(r.courseId);
    setResType(r.fileType);
    setResTitle(r.title);
    setResUrl(r.fileUrl);
    setResDesc(r.description);
    setResError('');
  };

  const handleCancelEditResource = () => {
    setEditingResId(null);
    setResTitle('');
    setResDesc('');
    setResUrl('');
    setResError('');
  };

  const handleAddQuestion = () => {
    if (quizQuestions.length >= 15) {
      onNotify('الحد الأقصى هو 15 سؤالاً لكل اختبار.');
      return;
    }
    setQuizQuestions((prev) => [
      ...prev,
      {
        id: makeId('q'),
        question: '',
        options: ['', '', '', ''],
        correctIndex: 0,
        explanation: '',
      },
    ]);
  };

  const handleSaveQuizSubmit = async () => {
    const course = onlineCourses.find((c) => c.id === quizCourseId);
    if (!course) {
      setQuizError('اختر دورة إلكترونية.');
      return;
    }
    if (quizQuestions.length === 0) {
      setQuizError('أضف سؤالاً واحداً على الأقل قبل الحفظ.');
      return;
    }
    for (let i = 0; i < quizQuestions.length; i += 1) {
      const q = quizQuestions[i];
      if (!q.question.trim()) {
        setQuizError(`اكتب نص السؤال رقم ${i + 1}.`);
        return;
      }
      const filledOptions = q.options.filter((opt) => opt.trim().length > 0);
      if (filledOptions.length < 2) {
        setQuizError(`أضف خيارين على الأقل للسؤال رقم ${i + 1}.`);
        return;
      }
      if (!q.options[q.correctIndex]?.trim()) {
        setQuizError(`حدّد إجابة صحيحة غير فارغة للسؤال رقم ${i + 1}.`);
        return;
      }
    }

    setQuizBusy(true);
    setQuizError('');
    try {
      const cleanedQuestions: CourseQuizQuestion[] = quizQuestions.map((q) => {
        const mapped = q.options
          .map((opt, idx) => ({ text: opt.trim().slice(0, 180), origIdx: idx }))
          .filter((item) => item.text.length > 0);
        const newCorrectIdx = Math.max(
          0,
          mapped.findIndex((item) => item.origIdx === q.correctIndex),
        );
        return {
          id: q.id || makeId('q'),
          question: q.question.trim().slice(0, 260),
          options: mapped.map((m) => m.text),
          correctIndex: newCorrectIdx,
          explanation: q.explanation.trim().slice(0, 260),
        };
      });

      await onSaveQuiz({
        courseId: course.id,
        courseTitle: course.title,
        passScore: Math.max(50, Math.min(100, Number(quizPassScore) || 70)),
        enabled: quizEnabled,
        questions: cleanedQuestions,
      });
    } catch {
      setQuizError('تعذّر حفظ الاختبار. حاول مرة أخرى.');
    } finally {
      setQuizBusy(false);
    }
  };

  const handleSaveAnnouncementSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (annEnabled && !annText.trim()) {
      onNotify('اكتب نص الإعلان قبل تفعيله.');
      return;
    }
    setAnnBusy(true);
    try {
      await onSaveAnnouncement({
        enabled: annEnabled,
        text: annText.trim().slice(0, 220),
        tone: annTone,
        linkLabel: annLinkLabel.trim().slice(0, 40),
        linkTarget: annLinkTarget,
      });
    } finally {
      setAnnBusy(false);
    }
  };

  return (
    <div className="flex flex-col gap-5">
      {/* Sub-navigation */}
      <div className="flex flex-wrap items-center gap-2 border-b border-[var(--border)] pb-3">
        <button
          type="button"
          onClick={() => setSubTab('resources')}
          className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-[0.84rem] font-extrabold border transition ${
            subTab === 'resources'
              ? 'bg-[var(--teal)] border-[var(--teal)] text-white'
              : 'bg-[var(--surface-soft)] border-[var(--border)] text-[var(--muted)] hover:text-[var(--ink)]'
          }`}
        >
          <FileText className="w-4 h-4" />
          <span>مكتبة PDF والملخصات ({resources.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setSubTab('quizzes')}
          className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-[0.84rem] font-extrabold border transition ${
            subTab === 'quizzes'
              ? 'bg-[var(--teal)] border-[var(--teal)] text-white'
              : 'bg-[var(--surface-soft)] border-[var(--border)] text-[var(--muted)] hover:text-[var(--ink)]'
          }`}
        >
          <ClipboardCheck className="w-4 h-4" />
          <span>اختبارات الدورات ({quizzes.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setSubTab('announcement')}
          className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-[0.84rem] font-extrabold border transition ${
            subTab === 'announcement'
              ? 'bg-[var(--teal)] border-[var(--teal)] text-white'
              : 'bg-[var(--surface-soft)] border-[var(--border)] text-[var(--muted)] hover:text-[var(--ink)]'
          }`}
        >
          <Megaphone className="w-4 h-4" />
          <span>شريط الإعلانات العلوي</span>
        </button>
      </div>

      {/* 1. PDF & Summaries Library */}
      {subTab === 'resources' && (
        <div className="flex flex-col gap-5">
          <form
            onSubmit={handleAddResource}
            className="rounded-2xl border border-[var(--border)] bg-[var(--surface-soft)] p-4 sm:p-5 flex flex-col gap-3.5"
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h3 className="text-[0.98rem] font-extrabold text-[var(--ink)]">
                  {editingResId
                    ? 'تعديل ملف أو ملخص حالي'
                    : 'إضافة ملخص أو ملف PDF للدورة (للمشتركين فقط)'}
                </h3>
                <p className="text-[0.8rem] text-[var(--muted)] mt-0.5">
                  تظهر الملفات داخل صفحة «دوراتي» لكل طالب مفعّلة له هذه الدورة فقط.
                </p>
              </div>
              {editingResId && (
                <button
                  type="button"
                  onClick={handleCancelEditResource}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] text-[0.76rem] font-bold"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>إلغاء التعديل</span>
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              <label className="flex flex-col gap-1">
                <span className="text-[0.78rem] font-bold text-[var(--ink)]">الدورة الإلكترونية</span>
                <select
                  value={resCourseId}
                  onChange={(e) => setResCourseId(e.target.value)}
                  className="h-10 px-3 rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] text-[0.86rem] outline-none focus:border-[var(--teal)]"
                >
                  {onlineCourses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.title}
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex flex-col gap-1">
                <span className="text-[0.78rem] font-bold text-[var(--ink)]">نوع الملف</span>
                <select
                  value={resType}
                  onChange={(e) => setResType(e.target.value as CourseResourceType)}
                  className="h-10 px-3 rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] text-[0.86rem] outline-none focus:border-[var(--teal)]"
                >
                  {Object.entries(RESOURCE_TYPE_LABELS).map(([k, label]) => (
                    <option key={k} value={k}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex flex-col gap-1 sm:col-span-2 lg:col-span-1">
                <span className="text-[0.78rem] font-bold text-[var(--ink)]">عنوان الملف</span>
                <input
                  type="text"
                  value={resTitle}
                  onChange={(e) => setResTitle(e.target.value)}
                  maxLength={140}
                  placeholder="مثال: دوسية العلامات الحيوية الكاملة"
                  className="h-10 px-3 rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] text-[0.86rem] outline-none focus:border-[var(--teal)]"
                />
              </label>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
              <label className="flex flex-col gap-1">
                <span className="text-[0.78rem] font-bold text-[var(--ink)]">رابط التحميل (HTTPS)</span>
                <input
                  type="url"
                  dir="ltr"
                  value={resUrl}
                  onChange={(e) => setResUrl(e.target.value)}
                  maxLength={800}
                  placeholder="https://drive.google.com/..."
                  className="h-10 px-3 rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] text-[0.84rem] outline-none focus:border-[var(--teal)]"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-[0.78rem] font-bold text-[var(--ink)]">وصف مختصر (اختياري)</span>
                <input
                  type="text"
                  value={resDesc}
                  onChange={(e) => setResDesc(e.target.value)}
                  maxLength={300}
                  placeholder="مثال: شامل جداول الأدوية والجرعات الأساسية"
                  className="h-10 px-3 rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] text-[0.86rem] outline-none focus:border-[var(--teal)]"
                />
              </label>
            </div>

            {resError && (
              <p className="text-[0.8rem] font-bold text-rose-600 dark:text-rose-400">{resError}</p>
            )}

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="submit"
                disabled={resBusy}
                className="inline-flex items-center gap-2 h-10 px-4 rounded-xl bg-[var(--teal)] hover:bg-[var(--teal-hover)] disabled:opacity-50 text-white text-[0.85rem] font-extrabold transition"
              >
                {editingResId ? <Save className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
                <span>
                  {resBusy
                    ? 'جاري الحفظ...'
                    : editingResId
                      ? 'حفظ التعديلات'
                      : 'إضافة للمكتبة'}
                </span>
              </button>
              {editingResId && (
                <button
                  type="button"
                  onClick={handleCancelEditResource}
                  className="h-10 px-4 rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] text-[0.84rem] font-bold"
                >
                  إلغاء
                </button>
              )}
            </div>
          </form>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="text-[0.9rem] font-extrabold text-[var(--ink)]">
              الملفات المضافة ({visibleResources.length})
            </h4>
            <select
              value={resFilterCourse}
              onChange={(e) => setResFilterCourse(e.target.value)}
              className="h-9 px-3 rounded-xl border border-[var(--border)] bg-[var(--surface)] text-[0.82rem] font-bold outline-none"
            >
              <option value="all">جميع الدورات</option>
              {onlineCourses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title}
                </option>
              ))}
            </select>
          </div>

          {visibleResources.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[var(--border-strong)] p-8 text-center text-[0.86rem] text-[var(--muted)] font-semibold">
              لا توجد ملفات أو ملخصات مضافة بعد لهذه الدورة.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {visibleResources.map((r) => (
                <div
                  key={r.id}
                  className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 flex flex-col gap-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <span className="inline-block px-2 py-0.5 rounded-md bg-[var(--ok-bg)] border border-[var(--ok-border)] text-[var(--ok)] text-[0.7rem] font-extrabold mb-1">
                        {RESOURCE_TYPE_LABELS[r.fileType]}
                      </span>
                      <h5 className="text-[0.92rem] font-extrabold text-[var(--ink)] leading-snug">
                        {r.title}
                      </h5>
                      <span className="block text-[0.76rem] text-[var(--muted)] mt-0.5">
                        {r.courseTitle}
                      </span>
                    </div>
                    {confirmDeleteRes === r.id ? (
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={async () => {
                            await onDeleteResource(r.id);
                            if (editingResId === r.id) handleCancelEditResource();
                            setConfirmDeleteRes(null);
                          }}
                          className="h-7 px-2 rounded-lg bg-rose-600 text-white text-[0.72rem] font-extrabold"
                        >
                          حذف
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteRes(null)}
                          className="h-7 px-2 rounded-lg border border-[var(--border)] text-[0.72rem]"
                        >
                          إلغاء
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleStartEditResource(r)}
                          className="w-8 h-8 rounded-lg border border-[var(--border)] text-[var(--muted)] hover:text-[var(--teal)] hover:border-[var(--teal)] inline-flex items-center justify-center transition"
                          aria-label="تعديل الملف"
                          title="تعديل الملف"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteRes(r.id)}
                          className="w-8 h-8 rounded-lg border border-[var(--border)] text-[var(--muted)] hover:text-rose-600 hover:border-rose-400 inline-flex items-center justify-center transition"
                          aria-label="حذف الملف"
                          title="حذف الملف"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                  {r.description && (
                    <p className="text-[0.8rem] text-[var(--muted)] leading-relaxed">{r.description}</p>
                  )}
                  <a
                    href={r.fileUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-auto inline-flex items-center gap-1.5 text-[0.8rem] font-extrabold text-[var(--teal)] hover:underline w-fit"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>معاينة / فتح الرابط</span>
                  </a>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 2. Course Quizzes Builder */}
      {subTab === 'quizzes' && (
        <div className="flex flex-col gap-5">
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface-soft)] p-4 sm:p-5 flex flex-col gap-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
              <label className="flex flex-col gap-1 sm:col-span-2">
                <span className="text-[0.78rem] font-bold text-[var(--ink)]">اختر الدورة لإعداد اختبارها</span>
                <select
                  value={quizCourseId}
                  onChange={(e) => setQuizCourseId(e.target.value)}
                  className="h-10 px-3 rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] text-[0.86rem] outline-none focus:border-[var(--teal)]"
                >
                  {onlineCourses.map((c) => {
                    const hasQuiz = quizzes.some((q) => q.courseId === c.id);
                    return (
                      <option key={c.id} value={c.id}>
                        {c.title} {hasQuiz ? '• (يوجد اختبار)' : ''}
                      </option>
                    );
                  })}
                </select>
              </label>

              <label className="flex flex-col gap-1">
                <span className="text-[0.78rem] font-bold text-[var(--ink)]">نسبة النجاح (%)</span>
                <input
                  type="number"
                  min={50}
                  max={100}
                  value={quizPassScore}
                  onChange={(e) => setQuizPassScore(Number(e.target.value))}
                  dir="ltr"
                  className="h-10 px-3 rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] text-[0.86rem] font-bold outline-none focus:border-[var(--teal)]"
                />
              </label>
            </div>

            <label className="inline-flex items-center gap-2 cursor-pointer w-fit">
              <input
                type="checkbox"
                checked={quizEnabled}
                onChange={(e) => setQuizEnabled(e.target.checked)}
                className="w-4 h-4 accent-[var(--teal)]"
              />
              <span className="text-[0.84rem] font-extrabold text-[var(--ink)]">
                تفعيل الاختبار وظهوره للطلاب المشتركين في «دوراتي»
              </span>
            </label>

            <div className="flex flex-col gap-3">
              {quizQuestions.length === 0 ? (
                <div className="rounded-xl border border-dashed border-[var(--border-strong)] bg-[var(--surface)] p-6 text-center text-[0.84rem] text-[var(--muted)]">
                  لا توجد أسئلة بعد لهذا الاختبار. اضغط «إضافة سؤال» للبدء.
                </div>
              ) : (
                quizQuestions.map((q, qIdx) => (
                  <div
                    key={q.id}
                    className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4 flex flex-col gap-2.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[0.82rem] font-extrabold text-[var(--teal)]">
                        السؤال {qIdx + 1}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setQuizQuestions((prev) => prev.filter((_, idx) => idx !== qIdx))
                        }
                        className="text-rose-600 hover:bg-rose-500/10 p-1 rounded-lg transition"
                        aria-label="حذف السؤال"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                    <input
                      type="text"
                      value={q.question}
                      onChange={(e) =>
                        setQuizQuestions((prev) =>
                          prev.map((item, idx) =>
                            idx === qIdx ? { ...item, question: e.target.value } : item,
                          ),
                        )
                      }
                      maxLength={260}
                      placeholder="اكتب نص السؤال الطبي هنا..."
                      className="h-10 px-3 rounded-xl border border-[var(--border-strong)] bg-[var(--surface-soft)] text-[0.86rem] outline-none focus:border-[var(--teal)]"
                    />
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {q.options.map((opt, optIdx) => (
                        <div key={optIdx} className="flex items-center gap-2">
                          <input
                            type="radio"
                            name={`correct_${q.id}`}
                            checked={q.correctIndex === optIdx}
                            onChange={() =>
                              setQuizQuestions((prev) =>
                                prev.map((item, idx) =>
                                  idx === qIdx ? { ...item, correctIndex: optIdx } : item,
                                ),
                              )
                            }
                            aria-label={`الخيار ${optIdx + 1} هو الصحيح`}
                            className="accent-emerald-600 shrink-0"
                          />
                          <input
                            type="text"
                            value={opt}
                            onChange={(e) =>
                              setQuizQuestions((prev) =>
                                prev.map((item, idx) => {
                                  if (idx !== qIdx) return item;
                                  const nextOpts = [...item.options];
                                  nextOpts[optIdx] = e.target.value;
                                  return { ...item, options: nextOpts };
                                }),
                              )
                            }
                            maxLength={180}
                            placeholder={`الخيار ${optIdx + 1}${optIdx >= 2 ? ' (اختياري)' : ''}`}
                            className="flex-1 h-9 px-3 rounded-lg border border-[var(--border)] bg-[var(--surface-soft)] text-[0.82rem] outline-none focus:border-[var(--teal)]"
                          />
                        </div>
                      ))}
                    </div>
                    <input
                      type="text"
                      value={q.explanation}
                      onChange={(e) =>
                        setQuizQuestions((prev) =>
                          prev.map((item, idx) =>
                            idx === qIdx ? { ...item, explanation: e.target.value } : item,
                          ),
                        )
                      }
                      maxLength={260}
                      placeholder="شرح مختصر يظهر للطالب بعد الحل (اختياري)..."
                      className="h-9 px-3 rounded-lg border border-[var(--border)] bg-[var(--surface-soft)] text-[0.8rem] outline-none focus:border-[var(--teal)]"
                    />
                  </div>
                ))
              )}
            </div>

            {quizError && (
              <p className="text-[0.8rem] font-bold text-rose-600 dark:text-rose-400">{quizError}</p>
            )}

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleAddQuestion}
                className="inline-flex items-center gap-1.5 h-10 px-4 rounded-xl bg-[var(--surface)] border border-[var(--border-strong)] text-[var(--ink)] text-[0.84rem] font-extrabold hover:border-[var(--teal)] transition"
              >
                <Plus className="w-4 h-4" />
                <span>إضافة سؤال ({quizQuestions.length}/15)</span>
              </button>
              <button
                type="button"
                disabled={quizBusy}
                onClick={() => void handleSaveQuizSubmit()}
                className="inline-flex items-center gap-1.5 h-10 px-4 rounded-xl bg-[var(--teal)] hover:bg-[var(--teal-hover)] disabled:opacity-50 text-white text-[0.84rem] font-extrabold transition"
              >
                <Save className="w-4 h-4" />
                <span>{quizBusy ? 'جاري الحفظ...' : 'حفظ الاختبار'}</span>
              </button>

              {existingQuiz && !confirmDeleteQuiz && (
                <button
                  type="button"
                  onClick={() => setConfirmDeleteQuiz(true)}
                  className="mr-auto inline-flex items-center gap-1.5 h-10 px-3 rounded-xl border border-rose-500/35 text-rose-600 dark:text-rose-400 text-[0.8rem] font-bold hover:bg-rose-500/10 transition"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>حذف الاختبار</span>
                </button>
              )}
              {confirmDeleteQuiz && (
                <div className="mr-auto flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={async () => {
                      await onDeleteQuiz(quizCourseId);
                      setConfirmDeleteQuiz(false);
                    }}
                    className="h-9 px-3 rounded-lg bg-rose-600 text-white text-[0.78rem] font-extrabold"
                  >
                    تأكيد حذف الاختبار
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteQuiz(false)}
                    className="h-9 px-3 rounded-lg border border-[var(--border)] text-[0.78rem]"
                  >
                    إلغاء
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Student Quiz Results */}
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
            <h4 className="text-[0.9rem] font-extrabold text-[var(--ink)] mb-3 flex items-center gap-2">
              <Award className="w-4 h-4 text-amber-500" />
              <span>نتائج الطلاب في اختبار هذه الدورة ({attemptsForCourse.length})</span>
            </h4>
            {attemptsForCourse.length === 0 ? (
              <p className="text-[0.82rem] text-[var(--muted)]">
                لم يتقدّم أي طالب لهذا الاختبار بعد.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-[0.82rem]">
                  <thead>
                    <tr className="border-b border-[var(--border)] text-[var(--muted)]">
                      <th className="py-2 text-right font-bold">الطالب</th>
                      <th className="py-2 text-right font-bold">العلامة</th>
                      <th className="py-2 text-right font-bold">النتيجة</th>
                      <th className="py-2 text-right font-bold">التاريخ</th>
                    </tr>
                  </thead>
                  <tbody>
                    {attemptsForCourse.map((a) => (
                      <tr key={a.id} className="border-b border-[var(--border)]/60 last:border-0">
                        <td className="py-2.5 font-extrabold text-[var(--ink)]">{a.studentName}</td>
                        <td className="py-2.5 tabular-nums font-bold">
                          {a.score}% ({a.correctCount}/{a.totalQuestions})
                        </td>
                        <td className="py-2.5">
                          {a.passed ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[var(--ok-bg)] text-[var(--ok)] text-[0.74rem] font-extrabold">
                              <CheckCircle2 className="w-3.5 h-3.5" /> ناجح
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-rose-500/12 text-rose-600 dark:text-rose-400 text-[0.74rem] font-extrabold">
                              <XCircle className="w-3.5 h-3.5" /> لم يجتز
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 text-[var(--muted)]">{a.updatedAtLabel || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* 3. Announcement Banner Settings */}
      {subTab === 'announcement' && (
        <div className="flex flex-col gap-4">
          {/* Active Announcement Management Card */}
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 mb-1">
                <span
                  className={`px-2 py-0.5 rounded-md text-[0.72rem] font-extrabold ${
                    announcement.enabled && announcement.text.trim()
                      ? 'bg-[var(--ok-bg)] border border-[var(--ok-border)] text-[var(--ok)]'
                      : 'bg-[var(--surface-soft)] border border-[var(--border)] text-[var(--muted)]'
                  }`}
                >
                  {announcement.enabled && announcement.text.trim()
                    ? 'منشور الآن أعلى الموقع'
                    : announcement.text.trim()
                      ? 'محفوظ (متوقف حالياً)'
                      : 'لا يوجد إعلان منشور'}
                </span>
              </div>
              <p className="text-[0.86rem] font-bold text-[var(--ink)] truncate sm:whitespace-normal">
                {announcement.text.trim() ||
                  'يمكنك نشر إعلان من النموذج بالأسفل، وسيظهر أسفل الشريط العلوي مباشرة في جميع الصفحات.'}
              </p>
            </div>

            {announcement.text.trim() && (
              <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  disabled={annBusy}
                  onClick={async () => {
                    setAnnBusy(true);
                    try {
                      await onSaveAnnouncement({
                        ...announcement,
                        enabled: !announcement.enabled,
                      });
                    } finally {
                      setAnnBusy(false);
                    }
                  }}
                  className="inline-flex items-center gap-1.5 h-9 px-3 rounded-xl border border-[var(--border-strong)] bg-[var(--surface-soft)] hover:border-[var(--teal)] text-[0.78rem] font-extrabold transition"
                >
                  {announcement.enabled ? (
                    <>
                      <PauseCircle className="w-3.5 h-3.5 text-amber-500" />
                      <span>إيقاف مؤقت</span>
                    </>
                  ) : (
                    <>
                      <PlayCircle className="w-3.5 h-3.5 text-emerald-500" />
                      <span>تفعيل الآن</span>
                    </>
                  )}
                </button>

                {confirmDeleteAnn ? (
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={annBusy}
                      onClick={async () => {
                        setAnnBusy(true);
                        try {
                          await onSaveAnnouncement({
                            enabled: false,
                            text: '',
                            tone: 'info',
                            linkLabel: '',
                            linkTarget: '',
                          });
                          setConfirmDeleteAnn(false);
                        } finally {
                          setAnnBusy(false);
                        }
                      }}
                      className="h-9 px-3 rounded-xl bg-rose-600 text-white text-[0.78rem] font-extrabold"
                    >
                      تأكيد الحذف
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteAnn(false)}
                      className="h-9 px-2.5 rounded-xl border border-[var(--border)] text-[0.78rem] font-bold"
                    >
                      إلغاء
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteAnn(true)}
                    className="inline-flex items-center gap-1.5 h-9 px-3 rounded-xl border border-rose-500/35 text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 text-[0.78rem] font-extrabold transition"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>حذف الإعلان</span>
                  </button>
                )}
              </div>
            )}
          </div>

          <form
            onSubmit={handleSaveAnnouncementSubmit}
            className="rounded-2xl border border-[var(--border)] bg-[var(--surface-soft)] p-4 sm:p-5 flex flex-col gap-4"
          >
            <div>
              <h3 className="text-[0.98rem] font-extrabold text-[var(--ink)] flex items-center gap-2">
                <Megaphone className="w-4 h-4 text-[var(--teal)]" />
                <span>تعديل أو نشر الإعلان العلوي</span>
              </h3>
              <p className="text-[0.8rem] text-[var(--muted)] mt-0.5">
                يظهر هذا الشريط أسفل القائمة العلوية مباشرة في جميع صفحات الموقع، ويمكنك تعديله أو إيقافه أو حذفه في أي وقت.
              </p>
            </div>

            <label className="inline-flex items-center gap-2 cursor-pointer w-fit">
              <input
                type="checkbox"
                checked={annEnabled}
                onChange={(e) => setAnnEnabled(e.target.checked)}
                className="w-4 h-4 accent-[var(--teal)]"
              />
              <span className="text-[0.86rem] font-extrabold text-[var(--ink)]">
                إظهار شريط الإعلان في أعلى الموقع
              </span>
            </label>

            <label className="flex flex-col gap-1">
              <span className="text-[0.78rem] font-bold text-[var(--ink)]">نص الإعلان</span>
              <input
                type="text"
                value={annText}
                onChange={(e) => setAnnText(e.target.value)}
                maxLength={220}
                placeholder="مثال: بدأ التسجيل في الدفعة الجديدة لدورة الإسعافات الأولية الوجاهية!"
                className="h-10 px-3 rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] text-[0.86rem] outline-none focus:border-[var(--teal)]"
              />
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <label className="flex flex-col gap-1">
                <span className="text-[0.78rem] font-bold text-[var(--ink)]">اللون / النمط</span>
                <select
                  value={annTone}
                  onChange={(e) => setAnnTone(e.target.value as AnnouncementTone)}
                  className="h-10 px-3 rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] text-[0.84rem] outline-none"
                >
                  <option value="info">أزرق (إعلان عام)</option>
                  <option value="ok">أخضر (خبر سار / فتح تسجيل)</option>
                  <option value="warn">ذهبي (تنبيه مهم / عرض محدود)</option>
                </select>
              </label>

              <label className="flex flex-col gap-1">
                <span className="text-[0.78rem] font-bold text-[var(--ink)]">نص الزر (اختياري)</span>
                <input
                  type="text"
                  value={annLinkLabel}
                  onChange={(e) => setAnnLinkLabel(e.target.value)}
                  maxLength={40}
                  placeholder="مثال: تصفّح الدورات"
                  className="h-10 px-3 rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] text-[0.84rem] outline-none"
                />
              </label>

              <label className="flex flex-col gap-1">
                <span className="text-[0.78rem] font-bold text-[var(--ink)]">وجهة الزر</span>
                <select
                  value={annLinkTarget}
                  onChange={(e) => setAnnLinkTarget(e.target.value as AnnouncementLinkTarget)}
                  className="h-10 px-3 rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] text-[0.84rem] outline-none"
                >
                  <option value="">بدون زر</option>
                  <option value="courses">الدورات الإلكترونية</option>
                  <option value="inperson">الدورات الوجاهية</option>
                  <option value="payment">طرق الدفع</option>
                  <option value="verify">التحقق من الشهادة</option>
                </select>
              </label>
            </div>

            {annText.trim() && (
              <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3">
                <span className="block text-[0.72rem] font-bold text-[var(--muted)] mb-1.5 flex items-center gap-1">
                  <BookOpen className="w-3.5 h-3.5" /> معاينة الشريط:
                </span>
                <div
                  className={`rounded-lg px-3 py-2 text-[0.82rem] font-bold flex items-center justify-between gap-2 ${
                    annTone === 'ok'
                      ? 'bg-emerald-500/12 text-emerald-800 dark:text-emerald-200'
                      : annTone === 'warn'
                        ? 'bg-amber-500/15 text-amber-800 dark:text-amber-200'
                        : 'bg-[#125db3]/10 text-[#0b3d7a] dark:text-[#cde8ff]'
                  }`}
                >
                  <span>{annText}</span>
                  {annLinkTarget && annLinkLabel.trim() && (
                    <span className="px-2 py-0.5 rounded bg-current/10 text-[0.74rem] font-extrabold shrink-0">
                      {annLinkLabel}
                    </span>
                  )}
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="submit"
                disabled={annBusy}
                className="inline-flex items-center gap-2 h-10 px-5 rounded-xl bg-[var(--teal)] hover:bg-[var(--teal-hover)] disabled:opacity-50 text-white text-[0.85rem] font-extrabold transition"
              >
                <Save className="w-4 h-4" />
                <span>
                  {annBusy
                    ? 'جاري الحفظ...'
                    : annEnabled
                      ? 'حفظ ونشر الإعلان'
                      : 'حفظ (متوقف حالياً)'}
                </span>
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
