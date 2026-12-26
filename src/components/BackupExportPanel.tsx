import { useState } from 'react';
import { DatabaseBackup, Download, FileSpreadsheet, HardDriveDownload, ShieldCheck } from 'lucide-react';
import {
  ATTENDANCE_STATUS_LABELS,
  PAYMENT_METHOD_LABELS,
  STATUS_LABELS,
  type AttendanceRecord,
  type AuditLogEntry,
  type BannedUser,
  type CertificateRecord,
  type InPersonCourse,
  type InPersonRegistration,
  type JoinRequest,
  type OnlineCourse,
  type PaymentSettings,
  type StudentReview,
  type UserProfile,
} from '../types';
import { downloadCsvExport, downloadJsonBackup, getTodayStamp } from '../utils/exportBackup';

export interface FullBackupSnapshot {
  users: UserProfile[];
  requests: JoinRequest[];
  inPersonRegs: InPersonRegistration[];
  onlineCourses: OnlineCourse[];
  inPersonCourses: InPersonCourse[];
  certificates: CertificateRecord[];
  attendanceRecords: AttendanceRecord[];
  reviews: StudentReview[];
  auditLogs: AuditLogEntry[];
  moderators: string[];
  bannedUsers: BannedUser[];
  paymentSettings: PaymentSettings;
}

interface BackupExportPanelProps {
  snapshot: FullBackupSnapshot;
  exportedBy: string;
  onRefreshBackupData: () => Promise<FullBackupSnapshot>;
  onNotify: (msg: string) => void;
}

export function BackupExportPanel({
  snapshot,
  exportedBy,
  onRefreshBackupData,
  onNotify,
}: BackupExportPanelProps) {
  const [includeReceiptImages, setIncludeReceiptImages] = useState(true);
  const [busyAction, setBusyAction] = useState<string | null>(null);

  const ensureFreshData = async (): Promise<FullBackupSnapshot> => {
    try {
      return await onRefreshBackupData();
    } catch {
      return snapshot;
    }
  };

  const handleDownloadFullJson = async () => {
    setBusyAction('full');
    try {
      const fresh = await ensureFreshData();
      const sanitizedRequests = includeReceiptImages
        ? fresh.requests
        : fresh.requests.map((r) => ({ ...r, receiptImage: r.receiptImage ? '[omitted]' : '' }));

      const payload = {
        metadata: {
          platform: 'المدرسة الطبية',
          formatVersion: 1,
          exportedAt: new Date().toISOString(),
          exportedBy,
          includesReceiptImages: includeReceiptImages,
          counts: {
            users: fresh.users.length,
            requests: fresh.requests.length,
            inPersonRegs: fresh.inPersonRegs.length,
            onlineCourses: fresh.onlineCourses.length,
            inPersonCourses: fresh.inPersonCourses.length,
            certificates: fresh.certificates.length,
            attendanceRecords: fresh.attendanceRecords.length,
            reviews: fresh.reviews.length,
            auditLogs: fresh.auditLogs.length,
            moderators: fresh.moderators.length,
            bannedUsers: fresh.bannedUsers.length,
          },
        },
        data: {
          users: fresh.users,
          requests: sanitizedRequests,
          inPersonRegs: fresh.inPersonRegs,
          onlineCourses: fresh.onlineCourses,
          inPersonCourses: fresh.inPersonCourses,
          certificates: fresh.certificates,
          attendanceRecords: fresh.attendanceRecords,
          reviews: fresh.reviews,
          auditLogs: fresh.auditLogs,
          moderators: fresh.moderators,
          bannedUsers: fresh.bannedUsers,
          paymentSettings: fresh.paymentSettings,
        },
      };

      const filename = `med-school-backup-${getTodayStamp()}.json`;
      downloadJsonBackup(payload, filename);
      onNotify('تم تنزيل النسخة الاحتياطية الكاملة للموقع بنجاح.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleExportRequestsCsv = async () => {
    setBusyAction('requests');
    try {
      const fresh = await ensureFreshData();
      const headers = [
        'الاسم',
        'البريد الإلكتروني',
        'التخصص',
        'الحالة',
        'طريقة الدفع',
        'رقم المرجع',
        'الدورات المطلوبة',
        'الدورات المفعّلة',
        'مصدر التفعيل',
        'فعّلها / راجعها',
        'وقت التفعيل',
        'ملاحظة الإدارة',
        'تاريخ الطلب',
      ];
      const rows = fresh.requests.map((r) => [
        r.name,
        r.email,
        r.specialty,
        STATUS_LABELS[r.status] || r.status,
        r.paymentMethod ? PAYMENT_METHOD_LABELS[r.paymentMethod] : '',
        r.receiptRef || '',
        (r.requestedCourseIds || []).join(' | '),
        (r.approvedCourseIds || []).join(' | '),
        r.activationSource === 'direct_grant'
          ? 'فتح مباشر من الإدارة'
          : r.activationSource === 'payment_request'
            ? 'طلب دفع'
            : '',
        r.reviewedByName || r.reviewedByEmail || '',
        r.reviewedAtLabel || '',
        r.adminNote || '',
        r.createdAtLabel || '',
      ]);
      downloadCsvExport(headers, rows, `med-school-requests-${getTodayStamp()}.csv`);
      onNotify('تم تصدير سجل الطلاب والطلبات بصيغة Excel/CSV.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleExportCertificatesCsv = async () => {
    setBusyAction('certificates');
    try {
      const fresh = await ensureFreshData();
      const headers = [
        'الرقم التسلسلي',
        'اسم الطالب / الطالبة',
        'الصيغة',
        'نوع الدورة',
        'الدورة',
        'التخصص',
        'تاريخ الإصدار',
        'التقدير',
        'المحاضر / المشرف',
        'أصدرها',
        'الحالة',
      ];
      const rows = fresh.certificates.map((c) => [
        c.certCode,
        c.studentName,
        c.studentGender === 'female' ? 'طالبة' : 'طالب',
        c.courseType === 'online' ? 'أونلاين' : 'وجاهي',
        c.courseTitle,
        c.specialty,
        c.issueDate,
        c.grade,
        c.instructorName,
        c.issuedByName,
        c.revoked ? 'ملغاة' : 'سارية وموثّقة',
      ]);
      downloadCsvExport(headers, rows, `med-school-certificates-${getTodayStamp()}.csv`);
      onNotify('تم تصدير سجل الشهادات بصيغة Excel/CSV.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleExportAttendanceCsv = async () => {
    setBusyAction('attendance');
    try {
      const fresh = await ensureFreshData();
      const headers = [
        'تاريخ الجلسة',
        'عنوان الجلسة',
        'نوع الدورة',
        'الدورة',
        'التخصص',
        'المحاضر / المشرف',
        'اسم الطالب',
        'الحالة',
        'ملاحظة',
        'سجّلها',
      ];
      const rows = fresh.attendanceRecords.map((a) => [
        a.sessionDate,
        a.sessionTitle,
        a.courseType === 'online' ? 'أونلاين' : 'وجاهي',
        a.courseTitle,
        a.specialty,
        a.instructorName,
        a.studentName,
        ATTENDANCE_STATUS_LABELS[a.status] || a.status,
        a.note,
        a.recordedByName,
      ]);
      downloadCsvExport(headers, rows, `med-school-attendance-${getTodayStamp()}.csv`);
      onNotify('تم تصدير سجل الحضور والغياب بصيغة Excel/CSV.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleExportAuditCsv = async () => {
    setBusyAction('audit');
    try {
      const fresh = await ensureFreshData();
      const headers = ['الإجراء', 'المنفّذ', 'البريد الإلكتروني', 'الدور', 'التفاصيل', 'التاريخ والوقت'];
      const rows = fresh.auditLogs.map((l) => [
        l.action,
        l.actorName,
        l.actorEmail,
        l.actorRole === 'admin' ? 'إدارة' : 'مشرف',
        l.details,
        l.createdAtLabel,
      ]);
      downloadCsvExport(headers, rows, `med-school-audit-logs-${getTodayStamp()}.csv`);
      onNotify('تم تصدير سجل التدقيق بصيغة Excel/CSV.');
    } finally {
      setBusyAction(null);
    }
  };

  const counts = [
    { label: 'حسابات الطلاب', count: snapshot.users.length },
    { label: 'طلبات التفعيل', count: snapshot.requests.length },
    { label: 'تسجيلات الوجاهي', count: snapshot.inPersonRegs.length },
    { label: 'الدورات', count: snapshot.onlineCourses.length + snapshot.inPersonCourses.length },
    { label: 'الشهادات', count: snapshot.certificates.length },
    { label: 'قيود الحضور', count: snapshot.attendanceRecords.length },
    { label: 'التقييمات', count: snapshot.reviews.length },
    { label: 'سجل التدقيق', count: snapshot.auditLogs.length },
  ];

  return (
    <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-6 flex flex-col gap-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-[1.16rem] font-extrabold text-[var(--ink)] flex items-center gap-2">
            <DatabaseBackup className="w-5 h-5 text-[var(--teal)]" />
            <span>النسخ الاحتياطي وتصدير بيانات الموقع</span>
          </h2>
          <p className="text-[0.84rem] text-[var(--muted)] mt-1 max-w-[680px] leading-relaxed">
            احفظ نسخة كاملة من جميع بيانات المنصة على جهازك أو في Google Drive بضغطة واحدة (JSON)،
            أو صدّر الجداول بصيغة Excel (CSV) متوافقة مع اللغة العربية.
          </p>
        </div>

        <span className="inline-flex items-center gap-1.5 text-[0.76rem] font-bold text-[var(--ok)] bg-[var(--ok-bg)] border border-[var(--ok-border)] px-3 py-1.5 rounded-xl">
          <ShieldCheck className="w-4 h-4" />
          <span>تصدير محلي آمن من المتصفح</span>
        </span>
      </div>

      {/* Live Dataset Counts */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        {counts.map((c) => (
          <div
            key={c.label}
            className="rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2.5 flex items-center justify-between gap-2"
          >
            <span className="text-[0.78rem] font-bold text-[var(--muted)]">{c.label}</span>
            <strong className="text-[0.98rem] font-extrabold text-[var(--ink)] tabular-nums">
              {c.count}
            </strong>
          </div>
        ))}
      </div>

      {/* Full Backup Action */}
      <div className="rounded-2xl border border-[var(--teal)]/35 bg-[var(--surface-soft)]/60 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex flex-col gap-1.5">
          <strong className="text-[0.98rem] font-extrabold text-[var(--ink)] flex items-center gap-2">
            <HardDriveDownload className="w-4 h-4 text-[var(--teal)]" />
            <span>نسخة احتياطية شاملة لكل الموقع (JSON)</span>
          </strong>
          <p className="text-[0.8rem] text-[var(--muted)] leading-relaxed">
            تضم المستخدمين، الطلبات، الدورات، الشهادات، الحضور والغياب، التقييمات، سجل التدقيق،
            وإعدادات الدفع والمشرفين والحظر في ملف واحد مؤرّخ.
          </p>
          <label className="inline-flex items-center gap-2 text-[0.8rem] font-bold text-[var(--ink)] mt-1 cursor-pointer w-fit">
            <input
              type="checkbox"
              checked={includeReceiptImages}
              onChange={(e) => setIncludeReceiptImages(e.target.checked)}
              className="w-4 h-4 accent-[var(--teal)]"
            />
            <span>تضمين صور إشعارات الدفع داخل النسخة الاحتياطية</span>
          </label>
        </div>

        <button
          type="button"
          disabled={busyAction !== null}
          onClick={() => void handleDownloadFullJson()}
          className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[var(--teal)] hover:bg-[var(--teal-hover)] text-white text-[0.88rem] font-extrabold transition shrink-0 disabled:opacity-60"
        >
          <Download className="w-4 h-4" />
          <span>{busyAction === 'full' ? 'جاري التجهيز...' : 'تنزيل النسخة الكاملة'}</span>
        </button>
      </div>

      {/* Individual Excel/CSV Exports */}
      <div>
        <h3 className="text-[0.9rem] font-extrabold text-[var(--ink)] mb-2.5 flex items-center gap-1.5">
          <FileSpreadsheet className="w-4 h-4 text-[var(--ok)]" />
          <span>تصدير الجداول إلى Excel (CSV باللغة العربية)</span>
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          <button
            type="button"
            disabled={busyAction !== null}
            onClick={() => void handleExportRequestsCsv()}
            className="rounded-xl border border-[var(--border-strong)] bg-[var(--bg)] hover:border-[var(--teal)] px-3.5 py-3 text-right flex flex-col gap-1 transition disabled:opacity-60"
          >
            <strong className="text-[0.84rem] font-extrabold text-[var(--ink)]">
              الطلاب والطلبات
            </strong>
            <span className="text-[0.74rem] text-[var(--muted)]">
              {busyAction === 'requests' ? 'جاري التصدير...' : `${snapshot.requests.length} سجل`}
            </span>
          </button>

          <button
            type="button"
            disabled={busyAction !== null}
            onClick={() => void handleExportCertificatesCsv()}
            className="rounded-xl border border-[var(--border-strong)] bg-[var(--bg)] hover:border-[var(--teal)] px-3.5 py-3 text-right flex flex-col gap-1 transition disabled:opacity-60"
          >
            <strong className="text-[0.84rem] font-extrabold text-[var(--ink)]">
              الشهادات الصادرة
            </strong>
            <span className="text-[0.74rem] text-[var(--muted)]">
              {busyAction === 'certificates'
                ? 'جاري التصدير...'
                : `${snapshot.certificates.length} شهادة`}
            </span>
          </button>

          <button
            type="button"
            disabled={busyAction !== null}
            onClick={() => void handleExportAttendanceCsv()}
            className="rounded-xl border border-[var(--border-strong)] bg-[var(--bg)] hover:border-[var(--teal)] px-3.5 py-3 text-right flex flex-col gap-1 transition disabled:opacity-60"
          >
            <strong className="text-[0.84rem] font-extrabold text-[var(--ink)]">
              الحضور والغياب
            </strong>
            <span className="text-[0.74rem] text-[var(--muted)]">
              {busyAction === 'attendance'
                ? 'جاري التصدير...'
                : `${snapshot.attendanceRecords.length} قيد`}
            </span>
          </button>

          <button
            type="button"
            disabled={busyAction !== null}
            onClick={() => void handleExportAuditCsv()}
            className="rounded-xl border border-[var(--border-strong)] bg-[var(--bg)] hover:border-[var(--teal)] px-3.5 py-3 text-right flex flex-col gap-1 transition disabled:opacity-60"
          >
            <strong className="text-[0.84rem] font-extrabold text-[var(--ink)]">
              سجل التدقيق
            </strong>
            <span className="text-[0.74rem] text-[var(--muted)]">
              {busyAction === 'audit' ? 'جاري التصدير...' : `${snapshot.auditLogs.length} حدث`}
            </span>
          </button>
        </div>
      </div>

      <p className="text-[0.78rem] text-[var(--muted)] leading-relaxed border-t border-[var(--border)] pt-3">
        نصيحة عملية: احفظ نسخة احتياطية كاملة أسبوعياً في مجلد آمن على جهازك أو في Google Drive،
        ولا تشارك الملف مع أي شخص لأنه يحتوي على بيانات الطلاب وسجلات الدفع.
      </p>
    </div>
  );
}
