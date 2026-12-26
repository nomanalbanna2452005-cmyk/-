import { useMemo, useState, type FormEvent } from 'react';
import {
  ArrowRight,
  Award,
  Ban,
  BookOpen,
  BookOpenCheck,
  Check,
  CheckCircle2,
  ClipboardCheck,
  ClipboardList,
  Eye,
  FileText,
  Layers,
  Mail,
  MessageCircle,
  MessageSquareQuote,
  Plus,
  Search,
  ShieldAlert,
  ShieldCheck,
  Star,
  Trash2,
  User as UserIcon,
  Users,
  X,
} from 'lucide-react';
import { CATEGORY_SHORT_LABELS } from '../data/siteData';
import { SPECIALTY_SYLLABUS } from '../data/syllabusData';
import {
  MEDICAL_SPECIALTIES,
  OWNER_ADMIN_EMAILS,
  PAYMENT_METHOD_LABELS,
  STATUS_LABELS,
  type AttendanceRecord,
  type AttendanceStatus,
  type AnnouncementSettings,
  type CertificateCourseType,
  type CertificateRecord,
  type ContactMessage,
  type CourseQuiz,
  type CourseResource,
  type CourseResourceType,
  type InPersonCourse,
  type InPersonRegistration,
  type JoinRequest,
  type MedicalSpecialty,
  type OnlineCourse,
  type PaymentMethodId,
  type QuizAttempt,
  type RequestStatus,
  type StudentReview,
  type StudentGender,
  type UserProfile,
} from '../types';
import { AdminStatsSummary } from './AdminStatsSummary';
import {
  AttendancePanel,
  type AttendanceBatchPayload,
  type CertificatePrefill,
} from './AttendancePanel';
import { BackupExportPanel, type FullBackupSnapshot } from './BackupExportPanel';
import { CertificateCard } from './CertificateCard';
import { ContactInboxPanel } from './ContactInboxPanel';
import { CourseContentPanel } from './CourseContentPanel';
import { BankOfPalestineIcon, JawwalPayIcon, PalPayIcon } from './Icons';

export type AdminTab =
  | 'requests'
  | 'attendance'
  | 'certificates'
  | 'messages'
  | 'reviews'
  | 'content'
  | 'tools';

interface AdminDashboardProps {
  isOwner: boolean;
  requests: JoinRequest[];
  users: UserProfile[];
  inPersonRegs: InPersonRegistration[];
  onlineCourses: OnlineCourse[];
  inPersonCourses: InPersonCourse[];
  certificates: CertificateRecord[];
  attendanceRecords: AttendanceRecord[];
  reviews: StudentReview[];
  contactMessages: ContactMessage[];
  courseResources: CourseResource[];
  courseQuizzes: CourseQuiz[];
  quizAttempts: QuizAttempt[];
  announcement: AnnouncementSettings;
  moderatorsCount: number;
  bannedEmails: string[];
  unreadChatsCount: number;
  backupSnapshot: FullBackupSnapshot;
  exportedBy: string;
  initialTab?: AdminTab;
  tabRequestNonce?: number;
  onBack: () => void;
  onOpenModerators: () => void;
  onOpenAudit: () => void;
  onOpenChat: () => void;
  onOpenCoursesTab: (tab: 'online' | 'inperson') => void;
  onGoToVerify: (code: string) => void;
  onViewProfile: (target: {
    uid: string;
    name: string;
    email: string;
    specialty: MedicalSpecialty;
    status: RequestStatus;
  }) => void;
  onUpdateRequestStatus: (
    req: JoinRequest,
    status: RequestStatus,
    approvedCourseIds: string[],
    adminNote?: string,
  ) => Promise<void>;
  onDirectGrantCourses: (
    student: { uid: string; name: string; email: string; specialty: MedicalSpecialty },
    courseIds: string[],
    adminNote?: string,
  ) => Promise<void>;
  onBanUser: (target: { email: string; name: string; photo: string }, reason?: string) => Promise<void>;
  onUnbanUser: (email: string) => Promise<void>;
  onIssueCertificate: (payload: {
    studentUid: string;
    studentName: string;
    studentGender: StudentGender;
    courseId: string;
    courseTitle: string;
    courseType: CertificateCourseType;
    specialty: MedicalSpecialty;
    issueDate: string;
    grade: string;
    instructorName: string;
  }) => Promise<CertificateRecord>;
  onUpdateCertificateGender: (cert: CertificateRecord, gender: StudentGender) => Promise<void>;
  onToggleRevokeCertificate: (cert: CertificateRecord) => Promise<void>;
  onDeleteCertificate: (certCode: string) => Promise<void>;
  onSaveAttendanceBatch: (payload: AttendanceBatchPayload) => Promise<void>;
  onUpdateAttendanceStatus: (
    record: AttendanceRecord,
    status: AttendanceStatus,
    note?: string,
  ) => Promise<void>;
  onDeleteAttendanceRecord: (recordId: string) => Promise<void>;
  onRefreshBackupData: () => Promise<FullBackupSnapshot>;
  onUpdateReviewStatus: (review: StudentReview, status: RequestStatus) => Promise<void>;
  onDeleteReview: (reviewId: string) => Promise<void>;
  onToggleContactRead: (msg: ContactMessage) => Promise<void>;
  onDeleteContactMessage: (msgId: string) => Promise<void>;
  onSaveCourseResource: (payload: {
    id?: string;
    courseId: string;
    courseTitle: string;
    title: string;
    description: string;
    fileUrl: string;
    fileType: CourseResourceType;
  }) => Promise<void>;
  onDeleteCourseResource: (resourceId: string) => Promise<void>;
  onSaveCourseQuiz: (quiz: Omit<CourseQuiz, 'updatedByUid' | 'updatedAtLabel'>) => Promise<void>;
  onDeleteCourseQuiz: (courseId: string) => Promise<void>;
  onSaveAnnouncement: (settings: AnnouncementSettings) => Promise<void>;
  onNotify: (msg: string) => void;
}

const COURSE_SHORT_TITLE: Record<string, string> = {
  'online-nursing': 'التمريض السريري',
  'online-pharmacy': 'الأدوية والتحاليل',
  'online-emergency': 'الإسعافات والطوارئ',
  'online-anatomy': 'التشريح والأعضاء',
};

function sameIdSet(a: string[], b: string[]): boolean {
  if (a.length !== b.length) return false;
  const setA = new Set(a);
  return b.every((id) => setA.has(id));
}

function PaymentIcon({ method }: { method: PaymentMethodId }) {
  if (method === 'jawwalpay') return <JawwalPayIcon className="w-6 h-6" />;
  if (method === 'palpay') return <PalPayIcon className="w-6 h-6" />;
  return <BankOfPalestineIcon className="w-6 h-6" />;
}

function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function AdminDashboard({
  isOwner,
  requests,
  users,
  inPersonRegs,
  onlineCourses,
  inPersonCourses,
  certificates,
  attendanceRecords,
  reviews,
  contactMessages,
  courseResources,
  courseQuizzes,
  quizAttempts,
  announcement,
  moderatorsCount,
  bannedEmails,
  unreadChatsCount,
  backupSnapshot,
  exportedBy,
  initialTab = 'requests',
  tabRequestNonce = 0,
  onBack,
  onOpenModerators,
  onOpenAudit,
  onOpenChat,
  onOpenCoursesTab,
  onGoToVerify,
  onViewProfile,
  onUpdateRequestStatus,
  onDirectGrantCourses,
  onBanUser,
  onUnbanUser,
  onIssueCertificate,
  onUpdateCertificateGender,
  onToggleRevokeCertificate,
  onDeleteCertificate,
  onSaveAttendanceBatch,
  onUpdateAttendanceStatus,
  onDeleteAttendanceRecord,
  onRefreshBackupData,
  onUpdateReviewStatus,
  onDeleteReview,
  onToggleContactRead,
  onDeleteContactMessage,
  onSaveCourseResource,
  onDeleteCourseResource,
  onSaveCourseQuiz,
  onDeleteCourseQuiz,
  onSaveAnnouncement,
  onNotify,
}: AdminDashboardProps) {
  const [activeTab, setActiveTab] = useState<AdminTab>(initialTab);
  const [lastTabNonce, setLastTabNonce] = useState(tabRequestNonce);
  if (tabRequestNonce !== lastTabNonce) {
    setLastTabNonce(tabRequestNonce);
    setActiveTab(initialTab);
  }
  const [requestFilter, setRequestFilter] = useState<'all' | 'pending'>('all');
  const [previewImg, setPreviewImg] = useState<{ src: string; title: string } | null>(null);
  const [confirmBan, setConfirmBan] = useState<string | null>(null);
  const [draftApprovedMap, setDraftApprovedMap] = useState<Record<string, string[]>>({});
  const [rowErrorMap, setRowErrorMap] = useState<Record<string, string>>({});
  const [rowNoteMap, setRowNoteMap] = useState<Record<string, string>>({});

  // Direct unlock state
  const [showDirectGrant, setShowDirectGrant] = useState(false);
  const [selectedStudentUid, setSelectedStudentUid] = useState('');
  const [directCourseIds, setDirectCourseIds] = useState<string[]>([]);
  const [directNote, setDirectNote] = useState('');
  const [directBusy, setDirectBusy] = useState(false);
  const [directError, setDirectError] = useState('');

  // Certificates form state
  const [certStudentUid, setCertStudentUid] = useState('');
  const [certStudentName, setCertStudentName] = useState('');
  const [certStudentGender, setCertStudentGender] = useState<StudentGender>('male');
  const [certCourseType, setCertCourseType] = useState<CertificateCourseType>('online');
  const [certCourseId, setCertCourseId] = useState<string>(onlineCourses[0]?.id || '');
  const [certCourseTitle, setCertCourseTitle] = useState<string>(onlineCourses[0]?.title || '');
  const [certSpecialty, setCertSpecialty] = useState<MedicalSpecialty>(
    onlineCourses[0]?.category || MEDICAL_SPECIALTIES[0],
  );
  const [certIssueDate, setCertIssueDate] = useState(getTodayIso());
  const [certGrade, setCertGrade] = useState('اجتياز بنجاح');
  const [certInstructor, setCertInstructor] = useState(
    SPECIALTY_SYLLABUS[onlineCourses[0]?.category || MEDICAL_SPECIALTIES[0]].instructorName,
  );
  const [certBusy, setCertBusy] = useState(false);
  const [certError, setCertError] = useState('');
  const [certSearch, setCertSearch] = useState('');
  const [previewCert, setPreviewCert] = useState<CertificateRecord | null>(null);
  const [confirmDeleteCert, setConfirmDeleteCert] = useState<string | null>(null);

  // Reviews confirm delete
  const [confirmDeleteReview, setConfirmDeleteReview] = useState<string | null>(null);

  const bannedSet = useMemo(() => new Set(bannedEmails.map((e) => e.toLowerCase())), [bannedEmails]);
  const ownerSet = useMemo(
    () => new Set<string>(OWNER_ADMIN_EMAILS.map((e) => e.toLowerCase())),
    [],
  );

  const pendingRequestsCount = requests.filter((r) => r.status === 'pending').length;
  const pendingReviewsCount = reviews.filter((r) => r.status === 'pending').length;
  const unreadContactCount = contactMessages.filter((m) => !m.isRead).length;

  const photoByUid = useMemo(() => {
    const map = new Map<string, string>();
    users.forEach((u) => {
      if (u.photo) map.set(u.uid, u.photo);
    });
    return map;
  }, [users]);

  const photoByEmail = useMemo(() => {
    const map = new Map<string, string>();
    users.forEach((u) => {
      if (u.photo && u.email) map.set(u.email.toLowerCase(), u.photo);
    });
    return map;
  }, [users]);

  const visibleRequests =
    requestFilter === 'pending' ? requests.filter((r) => r.status === 'pending') : requests;

  const grantableUsers = users.filter((u) => u.email && !bannedSet.has(u.email.toLowerCase()));

  const filteredCertificates = useMemo(() => {
    const q = certSearch.trim().toLowerCase();
    if (!q) return certificates;
    return certificates.filter(
      (c) =>
        c.certCode.toLowerCase().includes(q) ||
        c.studentName.toLowerCase().includes(q) ||
        c.courseTitle.toLowerCase().includes(q),
    );
  }, [certificates, certSearch]);

  const getInitialDraft = (req: JoinRequest): string[] => {
    if (req.approvedCourseIds && req.approvedCourseIds.length > 0) {
      return [...req.approvedCourseIds];
    }
    if (req.status === 'pending' && req.requestedCourseIds && req.requestedCourseIds.length > 0) {
      return [...req.requestedCourseIds];
    }
    return [];
  };

  const getDraftCourses = (req: JoinRequest): string[] =>
    draftApprovedMap[req.id] ?? getInitialDraft(req);

  const toggleDraftCourse = (req: JoinRequest, courseId: string) => {
    setDraftApprovedMap((prev) => {
      const current = prev[req.id] ?? getInitialDraft(req);
      const next = current.includes(courseId)
        ? current.filter((id) => id !== courseId)
        : [...current, courseId];
      return { ...prev, [req.id]: next };
    });
    setRowErrorMap((prev) => ({ ...prev, [req.id]: '' }));
  };

  const handleDirectGrantSubmit = async () => {
    const student = grantableUsers.find((u) => u.uid === selectedStudentUid);
    if (!student || !student.email) {
      setDirectError('اختر طالباً من القائمة أولاً.');
      return;
    }
    if (directCourseIds.length === 0) {
      setDirectError('اختر دورة إلكترونية واحدة على الأقل لتفعيلها للطالب.');
      return;
    }
    setDirectBusy(true);
    setDirectError('');
    try {
      await onDirectGrantCourses(
        {
          uid: student.uid,
          name: student.name || student.email.split('@')[0],
          email: student.email,
          specialty: student.specialty,
        },
        directCourseIds,
        directNote,
      );
      setDirectCourseIds([]);
      setDirectNote('');
      setSelectedStudentUid('');
      setShowDirectGrant(false);
    } catch {
      setDirectError('تعذّر تفعيل الدورات للطالب، يرجى المحاولة مرة أخرى.');
    } finally {
      setDirectBusy(false);
    }
  };

  const handleSwitchCertCourseType = (nextType: CertificateCourseType) => {
    setCertCourseType(nextType);
    const list = nextType === 'online' ? onlineCourses : inPersonCourses;
    if (list.length > 0) {
      const first = list[0];
      setCertCourseId(first.id);
      setCertCourseTitle(first.title);
      setCertSpecialty(first.category);
      setCertInstructor(SPECIALTY_SYLLABUS[first.category].instructorName);
    } else {
      setCertCourseId('');
      setCertCourseTitle('');
    }
  };

  const handleSelectCertCourse = (courseId: string) => {
    setCertCourseId(courseId);
    const list = certCourseType === 'online' ? onlineCourses : inPersonCourses;
    const found = list.find((c) => c.id === courseId);
    if (found) {
      setCertCourseTitle(found.title);
      setCertSpecialty(found.category);
      setCertInstructor(SPECIALTY_SYLLABUS[found.category].instructorName);
    }
  };

  const handlePrefillCertificate = (prefill: CertificatePrefill) => {
    setCertStudentUid(prefill.studentUid);
    setCertStudentName(prefill.studentName);
    setCertCourseType(prefill.courseType);
    setCertCourseId(prefill.courseId);
    setCertCourseTitle(prefill.courseTitle);
    setCertSpecialty(prefill.specialty);
    setCertInstructor(prefill.instructorName);
    setCertIssueDate(getTodayIso());
    setCertError('');
    setActiveTab('certificates');
    onNotify(`تم تجهيز نموذج الشهادة لـ «${prefill.studentName}» — راجع الصيغة واضغط إصدار.`);
  };

  const handleIssueCertSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const sName = certStudentName.trim();
    const cTitle = certCourseTitle.trim();
    if (sName.length < 2) {
      setCertError('يرجى إدخال اسم الطالب كما سيظهر في الشهادة.');
      return;
    }
    if (cTitle.length < 3) {
      setCertError('يرجى اختيار الدورة أو إدخال اسمها.');
      return;
    }
    if (!certIssueDate || certIssueDate.length < 8) {
      setCertError('يرجى تحديد تاريخ الإصدار.');
      return;
    }
    setCertBusy(true);
    setCertError('');
    try {
      const issued = await onIssueCertificate({
        studentUid: certStudentUid,
        studentName: sName,
        studentGender: certStudentGender,
        courseId: certCourseId,
        courseTitle: cTitle,
        courseType: certCourseType,
        specialty: certSpecialty,
        issueDate: certIssueDate,
        grade: certGrade.trim() || 'اجتياز بنجاح',
        instructorName: certInstructor.trim() || 'إدارة المدرسة الطبية',
      });
      setPreviewCert(issued);
      setCertStudentName('');
      setCertStudentUid('');
    } catch {
      setCertError('تعذّر إصدار الشهادة، تحقق من البيانات وصلاحيات الإدارة.');
    } finally {
      setCertBusy(false);
    }
  };

  const courseOptions = certCourseType === 'online' ? onlineCourses : inPersonCourses;

  return (
    <section className="max-w-[1248px] mx-auto px-6 py-8 sm:py-10 flex flex-col gap-6">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[var(--surface)] border border-[var(--border)] text-[var(--ink)] text-[0.84rem] font-bold hover:border-[var(--teal)] transition"
          >
            <ArrowRight className="w-4 h-4" />
            <span>الرئيسية</span>
          </button>
          <div>
            <h1 className="text-[clamp(1.4rem,2.8vw,1.95rem)] font-extrabold text-[var(--ink)] leading-tight">
              لوحة الإدارة الموحّدة
            </h1>
            <p className="text-[0.84rem] text-[var(--muted)]">
              التحكم الكامل في طلبات التفعيل، الشهادات الموثّقة، تقييمات الطلاب، وفريق الإشراف.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onOpenChat}
            className="relative inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[var(--surface)] border border-[var(--border-strong)] hover:border-[var(--teal)] text-[var(--ink)] text-[0.82rem] font-extrabold transition"
          >
            <MessageCircle className="w-4 h-4 text-[var(--teal)]" />
            <span>الدردشة المباشرة</span>
            {unreadChatsCount > 0 && (
              <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-rose-600 text-white text-[0.68rem] font-extrabold inline-flex items-center justify-center tabular-nums">
                {unreadChatsCount}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={onOpenModerators}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[var(--ok-bg)] border border-[var(--ok-border)] text-[var(--ok)] text-[0.82rem] font-extrabold hover:border-[var(--teal)] transition"
          >
            <ShieldCheck className="w-4 h-4" />
            <span>{isOwner ? 'الفريق والحظر' : 'المشرفين والحظر'}</span>
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <button
          type="button"
          onClick={() => setActiveTab('requests')}
          className="text-right rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 flex items-center gap-3 hover:border-[var(--teal)] transition"
        >
          <span className="w-11 h-11 rounded-xl bg-amber-500/15 border border-amber-400/35 text-amber-500 inline-flex items-center justify-center shrink-0">
            <ClipboardList className="w-5 h-5" />
          </span>
          <div>
            <span className="block text-[0.74rem] text-[var(--muted)] font-semibold">طلبات معلّقة</span>
            <strong className="text-[1.28rem] font-extrabold tabular-nums">
              {pendingRequestsCount}
            </strong>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('certificates')}
          className="text-right rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 flex items-center gap-3 hover:border-[var(--teal)] transition"
        >
          <span className="w-11 h-11 rounded-xl bg-[var(--ok-bg)] border border-[var(--ok-border)] text-[var(--ok)] inline-flex items-center justify-center shrink-0">
            <Award className="w-5 h-5" />
          </span>
          <div>
            <span className="block text-[0.74rem] text-[var(--muted)] font-semibold">شهادات صادرة</span>
            <strong className="text-[1.28rem] font-extrabold tabular-nums">
              {certificates.length}
            </strong>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('reviews')}
          className="text-right rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 flex items-center gap-3 hover:border-[var(--teal)] transition"
        >
          <span className="w-11 h-11 rounded-xl bg-[var(--surface-soft)] border border-[var(--border)] text-[var(--teal)] inline-flex items-center justify-center shrink-0">
            <MessageSquareQuote className="w-5 h-5" />
          </span>
          <div>
            <span className="block text-[0.74rem] text-[var(--muted)] font-semibold">
              تقييمات للمراجعة
            </span>
            <strong className="text-[1.28rem] font-extrabold tabular-nums">
              {pendingReviewsCount}
            </strong>
          </div>
        </button>

        <button
          type="button"
          onClick={onOpenChat}
          className="text-right rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 flex items-center gap-3 hover:border-[var(--teal)] transition"
        >
          <span className="w-11 h-11 rounded-xl bg-rose-500/10 border border-rose-400/30 text-rose-500 inline-flex items-center justify-center shrink-0">
            <MessageCircle className="w-5 h-5" />
          </span>
          <div>
            <span className="block text-[0.74rem] text-[var(--muted)] font-semibold">
              محادثات تحتاج رد
            </span>
            <strong className="text-[1.28rem] font-extrabold tabular-nums">
              {unreadChatsCount}
            </strong>
          </div>
        </button>
      </div>

      {/* Quick Analytics Overview */}
      <AdminStatsSummary
        requests={requests}
        onlineCourses={onlineCourses}
        attendanceRecords={attendanceRecords}
        certificates={certificates}
        reviews={reviews}
        contactMessages={contactMessages}
      />

      {/* Tabs Navigation */}
      <div
        role="tablist"
        aria-label="أقسام لوحة الإدارة"
        className="flex flex-wrap gap-1.5 p-1.5 rounded-2xl bg-[var(--surface-soft)] border border-[var(--border)]"
      >
        {(
          [
            {
              id: 'requests',
              label: 'الطلبات والتفعيل',
              icon: ClipboardList,
              badge: pendingRequestsCount,
            },
            {
              id: 'attendance',
              label: 'الحضور والغياب',
              icon: ClipboardCheck,
              badge: 0,
            },
            {
              id: 'certificates',
              label: 'الشهادات الموثّقة',
              icon: Award,
              badge: 0,
            },
            {
              id: 'messages',
              label: 'رسائل التواصل',
              icon: Mail,
              badge: unreadContactCount,
            },
            {
              id: 'reviews',
              label: 'تقييمات الطلاب',
              icon: MessageSquareQuote,
              badge: pendingReviewsCount,
            },
            {
              id: 'content',
              label: 'الدوسيات والاختبارات',
              icon: Layers,
              badge: 0,
            },
            {
              id: 'tools',
              label: 'أدوات والنسخ الاحتياطي',
              icon: ShieldCheck,
              badge: 0,
            },
          ] as const
        ).map(({ id, label, icon: Icon, badge }) => {
          const active = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(id)}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-[0.84rem] font-extrabold transition whitespace-nowrap ${
                active
                  ? 'bg-[var(--teal)] text-white shadow-sm'
                  : 'text-[var(--muted)] hover:text-[var(--ink)]'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{label}</span>
              {badge > 0 && (
                <span
                  className={`min-w-[20px] h-5 px-1.5 rounded-full text-[0.7rem] font-extrabold inline-flex items-center justify-center tabular-nums ${
                    active ? 'bg-white text-[var(--teal)]' : 'bg-rose-600 text-white'
                  }`}
                >
                  {badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* TAB 1: Requests & Per-Course Activation */}
      {activeTab === 'requests' && (
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex gap-1 p-1 rounded-xl bg-[var(--surface)] border border-[var(--border)]">
              <button
                type="button"
                onClick={() => setRequestFilter('all')}
                className={`px-3.5 py-1.5 rounded-lg text-[0.82rem] font-bold transition ${
                  requestFilter === 'all'
                    ? 'bg-[var(--teal)] text-white'
                    : 'text-[var(--muted)] hover:text-[var(--ink)]'
                }`}
              >
                الكل ({requests.length})
              </button>
              <button
                type="button"
                onClick={() => setRequestFilter('pending')}
                className={`px-3.5 py-1.5 rounded-lg text-[0.82rem] font-bold transition ${
                  requestFilter === 'pending'
                    ? 'bg-[var(--teal)] text-white'
                    : 'text-[var(--muted)] hover:text-[var(--ink)]'
                }`}
              >
                بانتظار المراجعة ({pendingRequestsCount})
              </button>
            </div>

            {grantableUsers.length > 0 && (
              <button
                type="button"
                onClick={() => setShowDirectGrant((v) => !v)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[var(--teal)] hover:bg-[var(--teal-hover)] text-white text-[0.82rem] font-extrabold transition"
              >
                <Plus className="w-4 h-4" />
                <span>تفعيل مباشر لطالب</span>
              </button>
            )}
          </div>

          {showDirectGrant && (
            <div className="p-4 rounded-2xl border border-[var(--teal)]/45 bg-[var(--ok-bg)]/50 flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-2 text-[0.9rem] font-extrabold text-[var(--ink)]">
                  <BookOpenCheck className="w-4 h-4 text-[var(--teal)]" />
                  <span>تفعيل دورة لطالب مباشرة (بعد التواصل والدفع)</span>
                </span>
                <button
                  type="button"
                  onClick={() => setShowDirectGrant(false)}
                  className="text-[0.78rem] font-bold text-[var(--muted)] hover:text-[var(--ink)]"
                >
                  إلغاء
                </button>
              </div>
              <select
                value={selectedStudentUid}
                onChange={(e) => {
                  setSelectedStudentUid(e.target.value);
                  setDirectError('');
                  const existing = requests.find((r) => r.uid === e.target.value);
                  setDirectCourseIds(
                    existing?.approvedCourseIds?.length ? [...existing.approvedCourseIds] : [],
                  );
                }}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] text-[0.86rem] font-semibold"
              >
                <option value="">اختر حساب الطالب المسجّل...</option>
                {grantableUsers.map((u) => (
                  <option key={u.uid} value={u.uid}>
                    {u.name} — {u.email}
                  </option>
                ))}
              </select>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {onlineCourses.map((course) => {
                  const checked = directCourseIds.includes(course.id);
                  return (
                    <button
                      key={course.id}
                      type="button"
                      onClick={() =>
                        setDirectCourseIds((prev) =>
                          prev.includes(course.id)
                            ? prev.filter((id) => id !== course.id)
                            : [...prev, course.id],
                        )
                      }
                      aria-pressed={checked}
                      className={`flex items-center justify-between gap-1.5 px-2.5 py-2 rounded-xl border text-[0.76rem] font-bold transition text-right ${
                        checked
                          ? 'border-[var(--teal)] bg-[var(--teal)] text-white'
                          : 'border-[var(--border-strong)] bg-[var(--surface)] text-[var(--ink)] hover:border-[var(--teal)]'
                      }`}
                    >
                      <span className="truncate">{COURSE_SHORT_TITLE[course.id] || course.title}</span>
                      {checked && <Check className="w-3.5 h-3.5 shrink-0" />}
                    </button>
                  );
                })}
              </div>
              <div className="flex flex-col gap-1">
                <label className="text-[0.76rem] font-bold text-[var(--ink)]">
                  ملاحظة الإدارة (طريقة الدفع / سبب الفتح — اختياري)
                </label>
                <input
                  type="text"
                  maxLength={300}
                  value={directNote}
                  onChange={(e) => setDirectNote(e.target.value)}
                  placeholder="مثال: تواصل عبر الواتساب وتم الدفع عبر جوال بي"
                  className="w-full px-3.5 py-2 rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] text-[0.84rem]"
                />
              </div>
              {directError && (
                <p className="text-[0.8rem] font-bold text-[var(--danger)]">{directError}</p>
              )}
              <div className="flex justify-end">
                <button
                  type="button"
                  disabled={directBusy}
                  onClick={() => void handleDirectGrantSubmit()}
                  className="px-4 py-2 rounded-xl bg-[#16a34a] hover:bg-[#15803d] text-white text-[0.82rem] font-extrabold transition disabled:opacity-60"
                >
                  {directBusy ? 'جاري التفعيل...' : 'حفظ وتفعيل الدورات للطالب'}
                </button>
              </div>
            </div>
          )}

          {visibleRequests.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--surface)] p-10 text-center text-[var(--muted)] font-bold">
              لا توجد طلبات ضمن هذا الفلتر حالياً.
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              {visibleRequests.map((req) => {
                const reqEmailLower = req.email.trim().toLowerCase();
                const isBanned = bannedSet.has(reqEmailLower);
                const isReqOwner = ownerSet.has(reqEmailLower);
                const studentPhoto = photoByUid.get(req.uid) || photoByEmail.get(reqEmailLower) || '';
                const studentInitials = (req.name || req.email || 'ط').trim().slice(0, 2).toUpperCase();
                const savedApproved = req.approvedCourseIds || [];
                const requestedIds = req.requestedCourseIds || [];
                const draftCourses = getDraftCourses(req);
                const hasDraftChanges = !sameIdSet(draftCourses, savedApproved);
                const rowError = rowErrorMap[req.id] || '';
                const openStudent = () =>
                  onViewProfile({
                    uid: req.uid,
                    name: req.name,
                    email: req.email,
                    specialty: req.specialty,
                    status: req.status,
                  });

                return (
                  <div
                    key={req.id}
                    className={`flex flex-col gap-3 p-4 sm:p-5 rounded-2xl border ${
                      isBanned
                        ? 'border-[var(--danger-border)] bg-[var(--danger-bg)]/40'
                        : 'border-[var(--border)] bg-[var(--surface)]'
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="flex items-start gap-3 min-w-0">
                        <button
                          type="button"
                          onClick={openStudent}
                          className="w-11 h-11 rounded-full border border-[var(--border-strong)] bg-[var(--ok-bg)] text-[var(--ok)] inline-flex items-center justify-center shrink-0 overflow-hidden font-extrabold text-[0.82rem]"
                        >
                          {studentPhoto ? (
                            <img
                              src={studentPhoto}
                              alt={req.name}
                              className="w-full h-full object-cover"
                              referrerPolicy="no-referrer"
                            />
                          ) : (
                            studentInitials
                          )}
                        </button>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <button
                              type="button"
                              onClick={openStudent}
                              className="text-[0.98rem] font-extrabold text-[var(--ink)] hover:text-[var(--teal)] transition"
                            >
                              {req.name}
                            </button>
                            <span
                              className={`text-[0.76rem] font-extrabold ${
                                req.status === 'approved'
                                  ? 'text-[var(--ok)]'
                                  : req.status === 'rejected'
                                    ? 'text-[var(--danger)]'
                                    : 'text-[var(--warn)]'
                              }`}
                            >
                              · {STATUS_LABELS[req.status]}
                            </span>
                            {isBanned && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-rose-600 text-white text-[0.68rem] font-extrabold">
                                <Ban className="w-3 h-3" />
                                <span>محظور</span>
                              </span>
                            )}
                          </div>
                          <span dir="ltr" className="block text-[0.74rem] text-[var(--muted)] text-right">
                            {req.email}
                          </span>
                          <div className="text-[0.76rem] text-[var(--muted)] mt-0.5">
                            {req.specialty}
                            {req.createdAtLabel ? ` · ${req.createdAtLabel}` : ''}
                          </div>
                          {req.note && (
                            <div className="text-[0.8rem] text-[var(--muted)] mt-0.5">
                              ملاحظة: {req.note}
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          onClick={openStudent}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[var(--bg)] border border-[var(--border-strong)] text-[0.78rem] font-bold hover:border-[var(--teal)]"
                        >
                          <UserIcon className="w-3.5 h-3.5 text-[var(--teal)]" />
                          <span>عرض الملف</span>
                        </button>
                        {req.status !== 'approved' && !isBanned && (
                          <button
                            type="button"
                            onClick={() => {
                              if (draftCourses.length === 0) {
                                setRowErrorMap((prev) => ({
                                  ...prev,
                                  [req.id]: 'حدّد دورة واحدة على الأقل قبل الموافقة.',
                                }));
                                return;
                              }
                              void onUpdateRequestStatus(
                                req,
                                'approved',
                                draftCourses,
                                rowNoteMap[req.id] || '',
                              );
                            }}
                            className="px-3.5 py-1.5 rounded-lg bg-[#16a34a] hover:bg-[#15803d] text-white text-[0.78rem] font-extrabold"
                          >
                            موافقة وتفعيل ({draftCourses.length})
                          </button>
                        )}
                        {req.status === 'approved' && (hasDraftChanges || Boolean((rowNoteMap[req.id] || '').trim())) && !isBanned && (
                          <button
                            type="button"
                            onClick={() => {
                              void onUpdateRequestStatus(
                                req,
                                'approved',
                                draftCourses,
                                rowNoteMap[req.id] || '',
                              );
                              setRowNoteMap((prev) => ({ ...prev, [req.id]: '' }));
                            }}
                            className="px-3.5 py-1.5 rounded-lg bg-[var(--teal)] hover:bg-[var(--teal-hover)] text-white text-[0.78rem] font-extrabold"
                          >
                            حفظ التغييرات ({draftCourses.length})
                          </button>
                        )}
                        {req.status !== 'rejected' && (
                          <button
                            type="button"
                            onClick={() =>
                              void onUpdateRequestStatus(
                                req,
                                'rejected',
                                savedApproved,
                                rowNoteMap[req.id] || '',
                              )
                            }
                            className="px-3 py-1.5 rounded-lg bg-[var(--danger-bg)] text-[var(--danger)] border border-[var(--danger-border)] text-[0.78rem] font-bold"
                          >
                            رفض
                          </button>
                        )}
                        {req.status !== 'pending' && (
                          <button
                            type="button"
                            onClick={() =>
                              void onUpdateRequestStatus(
                                req,
                                'pending',
                                savedApproved,
                                rowNoteMap[req.id] || '',
                              )
                            }
                            className="px-3 py-1.5 rounded-lg bg-[var(--bg)] text-[var(--muted)] border border-[var(--border)] text-[0.78rem] font-bold hover:text-[var(--ink)]"
                          >
                            إعادة للمراجعة
                          </button>
                        )}
                        {!isReqOwner &&
                          (isBanned ? (
                            <button
                              type="button"
                              onClick={() => void onUnbanUser(reqEmailLower)}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#16a34a] text-white text-[0.78rem] font-bold"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>فك الحظر</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                if (confirmBan !== reqEmailLower) {
                                  setConfirmBan(reqEmailLower);
                                  return;
                                }
                                setConfirmBan(null);
                                void onBanUser({
                                  email: reqEmailLower,
                                  name: req.name,
                                  photo: studentPhoto,
                                });
                              }}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[var(--danger-bg)] text-[var(--danger)] border border-[var(--danger-border)] text-[0.78rem] font-bold"
                            >
                              <Ban className="w-3.5 h-3.5" />
                              <span>{confirmBan === reqEmailLower ? 'تأكيد الحظر' : 'حظر'}</span>
                            </button>
                          ))}
                      </div>
                    </div>

                    <div className="p-3 rounded-xl border border-[var(--border)] bg-[var(--bg)] flex flex-col gap-2">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[0.76rem]">
                        <span className="font-extrabold inline-flex items-center gap-1.5">
                          <BookOpenCheck className="w-3.5 h-3.5 text-[var(--teal)]" />
                          <span>الدورات المفعّلة لهذا الطالب</span>
                        </span>
                        {requestedIds.length > 0 && (
                          <span className="font-bold text-amber-600 dark:text-amber-300">
                            طلب:{' '}
                            {requestedIds
                              .map(
                                (id) =>
                                  COURSE_SHORT_TITLE[id] ||
                                  onlineCourses.find((c) => c.id === id)?.title ||
                                  id,
                              )
                              .join(' · ')}
                          </span>
                        )}
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                        {onlineCourses.map((course) => {
                          const isChecked = draftCourses.includes(course.id);
                          const isRequested = requestedIds.includes(course.id);
                          return (
                            <button
                              key={course.id}
                              type="button"
                              onClick={() => toggleDraftCourse(req, course.id)}
                              aria-pressed={isChecked}
                              className={`flex items-center justify-between gap-1.5 px-2.5 py-2 rounded-lg border text-[0.74rem] font-bold transition text-right ${
                                isChecked
                                  ? 'border-[var(--teal)] bg-[var(--ok-bg)] text-[var(--ok)]'
                                  : isRequested
                                    ? 'border-amber-400/70 bg-amber-50/70 dark:bg-amber-950/30 text-amber-700 dark:text-amber-200'
                                    : 'border-[var(--border)] bg-[var(--surface)] text-[var(--muted)] hover:border-[var(--border-strong)]'
                              }`}
                            >
                              <span className="truncate">
                                {COURSE_SHORT_TITLE[course.id] || course.title}
                              </span>
                              {isChecked && <Check className="w-3.5 h-3.5 shrink-0" />}
                            </button>
                          );
                        })}
                      </div>
                      <input
                        type="text"
                        maxLength={300}
                        value={rowNoteMap[req.id] || ''}
                        onChange={(e) =>
                          setRowNoteMap((prev) => ({ ...prev, [req.id]: e.target.value }))
                        }
                        placeholder="ملاحظة الإدارة عند الفتح أو التعديل (اختياري — مثلاً: تم تأكيد الدفع عبر الواتساب)..."
                        className="w-full px-3 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] text-[0.78rem] focus:border-[var(--teal)] focus:outline-none"
                      />
                      {rowError && (
                        <p className="text-[0.76rem] font-bold text-[var(--danger)]">{rowError}</p>
                      )}
                    </div>

                    {(req.reviewedByName || req.reviewedAtLabel || req.adminNote) && (
                      <div className="p-3 rounded-xl border border-[var(--ok-border)] bg-[var(--ok-bg)]/45 flex flex-col gap-1 text-[0.78rem]">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 font-extrabold text-[var(--ok)]">
                            <ShieldCheck className="w-4 h-4 shrink-0" />
                            <span>سجل الفتح والمراجعة الإدارية</span>
                          </span>
                          <span className="text-[0.74rem] font-bold text-[var(--muted)] tabular-nums">
                            {req.reviewedAtLabel || '—'}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[var(--ink)] font-semibold">
                          <span>
                            الأدمن / المشرف:{' '}
                            <strong className="font-extrabold">
                              {req.reviewedByName || 'إدارة المدرسة الطبية'}
                            </strong>
                            {req.reviewedByEmail ? (
                              <span dir="ltr" className="text-[var(--muted)] font-semibold mr-1">
                                ({req.reviewedByEmail})
                              </span>
                            ) : null}
                          </span>
                          <span>
                            · الطريقة:{' '}
                            <strong className="font-extrabold">
                              {req.activationSource === 'direct_grant'
                                ? 'فتح مباشر من الإدارة'
                                : 'موافقة على طلب دفع'}
                            </strong>
                          </span>
                        </div>
                        {savedApproved.length > 0 && (
                          <div className="text-[var(--ink)] font-semibold">
                            الدورات المفتوحة:{' '}
                            <strong className="font-extrabold text-[var(--teal)]">
                              {savedApproved
                                .map((id) => onlineCourses.find((c) => c.id === id)?.title || id)
                                .join('، ')}
                            </strong>
                          </div>
                        )}
                        {req.adminNote && (
                          <div className="text-[var(--muted)] font-semibold">
                            ملاحظة الإدارة: <strong className="text-[var(--ink)]">{req.adminNote}</strong>
                          </div>
                        )}
                      </div>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-xl border border-[var(--border)] bg-[var(--bg)]">
                      <div className="flex flex-wrap items-center gap-2.5">
                        {req.paymentMethod ? (
                          <div className="inline-flex items-center gap-2">
                            <PaymentIcon method={req.paymentMethod} />
                            <span className="text-[0.82rem] font-extrabold">
                              {PAYMENT_METHOD_LABELS[req.paymentMethod]}
                            </span>
                          </div>
                        ) : (
                          <span className="text-[0.8rem] text-[var(--muted)] font-semibold">
                            بدون طريقة دفع محدّدة
                          </span>
                        )}
                        {req.receiptRef && (
                          <span
                            dir="ltr"
                            className="px-2.5 py-1 rounded-lg bg-[var(--surface)] border border-[var(--border)] text-[0.78rem] font-bold"
                          >
                            {req.receiptRef}
                          </span>
                        )}
                      </div>
                      {req.receiptImage && (
                        <button
                          type="button"
                          onClick={() =>
                            setPreviewImg({
                              src: req.receiptImage || '',
                              title: `إشعار دفع: ${req.name}`,
                            })
                          }
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--ok-bg)] border border-[var(--ok-border)] text-[var(--ok)] text-[0.78rem] font-extrabold"
                        >
                          <Eye className="w-4 h-4" />
                          <span>عرض الإشعار</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: Verifiable Certificates Issuer (Online & In-Person) */}
      {activeTab === 'certificates' && (
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
          {/* Issue Form */}
          <form
            onSubmit={handleIssueCertSubmit}
            className="lg:col-span-2 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 flex flex-col gap-3.5 h-fit"
          >
            <div className="flex items-center gap-2">
              <Award className="w-5 h-5 text-[var(--teal)]" />
              <h2 className="text-[1.12rem] font-extrabold">إصدار شهادة رقمية جديدة</h2>
            </div>
            <p className="text-[0.8rem] text-[var(--muted)] leading-relaxed">
              تُصدر الشهادة برقم تسلسلي فريد ورمز QR للتحقق الفوري — متاحة لطلاب الدورات الإلكترونية والوجاهية.
            </p>

            {certError && (
              <div className="p-3 rounded-xl bg-[var(--danger-bg)] border border-[var(--danger-border)] text-[var(--danger)] text-[0.8rem] font-bold">
                {certError}
              </div>
            )}

            <div className="flex flex-col gap-1">
              <label className="text-[0.8rem] font-bold">ربط بحساب طالب مسجّل (اختياري)</label>
              <select
                value={certStudentUid}
                onChange={(e) => {
                  const uid = e.target.value;
                  setCertStudentUid(uid);
                  const found = users.find((u) => u.uid === uid);
                  if (found) {
                    setCertStudentName(found.name || found.email || '');
                  }
                }}
                className="w-full px-3 py-2 rounded-xl border border-[var(--border-strong)] bg-[var(--bg)] dark:bg-[#071324] text-[0.84rem]"
              >
                <option value="">طالب وجاهي / غير مرتبط بحساب</option>
                {users.map((u) => (
                  <option key={u.uid} value={u.uid}>
                    {u.name} {u.email ? `(${u.email})` : ''}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-col gap-1">
              <label className="text-[0.8rem] font-bold">اسم الطالب / الطالبة على الشهادة</label>
              <input
                type="text"
                required
                minLength={2}
                maxLength={80}
                value={certStudentName}
                onChange={(e) => setCertStudentName(e.target.value)}
                placeholder="الاسم الثلاثي أو الرباعي"
                className="w-full px-3 py-2 rounded-xl border border-[var(--border-strong)] bg-[var(--bg)] dark:bg-[#071324] text-[0.86rem]"
              />
            </div>

            <div className="flex flex-col gap-1">
              <label className="text-[0.8rem] font-bold">الصيغة على الشهادة</label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setCertStudentGender('male')}
                  className={`py-2 rounded-xl border text-[0.82rem] font-extrabold transition ${
                    certStudentGender === 'male'
                      ? 'bg-[#0a2a4a] dark:bg-[var(--teal)] border-transparent text-white'
                      : 'bg-[var(--bg)] border-[var(--border-strong)] text-[var(--muted)] hover:border-[var(--teal)]'
                  }`}
                >
                  طالب (أتمّ بنجاح)
                </button>
                <button
                  type="button"
                  onClick={() => setCertStudentGender('female')}
                  className={`py-2 rounded-xl border text-[0.82rem] font-extrabold transition ${
                    certStudentGender === 'female'
                      ? 'bg-[#0a2a4a] dark:bg-[var(--teal)] border-transparent text-white'
                      : 'bg-[var(--bg)] border-[var(--border-strong)] text-[var(--muted)] hover:border-[var(--teal)]'
                  }`}
                >
                  طالبة (أتمّت بنجاح)
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => handleSwitchCertCourseType('online')}
                className={`py-2 rounded-xl border text-[0.82rem] font-extrabold transition ${
                  certCourseType === 'online'
                    ? 'bg-[var(--teal)] border-[var(--teal)] text-white'
                    : 'bg-[var(--bg)] border-[var(--border-strong)] text-[var(--muted)]'
                }`}
              >
                دورة أونلاين
              </button>
              <button
                type="button"
                onClick={() => handleSwitchCertCourseType('inperson')}
                className={`py-2 rounded-xl border text-[0.82rem] font-extrabold transition ${
                  certCourseType === 'inperson'
                    ? 'bg-[var(--teal)] border-[var(--teal)] text-white'
                    : 'bg-[var(--bg)] border-[var(--border-strong)] text-[var(--muted)]'
                }`}
              >
                دورة وجاهية
              </button>
            </div>

            {courseOptions.length > 0 && (
              <div className="flex flex-col gap-1">
                <label className="text-[0.8rem] font-bold">اختر الدورة</label>
                <select
                  value={certCourseId}
                  onChange={(e) => handleSelectCertCourse(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[var(--border-strong)] bg-[var(--bg)] dark:bg-[#071324] text-[0.84rem]"
                >
                  {courseOptions.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.title}
                    </option>
                  ))}
                  <option value="">دورة مخصصة (كتابة الاسم يدوياً)</option>
                </select>
              </div>
            )}

            <div className="flex flex-col gap-1">
              <label className="text-[0.8rem] font-bold">اسم الدورة الظاهر بالشهادة</label>
              <input
                type="text"
                required
                minLength={3}
                maxLength={140}
                value={certCourseTitle}
                onChange={(e) => setCertCourseTitle(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-[var(--border-strong)] bg-[var(--bg)] dark:bg-[#071324] text-[0.86rem]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div className="flex flex-col gap-1">
                <label className="text-[0.8rem] font-bold">التخصص</label>
                <select
                  value={certSpecialty}
                  onChange={(e) => setCertSpecialty(e.target.value as MedicalSpecialty)}
                  className="w-full px-3 py-2 rounded-xl border border-[var(--border-strong)] bg-[var(--bg)] dark:bg-[#071324] text-[0.82rem]"
                >
                  {MEDICAL_SPECIALTIES.map((sp) => (
                    <option key={sp} value={sp}>
                      {CATEGORY_SHORT_LABELS[sp]}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex flex-col gap-1">
                <label className="text-[0.8rem] font-bold">تاريخ الإصدار</label>
                <input
                  type="date"
                  dir="ltr"
                  required
                  value={certIssueDate}
                  onChange={(e) => setCertIssueDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[var(--border-strong)] bg-[var(--bg)] dark:bg-[#071324] text-[0.84rem]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div className="flex flex-col gap-1">
                <label className="text-[0.8rem] font-bold">التقدير</label>
                <input
                  type="text"
                  maxLength={40}
                  value={certGrade}
                  onChange={(e) => setCertGrade(e.target.value)}
                  placeholder="ممتاز / اجتياز بنجاح"
                  className="w-full px-3 py-2 rounded-xl border border-[var(--border-strong)] bg-[var(--bg)] dark:bg-[#071324] text-[0.84rem]"
                />
              </div>
              <div className="flex flex-col gap-1">
                <label className="text-[0.8rem] font-bold">اسم المحاضر / المشرف</label>
                <input
                  type="text"
                  maxLength={80}
                  value={certInstructor}
                  onChange={(e) => setCertInstructor(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[var(--border-strong)] bg-[var(--bg)] dark:bg-[#071324] text-[0.84rem]"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={certBusy}
              className="mt-1 w-full py-2.5 rounded-xl bg-[var(--teal)] hover:bg-[var(--teal-hover)] text-white font-extrabold text-[0.9rem] transition disabled:opacity-60"
            >
              {certBusy ? 'جاري الإصدار...' : 'إصدار الشهادة وتوليد رمز QR'}
            </button>
          </form>

          {/* Issued Certificates List */}
          <div className="lg:col-span-3 flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-[1.12rem] font-extrabold">
                الشهادات الصادرة ({certificates.length})
              </h2>
              <div className="relative flex-1 max-w-[280px]">
                <Search className="w-4 h-4 text-[var(--muted)] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={certSearch}
                  onChange={(e) => setCertSearch(e.target.value)}
                  placeholder="بحث بالاسم أو الرمز..."
                  className="w-full pr-9 pl-3 py-2 rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] text-[0.82rem]"
                />
              </div>
            </div>

            {filteredCertificates.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--surface)] p-8 text-center text-[var(--muted)] font-bold text-[0.88rem]">
                لا توجد شهادات مطابقة حالياً.
              </div>
            ) : (
              <div className="flex flex-col gap-2.5">
                {filteredCertificates.map((cert) => (
                  <div
                    key={cert.certCode}
                    className={`rounded-2xl border p-4 flex flex-col gap-2.5 ${
                      cert.revoked
                        ? 'border-[var(--danger-border)] bg-[var(--danger-bg)]/30'
                        : 'border-[var(--border)] bg-[var(--surface)]'
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <strong className="text-[0.98rem] font-extrabold text-[var(--ink)]">
                            {cert.studentName}
                          </strong>
                          <span
                            className={`px-2 py-0.5 rounded-md text-[0.7rem] font-extrabold ${
                              cert.revoked
                                ? 'bg-[var(--danger-bg)] text-[var(--danger)]'
                                : 'bg-[var(--ok-bg)] text-[var(--ok)]'
                            }`}
                          >
                            {cert.revoked ? 'ملغاة' : 'سارية وموثّقة'}
                          </span>
                          <span className="text-[0.72rem] font-bold text-[var(--teal)]">
                            {cert.courseType === 'online' ? 'أونلاين' : 'وجاهي'}
                          </span>
                        </div>
                        <p className="text-[0.82rem] text-[var(--muted)] font-semibold mt-0.5">
                          {cert.courseTitle} · {cert.issueDate}
                        </p>
                        <span
                          dir="ltr"
                          className="inline-block mt-1 text-[0.76rem] font-extrabold text-[var(--teal)] tracking-wide"
                        >
                          {cert.certCode}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setPreviewCert(cert)}
                          className="px-3 py-1.5 rounded-lg bg-[var(--teal)] text-white text-[0.76rem] font-bold"
                        >
                          عرض / طباعة
                        </button>
                        <button
                          type="button"
                          onClick={() => onGoToVerify(cert.certCode)}
                          className="px-3 py-1.5 rounded-lg bg-[var(--bg)] border border-[var(--border-strong)] text-[0.76rem] font-bold hover:border-[var(--teal)]"
                        >
                          التحقق
                        </button>
                        <button
                          type="button"
                          onClick={() => void onToggleRevokeCertificate(cert)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-500/15 text-amber-700 dark:text-amber-300 text-[0.76rem] font-bold"
                        >
                          <ShieldAlert className="w-3.5 h-3.5" />
                          <span>{cert.revoked ? 'إعادة تفعيل' : 'إلغاء'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (confirmDeleteCert !== cert.certCode) {
                              setConfirmDeleteCert(cert.certCode);
                              return;
                            }
                            setConfirmDeleteCert(null);
                            void onDeleteCertificate(cert.certCode);
                          }}
                          className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[0.76rem] font-bold border ${
                            confirmDeleteCert === cert.certCode
                              ? 'bg-rose-600 text-white border-rose-600'
                              : 'bg-[var(--danger-bg)] text-[var(--danger)] border-[var(--danger-border)]'
                          }`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>{confirmDeleteCert === cert.certCode ? 'تأكيد' : 'حذف'}</span>
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: Student Reviews Moderation */}
      {activeTab === 'reviews' && (
        <div className="flex flex-col gap-3">
          {reviews.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--surface)] p-10 text-center text-[var(--muted)] font-bold">
              لا توجد تقييمات مرسلة من الطلاب بعد.
            </div>
          ) : (
            reviews.map((rev) => (
              <div
                key={rev.id}
                className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-5 flex flex-wrap items-start justify-between gap-4"
              >
                <div className="flex-1 min-w-[240px] flex flex-col gap-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <strong className="text-[0.98rem] font-extrabold">{rev.name}</strong>
                    <span
                      className={`px-2 py-0.5 rounded-md text-[0.7rem] font-extrabold ${
                        rev.status === 'approved'
                          ? 'bg-[var(--ok-bg)] text-[var(--ok)]'
                          : rev.status === 'rejected'
                            ? 'bg-[var(--danger-bg)] text-[var(--danger)]'
                            : 'bg-amber-500/15 text-amber-600 dark:text-amber-300'
                      }`}
                    >
                      {STATUS_LABELS[rev.status]}
                    </span>
                    <span className="inline-flex items-center gap-0.5 text-amber-400">
                      {[1, 2, 3, 4, 5].map((s) => (
                        <Star
                          key={s}
                          className={`w-3.5 h-3.5 ${s <= rev.rating ? 'fill-current' : 'text-slate-300'}`}
                        />
                      ))}
                    </span>
                    <span className="text-[0.74rem] text-[var(--muted)] font-semibold">
                      {rev.courseType === 'online' ? 'أونلاين' : 'وجاهي'} ·{' '}
                      {CATEGORY_SHORT_LABELS[rev.specialty]} · {rev.createdAtLabel}
                    </span>
                  </div>
                  <p className="text-[0.9rem] text-[var(--ink)] leading-relaxed">«{rev.comment}»</p>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {rev.status !== 'approved' && (
                    <button
                      type="button"
                      onClick={() => void onUpdateReviewStatus(rev, 'approved')}
                      className="px-3.5 py-1.5 rounded-lg bg-[#16a34a] hover:bg-[#15803d] text-white text-[0.78rem] font-extrabold"
                    >
                      اعتماد ونشر
                    </button>
                  )}
                  {rev.status !== 'rejected' && (
                    <button
                      type="button"
                      onClick={() => void onUpdateReviewStatus(rev, 'rejected')}
                      className="px-3 py-1.5 rounded-lg bg-[var(--bg)] border border-[var(--border-strong)] text-[0.78rem] font-bold"
                    >
                      إخفاء
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      if (confirmDeleteReview !== rev.id) {
                        setConfirmDeleteReview(rev.id);
                        return;
                      }
                      setConfirmDeleteReview(null);
                      void onDeleteReview(rev.id);
                    }}
                    className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[0.78rem] font-bold border ${
                      confirmDeleteReview === rev.id
                        ? 'bg-rose-600 text-white border-rose-600'
                        : 'bg-[var(--danger-bg)] text-[var(--danger)] border-[var(--danger-border)]'
                    }`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>{confirmDeleteReview === rev.id ? 'تأكيد' : 'حذف'}</span>
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* TAB 4: Quick Admin Tools & Full Backup / Excel Export */}
      {activeTab === 'tools' && (
        <div className="flex flex-col gap-6">
          <BackupExportPanel
            snapshot={backupSnapshot}
            exportedBy={exportedBy}
            onRefreshBackupData={onRefreshBackupData}
            onNotify={onNotify}
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <button
              type="button"
              onClick={onOpenChat}
              className="text-right rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 flex flex-col gap-2 hover:border-[var(--teal)] transition"
            >
              <MessageCircle className="w-6 h-6 text-[var(--teal)]" />
              <strong className="text-[1.02rem] font-extrabold">صندوق الدردشة المباشرة</strong>
              <span className="text-[0.82rem] text-[var(--muted)]">
                رد على استفسارات الطلاب وقبول وتحويل المحادثات بين المشرفين.
              </span>
            </button>

            <button
              type="button"
              onClick={onOpenModerators}
              className="text-right rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 flex flex-col gap-2 hover:border-[var(--teal)] transition"
            >
              <ShieldCheck className="w-6 h-6 text-[var(--ok)]" />
              <strong className="text-[1.02rem] font-extrabold">
                الفريق والحظر ({moderatorsCount} مشرف)
              </strong>
              <span className="text-[0.82rem] text-[var(--muted)]">
                إدارة صلاحيات الأدمن والمشرفين وحظر أو فك حظر الحسابات.
              </span>
            </button>

            <button
              type="button"
              onClick={onOpenAudit}
              className="text-right rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 flex flex-col gap-2 hover:border-[var(--teal)] transition"
            >
              <FileText className="w-6 h-6 text-amber-500" />
              <strong className="text-[1.02rem] font-extrabold">سجل التدقيق والإحصائيات</strong>
              <span className="text-[0.82rem] text-[var(--muted)]">
                متابعة سجل جميع تعديلات المشرفين، المستخدمين المسجّلين، والتقارير.
              </span>
            </button>

            <button
              type="button"
              onClick={() => onOpenCoursesTab('online')}
              className="text-right rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 flex flex-col gap-2 hover:border-[var(--teal)] transition"
            >
              <BookOpen className="w-6 h-6 text-[var(--teal)]" />
              <strong className="text-[1.02rem] font-extrabold">
                إدارة الدورات الإلكترونية ({onlineCourses.length})
              </strong>
              <span className="text-[0.82rem] text-[var(--muted)]">
                إضافة دورات جديدة أو تعديل وحذف الدورات المضافة في كل تخصص.
              </span>
            </button>

            <button
              type="button"
              onClick={() => onOpenCoursesTab('inperson')}
              className="text-right rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 flex flex-col gap-2 hover:border-[var(--teal)] transition"
            >
              <Users className="w-6 h-6 text-[var(--ok)]" />
              <strong className="text-[1.02rem] font-extrabold">
                إدارة الدورات الوجاهية ({inPersonCourses.length})
              </strong>
              <span className="text-[0.82rem] text-[var(--muted)]">
                تحديث المواعيد والمقاعد وقبول المسجّلين في القاعات العملية.
              </span>
            </button>
          </div>
        </div>
      )}

      {/* TAB: Online & In-Person Attendance Register */}
      {activeTab === 'attendance' && (
        <AttendancePanel
          onlineCourses={onlineCourses}
          inPersonCourses={inPersonCourses}
          requests={requests}
          inPersonRegs={inPersonRegs}
          users={users}
          attendanceRecords={attendanceRecords}
          onSaveAttendanceBatch={onSaveAttendanceBatch}
          onUpdateAttendanceStatus={onUpdateAttendanceStatus}
          onDeleteAttendanceRecord={onDeleteAttendanceRecord}
          onPrefillCertificate={handlePrefillCertificate}
          onNotify={onNotify}
        />
      )}

      {/* TAB: Contact Form Inquiries Inbox */}
      {activeTab === 'messages' && (
        <ContactInboxPanel
          messages={contactMessages}
          onToggleRead={onToggleContactRead}
          onDelete={onDeleteContactMessage}
          onNotify={onNotify}
        />
      )}

      {/* TAB: PDF Library, Quizzes & Announcement Banner */}
      {activeTab === 'content' && (
        <CourseContentPanel
          onlineCourses={onlineCourses}
          resources={courseResources}
          quizzes={courseQuizzes}
          quizAttempts={quizAttempts}
          announcement={announcement}
          onSaveResource={onSaveCourseResource}
          onDeleteResource={onDeleteCourseResource}
          onSaveQuiz={onSaveCourseQuiz}
          onDeleteQuiz={onDeleteCourseQuiz}
          onSaveAnnouncement={onSaveAnnouncement}
          onNotify={onNotify}
        />
      )}

      {/* Receipt Lightbox */}
      {previewImg && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm"
          onClick={() => setPreviewImg(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative max-w-[92vw] max-h-[90vh] rounded-2xl bg-[var(--surface)] border border-[var(--border)] p-4 flex flex-col gap-3 shadow-2xl"
          >
            <div className="flex items-center justify-between gap-4">
              <strong className="text-[0.94rem] font-extrabold">{previewImg.title}</strong>
              <button
                type="button"
                aria-label="إغلاق المعاينة"
                onClick={() => setPreviewImg(null)}
                className="w-8 h-8 rounded-lg inline-flex items-center justify-center bg-[var(--surface-soft)] border border-[var(--border)]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <img
              src={previewImg.src}
              alt={previewImg.title}
              className="max-w-full max-h-[75vh] object-contain rounded-xl border border-[var(--border)]"
            />
          </div>
        </div>
      )}

      {/* Certificate Preview / Print Modal */}
      {previewCert && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-[#041024]/80 backdrop-blur-sm overflow-y-auto"
          onClick={() => setPreviewCert(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-[860px] my-auto bg-[var(--surface)] border border-[var(--border)] rounded-[22px] p-4 sm:p-6 shadow-2xl flex flex-col gap-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 pb-1 print:hidden">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[0.8rem] font-extrabold text-[var(--muted)]">
                  صيغة الشهادة:
                </span>
                <div className="inline-flex rounded-xl border border-[var(--border-strong)] p-0.5 bg-[var(--bg)]">
                  <button
                    type="button"
                    onClick={() => {
                      const updated: CertificateRecord = { ...previewCert, studentGender: 'male' };
                      setPreviewCert(updated);
                      void onUpdateCertificateGender(previewCert, 'male');
                    }}
                    className={`px-3 py-1 rounded-lg text-[0.78rem] font-extrabold transition ${
                      previewCert.studentGender === 'male'
                        ? 'bg-[var(--teal)] text-white'
                        : 'text-[var(--muted)] hover:text-[var(--ink)]'
                    }`}
                  >
                    طالب
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const updated: CertificateRecord = { ...previewCert, studentGender: 'female' };
                      setPreviewCert(updated);
                      void onUpdateCertificateGender(previewCert, 'female');
                    }}
                    className={`px-3 py-1 rounded-lg text-[0.78rem] font-extrabold transition ${
                      previewCert.studentGender === 'female'
                        ? 'bg-[var(--teal)] text-white'
                        : 'text-[var(--muted)] hover:text-[var(--ink)]'
                    }`}
                  >
                    طالبة
                  </button>
                </div>
              </div>

              <button
                type="button"
                aria-label="إغلاق الشهادة"
                onClick={() => setPreviewCert(null)}
                className="w-9 h-9 rounded-lg inline-flex items-center justify-center bg-[var(--bg)] border border-[var(--border)] text-[var(--muted)] hover:text-[var(--ink)]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <CertificateCard certificate={previewCert} onNotify={onNotify} />
          </div>
        </div>
      )}
    </section>
  );
}
