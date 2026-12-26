import { useMemo, useState } from 'react';
import {
  Award,
  CheckCircle2,
  ClipboardCheck,
  Plus,
  Printer,
  Search,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { SPECIALTY_SYLLABUS } from '../data/syllabusData';
import {
  ATTENDANCE_STATUS_LABELS,
  MEDICAL_SPECIALTIES,
  type AttendanceRecord,
  type AttendanceStatus,
  type CertificateCourseType,
  type InPersonCourse,
  type InPersonRegistration,
  type JoinRequest,
  type MedicalSpecialty,
  type OnlineCourse,
  type UserProfile,
} from '../types';

export interface AttendanceDraftEntry {
  key: string;
  studentUid: string;
  studentName: string;
  status: AttendanceStatus;
  note: string;
}

export interface AttendanceBatchPayload {
  courseType: CertificateCourseType;
  courseId: string;
  courseTitle: string;
  specialty: MedicalSpecialty;
  sessionDate: string;
  sessionTitle: string;
  instructorName: string;
  entries: AttendanceDraftEntry[];
}

export interface CertificatePrefill {
  studentUid: string;
  studentName: string;
  courseType: CertificateCourseType;
  courseId: string;
  courseTitle: string;
  specialty: MedicalSpecialty;
  instructorName: string;
}

interface AttendancePanelProps {
  onlineCourses: OnlineCourse[];
  inPersonCourses: InPersonCourse[];
  requests: JoinRequest[];
  inPersonRegs: InPersonRegistration[];
  users: UserProfile[];
  attendanceRecords: AttendanceRecord[];
  onSaveAttendanceBatch: (payload: AttendanceBatchPayload) => Promise<void>;
  onUpdateAttendanceStatus: (
    record: AttendanceRecord,
    status: AttendanceStatus,
    note?: string,
  ) => Promise<void>;
  onDeleteAttendanceRecord: (recordId: string) => Promise<void>;
  onPrefillCertificate: (prefill: CertificatePrefill) => void;
  onNotify: (msg: string) => void;
}

function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function AttendancePanel({
  onlineCourses,
  inPersonCourses,
  requests,
  inPersonRegs,
  users,
  attendanceRecords,
  onSaveAttendanceBatch,
  onUpdateAttendanceStatus,
  onDeleteAttendanceRecord,
  onPrefillCertificate,
  onNotify,
}: AttendancePanelProps) {
  const defaultType: CertificateCourseType = inPersonCourses.length > 0 ? 'inperson' : 'online';
  const defaultCourse = defaultType === 'inperson' ? inPersonCourses[0] : onlineCourses[0];
  const defaultSpecialty: MedicalSpecialty = defaultCourse?.category || MEDICAL_SPECIALTIES[0];

  const [courseType, setCourseType] = useState<CertificateCourseType>(defaultType);
  const [courseId, setCourseId] = useState<string>(defaultCourse?.id || '');
  const [courseTitle, setCourseTitle] = useState<string>(defaultCourse?.title || '');
  const [specialty, setSpecialty] = useState<MedicalSpecialty>(defaultSpecialty);
  const [sessionDate, setSessionDate] = useState<string>(getTodayIso());
  const [sessionTitle, setSessionTitle] = useState<string>('الجلسة الأولى');
  const [instructorName, setInstructorName] = useState<string>(
    SPECIALTY_SYLLABUS[defaultSpecialty].instructorName,
  );
  const [draftEntries, setDraftEntries] = useState<AttendanceDraftEntry[]>([]);
  const [manualName, setManualName] = useState<string>('');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');
  const [showPrintSheet, setShowPrintSheet] = useState(false);

  // Filters for saved records
  const [filterType, setFilterType] = useState<'all' | CertificateCourseType>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [activeSubView, setActiveSubView] = useState<'record' | 'summary' | 'history'>('record');

  const courseOptions = courseType === 'online' ? onlineCourses : inPersonCourses;

  const handleTypeChange = (nextType: CertificateCourseType) => {
    setCourseType(nextType);
    const list = nextType === 'online' ? onlineCourses : inPersonCourses;
    if (list.length > 0) {
      const first = list[0];
      setCourseId(first.id);
      setCourseTitle(first.title);
      setSpecialty(first.category);
      setInstructorName(SPECIALTY_SYLLABUS[first.category].instructorName);
    } else {
      setCourseId('');
      setCourseTitle('');
    }
    setDraftEntries([]);
    setFormError('');
  };

  const handleCourseSelect = (nextId: string) => {
    setCourseId(nextId);
    const found = courseOptions.find((c) => c.id === nextId);
    if (found) {
      setCourseTitle(found.title);
      setSpecialty(found.category);
      setInstructorName(SPECIALTY_SYLLABUS[found.category].instructorName);
    }
    setFormError('');
  };

  const handleLoadCourseStudents = () => {
    const added: AttendanceDraftEntry[] = [];
    const seen = new Set<string>();

    if (courseType === 'inperson') {
      inPersonRegs
        .filter((r) => (!courseId || r.courseId === courseId) && r.status !== 'rejected')
        .forEach((r) => {
          const key = r.uid || r.name.trim().toLowerCase();
          if (seen.has(key)) return;
          seen.add(key);
          added.push({
            key: `reg-${r.id}`,
            studentUid: r.uid,
            studentName: r.name,
            status: 'present',
            note: '',
          });
        });
    } else {
      requests
        .filter(
          (req) =>
            req.status === 'approved' &&
            (!courseId || (req.approvedCourseIds || []).includes(courseId)),
        )
        .forEach((req) => {
          const key = req.uid || req.name.trim().toLowerCase();
          if (seen.has(key)) return;
          seen.add(key);
          added.push({
            key: `req-${req.uid}`,
            studentUid: req.uid,
            studentName: req.name,
            status: 'present',
            note: '',
          });
        });
    }

    if (added.length === 0) {
      onNotify(
        courseType === 'inperson'
          ? 'لا يوجد طلاب مسجّلون في هذه الدورة الوجاهية حالياً — يمكنك إضافتهم يدوياً من الكشف الورقي.'
          : 'لا يوجد طلاب مفعّلة لهم هذه الدورة الإلكترونية حالياً — يمكنك إضافتهم يدوياً.',
      );
      return;
    }

    setDraftEntries((prev) => {
      const existingNames = new Set(prev.map((e) => e.studentName.trim().toLowerCase()));
      const merged = [...prev];
      added.forEach((entry) => {
        if (!existingNames.has(entry.studentName.trim().toLowerCase())) {
          merged.push(entry);
        }
      });
      return merged;
    });
    setFormError('');
    onNotify(`تم تحميل ${added.length} طالب/طالبة من كشف الدورة.`);
  };

  const handleLoadAllUsers = () => {
    if (users.length === 0) {
      onNotify('لا توجد حسابات طلاب محمّلة حالياً.');
      return;
    }
    setDraftEntries((prev) => {
      const existingUids = new Set(prev.map((e) => e.studentUid).filter(Boolean));
      const merged = [...prev];
      users.forEach((u) => {
        if (!u.name || existingUids.has(u.uid)) return;
        merged.push({
          key: `usr-${u.uid}`,
          studentUid: u.uid,
          studentName: u.name,
          status: 'present',
          note: '',
        });
      });
      return merged;
    });
    onNotify('تمت إضافة الطلاب المسجّلين في المنصة إلى الكشف.');
  };

  const handleAddManualStudent = () => {
    const clean = manualName.trim();
    if (clean.length < 2) {
      setFormError('أدخل اسم الطالب (حرفين على الأقل) لإضافته إلى الكشف.');
      return;
    }
    const matchedUser = users.find((u) => u.name.trim().toLowerCase() === clean.toLowerCase());
    setDraftEntries((prev) => [
      ...prev,
      {
        key: `manual-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        studentUid: matchedUser?.uid || '',
        studentName: clean,
        status: 'present',
        note: '',
      },
    ]);
    setManualName('');
    setFormError('');
  };

  const handleUpdateDraftStatus = (key: string, status: AttendanceStatus) => {
    setDraftEntries((prev) => prev.map((e) => (e.key === key ? { ...e, status } : e)));
  };

  const handleUpdateDraftNote = (key: string, note: string) => {
    setDraftEntries((prev) => prev.map((e) => (e.key === key ? { ...e, note } : e)));
  };

  const handleMarkAllPresent = () => {
    setDraftEntries((prev) => prev.map((e) => ({ ...e, status: 'present' })));
  };

  const handleRemoveDraftEntry = (key: string) => {
    setDraftEntries((prev) => prev.filter((e) => e.key !== key));
  };

  const handleSaveBatch = async () => {
    if (courseTitle.trim().length < 3) {
      setFormError('اختر الدورة أو أدخل اسمها أولاً.');
      return;
    }
    if (!sessionDate || sessionDate.length < 8) {
      setFormError('حدد تاريخ الجلسة.');
      return;
    }
    if (sessionTitle.trim().length < 2) {
      setFormError('أدخل عنوان الجلسة (مثال: الجلسة الأولى).');
      return;
    }
    if (draftEntries.length === 0) {
      setFormError('أضف طالباً واحداً على الأقل أو حمّل طلاب الدورة قبل الحفظ.');
      return;
    }
    setSaving(true);
    setFormError('');
    try {
      await onSaveAttendanceBatch({
        courseType,
        courseId,
        courseTitle: courseTitle.trim(),
        specialty,
        sessionDate,
        sessionTitle: sessionTitle.trim(),
        instructorName: instructorName.trim() || SPECIALTY_SYLLABUS[specialty].instructorName,
        entries: draftEntries,
      });
      setDraftEntries([]);
    } catch {
      setFormError('تعذّر حفظ سجل الحضور، يرجى التحقق من البيانات والمحاولة مجدداً.');
    } finally {
      setSaving(false);
    }
  };

  // Aggregated per-student, per-course summary
  const summaryRows = useMemo(() => {
    const map = new Map<
      string,
      {
        key: string;
        studentUid: string;
        studentName: string;
        courseType: CertificateCourseType;
        courseId: string;
        courseTitle: string;
        specialty: MedicalSpecialty;
        instructorName: string;
        total: number;
        present: number;
        absent: number;
        excused: number;
      }
    >();

    attendanceRecords.forEach((rec) => {
      const k = `${rec.courseType}__${rec.courseId || rec.courseTitle}__${
        rec.studentUid || rec.studentName.trim().toLowerCase()
      }`;
      const existing = map.get(k);
      if (existing) {
        existing.total += 1;
        if (rec.status === 'present') existing.present += 1;
        else if (rec.status === 'absent') existing.absent += 1;
        else existing.excused += 1;
        if (!existing.studentUid && rec.studentUid) existing.studentUid = rec.studentUid;
        if (!existing.instructorName && rec.instructorName) {
          existing.instructorName = rec.instructorName;
        }
      } else {
        map.set(k, {
          key: k,
          studentUid: rec.studentUid,
          studentName: rec.studentName,
          courseType: rec.courseType,
          courseId: rec.courseId,
          courseTitle: rec.courseTitle,
          specialty: rec.specialty,
          instructorName: rec.instructorName || SPECIALTY_SYLLABUS[rec.specialty].instructorName,
          total: 1,
          present: rec.status === 'present' ? 1 : 0,
          absent: rec.status === 'absent' ? 1 : 0,
          excused: rec.status === 'excused' ? 1 : 0,
        });
      }
    });

    return Array.from(map.values()).sort((a, b) => b.total - a.total);
  }, [attendanceRecords]);

  const filteredHistory = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return attendanceRecords.filter((rec) => {
      if (filterType !== 'all' && rec.courseType !== filterType) return false;
      if (!q) return true;
      return (
        rec.studentName.toLowerCase().includes(q) ||
        rec.courseTitle.toLowerCase().includes(q) ||
        rec.sessionTitle.toLowerCase().includes(q) ||
        rec.sessionDate.toLowerCase().includes(q)
      );
    });
  }, [attendanceRecords, filterType, searchQuery]);

  const totalPresent = attendanceRecords.filter((r) => r.status === 'present').length;
  const overallRate =
    attendanceRecords.length > 0 ? Math.round((totalPresent / attendanceRecords.length) * 100) : 0;

  return (
    <div className="flex flex-col gap-5">
      {/* Header Stats Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
          <span className="block text-[0.74rem] text-[var(--muted)] font-semibold">
            إجمالي القيود المحفوظة
          </span>
          <strong className="text-[1.28rem] font-extrabold tabular-nums">
            {attendanceRecords.length}
          </strong>
        </div>
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
          <span className="block text-[0.74rem] text-[var(--muted)] font-semibold">
            نسبة الحضور العامة
          </span>
          <strong className="text-[1.28rem] font-extrabold text-[var(--ok)] tabular-nums">
            {overallRate}%
          </strong>
        </div>
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
          <span className="block text-[0.74rem] text-[var(--muted)] font-semibold">
            سجلات الوجاهي
          </span>
          <strong className="text-[1.28rem] font-extrabold tabular-nums">
            {attendanceRecords.filter((r) => r.courseType === 'inperson').length}
          </strong>
        </div>
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
          <span className="block text-[0.74rem] text-[var(--muted)] font-semibold">
            سجلات الأونلاين
          </span>
          <strong className="text-[1.28rem] font-extrabold tabular-nums">
            {attendanceRecords.filter((r) => r.courseType === 'online').length}
          </strong>
        </div>
      </div>

      {/* Sub-navigation */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex flex-wrap gap-1.5 p-1 rounded-xl bg-[var(--surface-soft)] border border-[var(--border)]">
          {(
            [
              { id: 'record', label: 'تسجيل جلسة جديدة' },
              { id: 'summary', label: `ملخص الالتزام (${summaryRows.length})` },
              { id: 'history', label: `السجل المحفوظ (${attendanceRecords.length})` },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveSubView(item.id)}
              className={`px-3.5 py-1.5 rounded-lg text-[0.82rem] font-extrabold transition ${
                activeSubView === item.id
                  ? 'bg-[var(--surface)] text-[var(--teal)] shadow-sm'
                  : 'text-[var(--muted)] hover:text-[var(--ink)]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setShowPrintSheet(true)}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[var(--surface)] border border-[var(--border-strong)] hover:border-[var(--teal)] text-[0.82rem] font-extrabold transition"
        >
          <Printer className="w-4 h-4 text-[var(--teal)]" />
          <span>طباعة كشف ورقي للقاعة</span>
        </button>
      </div>

      {/* SUBVIEW 1: Record a Session */}
      {activeSubView === 'record' && (
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 flex flex-col gap-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-[1.12rem] font-extrabold flex items-center gap-2">
                <ClipboardCheck className="w-5 h-5 text-[var(--teal)]" />
                <span>تسجيل الحضور والغياب للدورات الوجاهية والأونلاين</span>
              </h2>
              <p className="text-[0.82rem] text-[var(--muted)] mt-0.5">
                يطابق الكشف الورقي للدكتور في الوجاهي، ويمكن استخدامه كذلك لمتابعة جلسات الأونلاين
                وإصدار الشهادة بضغطة زر.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
            <div className="flex flex-col gap-1.5">
              <span className="text-[0.8rem] font-extrabold text-[var(--ink)]">نوع الدورة</span>
              <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[var(--bg)] border border-[var(--border-strong)]">
                <button
                  type="button"
                  onClick={() => handleTypeChange('inperson')}
                  className={`py-2 rounded-lg text-[0.82rem] font-extrabold transition ${
                    courseType === 'inperson'
                      ? 'bg-[var(--teal)] text-white'
                      : 'text-[var(--muted)] hover:text-[var(--ink)]'
                  }`}
                >
                  وجاهي
                </button>
                <button
                  type="button"
                  onClick={() => handleTypeChange('online')}
                  className={`py-2 rounded-lg text-[0.82rem] font-extrabold transition ${
                    courseType === 'online'
                      ? 'bg-[var(--teal)] text-white'
                      : 'text-[var(--muted)] hover:text-[var(--ink)]'
                  }`}
                >
                  أونلاين
                </button>
              </div>
            </div>

            <label className="flex flex-col gap-1.5">
              <span className="text-[0.8rem] font-extrabold text-[var(--ink)]">الدورة</span>
              <select
                value={courseId}
                onChange={(e) => handleCourseSelect(e.target.value)}
                className="px-3 py-2.5 rounded-xl border border-[var(--border-strong)] bg-[var(--bg)] text-[0.86rem] font-semibold"
              >
                {courseOptions.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="text-[0.8rem] font-extrabold text-[var(--ink)]">تاريخ الجلسة</span>
              <input
                type="date"
                value={sessionDate}
                onChange={(e) => setSessionDate(e.target.value)}
                className="px-3 py-2.5 rounded-xl border border-[var(--border-strong)] bg-[var(--bg)] text-[0.86rem] font-semibold"
              />
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="text-[0.8rem] font-extrabold text-[var(--ink)]">عنوان الجلسة</span>
              <input
                type="text"
                value={sessionTitle}
                onChange={(e) => setSessionTitle(e.target.value)}
                placeholder="مثال: الجلسة الثانية — الإسعاف العملي"
                className="px-3 py-2.5 rounded-xl border border-[var(--border-strong)] bg-[var(--bg)] text-[0.86rem]"
              />
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="text-[0.8rem] font-extrabold text-[var(--ink)]">
                المحاضر / المشرف
              </span>
              <input
                type="text"
                value={instructorName}
                onChange={(e) => setInstructorName(e.target.value)}
                placeholder="اسم الدكتور أو المشرف"
                className="px-3 py-2.5 rounded-xl border border-[var(--border-strong)] bg-[var(--bg)] text-[0.86rem]"
              />
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="text-[0.8rem] font-extrabold text-[var(--ink)]">
                اسم الدورة في الكشف
              </span>
              <input
                type="text"
                value={courseTitle}
                onChange={(e) => setCourseTitle(e.target.value)}
                placeholder="عنوان الدورة"
                className="px-3 py-2.5 rounded-xl border border-[var(--border-strong)] bg-[var(--bg)] text-[0.86rem]"
              />
            </label>
          </div>

          {/* Load / Add Student Actions */}
          <div className="flex flex-wrap items-center gap-2.5 pt-2 border-t border-[var(--border)]">
            <button
              type="button"
              onClick={handleLoadCourseStudents}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[var(--teal)] hover:bg-[var(--teal-hover)] text-white text-[0.82rem] font-extrabold transition"
            >
              <Users className="w-4 h-4" />
              <span>تحميل طلاب الدورة</span>
            </button>
            <button
              type="button"
              onClick={handleLoadAllUsers}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[var(--bg)] border border-[var(--border-strong)] hover:border-[var(--teal)] text-[0.82rem] font-bold transition"
            >
              <span>إضافة من جميع الحسابات</span>
            </button>

            <div className="flex items-center gap-1.5 flex-1 min-w-[230px]">
              <input
                type="text"
                value={manualName}
                onChange={(e) => setManualName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddManualStudent();
                  }
                }}
                placeholder="إضافة اسم طالب يدوياً (من الكشف الورقي)..."
                className="flex-1 px-3 py-2 rounded-xl border border-[var(--border-strong)] bg-[var(--bg)] text-[0.84rem]"
              />
              <button
                type="button"
                onClick={handleAddManualStudent}
                className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-[var(--ok-bg)] border border-[var(--ok-border)] text-[var(--ok)] text-[0.82rem] font-extrabold"
              >
                <Plus className="w-4 h-4" />
                <span>إضافة</span>
              </button>
            </div>
          </div>

          {formError && (
            <p className="text-[0.82rem] font-bold text-[var(--danger)] bg-[var(--danger-bg)] border border-[var(--danger-border)] rounded-xl px-3.5 py-2">
              {formError}
            </p>
          )}

          {/* Attendance Sheet Table */}
          {draftEntries.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--bg)]/60 p-8 text-center text-[var(--muted)] font-bold text-[0.88rem]">
              اضغط على «تحميل طلاب الدورة» أو أضف أسماء الطلاب يدوياً لبدء تسجيل حضور هذه الجلسة.
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[0.84rem] font-extrabold text-[var(--ink)]">
                  الطلاب في هذه الجلسة ({draftEntries.length})
                </span>
                <button
                  type="button"
                  onClick={handleMarkAllPresent}
                  className="inline-flex items-center gap-1 text-[0.78rem] font-extrabold text-[var(--ok)] hover:underline"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>تحديد الجميع كحاضر</span>
                </button>
              </div>

              <div className="flex flex-col gap-2">
                {draftEntries.map((entry, idx) => (
                  <div
                    key={entry.key}
                    className="rounded-xl border border-[var(--border)] bg-[var(--bg)] p-3 flex flex-wrap items-center gap-3"
                  >
                    <span className="w-7 h-7 rounded-lg bg-[var(--surface-soft)] text-[var(--muted)] text-[0.76rem] font-extrabold inline-flex items-center justify-center shrink-0 tabular-nums">
                      {idx + 1}
                    </span>
                    <div className="min-w-[150px] flex-1">
                      <strong className="block text-[0.9rem] font-extrabold text-[var(--ink)]">
                        {entry.studentName}
                      </strong>
                      {!entry.studentUid && (
                        <span className="text-[0.72rem] text-[var(--muted)] font-semibold">
                          مضاف يدوياً (غير مرتبط بحساب بعد)
                        </span>
                      )}
                    </div>

                    <div className="inline-flex rounded-xl border border-[var(--border-strong)] p-0.5 bg-[var(--surface)]">
                      {(['present', 'absent', 'excused'] as const).map((st) => {
                        const active = entry.status === st;
                        const activeClass =
                          st === 'present'
                            ? 'bg-[#16a34a] text-white'
                            : st === 'absent'
                              ? 'bg-rose-600 text-white'
                              : 'bg-amber-500 text-white';
                        return (
                          <button
                            key={st}
                            type="button"
                            onClick={() => handleUpdateDraftStatus(entry.key, st)}
                            className={`px-3 py-1.5 rounded-lg text-[0.78rem] font-extrabold transition ${
                              active ? activeClass : 'text-[var(--muted)] hover:text-[var(--ink)]'
                            }`}
                          >
                            {ATTENDANCE_STATUS_LABELS[st]}
                          </button>
                        );
                      })}
                    </div>

                    <input
                      type="text"
                      value={entry.note}
                      onChange={(e) => handleUpdateDraftNote(entry.key, e.target.value)}
                      placeholder="ملاحظة (مثل: سجّل على الورق)"
                      className="min-w-[180px] flex-1 max-w-[260px] px-3 py-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] text-[0.8rem]"
                    />

                    <button
                      type="button"
                      aria-label={`إزالة ${entry.studentName}`}
                      onClick={() => handleRemoveDraftEntry(entry.key)}
                      className="w-8 h-8 rounded-lg inline-flex items-center justify-center text-[var(--muted)] hover:text-[var(--danger)] hover:bg-[var(--danger-bg)] transition"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowPrintSheet(true)}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[var(--bg)] border border-[var(--border-strong)] text-[0.86rem] font-extrabold hover:border-[var(--teal)] transition"
                >
                  <Printer className="w-4 h-4" />
                  <span>طباعة الكشف</span>
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void handleSaveBatch()}
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-[var(--teal)] hover:bg-[var(--teal-hover)] text-white text-[0.88rem] font-extrabold transition disabled:opacity-60"
                >
                  <ClipboardCheck className="w-4 h-4" />
                  <span>
                    {saving ? 'جاري الحفظ...' : `حفظ حضور الجلسة (${draftEntries.length})`}
                  </span>
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* SUBVIEW 2: Student Summary & One-Click Certificate */}
      {activeSubView === 'summary' && (
        <div className="flex flex-col gap-3">
          {summaryRows.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--surface)] p-10 text-center text-[var(--muted)] font-bold">
              لا توجد جلسات حضور محفوظة بعد لعرض ملخص التزام الطلاب.
            </div>
          ) : (
            <div className="overflow-x-auto rounded-2xl border border-[var(--border)] bg-[var(--surface)]">
              <table className="w-full text-right border-collapse min-w-[700px]">
                <thead>
                  <tr className="border-b border-[var(--border)] bg-[var(--surface-soft)] text-[0.78rem] font-extrabold text-[var(--muted)]">
                    <th className="py-3 px-4">الطالب</th>
                    <th className="py-3 px-4">الدورة والنوع</th>
                    <th className="py-3 px-3 text-center">الجلسات</th>
                    <th className="py-3 px-3 text-center">حاضر</th>
                    <th className="py-3 px-3 text-center">غائب</th>
                    <th className="py-3 px-3 text-center">بعذر</th>
                    <th className="py-3 px-4">نسبة الالتزام</th>
                    <th className="py-3 px-4 text-center">إجراء</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border)] text-[0.86rem]">
                  {summaryRows.map((row) => {
                    const pct = row.total > 0 ? Math.round((row.present / row.total) * 100) : 0;
                    const barColor =
                      pct >= 80 ? 'bg-[#16a34a]' : pct >= 60 ? 'bg-amber-500' : 'bg-rose-600';
                    return (
                      <tr key={row.key} className="hover:bg-[var(--bg)]/50">
                        <td className="py-3 px-4 font-extrabold text-[var(--ink)]">
                          {row.studentName}
                        </td>
                        <td className="py-3 px-4">
                          <span className="block font-bold text-[var(--ink)]">
                            {row.courseTitle}
                          </span>
                          <span className="text-[0.74rem] font-bold text-[var(--teal)]">
                            {row.courseType === 'online' ? 'أونلاين' : 'وجاهي'}
                          </span>
                        </td>
                        <td className="py-3 px-3 text-center font-extrabold tabular-nums">
                          {row.total}
                        </td>
                        <td className="py-3 px-3 text-center font-extrabold text-[var(--ok)] tabular-nums">
                          {row.present}
                        </td>
                        <td className="py-3 px-3 text-center font-extrabold text-[var(--danger)] tabular-nums">
                          {row.absent}
                        </td>
                        <td className="py-3 px-3 text-center font-extrabold text-amber-600 dark:text-amber-400 tabular-nums">
                          {row.excused}
                        </td>
                        <td className="py-3 px-4 min-w-[140px]">
                          <div className="flex items-center gap-2">
                            <div className="flex-1 h-2 rounded-full bg-[var(--surface-soft)] overflow-hidden">
                              <div className={`h-full rounded-full ${barColor}`} style={{ width: `${pct}%` }} />
                            </div>
                            <span className="text-[0.78rem] font-extrabold tabular-nums w-10 text-left">
                              {pct}%
                            </span>
                          </div>
                        </td>
                        <td className="py-3 px-4 text-center">
                          <button
                            type="button"
                            onClick={() =>
                              onPrefillCertificate({
                                studentUid: row.studentUid,
                                studentName: row.studentName,
                                courseType: row.courseType,
                                courseId: row.courseId,
                                courseTitle: row.courseTitle,
                                specialty: row.specialty,
                                instructorName: row.instructorName,
                              })
                            }
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[var(--teal)] hover:bg-[var(--teal-hover)] text-white text-[0.76rem] font-extrabold transition whitespace-nowrap"
                          >
                            <Award className="w-3.5 h-3.5" />
                            <span>إصدار شهادة</span>
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* SUBVIEW 3: Saved Records History */}
      {activeSubView === 'history' && (
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="inline-flex gap-1.5">
              {(
                [
                  { id: 'all', label: 'الكل' },
                  { id: 'inperson', label: 'وجاهي' },
                  { id: 'online', label: 'أونلاين' },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setFilterType(f.id)}
                  className={`px-3.5 py-1.5 rounded-xl text-[0.8rem] font-extrabold border transition ${
                    filterType === f.id
                      ? 'bg-[var(--teal)] text-white border-[var(--teal)]'
                      : 'bg-[var(--surface)] text-[var(--muted)] border-[var(--border)] hover:border-[var(--teal)]'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            <div className="relative flex-1 max-w-[300px]">
              <Search className="w-4 h-4 text-[var(--muted)] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="بحث بالطالب أو الدورة أو التاريخ..."
                className="w-full pr-9 pl-3 py-2 rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] text-[0.82rem]"
              />
            </div>
          </div>

          {filteredHistory.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--surface)] p-10 text-center text-[var(--muted)] font-bold">
              لا توجد قيود حضور مطابقة للبحث حالياً.
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              {filteredHistory.map((rec) => (
                <div
                  key={rec.id}
                  className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 flex flex-wrap items-center justify-between gap-3"
                >
                  <div className="flex-1 min-w-[220px]">
                    <div className="flex flex-wrap items-center gap-2">
                      <strong className="text-[0.94rem] font-extrabold text-[var(--ink)]">
                        {rec.studentName}
                      </strong>
                      <span className="text-[0.72rem] font-extrabold text-[var(--teal)]">
                        {rec.courseType === 'online' ? 'أونلاين' : 'وجاهي'}
                      </span>
                      <span className="text-[0.76rem] font-semibold text-[var(--muted)] tabular-nums">
                        {rec.sessionDate}
                      </span>
                    </div>
                    <p className="text-[0.82rem] text-[var(--muted)] font-semibold mt-0.5">
                      {rec.courseTitle} — {rec.sessionTitle}
                      {rec.instructorName ? ` · ${rec.instructorName}` : ''}
                    </p>
                    {rec.note && (
                      <p className="text-[0.78rem] text-[var(--ink)]/80 mt-1">ملاحظة: {rec.note}</p>
                    )}
                    <p className="text-[0.72rem] text-[var(--muted)] mt-1">
                      سجّلها: {rec.recordedByName}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <div className="inline-flex rounded-xl border border-[var(--border-strong)] p-0.5 bg-[var(--bg)]">
                      {(['present', 'absent', 'excused'] as const).map((st) => {
                        const active = rec.status === st;
                        const activeClass =
                          st === 'present'
                            ? 'bg-[#16a34a] text-white'
                            : st === 'absent'
                              ? 'bg-rose-600 text-white'
                              : 'bg-amber-500 text-white';
                        return (
                          <button
                            key={st}
                            type="button"
                            onClick={() => void onUpdateAttendanceStatus(rec, st)}
                            className={`px-2.5 py-1 rounded-lg text-[0.74rem] font-extrabold transition ${
                              active ? activeClass : 'text-[var(--muted)] hover:text-[var(--ink)]'
                            }`}
                          >
                            {ATTENDANCE_STATUS_LABELS[st]}
                          </button>
                        );
                      })}
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        if (confirmDeleteId !== rec.id) {
                          setConfirmDeleteId(rec.id);
                          return;
                        }
                        setConfirmDeleteId(null);
                        void onDeleteAttendanceRecord(rec.id);
                      }}
                      className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[0.76rem] font-bold border ${
                        confirmDeleteId === rec.id
                          ? 'bg-rose-600 text-white border-rose-600'
                          : 'bg-[var(--danger-bg)] text-[var(--danger)] border-[var(--danger-border)]'
                      }`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>{confirmDeleteId === rec.id ? 'تأكيد' : 'حذف'}</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Printable Paper Attendance Sheet Modal */}
      {showPrintSheet && (
        <div
          className="fixed inset-0 z-[75] flex items-center justify-center p-4 bg-[#041024]/80 backdrop-blur-sm overflow-y-auto"
          onClick={() => setShowPrintSheet(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-[820px] my-auto bg-white text-slate-900 rounded-2xl p-6 shadow-2xl attendance-print-sheet"
          >
            <div className="flex items-center justify-between gap-3 pb-4 border-b border-slate-300">
              <div>
                <h2 className="text-[1.25rem] font-extrabold text-slate-900">
                  كشف الحضور والغياب — المدرسة الطبية
                </h2>
                <p className="text-[0.86rem] text-slate-600 mt-1">
                  الدورة: <strong>{courseTitle || '................'}</strong> (
                  {courseType === 'inperson' ? 'وجاهي' : 'أونلاين'}) · الجلسة:{' '}
                  <strong>{sessionTitle || '................'}</strong>
                </p>
                <p className="text-[0.84rem] text-slate-600 mt-0.5">
                  التاريخ: <strong className="tabular-nums">{sessionDate}</strong> · المحاضر /
                  الدكتور: <strong>{instructorName || '................'}</strong>
                </p>
              </div>
              <div className="flex items-center gap-2 print:hidden">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0e7490] text-white text-[0.82rem] font-extrabold"
                >
                  <Printer className="w-4 h-4" />
                  <span>طباعة</span>
                </button>
                <button
                  type="button"
                  aria-label="إغلاق الكشف"
                  onClick={() => setShowPrintSheet(false)}
                  className="w-9 h-9 rounded-lg border border-slate-300 inline-flex items-center justify-center text-slate-600"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <table className="w-full mt-4 border-collapse text-right text-[0.86rem]">
              <thead>
                <tr className="bg-slate-100">
                  <th className="border border-slate-400 py-2 px-2 w-10 text-center">#</th>
                  <th className="border border-slate-400 py-2 px-3">اسم الطالب / الطالبة</th>
                  <th className="border border-slate-400 py-2 px-2 w-16 text-center">حاضر</th>
                  <th className="border border-slate-400 py-2 px-2 w-16 text-center">غائب</th>
                  <th className="border border-slate-400 py-2 px-2 w-16 text-center">بعذر</th>
                  <th className="border border-slate-400 py-2 px-3 w-36 text-center">التوقيع</th>
                  <th className="border border-slate-400 py-2 px-3 w-36">ملاحظات</th>
                </tr>
              </thead>
              <tbody>
                {(draftEntries.length > 0
                  ? draftEntries
                  : Array.from({ length: 12 }, (_, i) => ({
                      key: `blank-${i}`,
                      studentUid: '',
                      studentName: '',
                      status: 'present' as AttendanceStatus,
                      note: '',
                    }))
                ).map((entry, idx) => (
                  <tr key={entry.key}>
                    <td className="border border-slate-400 py-2.5 px-2 text-center tabular-nums">
                      {idx + 1}
                    </td>
                    <td className="border border-slate-400 py-2.5 px-3 font-semibold">
                      {entry.studentName}
                    </td>
                    <td className="border border-slate-400 py-2.5 px-2 text-center">☐</td>
                    <td className="border border-slate-400 py-2.5 px-2 text-center">☐</td>
                    <td className="border border-slate-400 py-2.5 px-2 text-center">☐</td>
                    <td className="border border-slate-400 py-2.5 px-3" />
                    <td className="border border-slate-400 py-2.5 px-3 text-[0.78rem]">
                      {entry.note}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="flex items-center justify-between gap-4 mt-8 pt-2 text-[0.84rem] text-slate-700">
              <span>توقيع المحاضر / الدكتور: ________________________</span>
              <span>اعتماد إدارة المدرسة الطبية: ________________________</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
