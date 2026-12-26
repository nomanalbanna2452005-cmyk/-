import { useState, type FormEvent } from 'react';
import {
  Bookmark,
  BookOpen,
  Calendar,
  ChevronDown,
  ChevronUp,
  MapPin,
  Pencil,
  Plus,
  ShieldCheck,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import {
  buildCourseWhatsAppUrl,
  buildWhatsAppUrl,
  CATEGORY_SHORT_LABELS,
  CONTACT,
  INPERSON_COURSE_IMAGES,
  DEFAULT_INPERSON_COURSES,
} from '../data/siteData';
import {
  MEDICAL_SPECIALTIES,
  STATUS_LABELS,
  type CourseImageKey,
  type InPersonCourse,
  type InPersonRegistration,
  type MedicalSpecialty,
  type RequestStatus,
  type UserProfile,
} from '../types';
import { CourseSyllabusModal, type SyllabusCourseTarget } from './CourseSyllabusModal';
import { WhatsAppIcon } from './Icons';

interface InPersonCoursesProps {
  courses: InPersonCourse[];
  usingDefaults: boolean;
  regs: InPersonRegistration[];
  activeCategory: 'all' | MedicalSpecialty;
  onChangeCategory: (cat: 'all' | MedicalSpecialty) => void;
  savedIds: Set<string>;
  onToggleSave: (id: string) => void;
  user: { uid: string; email: string; displayName: string } | null;
  profile: UserProfile | null;
  isAdmin: boolean;
  onRequireAuth: () => void;
  onRegister: (courseId: string, name: string, phone: string, note: string) => Promise<void>;
  onCancelReg: (regId: string) => Promise<void>;
  onSetRegStatus: (reg: InPersonRegistration, status: RequestStatus) => Promise<void>;
  onSaveCourse: (
    data: Omit<InPersonCourse, 'id' | 'isDefaultPreview'>,
    existingId?: string,
  ) => Promise<void>;
  onDeleteCourse: (courseId: string) => Promise<void>;
  onPublishDefaults: () => Promise<void>;
  onNotify: (msg: string) => void;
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

function sanitizePhoneForWa(phone: string): string {
  const digits = phone.replace(/[^0-9]/g, '');
  if (digits.startsWith('05') && digits.length === 10) return `970${digits.slice(1)}`;
  return digits;
}

function safeImageUrl(url: string): string {
  if (!url) return '';
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' ? parsed.href : '';
  } catch {
    return '';
  }
}

export function InPersonCourses({
  courses,
  usingDefaults,
  regs,
  activeCategory,
  onChangeCategory,
  savedIds,
  onToggleSave,
  user,
  profile,
  isAdmin,
  onRequireAuth,
  onRegister,
  onCancelReg,
  onSetRegStatus,
  onSaveCourse,
  onDeleteCourse,
  onPublishDefaults,
  onNotify,
}: InPersonCoursesProps) {
  const [regCourse, setRegCourse] = useState<InPersonCourse | null>(null);
  const [syllabusTarget, setSyllabusTarget] = useState<SyllabusCourseTarget | null>(null);
  const [regName, setRegName] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regNote, setRegNote] = useState('');
  const [regBusy, setRegBusy] = useState(false);
  const [regError, setRegError] = useState('');

  const [courseModalOpen, setCourseModalOpen] = useState(false);
  const [editingCourse, setEditingCourse] = useState<InPersonCourse | null>(null);
  const [formTitle, setFormTitle] = useState('');
  const [formCategory, setFormCategory] = useState<MedicalSpecialty>(MEDICAL_SPECIALTIES[0]);
  const [formLevel, setFormLevel] = useState('حضوري · عملي');
  const [formDate, setFormDate] = useState('');
  const [formPlace, setFormPlace] = useState(CONTACT.shortLocation);
  const [formSeats, setFormSeats] = useState('20');
  const [formDesc, setFormDesc] = useState('');
  const [formImageKey, setFormImageKey] = useState<CourseImageKey>('nursing');
  const [formImageUrl, setFormImageUrl] = useState('');
  const [courseBusy, setCourseBusy] = useState(false);
  const [courseError, setCourseError] = useState('');

  const [expandedAdminCourseId, setExpandedAdminCourseId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [publishingDefaults, setPublishingDefaults] = useState(false);

  const displayedCourses = usingDefaults ? DEFAULT_INPERSON_COURSES : courses;
  const filtered =
    activeCategory === 'all'
      ? displayedCourses
      : displayedCourses.filter((c) => c.category === activeCategory);
  const isSingleCard = filtered.length === 1;

  const openRegModal = (course: InPersonCourse) => {
    if (usingDefaults) {
      onNotify('يمكنك التسجيل فوراً عبر زر الواتساب لهذه الدورة.');
      return;
    }
    if (!user) {
      onRequireAuth();
      return;
    }
    setRegCourse(course);
    setRegName(profile?.name || user.displayName || '');
    setRegPhone(profile?.phone || '');
    setRegNote('');
    setRegError('');
  };

  const handleSubmitReg = async (e: FormEvent) => {
    e.preventDefault();
    if (!regCourse) return;
    const name = regName.trim();
    const phone = regPhone.trim();
    if (name.length < 3) {
      setRegError('يرجى إدخال الاسم الكامل (3 أحرف على الأقل).');
      return;
    }
    if (!/^[0-9+\- ()]{8,24}$/.test(phone)) {
      setRegError('يرجى إدخال رقم هاتف أو واتساب صحيح (8 أرقام على الأقل).');
      return;
    }
    setRegBusy(true);
    setRegError('');
    try {
      await onRegister(regCourse.id, name, phone, regNote.trim());
      setRegCourse(null);
    } catch {
      setRegError('تعذّر إرسال التسجيل، حاول مرة أخرى أو سجّل عبر الواتساب.');
    } finally {
      setRegBusy(false);
    }
  };

  const openAddCourse = (presetCategory?: MedicalSpecialty) => {
    const cat =
      presetCategory || (activeCategory === 'all' ? MEDICAL_SPECIALTIES[0] : activeCategory);
    setEditingCourse(null);
    setFormTitle('');
    setFormCategory(cat);
    setFormLevel('حضوري · عملي');
    setFormDate('');
    setFormPlace(CONTACT.shortLocation);
    setFormSeats('20');
    setFormDesc('');
    setFormImageKey(CATEGORY_TO_IMAGE_KEY[cat]);
    setFormImageUrl('');
    setCourseError('');
    setCourseModalOpen(true);
  };

  const openEditCourse = (course: InPersonCourse) => {
    setEditingCourse(course);
    setFormTitle(course.title);
    setFormCategory(course.category);
    setFormLevel(course.level);
    setFormDate(course.date);
    setFormPlace(course.place);
    setFormSeats(String(course.seats));
    setFormDesc(course.description);
    setFormImageKey(course.imageKey);
    setFormImageUrl(course.imageUrl || '');
    setCourseError('');
    setCourseModalOpen(true);
  };

  const handleSubmitCourse = async (e: FormEvent) => {
    e.preventDefault();
    const title = formTitle.trim();
    const date = formDate.trim();
    const place = formPlace.trim();
    const description = formDesc.trim();
    const imageUrl = formImageUrl.trim();
    if (title.length < 3 || date.length < 2 || place.length < 2 || description.length < 5) {
      setCourseError('يرجى تعبئة جميع الحقول المطلوبة بشكل صحيح.');
      return;
    }
    if (imageUrl && !imageUrl.startsWith('https://')) {
      setCourseError('رابط الصورة الاختياري يجب أن يبدأ بـ https://');
      return;
    }
    const parsedSeats = Number.parseInt(formSeats, 10);
    if (!Number.isFinite(parsedSeats) || parsedSeats < 1 || parsedSeats > 500) {
      setCourseError('عدد المقاعد يجب أن يكون بين 1 و 500.');
      return;
    }
    setCourseBusy(true);
    setCourseError('');
    try {
      await onSaveCourse(
        {
          title,
          category: formCategory,
          level: formLevel.trim() || 'حضوري',
          date,
          place,
          seats: parsedSeats,
          description,
          imageKey: formImageKey,
          imageUrl,
        },
        editingCourse?.id,
      );
      setCourseModalOpen(false);
    } catch {
      setCourseError('تعذّر حفظ الدورة الوجاهية، تحقق من البيانات وصلاحيات الإدارة.');
    } finally {
      setCourseBusy(false);
    }
  };

  const handlePublishDefaults = async () => {
    setPublishingDefaults(true);
    try {
      await onPublishDefaults();
    } finally {
      setPublishingDefaults(false);
    }
  };

  return (
    <section id="inperson" className="py-16 sm:py-[72px] px-6 max-w-[1248px] mx-auto">
      <div className="flex flex-wrap justify-between items-end gap-4 mb-7">
        <div>
          <h2 className="text-[clamp(1.55rem,3vw,2rem)] font-extrabold leading-[1.3]">
            الدورات الوجاهية
          </h2>
          <p className="text-[var(--muted)] text-[0.95rem] mt-1">
            تدريب عملي مباشر داخل مقر المدرسة الطبية — سجّل عبر المنصة أو مباشرة عبر الواتساب.
          </p>
        </div>

        <div
          role="tablist"
          aria-label="تصفية الدورات الوجاهية"
          className="inline-flex flex-wrap gap-1 p-1 rounded-xl bg-[var(--surface-soft)] border border-[var(--border)]"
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
      </div>

      {/* Access Strip matching Online Courses */}
      <div className="flex flex-wrap items-center justify-between gap-3.5 px-5 py-4 rounded-2xl mb-6 bg-[#f2f7fe] dark:bg-[var(--surface)] border border-[var(--border)]">
        <p className="text-[0.9rem] font-bold text-[var(--ink)]">
          {isAdmin
            ? usingDefaults
              ? 'وضع الإدارة — انشر الدورات الافتراضية أو أضف دورة وجاهية جديدة لتفعيل التسجيل عبر المنصة.'
              : `إدارة الدورات الوجاهية — ${courses.length} دورات منشورة و${regs.length} طلب تسجيل.`
            : 'التسجيل متاح عبر حسابك في الموقع أو بشكل فوري عبر أيقونة الواتساب في كل دورة.'}
        </p>

        <div className="flex flex-wrap items-center gap-2">
          <a
            href={buildWhatsAppUrl('مرحباً، أرغب بالاستفسار عن مواعيد والتسجيل في الدورات الوجاهية المتاحة.')}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[10px] bg-[#16a34a] hover:bg-[#15803d] text-white text-[0.84rem] font-extrabold whitespace-nowrap transition hover:-translate-y-0.5 hover:shadow-md"
          >
            <WhatsAppIcon className="w-4 h-4" />
            <span>استفسار واتساب</span>
          </a>

          {isAdmin && usingDefaults && (
            <button
              type="button"
              disabled={publishingDefaults}
              onClick={handlePublishDefaults}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[10px] bg-[var(--teal)] hover:bg-[var(--teal-hover)] text-white text-[0.84rem] font-bold whitespace-nowrap transition disabled:opacity-60"
            >
              <Plus className="w-4 h-4" />
              <span>{publishingDefaults ? 'جاري النشر...' : 'نشر الدورات الافتراضية (4)'}</span>
            </button>
          )}

          {isAdmin && (
            <button
              type="button"
              onClick={() => openAddCourse()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[10px] bg-[#0a2a4a] dark:bg-[var(--teal)] hover:bg-[var(--teal-hover)] text-white text-[0.84rem] font-bold whitespace-nowrap transition"
            >
              <Plus className="w-4 h-4" />
              <span>إضافة دورة وجاهية</span>
            </button>
          )}
        </div>
      </div>

      {/* Upcoming In-Person Courses Schedule Timeline */}
      {filtered.length > 0 && (
        <div className="mb-6 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-5 flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-[0.98rem] font-extrabold text-[var(--ink)] flex items-center gap-2">
              <Calendar className="w-4 h-4 text-[var(--teal)]" />
              <span>جدول المواعيد القادمة للدورات الوجاهية</span>
            </h3>
            <span className="text-[0.76rem] font-bold text-[var(--muted)]">
              {filtered.length} {filtered.length === 1 ? 'موعد' : 'مواعيد'}
            </span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {filtered.map((c) => {
              const cRegs = regs.filter((r) => r.courseId === c.id);
              const approvedCount = cRegs.filter((r) => r.status === 'approved').length;
              const pct = c.seats > 0 ? Math.min(100, Math.round((approvedCount / c.seats) * 100)) : 0;
              const customImg = safeImageUrl(c.imageUrl);
              const cImg =
                customImg || INPERSON_COURSE_IMAGES[c.imageKey] || INPERSON_COURSE_IMAGES.nursing;
              return (
                <div
                  key={`timeline-${c.id}`}
                  className="p-3 rounded-xl border border-[var(--border)] bg-[var(--bg)] flex flex-col gap-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <strong className="block text-[0.88rem] font-extrabold text-[var(--ink)] truncate">
                        {c.title}
                      </strong>
                      <span className="block text-[0.76rem] text-[var(--muted)] font-semibold mt-0.5">
                        {c.date} · {c.place}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setSyllabusTarget({
                          id: c.id,
                          kind: 'inperson',
                          title: c.title,
                          category: c.category,
                          level: c.level,
                          unitsOrSeats: `${c.seats} مقعد`,
                          description: c.description,
                          imageSrc: cImg,
                          date: c.date,
                          place: c.place,
                          primaryActionLabel: usingDefaults ? 'التسجيل عبر الواتساب' : 'سجّل بالموقع',
                          onPrimaryAction: () => {
                            if (usingDefaults) {
                              window.location.href = buildCourseWhatsAppUrl(c);
                            } else {
                              openRegModal(c);
                            }
                          },
                        })
                      }
                      className="shrink-0 text-[0.74rem] font-extrabold text-[var(--teal)] hover:underline whitespace-nowrap"
                    >
                      المنهج
                    </button>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="flex-1 h-1.5 rounded-full bg-[var(--surface-soft)] overflow-hidden">
                      <div
                        className="h-full bg-[var(--teal)] transition-all"
                        style={{ width: `${Math.max(pct, 6)}%` }}
                      />
                    </div>
                    <span className="text-[0.72rem] font-bold text-[var(--muted)] tabular-nums shrink-0">
                      {usingDefaults ? `${c.seats} مقعد` : `${approvedCount}/${c.seats}`}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Cards Grid — mirrors OnlineCourses layout + WhatsApp Registration */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--surface)] p-10 text-center text-[var(--muted)] font-bold">
          لا توجد دورات وجاهية ضمن هذا التخصص حالياً.
        </div>
      ) : (
        <div
          className={`grid gap-5 ${isSingleCard ? 'grid-cols-1' : 'grid-cols-1 md:grid-cols-2'}`}
        >
          {filtered.map((course) => {
            const isSaved = savedIds.has(course.id);
            const courseRegs = regs.filter((r) => r.courseId === course.id);
            const approvedCount = courseRegs.filter((r) => r.status === 'approved').length;
            const seatsLeft = Math.max(course.seats - approvedCount, 0);
            const isFull = !usingDefaults && seatsLeft === 0;
            const myReg = user
              ? regs.find((r) => r.courseId === course.id && r.uid === user.uid)
              : undefined;
            const customImg = safeImageUrl(course.imageUrl);
            const imgSrc =
              customImg || INPERSON_COURSE_IMAGES[course.imageKey] || INPERSON_COURSE_IMAGES.nursing;
            const waUrl = buildCourseWhatsAppUrl(course);
            const isExpanded = expandedAdminCourseId === course.id;

            const statusBadge = myReg
              ? STATUS_LABELS[myReg.status]
              : isFull
                ? 'مكتملة المقاعد'
                : usingDefaults
                  ? 'التسجيل عبر الواتساب'
                  : `متبقي ${seatsLeft} من ${course.seats} مقعد`;

            const statusColorClass = myReg
              ? myReg.status === 'approved'
                ? 'text-[var(--ok)]'
                : myReg.status === 'rejected'
                  ? 'text-[var(--danger)]'
                  : 'text-[var(--warn)]'
              : isFull
                ? 'text-[var(--danger)]'
                : 'text-[var(--ok)]';

            return (
              <article
                key={course.id}
                className={`group flex overflow-hidden bg-[var(--surface)] border border-[var(--border)] rounded-2xl transition hover:-translate-y-0.5 hover:border-[var(--teal)] ${
                  isSingleCard ? 'flex-col md:flex-row' : 'flex-col'
                }`}
              >
                {/* 16:9 Image Header — identical to OnlineCourses */}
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
                  {/* Quick floating WhatsApp icon button on image corner for instant one-tap access */}
                  <a
                    href={waUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    title={`التسجيل في ${course.title} عبر الواتساب`}
                    aria-label={`التسجيل في ${course.title} عبر الواتساب`}
                    className="absolute top-3 left-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#16a34a] hover:bg-[#15803d] text-white text-[0.78rem] font-extrabold shadow-lg transition hover:scale-105"
                  >
                    <WhatsAppIcon className="w-4 h-4" />
                    <span>واتساب</span>
                  </a>
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => openAddCourse(course.category)}
                      title={`إضافة دورة وجاهية في ${CATEGORY_SHORT_LABELS[course.category]}`}
                      aria-label={`إضافة دورة وجاهية في ${CATEGORY_SHORT_LABELS[course.category]}`}
                      className="absolute top-3 right-3 w-9 h-9 rounded-xl bg-[#0a2a4a]/85 hover:bg-[var(--teal)] text-white border border-white/25 backdrop-blur-sm inline-flex items-center justify-center shadow-lg transition hover:scale-105"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  )}
                </div>

                {/* Card Body */}
                <div className={`flex flex-col flex-1 gap-2.5 ${isSingleCard ? 'p-6 sm:p-8 justify-between' : 'p-5 sm:p-6'}`}>
                  {/* Meta line matching OnlineCourses */}
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[0.8rem] font-semibold text-[var(--muted)]">
                    <span className="text-[var(--ok)] font-extrabold">{course.level}</span>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1">
                      <Users className="w-3.5 h-3.5" />
                      {course.seats} مقعد
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{CATEGORY_SHORT_LABELS[course.category]}</span>
                  </div>

                  <h3 className="text-[1.18rem] font-extrabold text-[var(--ink)]">
                    {course.title}
                  </h3>
                  <p className="text-[0.9rem] text-[var(--muted)]">{course.description}</p>

                  {/* Schedule & Location details */}
                  <div className="flex flex-col gap-1.5 mt-1 pt-2.5 border-t border-[var(--border)] text-[0.82rem] font-semibold text-[var(--ink)]">
                    <div className="flex items-center gap-2">
                      <Calendar className="w-4 h-4 text-[var(--teal)] shrink-0" />
                      <span>{course.date}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <MapPin className="w-4 h-4 text-[var(--ok)] shrink-0" />
                      <span>{course.place}</span>
                    </div>
                    {(course.createdByRole === 'admin' || course.createdByRole === 'moderator') && (
                      <div className="flex items-center gap-2 pt-1 text-[0.78rem] text-[var(--muted)]">
                        <ShieldCheck className="w-3.5 h-3.5 text-[var(--teal)] shrink-0" />
                        <span>
                          نُشر بواسطة:{' '}
                          <strong className="text-[var(--ink)] font-bold">
                            {course.createdByName ||
                              (course.createdByRole === 'admin' ? 'مدير الموقع' : 'مشرف')}
                          </strong>
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-md text-[0.7rem] font-extrabold leading-none ${
                            course.createdByRole === 'admin'
                              ? 'bg-[var(--teal)] text-white'
                              : 'bg-[var(--ok-bg)] border border-[var(--ok-border)] text-[var(--ok)]'
                          }`}
                        >
                          {course.createdByRole === 'admin' ? 'Admin' : 'مشرف'}
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Card Footer matching OnlineCourses + WhatsApp Registration */}
                  <div className="flex flex-wrap items-center justify-between gap-3 mt-auto pt-3">
                    <span className={`text-[0.78rem] font-extrabold ${statusColorClass}`}>
                      {statusBadge}
                    </span>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          setSyllabusTarget({
                            id: course.id,
                            kind: 'inperson',
                            title: course.title,
                            category: course.category,
                            level: course.level,
                            unitsOrSeats: `${course.seats} مقعد`,
                            description: course.description,
                            imageSrc: imgSrc,
                            date: course.date,
                            place: course.place,
                            primaryActionLabel: usingDefaults ? 'التسجيل عبر الواتساب' : isFull ? 'مكتملة' : 'سجّل بالموقع',
                            onPrimaryAction: () => {
                              if (usingDefaults) {
                                window.location.href = waUrl;
                              } else if (!isFull) {
                                openRegModal(course);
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
                          title={`إضافة دورة وجاهية في ${CATEGORY_SHORT_LABELS[course.category]}`}
                          aria-label={`إضافة دورة وجاهية في ${CATEGORY_SHORT_LABELS[course.category]}`}
                          className="w-10 h-10 rounded-[10px] inline-flex items-center justify-center border border-[var(--border-strong)] bg-[var(--surface)] text-[var(--teal)] hover:bg-[var(--ok-bg)] hover:border-[var(--teal)] transition"
                        >
                          <Plus className="w-[18px] h-[18px]" />
                        </button>
                      )}
                      {/* Bookmark / Save button */}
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

                      {/* Primary WhatsApp Registration CTA */}
                      <a
                        href={waUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[10px] bg-[#16a34a] hover:bg-[#15803d] text-white text-[0.84rem] font-extrabold whitespace-nowrap transition hover:-translate-y-0.5 hover:shadow-md"
                      >
                        <WhatsAppIcon className="w-4 h-4" />
                        <span>التسجيل عبر الواتساب</span>
                      </a>

                      {/* Platform registration or status action */}
                      {myReg ? (
                        myReg.status === 'pending' && (
                          <button
                            type="button"
                            onClick={() => onCancelReg(myReg.id)}
                            className="px-3 py-2 rounded-[10px] bg-[var(--danger-bg)] text-[var(--danger)] border border-[var(--danger-border)] text-[0.82rem] font-bold whitespace-nowrap transition hover:opacity-90"
                          >
                            إلغاء الطلب
                          </button>
                        )
                      ) : !usingDefaults ? (
                        <button
                          type="button"
                          disabled={isFull}
                          onClick={() => openRegModal(course)}
                          className="px-4 py-2 rounded-[10px] bg-[#0a2a4a] dark:bg-[var(--teal)] hover:bg-[var(--teal-hover)] text-white text-[0.84rem] font-bold whitespace-nowrap transition disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          {isFull ? 'مكتملة' : 'سجّل بالموقع'}
                        </button>
                      ) : null}
                    </div>
                  </div>

                  {/* Admin Controls on each card */}
                  {isAdmin && !usingDefaults && (
                    <div className="mt-3 pt-3 border-t border-[var(--border)]">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedAdminCourseId(isExpanded ? null : course.id)
                          }
                          className="inline-flex items-center gap-1.5 text-[0.82rem] font-extrabold text-[var(--ink)] hover:text-[var(--teal)] transition"
                        >
                          {isExpanded ? (
                            <ChevronUp className="w-4 h-4" />
                          ) : (
                            <ChevronDown className="w-4 h-4" />
                          )}
                          <span>
                            المسجلين: {courseRegs.length} (المقبولين {approvedCount}/{course.seats})
                          </span>
                        </button>

                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEditCourse(course)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[var(--surface-soft)] border border-[var(--border)] text-[0.76rem] font-bold text-[var(--ink)] hover:border-[var(--teal)]"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                            <span>تعديل</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              if (confirmDeleteId === course.id) {
                                setConfirmDeleteId(null);
                                onDeleteCourse(course.id);
                              } else {
                                setConfirmDeleteId(course.id);
                                onNotify('اضغط "تأكيد الحذف" لإزالة الدورة نهائياً.');
                              }
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[var(--danger-bg)] border border-[var(--danger-border)] text-[0.76rem] font-bold text-[var(--danger)]"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>{confirmDeleteId === course.id ? 'تأكيد الحذف' : 'حذف'}</span>
                          </button>
                        </div>
                      </div>

                      {isExpanded && (
                        <div className="mt-3 flex flex-col gap-2">
                          {courseRegs.length === 0 ? (
                            <p className="text-[0.82rem] text-[var(--muted)] py-2">
                              لا يوجد مسجلون بعد في هذه الدورة.
                            </p>
                          ) : (
                            courseRegs.map((r) => {
                              const studentWa = sanitizePhoneForWa(r.phone);
                              return (
                                <div
                                  key={r.id}
                                  className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl border border-[var(--border)] bg-[var(--bg)]"
                                >
                                  <div className="min-w-0">
                                    <div className="text-[0.86rem] font-extrabold text-[var(--ink)]">
                                      {r.name} ·{' '}
                                      <span
                                        className={
                                          r.status === 'approved'
                                            ? 'text-[var(--ok)]'
                                            : r.status === 'rejected'
                                              ? 'text-[var(--danger)]'
                                              : 'text-[var(--warn)]'
                                        }
                                      >
                                        {STATUS_LABELS[r.status]}
                                      </span>
                                    </div>
                                    <div className="text-[0.78rem] text-[var(--muted)]" dir="ltr">
                                      {r.phone}
                                    </div>
                                    {r.note && (
                                      <div className="text-[0.76rem] text-[var(--muted)] mt-0.5">
                                        {r.note}
                                      </div>
                                    )}
                                  </div>
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    {studentWa && (
                                      <a
                                        href={`https://wa.me/${studentWa}?text=${encodeURIComponent(
                                          `مرحباً ${r.name}، بخصوص تسجيلك في دورة "${course.title}" (${STATUS_LABELS[r.status]}).`,
                                        )}`}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        aria-label={`مراسلة ${r.name} عبر واتساب`}
                                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#16a34a] text-white text-[0.74rem] font-bold hover:bg-[#15803d]"
                                      >
                                        <WhatsAppIcon className="w-3.5 h-3.5" />
                                        <span>مراسلة</span>
                                      </a>
                                    )}
                                    {r.status !== 'approved' && approvedCount < course.seats && (
                                      <button
                                        type="button"
                                        onClick={() => onSetRegStatus(r, 'approved')}
                                        className="px-2.5 py-1.5 rounded-lg bg-[var(--teal)] text-white text-[0.74rem] font-bold"
                                      >
                                        قبول
                                      </button>
                                    )}
                                    {r.status !== 'rejected' && (
                                      <button
                                        type="button"
                                        onClick={() => onSetRegStatus(r, 'rejected')}
                                        className="px-2.5 py-1.5 rounded-lg bg-[var(--danger-bg)] text-[var(--danger)] border border-[var(--danger-border)] text-[0.74rem] font-bold"
                                      >
                                        رفض
                                      </button>
                                    )}
                                  </div>
                                </div>
                              );
                            })
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Registration Modal */}
      {regCourse && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#081e42]/65 backdrop-blur-sm"
          onClick={() => setRegCourse(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="reg-modal-title"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[460px] rounded-[20px] border border-[var(--border)] bg-[var(--surface)] text-[var(--ink)] p-6 shadow-[var(--shadow-lg)] relative animate-modal-enter"
          >
            <button
              type="button"
              aria-label="إغلاق"
              onClick={() => setRegCourse(null)}
              className="absolute top-4 left-4 w-9 h-9 rounded-[10px] inline-flex items-center justify-center bg-[var(--surface-soft)] border border-[var(--border)] text-[var(--muted)] hover:text-[var(--ink)]"
            >
              <X className="w-4 h-4" />
            </button>

            <h3 id="reg-modal-title" className="text-[1.25rem] font-extrabold mb-1 pl-10">
              التسجيل في الدورة الوجاهية
            </h3>
            <p className="text-[0.86rem] text-[var(--muted)] mb-4">{regCourse.title}</p>

            {regError && (
              <div className="mb-3 p-3 rounded-xl bg-[var(--danger-bg)] border border-[var(--danger-border)] text-[var(--danger)] text-[0.84rem] font-semibold">
                {regError}
              </div>
            )}

            <form onSubmit={handleSubmitReg} className="flex flex-col gap-3.5">
              <div className="flex flex-col gap-1.5">
                <label htmlFor="ip-reg-name" className="text-[0.85rem] font-bold">
                  الاسم الثلاثي
                </label>
                <input
                  id="ip-reg-name"
                  type="text"
                  required
                  minLength={3}
                  maxLength={80}
                  value={regName}
                  onChange={(e) => setRegName(e.target.value)}
                  placeholder="مثال: أحمد خالد محمد"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] dark:bg-[#071324] text-[var(--ink)]"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="ip-reg-phone" className="text-[0.85rem] font-bold">
                  رقم الهاتف / واتساب
                </label>
                <input
                  id="ip-reg-phone"
                  type="tel"
                  dir="ltr"
                  required
                  maxLength={24}
                  value={regPhone}
                  onChange={(e) => setRegPhone(e.target.value)}
                  placeholder="+970 59..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] dark:bg-[#071324] text-[var(--ink)] text-right"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="ip-reg-note" className="text-[0.85rem] font-bold">
                  ملاحظة اختيارية
                </label>
                <input
                  id="ip-reg-note"
                  type="text"
                  maxLength={240}
                  value={regNote}
                  onChange={(e) => setRegNote(e.target.value)}
                  placeholder="المستوى الدراسي أو الوقت المناسب..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] dark:bg-[#071324] text-[var(--ink)]"
                />
              </div>

              <button
                type="submit"
                disabled={regBusy}
                className="w-full py-3 rounded-xl bg-[var(--teal)] hover:bg-[var(--teal-hover)] text-white font-bold text-[0.94rem] disabled:opacity-60 transition"
              >
                {regBusy ? 'جاري إرسال الطلب...' : 'تأكيد التسجيل'}
              </button>

              <a
                href={buildCourseWhatsAppUrl(regCourse)}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full py-2.5 rounded-xl bg-[#16a34a] hover:bg-[#15803d] text-white font-extrabold text-[0.9rem] inline-flex items-center justify-center gap-2 transition"
              >
                <WhatsAppIcon className="w-4 h-4" />
                <span>أو التسجيل السريع عبر الواتساب</span>
              </a>
            </form>
          </div>
        </div>
      )}

      {/* Add / Edit Course Modal (Admin only) */}
      {courseModalOpen && isAdmin && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#081e42]/65 backdrop-blur-sm overflow-y-auto"
          onClick={() => setCourseModalOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="course-modal-title"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[540px] my-auto rounded-[20px] border border-[var(--border)] bg-[var(--surface)] text-[var(--ink)] p-6 shadow-[var(--shadow-lg)] relative animate-modal-enter"
          >
            <button
              type="button"
              aria-label="إغلاق"
              onClick={() => setCourseModalOpen(false)}
              className="absolute top-4 left-4 w-9 h-9 rounded-[10px] inline-flex items-center justify-center bg-[var(--surface-soft)] border border-[var(--border)] text-[var(--muted)] hover:text-[var(--ink)]"
            >
              <X className="w-4 h-4" />
            </button>

            <h3 id="course-modal-title" className="text-[1.25rem] font-extrabold mb-4 pl-10">
              {editingCourse ? 'تعديل الدورة الوجاهية' : 'إضافة دورة وجاهية جديدة'}
            </h3>

            {courseError && (
              <div className="mb-3 p-3 rounded-xl bg-[var(--danger-bg)] border border-[var(--danger-border)] text-[var(--danger)] text-[0.84rem] font-semibold">
                {courseError}
              </div>
            )}

            <form onSubmit={handleSubmitCourse} className="flex flex-col gap-3.5">
              <div className="flex flex-col gap-1">
                <label className="text-[0.84rem] font-bold">اسم الدورة</label>
                <input
                  type="text"
                  required
                  minLength={3}
                  maxLength={120}
                  value={formTitle}
                  onChange={(e) => setFormTitle(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] dark:bg-[#071324]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="flex flex-col gap-1">
                  <label className="text-[0.84rem] font-bold">التخصص</label>
                  <select
                    value={formCategory}
                    onChange={(e) => {
                      const next = e.target.value as MedicalSpecialty;
                      setFormCategory(next);
                      if (!editingCourse) setFormImageKey(CATEGORY_TO_IMAGE_KEY[next]);
                    }}
                    className="w-full px-3 py-2.5 rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] dark:bg-[#071324]"
                  >
                    {MEDICAL_SPECIALTIES.map((sp) => (
                      <option key={sp} value={sp}>
                        {sp}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex flex-col gap-1">
                  <label className="text-[0.84rem] font-bold">المستوى / الوصف المختصر</label>
                  <input
                    type="text"
                    required
                    maxLength={40}
                    value={formLevel}
                    onChange={(e) => setFormLevel(e.target.value)}
                    placeholder="حضوري · عملي"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] dark:bg-[#071324]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="flex flex-col gap-1">
                  <label className="text-[0.84rem] font-bold">موعد البدء والأيام</label>
                  <input
                    type="text"
                    required
                    maxLength={120}
                    value={formDate}
                    onChange={(e) => setFormDate(e.target.value)}
                    placeholder="السبت والاثنين · 10:00 صباحاً"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] dark:bg-[#071324]"
                  />
                </div>

                <div className="flex flex-col gap-1">
                  <label className="text-[0.84rem] font-bold">عدد المقاعد</label>
                  <input
                    type="text"
                    inputMode="numeric"
                    dir="ltr"
                    required
                    maxLength={3}
                    placeholder="20"
                    value={formSeats}
                    onChange={(e) => {
                      const normalized = e.target.value
                        .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
                        .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
                        .replace(/[^0-9]/g, '');
                      setFormSeats(normalized);
                    }}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] dark:bg-[#071324] text-right tabular-nums"
                  />
                </div>
              </div>

              <div className="flex flex-col gap-1">
                <label className="text-[0.84rem] font-bold">المكان</label>
                <input
                  type="text"
                  required
                  maxLength={160}
                  value={formPlace}
                  onChange={(e) => setFormPlace(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] dark:bg-[#071324]"
                />
              </div>

              <div className="flex flex-col gap-1">
                <label className="text-[0.84rem] font-bold">وصف الدورة</label>
                <textarea
                  rows={3}
                  required
                  minLength={5}
                  maxLength={400}
                  value={formDesc}
                  onChange={(e) => setFormDesc(e.target.value)}
                  placeholder="نبذة عملية عن محتوى الدورة الوجاهية..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] dark:bg-[#071324]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="flex flex-col gap-1">
                  <label className="text-[0.84rem] font-bold">الصورة الافتراضية</label>
                  <select
                    value={formImageKey}
                    onChange={(e) => setFormImageKey(e.target.value as CourseImageKey)}
                    className="w-full px-3 py-2.5 rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] dark:bg-[#071324]"
                  >
                    {(Object.keys(IMAGE_PRESET_LABELS) as CourseImageKey[]).map((key) => (
                      <option key={key} value={key}>
                        {IMAGE_PRESET_LABELS[key]}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex flex-col gap-1">
                  <label className="text-[0.84rem] font-bold">رابط صورة مخصص (اختياري)</label>
                  <input
                    type="url"
                    dir="ltr"
                    maxLength={500}
                    value={formImageUrl}
                    onChange={(e) => setFormImageUrl(e.target.value)}
                    placeholder="https://..."
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] dark:bg-[#071324]"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={courseBusy}
                className="w-full py-3 mt-1 rounded-xl bg-[var(--teal)] hover:bg-[var(--teal-hover)] text-white font-bold text-[0.94rem] disabled:opacity-60 transition"
              >
                {courseBusy
                  ? 'جاري الحفظ...'
                  : editingCourse
                    ? 'حفظ التعديلات'
                    : 'نشر الدورة الوجاهية'}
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
    </section>
  );
}
