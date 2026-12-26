import { useState } from 'react';
import {
  Ban,
  BookOpenCheck,
  Check,
  CheckCircle2,
  ClipboardList,
  Eye,
  Plus,
  ShieldCheck,
  User as UserIcon,
  X,
} from 'lucide-react';
import { ONLINE_COURSES } from '../data/siteData';
import {
  PAYMENT_METHOD_LABELS,
  OWNER_ADMIN_EMAILS,
  STATUS_LABELS,
  type JoinRequest,
  type MedicalSpecialty,
  type OnlineCourse,
  type PaymentMethodId,
  type RequestStatus,
  type UserProfile,
} from '../types';
import { BankOfPalestineIcon, JawwalPayIcon, PalPayIcon } from './Icons';

interface AdminModalProps {
  open: boolean;
  isOwner: boolean;
  requests: JoinRequest[];
  users: UserProfile[];
  onlineCourses?: OnlineCourse[];
  moderatorsCount: number;
  bannedEmails: string[];
  onClose: () => void;
  onOpenModerators: () => void;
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
  onDirectGrantCourses?: (
    student: { uid: string; name: string; email: string; specialty: MedicalSpecialty },
    courseIds: string[],
    adminNote?: string,
  ) => Promise<void>;
  onBanUser: (target: { email: string; name: string; photo: string }, reason?: string) => Promise<void>;
  onUnbanUser: (email: string) => Promise<void>;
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

export function AdminModal({
  open,
  isOwner,
  requests,
  users,
  onlineCourses = ONLINE_COURSES,
  moderatorsCount,
  bannedEmails,
  onClose,
  onOpenModerators,
  onViewProfile,
  onUpdateRequestStatus,
  onDirectGrantCourses,
  onBanUser,
  onUnbanUser,
}: AdminModalProps) {
  const [previewImg, setPreviewImg] = useState<{ src: string; title: string } | null>(null);
  const [confirmBan, setConfirmBan] = useState<string | null>(null);
  const [draftApprovedMap, setDraftApprovedMap] = useState<Record<string, string[]>>({});
  const [rowErrorMap, setRowErrorMap] = useState<Record<string, string>>({});
  const [rowNoteMap, setRowNoteMap] = useState<Record<string, string>>({});
  const [showDirectGrant, setShowDirectGrant] = useState(false);
  const [selectedStudentUid, setSelectedStudentUid] = useState('');
  const [directCourseIds, setDirectCourseIds] = useState<string[]>([]);
  const [directNote, setDirectNote] = useState('');
  const [directBusy, setDirectBusy] = useState(false);
  const [directError, setDirectError] = useState('');

  if (!open) return null;

  const bannedSet = new Set(bannedEmails.map((e) => e.toLowerCase()));
  const ownerSet = new Set<string>(OWNER_ADMIN_EMAILS.map((e) => e.toLowerCase()));
  const photoByUid = new Map<string, string>();
  const photoByEmail = new Map<string, string>();
  users.forEach((u) => {
    if (u.photo) {
      photoByUid.set(u.uid, u.photo);
      if (u.email) photoByEmail.set(u.email.toLowerCase(), u.photo);
    }
  });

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

  const toggleDirectCourse = (courseId: string) => {
    setDirectCourseIds((prev) =>
      prev.includes(courseId) ? prev.filter((id) => id !== courseId) : [...prev, courseId],
    );
    setDirectError('');
  };

  const grantableUsers = users.filter((u) => u.email && !bannedSet.has(u.email.toLowerCase()));

  const handleDirectGrantSubmit = async () => {
    if (!onDirectGrantCourses) return;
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

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#081e42]/65 backdrop-blur-sm overflow-y-auto"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="admin-modal-title"
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-[780px] my-auto rounded-[20px] border border-[var(--border)] bg-[var(--surface)] text-[var(--ink)] p-6 shadow-[var(--shadow-lg)] animate-modal-enter"
      >
        <button
          type="button"
          aria-label="إغلاق الطلبات"
          onClick={onClose}
          className="absolute top-4 left-4 w-9 h-9 rounded-[10px] inline-flex items-center justify-center bg-[var(--surface-soft)] border border-[var(--border)] text-[var(--muted)] hover:text-[var(--ink)]"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="pl-10 mb-4 flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <span className="w-10 h-10 rounded-xl bg-[var(--ok-bg)] border border-[var(--ok-border)] text-[var(--ok)] inline-flex items-center justify-center shrink-0">
              <ClipboardList className="w-5 h-5" />
            </span>
            <div>
              <h2 id="admin-modal-title" className="text-[1.3rem] font-extrabold leading-tight">
                طلبات طلاب الأونلاين وتفعيل الدورات
              </h2>
              <p className="text-[0.84rem] text-[var(--muted)] mt-0.5">
                تحقّق من الإشعار ثم حدّد فقط الدورة التي دفع لها الطالب ليتم تفعيلها له دون باقي الدورات.
              </p>
            </div>
          </div>

          {onDirectGrantCourses && grantableUsers.length > 0 && (
            <button
              type="button"
              onClick={() => setShowDirectGrant((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[var(--teal)] hover:bg-[var(--teal-hover)] text-white text-[0.78rem] font-extrabold transition"
            >
              <Plus className="w-4 h-4" />
              <span>تفعيل مباشر لطالب</span>
            </button>
          )}
        </div>

        {/* Direct unlock panel for students who paid via chat/WhatsApp */}
        {showDirectGrant && onDirectGrantCourses && (
          <div className="mb-4 p-4 rounded-[14px] border border-[var(--teal)]/45 bg-[var(--ok-bg)]/50 flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-[0.88rem] font-extrabold text-[var(--ink)]">
                <BookOpenCheck className="w-4 h-4 text-[var(--teal)]" />
                <span>تفعيل دورة لطالب مباشرة (بعد التواصل والدفع)</span>
              </div>
              <button
                type="button"
                onClick={() => setShowDirectGrant(false)}
                className="text-[0.76rem] font-bold text-[var(--muted)] hover:text-[var(--ink)]"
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
                if (existing?.approvedCourseIds?.length) {
                  setDirectCourseIds([...existing.approvedCourseIds]);
                } else {
                  setDirectCourseIds([]);
                }
              }}
              className="w-full px-3 py-2 rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] text-[0.86rem] font-semibold"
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
                    onClick={() => toggleDirectCourse(course.id)}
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

            <input
              type="text"
              maxLength={300}
              value={directNote}
              onChange={(e) => setDirectNote(e.target.value)}
              placeholder="ملاحظة الإدارة (اختياري): مثال — دفع عبر جوال بي / واتساب"
              className="w-full px-3 py-2 rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] text-[0.82rem]"
            />

            {directError && (
              <p className="text-[0.78rem] font-bold text-[var(--danger)]">{directError}</p>
            )}

            <div className="flex justify-end">
              <button
                type="button"
                disabled={directBusy}
                onClick={() => void handleDirectGrantSubmit()}
                className="px-4 py-2 rounded-xl bg-[#16a34a] hover:bg-[#15803d] text-white text-[0.8rem] font-extrabold transition disabled:opacity-60"
              >
                {directBusy ? 'جاري التفعيل...' : 'حفظ وتفعيل الدورات للطالب'}
              </button>
            </div>
          </div>
        )}

        <div className="flex flex-col gap-3 max-h-[54vh] overflow-y-auto">
          {requests.length === 0 ? (
            <p className="text-center text-[var(--muted)] py-8 text-[0.9rem] font-semibold">
              لا توجد طلبات انضمام بعد.
            </p>
          ) : (
            requests.map((req) => {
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
                className={`flex flex-col gap-3 p-4 rounded-[14px] border ${
                  isBanned
                    ? 'border-[var(--danger-border)] bg-[var(--danger-bg)]/40'
                    : 'border-[var(--border)] bg-[var(--bg)]'
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    <button
                      type="button"
                      onClick={openStudent}
                      title={`عرض ملف ${req.name}`}
                      className="w-11 h-11 rounded-full border border-[var(--border-strong)] bg-[var(--ok-bg)] text-[var(--ok)] inline-flex items-center justify-center shrink-0 overflow-hidden font-extrabold text-[0.82rem] hover:border-[var(--teal)] transition"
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
                          className="text-[0.96rem] font-extrabold text-[var(--ink)] hover:text-[var(--teal)] transition truncate text-right"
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
                      <span dir="ltr" className="block text-[0.72rem] text-[var(--muted)] truncate text-right">
                        {req.email}
                      </span>
                      <div className="text-[0.75rem] text-[var(--muted)] mt-0.5">
                        {req.specialty}
                        {req.createdAtLabel ? ` · ${req.createdAtLabel}` : ''}
                      </div>
                      {req.note && (
                        <div className="text-[0.79rem] text-[var(--muted)] mt-0.5">
                          ملاحظة: {req.note}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        onViewProfile({
                          uid: req.uid,
                          name: req.name,
                          email: req.email,
                          specialty: req.specialty,
                          status: req.status,
                        })
                      }
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[var(--surface)] text-[var(--ink)] border border-[var(--border-strong)] text-[0.78rem] font-bold hover:border-[var(--teal)] transition"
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
                              [req.id]: 'حدّد دورة واحدة على الأقل لتفعيلها للطالب قبل الموافقة.',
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
                        className="px-3.5 py-1.5 rounded-lg bg-[#16a34a] hover:bg-[#15803d] text-white text-[0.78rem] font-extrabold transition"
                      >
                        موافقة وتفعيل المحدّد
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
                        className="px-3.5 py-1.5 rounded-lg bg-[var(--teal)] hover:bg-[var(--teal-hover)] text-white text-[0.78rem] font-extrabold transition"
                      >
                        حفظ الدورات المفعّلة ({draftCourses.length})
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
                        className="px-3 py-1.5 rounded-lg bg-[var(--surface)] text-[var(--muted)] border border-[var(--border)] text-[0.78rem] font-bold"
                      >
                        إعادة للمراجعة
                      </button>
                    )}
                    {!isReqOwner && (
                      isBanned ? (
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
                            void onBanUser({ email: reqEmailLower, name: req.name, photo: studentPhoto });
                          }}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[var(--danger-bg)] text-[var(--danger)] border border-[var(--danger-border)] text-[0.78rem] font-bold"
                        >
                          <Ban className="w-3.5 h-3.5" />
                          <span>{confirmBan === reqEmailLower ? 'تأكيد الحظر' : 'حظر'}</span>
                        </button>
                      )
                    )}
                  </div>
                </div>

                {/* Per-Course Selection & Activation */}
                <div className="p-3 rounded-xl border border-[var(--border)] bg-[var(--surface)] flex flex-col gap-2">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[0.76rem]">
                    <span className="font-extrabold text-[var(--ink)] flex items-center gap-1.5">
                      <BookOpenCheck className="w-3.5 h-3.5 text-[var(--teal)]" />
                      <span>الدورات المفعّلة لهذا الطالب فقط</span>
                    </span>
                    {requestedIds.length > 0 ? (
                      <span className="font-bold text-amber-600 dark:text-amber-300">
                        طلب الطالب:{' '}
                        {requestedIds
                          .map(
                            (id) =>
                              COURSE_SHORT_TITLE[id] ||
                              onlineCourses.find((c) => c.id === id)?.title ||
                              id,
                          )
                          .join(' · ')}
                      </span>
                    ) : (
                      <span className="text-[var(--muted)] font-semibold">
                        طلب قديم بدون تحديد دورة — اختر الدورة يدوياً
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
                                : 'border-[var(--border)] bg-[var(--bg)] text-[var(--muted)] hover:border-[var(--border-strong)] hover:text-[var(--ink)]'
                          }`}
                        >
                          <span className="truncate">{COURSE_SHORT_TITLE[course.id] || course.title}</span>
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
                    placeholder="ملاحظة الإدارة عند الفتح أو التعديل (اختياري)..."
                    className="w-full px-3 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg)] text-[0.76rem]"
                  />

                  {req.status === 'approved' && savedApproved.length === 0 && !hasDraftChanges && (
                    <p className="text-[0.75rem] font-bold text-amber-600 dark:text-amber-300">
                      ملاحظة: حالة الطالب «مقبول» لكن لا توجد دورة مفعّلة له بعد. حدّد الدورة التي دفع لها واضغط حفظ.
                    </p>
                  )}
                  {rowError && (
                    <p className="text-[0.75rem] font-bold text-[var(--danger)]">{rowError}</p>
                  )}
                </div>

                {(req.reviewedByName || req.reviewedAtLabel || req.adminNote) && (
                  <div className="p-2.5 rounded-xl border border-[var(--ok-border)] bg-[var(--ok-bg)]/45 text-[0.76rem] flex flex-col gap-0.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-extrabold text-[var(--ok)] inline-flex items-center gap-1">
                        <ShieldCheck className="w-3.5 h-3.5" />
                        <span>
                          فتحها / راجعها: {req.reviewedByName || 'إدارة المدرسة الطبية'}
                          {req.reviewedByEmail ? (
                            <span dir="ltr" className="text-[var(--muted)] font-semibold mr-1">
                              ({req.reviewedByEmail})
                            </span>
                          ) : null}
                        </span>
                      </span>
                      <span className="text-[var(--muted)] font-bold tabular-nums">
                        {req.reviewedAtLabel || '—'}
                      </span>
                    </div>
                    {req.adminNote && (
                      <div className="text-[var(--muted)] font-semibold">
                        ملاحظة: <strong className="text-[var(--ink)]">{req.adminNote}</strong>
                      </div>
                    )}
                  </div>
                )}

                {/* Payment Proof / Receipt Verification Box */}
                <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-xl border border-[var(--border)] bg-[var(--surface)]">
                  <div className="flex flex-wrap items-center gap-2.5 min-w-0">
                    {req.paymentMethod ? (
                      <div className="inline-flex items-center gap-2">
                        <PaymentIcon method={req.paymentMethod} />
                        <span className="text-[0.82rem] font-extrabold text-[var(--ink)]">
                          {PAYMENT_METHOD_LABELS[req.paymentMethod]}
                        </span>
                      </div>
                    ) : (
                      <span className="text-[0.8rem] font-semibold text-[var(--muted)]">
                        لم تُحدَّد طريقة دفع
                      </span>
                    )}

                    {req.receiptRef && (
                      <span
                        dir="ltr"
                        className="px-2.5 py-1 rounded-lg bg-[var(--surface-soft)] border border-[var(--border)] text-[0.78rem] font-bold text-[var(--ink)]"
                      >
                        {req.receiptRef}
                      </span>
                    )}
                  </div>

                  {req.receiptImage ? (
                    <button
                      type="button"
                      onClick={() =>
                        setPreviewImg({
                          src: req.receiptImage || '',
                          title: `إشعار دفع: ${req.name}`,
                        })
                      }
                      className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[var(--ok-bg)] border border-[var(--ok-border)] text-[var(--ok)] text-[0.78rem] font-extrabold hover:border-[var(--teal)] transition"
                    >
                      <Eye className="w-4 h-4" />
                      <span>عرض صورة الإشعار</span>
                    </button>
                  ) : (
                    <span className="text-[0.76rem] text-[var(--muted)]">
                      بدون صورة إشعار مرفقة
                    </span>
                  )}
                </div>
              </div>
              );
            })
          )}
        </div>

        <div className="mt-5 pt-4 border-t border-[var(--border)] flex flex-wrap items-center justify-between gap-3">
          <div className="text-[0.84rem] text-[var(--muted)] font-semibold">
            الأدمن: <strong className="text-[var(--ink)] font-extrabold">{moderatorsCount}</strong>
            {bannedEmails.length > 0 && (
              <>
                {' · '}المحظورون:{' '}
                <strong className="text-[var(--danger)] font-extrabold">{bannedEmails.length}</strong>
              </>
            )}
          </div>
          <button
            type="button"
            onClick={onOpenModerators}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[var(--ok-bg)] border border-[var(--ok-border)] text-[var(--ok)] text-[0.84rem] font-extrabold hover:border-[var(--teal)] transition"
          >
            <ShieldCheck className="w-4 h-4" />
            <span>{isOwner ? 'إدارة المالكين والأدمن والحظر' : 'الفريق وحظر الحسابات'}</span>
          </button>
        </div>
      </div>

      {/* In-app full-size receipt image lightbox */}
      {previewImg && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm"
          onClick={(e) => {
            e.stopPropagation();
            setPreviewImg(null);
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative max-w-[92vw] max-h-[90vh] rounded-2xl bg-[var(--surface)] border border-[var(--border)] p-4 flex flex-col gap-3 shadow-2xl"
          >
            <div className="flex items-center justify-between gap-4">
              <strong className="text-[0.94rem] font-extrabold text-[var(--ink)]">
                {previewImg.title}
              </strong>
              <button
                type="button"
                aria-label="إغلاق المعاينة"
                onClick={() => setPreviewImg(null)}
                className="w-8 h-8 rounded-lg inline-flex items-center justify-center bg-[var(--surface-soft)] border border-[var(--border)] text-[var(--ink)]"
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
    </div>
  );
}
