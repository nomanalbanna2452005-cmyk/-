import { useState, type FormEvent } from 'react';
import {
  Bookmark,
  BookOpen,
  CheckCircle2,
  Clock,
  Lock,
  Pencil,
  Plus,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import { CATEGORY_SHORT_LABELS, COURSE_IMAGES, ONLINE_COURSES } from '../data/siteData';
import {
  MEDICAL_SPECIALTIES,
  type CourseImageKey,
  type MedicalSpecialty,
  type OnlineCourse,
  type RequestStatus,
} from '../types';
import { CourseSyllabusModal, type SyllabusCourseTarget } from './CourseSyllabusModal';
import { ProtectedLessonModal } from './ProtectedLessonModal';

export interface OnlineCourseFormData {
  title: string;
  category: MedicalSpecialty;
  level: string;
  units: string;
  description: string;
  imageKey: CourseImageKey;
  imageUrl: string;
  lessonsPublished: boolean;
}

interface OnlineCoursesProps {
  customCourses: OnlineCourse[];
  activeCategory: 'all' | MedicalSpecialty;
  onChangeCategory: (cat: 'all' | MedicalSpecialty) => void;
  savedIds: Set<string>;
  onToggleSave: (id: string) => void;
  user: { uid: string; email?: string; displayName?: string } | null;
  userStatus: RequestStatus | null;
  approvedCourseIds: string[];
  requestedCourseIds: string[];
  isAdmin: boolean;
  pendingCount: number;
  onApplyClick: () => void;
  onOpenAdmin: () => void;
  onCourseAction: (courseTitle: string, courseId: string) => void;
  onLogAttendance: (courseTitle: string, hours: number) => Promise<void>;
  onSaveOnlineCourse: (data: OnlineCourseFormData, existingId?: string) => Promise<void>;
  onDeleteOnlineCourse: (courseId: string) => Promise<void>;
  onGoToPayment?: () => void;
}

const FILTER_OPTIONS: ('all' | MedicalSpecialty)[] = [
  'all',
  'التمريض والعناية السريرية',
  'الصيدلة والمختبرات الطبية',
  'الإسعافات الأولية والطوارئ',
  'التشريح ووظائف الأعضاء',
];

const IMAGE_PRESET_LABELS: Record<CourseImageKey, string> = {
  nursing: 'صورة التمريض السريري',
  pharmacy: 'صورة الصيدلة والمختبرات',
  emergency: 'صورة الإسعافات والطوارئ',
  anatomy: 'صورة التشريح التطبيقي',
};

const CATEGORY_TO_IMAGE_KEY: Record<MedicalSpecialty, CourseImageKey> = {
  'التمريض والعناية السريرية': 'nursing',
  'الصيدلة والمختبرات الطبية': 'pharmacy',
  'الإسعافات الأولية والطوارئ': 'emergency',
  'التشريح ووظائف الأعضاء': 'anatomy',
};

function safeImageUrl(url?: string): string {
  if (!url) return '';
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' ? parsed.href : '';
  } catch {
    return '';
  }
}

export function OnlineCourses({
  customCourses,
  activeCategory,
  onChangeCategory,
  savedIds,
  onToggleSave,
  user,
  userStatus,
  approvedCourseIds,
  requestedCourseIds,
  isAdmin,
  onCourseAction,
  onLogAttendance,
  onSaveOnlineCourse,
  onDeleteOnlineCourse,
}: OnlineCoursesProps) {
  const [activeCourse, setActiveCourse] = useState<OnlineCourse | null>(null);
  const [syllabusTarget, setSyllabusTarget] = useState<SyllabusCourseTarget | null>(null);
  const [courseModalOpen, setCourseModalOpen] = useState(false);
  const [editingCourse, setEditingCourse] = useState<OnlineCourse | null>(null);
  const [formTitle, setFormTitle] = useState('');
  const [formCategory, setFormCategory] = useState<MedicalSpecialty>(MEDICAL_SPECIALTIES[0]);
  const [formLevel, setFormLevel] = useState('تأسيسي');
  const [formUnits, setFormUnits] = useState('6 وحدات');
  const [formDesc, setFormDesc] = useState('');
  const [formImageKey, setFormImageKey] = useState<CourseImageKey>('nursing');
  const [formImageUrl, setFormImageUrl] = useState('');
  const [courseBusy, setCourseBusy] = useState(false);
  const [courseError, setCourseError] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const allCourses = [...ONLINE_COURSES, ...customCourses];
  const filtered =
    activeCategory === 'all'
      ? allCourses
      : allCourses.filter((c) => c.category === activeCategory);
  const isSingleCard = filtered.length === 1;

  const openAddCourse = (presetCategory?: MedicalSpecialty) => {
    const cat = presetCategory || (activeCategory === 'all' ? MEDICAL_SPECIALTIES[0] : activeCategory);
    setEditingCourse(null);
    setFormTitle('');
    setFormCategory(cat);
    setFormLevel('تأسيسي');
    setFormUnits('6 وحدات');
    setFormDesc('');
    setFormImageKey(CATEGORY_TO_IMAGE_KEY[cat]);
    setFormImageUrl('');
    setCourseError('');
    setCourseModalOpen(true);
  };

  const openEditCourse = (course: OnlineCourse) => {
    setEditingCourse(course);
    setFormTitle(course.title);
    setFormCategory(course.category);
    setFormLevel(course.level);
    setFormUnits(course.units);
    setFormDesc(course.description);
    setFormImageKey(course.imageKey);
    setFormImageUrl(course.imageUrl || '');
    setCourseError('');
    setCourseModalOpen(true);
  };

  const handleSubmitCourse = async (e: FormEvent) => {
    e.preventDefault();
    const title = formTitle.trim();
    const level = formLevel.trim() || 'تأسيسي';
    const units = formUnits.trim() || '6 وحدات';
    const description = formDesc.trim();
    const imageUrl = formImageUrl.trim();
    if (title.length < 3 || description.length < 5) {
      setCourseError('يرجى إدخال عنوان واضح ووصف مختصر للدورة.');
      return;
    }
    if (imageUrl && !imageUrl.startsWith('https://')) {
      setCourseError('رابط الصورة الاختياري يجب أن يبدأ بـ https://');
      return;
    }
    setCourseBusy(true);
    setCourseError('');
    try {
      await onSaveOnlineCourse(
        {
          title,
          category: formCategory,
          level,
          units,
          description,
          imageKey: formImageKey,
          imageUrl,
          lessonsPublished: editingCourse?.lessonsPublished ?? false,
        },
        editingCourse?.id,
      );
      setCourseModalOpen(false);
    } catch {
      setCourseError('تعذّر حفظ الدورة الإلكترونية، تحقق من البيانات وصلاحيات الإدارة.');
    } finally {
      setCourseBusy(false);
    }
  };

  return (
    <section
      id="courses"
      className="bg-white dark:bg-[var(--surface-soft)] border-y border-[var(--border)] py-16 sm:py-[72px] px-6"
    >
      <div className="max-w-[1200px] mx-auto">
        <div className="flex flex-wrap justify-between items-end gap-4 mb-7">
          <div>
            <h2 className="text-[clamp(1.55rem,3vw,2rem)] font-extrabold leading-[1.3]">
              الدورات الطبية الإلكترونية
            </h2>
            <p className="text-[var(--muted)] text-[0.95rem] mt-1">
              لم يتم نشر المحاضرات الإلكترونية بعد — عند نشرها ستتضمن شرحاً بالفيديو وأسئلة تفاعلية
              موقوتة مع حماية حقوق الملكية.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div
              role="tablist"
              aria-label="تصفية الدورات الإلكترونية"
              className="inline-flex flex-wrap gap-1 p-1 rounded-xl bg-[var(--bg)] border border-[var(--border)]"
            >
              {FILTER_OPTIONS.map((opt) => {
                const selected = activeCategory === opt;
                return (
                  <button
                    key={opt}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    onClick={() => onChangeCategory(opt)}
                    className={`px-3.5 py-1.5 rounded-lg text-[0.84rem] font-bold whitespace-nowrap transition ${
                      selected
                        ? 'bg-[var(--surface)] text-[var(--ink)] shadow-sm'
                        : 'text-[var(--muted)] hover:text-[var(--ink)]'
                    }`}
                  >
                    {CATEGORY_SHORT_LABELS[opt]}
                  </button>
                );
              })}
            </div>

            {isAdmin && (
              <button
                type="button"
                onClick={() => openAddCourse()}
                title="إضافة دورة إلكترونية جديدة"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[var(--teal)] hover:bg-[var(--teal-hover)] text-white text-[0.84rem] font-bold whitespace-nowrap transition"
              >
                <Plus className="w-4 h-4" />
                <span>إضافة دورة</span>
              </button>
            )}
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--bg)] dark:bg-[var(--surface)] p-10 flex flex-col items-center gap-3 text-center">
            <p className="text-[var(--muted)] font-bold">
              لا توجد دورات إلكترونية ضمن هذا التخصص حالياً.
            </p>
            {isAdmin && (
              <button
                type="button"
                onClick={() => openAddCourse()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[var(--teal)] hover:bg-[var(--teal-hover)] text-white text-[0.85rem] font-bold transition"
              >
                <Plus className="w-4 h-4" />
                <span>إضافة دورة لهذا التخصص</span>
              </button>
            )}
          </div>
        ) : (
          <div
            className={`grid gap-5 ${isSingleCard ? 'grid-cols-1' : 'grid-cols-1 md:grid-cols-2'}`}
          >
            {filtered.map((course) => {
              const isSaved = savedIds.has(course.id);
              const isUnlocked = isAdmin || approvedCourseIds.includes(course.id);
              const isPendingForCourse =
                !isAdmin &&
                !isUnlocked &&
                userStatus === 'pending' &&
                requestedCourseIds.includes(course.id);
              const isPublished = course.lessonsPublished && course.lessons.length > 0;
              const imgSrc = safeImageUrl(course.imageUrl) || COURSE_IMAGES[course.imageKey];

              const statusLabel = isUnlocked
                ? !isPublished
                  ? 'مفعّلة لك · لم تُنشر بعد'
                  : `مفعّلة لك · ${course.lessons.length} محاضرة`
                : isPendingForCourse
                  ? 'بانتظار مراجعة الدفع'
                  : !isPublished
                    ? 'غير مفعّلة · قريباً'
                    : 'تتطلب الدفع وتفعيل الأدمن';

              const btnLabel = isUnlocked
                ? !isPublished
                  ? 'معاينة نظام الدروس'
                  : 'دخول المحاضرات'
                : isPendingForCourse
                  ? 'قيد المراجعة'
                  : 'طلب وتفعيل الدورة';

              return (
                <article
                  key={course.id}
                  className={`group flex overflow-hidden bg-[var(--bg)] dark:bg-[var(--surface)] border border-[var(--border)] rounded-2xl transition hover:-translate-y-0.5 hover:border-[var(--teal)] ${
                    isSingleCard ? 'flex-col md:flex-row' : 'flex-col'
                  }`}
                >
                  <div
                    className={`relative overflow-hidden bg-[#122f52] shrink-0 ${
                      isSingleCard
                        ? 'aspect-[16/9] md:aspect-auto md:w-[46%] lg:w-[48%] md:min-h-[300px]'
                        : 'aspect-[16/9]'
                    }`}
                  >
                    <img
                      src={imgSrc}
                      alt={course.title}
                      className="w-full h-full object-cover block transition-transform duration-300 group-hover:scale-[1.03]"
                    />
                    {isAdmin && (
                      <button
                        type="button"
                        onClick={() => openAddCourse(course.category)}
                        title={`إضافة دورة جديدة في ${CATEGORY_SHORT_LABELS[course.category]}`}
                        aria-label={`إضافة دورة جديدة في ${CATEGORY_SHORT_LABELS[course.category]}`}
                        className="absolute top-3 left-3 w-9 h-9 rounded-xl bg-[#0a2a4a]/85 hover:bg-[var(--teal)] text-white border border-white/25 backdrop-blur-sm inline-flex items-center justify-center shadow-lg transition hover:scale-105"
                      >
                        <Plus className="w-4 h-4" />
                      </button>
                    )}
                  </div>

                  <div
                    className={`flex flex-col flex-1 gap-3 ${
                      isSingleCard ? 'p-6 sm:p-8 justify-between' : 'p-5 sm:p-6'
                    }`}
                  >
                    <div className="flex flex-col gap-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2 text-[0.82rem] font-semibold text-[var(--muted)]">
                          <span className="text-[var(--ok)] font-extrabold">{course.level}</span>
                          <span aria-hidden="true">·</span>
                          <span>{course.units}</span>
                          <span aria-hidden="true">·</span>
                          <span>{CATEGORY_SHORT_LABELS[course.category]}</span>
                        </div>
                        {course.isCustom && isAdmin && (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              aria-label="تعديل الدورة"
                              onClick={() => openEditCourse(course)}
                              className="w-8 h-8 rounded-lg inline-flex items-center justify-center bg-[var(--surface)] border border-[var(--border-strong)] text-[var(--muted)] hover:text-[var(--teal)] hover:border-[var(--teal)] transition"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              aria-label={confirmDeleteId === course.id ? 'تأكيد حذف الدورة' : 'حذف الدورة'}
                              onClick={() => {
                                if (confirmDeleteId !== course.id) {
                                  setConfirmDeleteId(course.id);
                                  return;
                                }
                                setConfirmDeleteId(null);
                                void onDeleteOnlineCourse(course.id);
                              }}
                              className={`h-8 px-2 rounded-lg inline-flex items-center justify-center gap-1 border text-[0.72rem] font-bold transition ${
                                confirmDeleteId === course.id
                                  ? 'bg-rose-600 text-white border-rose-600'
                                  : 'bg-[var(--danger-bg)] text-[var(--danger)] border-[var(--danger-border)]'
                              }`}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              {confirmDeleteId === course.id && <span>تأكيد</span>}
                            </button>
                          </div>
                        )}
                      </div>

                      <h3
                        className={`font-extrabold text-[var(--ink)] ${
                          isSingleCard ? 'text-[1.45rem] sm:text-[1.6rem] leading-snug' : 'text-[1.18rem]'
                        }`}
                      >
                        {course.title}
                      </h3>
                      <p
                        className={`text-[var(--muted)] leading-relaxed ${
                          isSingleCard ? 'text-[0.98rem] max-w-[58ch]' : 'text-[0.9rem]'
                        }`}
                      >
                        {course.description}
                      </p>

                      {isSingleCard && (
                        <div className="flex flex-wrap items-center gap-2 pt-2 text-[0.8rem] font-bold text-[var(--muted)]">
                          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[var(--surface)] border border-[var(--border)]">
                            <ShieldCheck className="w-4 h-4 text-[var(--teal)]" />
                            <span>دروس محمية بحقوق الملكية</span>
                          </span>
                          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[var(--surface)] border border-[var(--border)]">
                            <CheckCircle2 className="w-4 h-4 text-[var(--ok)]" />
                            <span>تفعيل فردي للدورة بعد الدفع</span>
                          </span>
                        </div>
                      )}

                      {course.isCustom &&
                        (course.createdByRole === 'admin' || course.createdByRole === 'moderator') && (
                          <div className="flex items-center gap-2 pt-1 text-[0.76rem] text-[var(--muted)]">
                            <ShieldCheck className="w-3.5 h-3.5 text-[var(--teal)] shrink-0" />
                            <span>
                              أضيفت بواسطة:{' '}
                              <strong className="text-[var(--ink)] font-bold">
                                {course.createdByName ||
                                  (course.createdByRole === 'admin' ? 'مدير الموقع' : 'مشرف')}
                              </strong>
                            </span>
                          </div>
                        )}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 mt-auto pt-4 border-t border-[var(--border)]/70">
                      <span
                        className={`inline-flex items-center gap-1.5 text-[0.8rem] font-bold ${
                          isUnlocked
                            ? 'text-[var(--ok)]'
                            : isPendingForCourse
                              ? 'text-amber-600 dark:text-amber-300'
                              : 'text-[var(--muted)]'
                        }`}
                      >
                        {isUnlocked ? (
                          <CheckCircle2 className="w-4 h-4 shrink-0" />
                        ) : isPendingForCourse ? (
                          <Clock className="w-4 h-4 shrink-0" />
                        ) : (
                          <Lock className="w-4 h-4 shrink-0" />
                        )}
                        <span>{statusLabel}</span>
                      </span>

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            setSyllabusTarget({
                              id: course.id,
                              kind: 'online',
                              title: course.title,
                              category: course.category,
                              level: course.level,
                              unitsOrSeats: course.units,
                              description: course.description,
                              imageSrc: imgSrc,
                              isUnlocked,
                              isPublished,
                              primaryActionLabel: btnLabel,
                              onPrimaryAction: () => {
                                if (isUnlocked) {
                                  setActiveCourse(course);
                                } else {
                                  onCourseAction(course.title, course.id);
                                }
                              },
                            })
                          }
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-[10px] border border-[var(--border-strong)] bg-[var(--surface)] hover:border-[var(--teal)] text-[var(--ink)] text-[0.82rem] font-bold whitespace-nowrap transition"
                        >
                          <BookOpen className="w-3.5 h-3.5 text-[var(--teal)]" />
                          <span>تفاصيل المنهج</span>
                        </button>
                        {isAdmin && (
                          <button
                            type="button"
                            onClick={() => openAddCourse(course.category)}
                            title={`إضافة دورة أخرى في ${CATEGORY_SHORT_LABELS[course.category]}`}
                            aria-label={`إضافة دورة أخرى في ${CATEGORY_SHORT_LABELS[course.category]}`}
                            className="w-10 h-10 rounded-[10px] inline-flex items-center justify-center border border-[var(--border-strong)] bg-[var(--surface)] text-[var(--teal)] hover:bg-[var(--ok-bg)] hover:border-[var(--teal)] transition"
                          >
                            <Plus className="w-[18px] h-[18px]" />
                          </button>
                        )}
                        <button
                          type="button"
                          aria-label={isSaved ? 'إزالة من المحفوظات' : 'حفظ الدورة'}
                          aria-pressed={isSaved}
                          onClick={() => onToggleSave(course.id)}
                          className={`w-10 h-10 rounded-[10px] inline-flex items-center justify-center border transition ${
                            isSaved
                              ? 'bg-[var(--ok-bg)] text-[var(--ok)] border-[var(--teal)]'
                              : 'bg-[var(--surface)] text-[var(--muted)] border-[var(--border-strong)] hover:text-[var(--ok)] hover:border-[var(--teal)]'
                          }`}
                        >
                          <Bookmark className={`w-[18px] h-[18px] ${isSaved ? 'fill-current' : ''}`} />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (isUnlocked) {
                              setActiveCourse(course);
                            } else {
                              onCourseAction(course.title, course.id);
                            }
                          }}
                          className="px-4 py-2 rounded-[10px] bg-[#0a2a4a] dark:bg-[var(--teal)] hover:bg-[var(--teal-hover)] text-white text-[0.86rem] font-bold whitespace-nowrap transition"
                        >
                          {btnLabel}
                        </button>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      {/* Add / Edit Online Course Modal (Admins only) */}
      {courseModalOpen && isAdmin && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#081e42]/65 backdrop-blur-sm overflow-y-auto"
          onClick={() => setCourseModalOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="online-course-modal-title"
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-[540px] my-auto rounded-[20px] border border-[var(--border)] bg-[var(--surface)] text-[var(--ink)] p-6 shadow-[var(--shadow-lg)] animate-modal-enter"
          >
            <button
              type="button"
              aria-label="إغلاق"
              onClick={() => setCourseModalOpen(false)}
              className="absolute top-4 left-4 w-9 h-9 rounded-[10px] inline-flex items-center justify-center bg-[var(--surface-soft)] border border-[var(--border)] text-[var(--muted)] hover:text-[var(--ink)]"
            >
              <X className="w-4 h-4" />
            </button>

            <h3 id="online-course-modal-title" className="text-[1.25rem] font-extrabold mb-1 pl-10">
              {editingCourse ? 'تعديل الدورة الإلكترونية' : 'إضافة دورة إلكترونية جديدة'}
            </h3>
            <p className="text-[0.84rem] text-[var(--muted)] mb-4">
              ستظهر الدورة فوراً للطلاب ضمن التخصص المحدد مع إمكانية الدفع وتفعيلها لهم بشكل فردي.
            </p>

            {courseError && (
              <div
                role="alert"
                className="mb-3 p-3 rounded-xl bg-[var(--danger-bg)] border border-[var(--danger-border)] text-[var(--danger)] text-[0.82rem] font-bold"
              >
                {courseError}
              </div>
            )}

            <form onSubmit={handleSubmitCourse} className="flex flex-col gap-3">
              <div className="flex flex-col gap-1">
                <label htmlFor="oc-title" className="text-[0.83rem] font-bold">
                  اسم الدورة
                </label>
                <input
                  id="oc-title"
                  type="text"
                  required
                  minLength={3}
                  maxLength={120}
                  value={formTitle}
                  onChange={(e) => setFormTitle(e.target.value)}
                  placeholder="مثال: أساسيات سحب الدم والتحاليل المتقدمة"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border-strong)] bg-[var(--bg)] dark:bg-[#071324]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="flex flex-col gap-1">
                  <label htmlFor="oc-cat" className="text-[0.83rem] font-bold">
                    التخصص
                  </label>
                  <select
                    id="oc-cat"
                    value={formCategory}
                    onChange={(e) => {
                      const next = e.target.value as MedicalSpecialty;
                      setFormCategory(next);
                      if (!editingCourse) setFormImageKey(CATEGORY_TO_IMAGE_KEY[next]);
                    }}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border-strong)] bg-[var(--bg)] dark:bg-[#071324]"
                  >
                    {MEDICAL_SPECIALTIES.map((sp) => (
                      <option key={sp} value={sp}>
                        {sp}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex flex-col gap-1">
                  <label htmlFor="oc-level" className="text-[0.83rem] font-bold">
                    المستوى
                  </label>
                  <input
                    id="oc-level"
                    type="text"
                    required
                    minLength={2}
                    maxLength={40}
                    value={formLevel}
                    onChange={(e) => setFormLevel(e.target.value)}
                    placeholder="تأسيسي / متوسط / متقدم"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border-strong)] bg-[var(--bg)] dark:bg-[#071324]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="flex flex-col gap-1">
                  <label htmlFor="oc-units" className="text-[0.83rem] font-bold">
                    عدد الوحدات أو المحاضرات
                  </label>
                  <input
                    id="oc-units"
                    type="text"
                    required
                    minLength={2}
                    maxLength={40}
                    value={formUnits}
                    onChange={(e) => setFormUnits(e.target.value)}
                    placeholder="مثال: 6 وحدات"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border-strong)] bg-[var(--bg)] dark:bg-[#071324]"
                  />
                </div>

                <div className="flex flex-col gap-1">
                  <label htmlFor="oc-img-preset" className="text-[0.83rem] font-bold">
                    الصورة الافتراضية
                  </label>
                  <select
                    id="oc-img-preset"
                    value={formImageKey}
                    onChange={(e) => setFormImageKey(e.target.value as CourseImageKey)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border-strong)] bg-[var(--bg)] dark:bg-[#071324]"
                  >
                    {(Object.keys(IMAGE_PRESET_LABELS) as CourseImageKey[]).map((key) => (
                      <option key={key} value={key}>
                        {IMAGE_PRESET_LABELS[key]}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex flex-col gap-1">
                <label htmlFor="oc-desc" className="text-[0.83rem] font-bold">
                  وصف مختصر للدورة
                </label>
                <textarea
                  id="oc-desc"
                  required
                  rows={3}
                  minLength={5}
                  maxLength={400}
                  value={formDesc}
                  onChange={(e) => setFormDesc(e.target.value)}
                  placeholder="ماذا سيتعلّم الطالب في هذه الدورة الإلكترونية؟"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border-strong)] bg-[var(--bg)] dark:bg-[#071324]"
                />
              </div>

              <div className="flex flex-col gap-1">
                <label htmlFor="oc-img-url" className="text-[0.83rem] font-bold">
                  رابط صورة مخصص (اختياري)
                </label>
                <input
                  id="oc-img-url"
                  type="url"
                  dir="ltr"
                  maxLength={500}
                  value={formImageUrl}
                  onChange={(e) => setFormImageUrl(e.target.value)}
                  placeholder="https://..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border-strong)] bg-[var(--bg)] dark:bg-[#071324] text-left"
                />
              </div>

              <button
                type="submit"
                disabled={courseBusy}
                className="mt-1 w-full py-3 rounded-xl bg-[var(--teal)] hover:bg-[var(--teal-hover)] text-white font-bold text-[0.92rem] disabled:opacity-60 transition"
              >
                {courseBusy
                  ? 'جاري الحفظ...'
                  : editingCourse
                    ? 'حفظ التعديلات'
                    : 'نشر الدورة الإلكترونية'}
              </button>
            </form>
          </div>
        </div>
      )}

      {syllabusTarget && (
        <CourseSyllabusModal
          course={syllabusTarget}
          viewerName={user?.displayName}
          viewerEmail={user?.email}
          onClose={() => setSyllabusTarget(null)}
        />
      )}

      {activeCourse && (
        <ProtectedLessonModal
          course={activeCourse}
          viewerName={user?.displayName}
          viewerEmail={user?.email}
          onClose={() => setActiveCourse(null)}
          onLogAttendance={onLogAttendance}
        />
      )}
    </section>
  );
}
