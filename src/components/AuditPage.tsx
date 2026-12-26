import { useMemo, useState } from 'react';
import {
  ArrowRight,
  Clock,
  CreditCard,
  Eye,
  FileText,
  Printer,
  Receipt,
  RefreshCw,
  Search,
  ShieldCheck,
  User as UserIcon,
  Users,
  X,
} from 'lucide-react';
import { CATEGORY_SHORT_LABELS } from '../data/siteData';
import {
  OWNER_ADMIN_EMAILS,
  PAYMENT_METHOD_LABELS,
  STATUS_LABELS,
  type AuditLogEntry,
  type InPersonRegistration,
  type JoinRequest,
  type MedicalSpecialty,
  type PaymentMethodId,
  type RequestStatus,
  type UserProfile,
} from '../types';
import { BankOfPalestineIcon, JawwalPayIcon, PalPayIcon } from './Icons';

export interface AuditStudentRow {
  uid: string;
  name: string;
  email: string;
  photo: string;
  phone: string;
  specialty: MedicalSpecialty;
  sources: ('online' | 'inperson' | 'profile')[];
  status: RequestStatus | null;
  isEnrolled: boolean;
  hoursCompleted: number;
  lecturesAttended: number;
  visits: number;
}

interface AuditPageProps {
  loading: boolean;
  users: UserProfile[];
  requests: JoinRequest[];
  inPersonRegs: InPersonRegistration[];
  auditLogs: AuditLogEntry[];
  moderators: string[];
  onBack: () => void;
  onRefresh: () => void;
  onViewStudentProfile: (target: {
    uid: string;
    name: string;
    email: string;
    specialty: MedicalSpecialty;
    status: RequestStatus;
  }) => void;
}

type AuditTab = 'students' | 'invoices' | 'logs';
type InvoiceFilter = 'all' | RequestStatus;

function PaymentIcon({ method }: { method: PaymentMethodId }) {
  if (method === 'jawwalpay') return <JawwalPayIcon className="w-5 h-5" />;
  if (method === 'palpay') return <PalPayIcon className="w-5 h-5" />;
  return <BankOfPalestineIcon className="w-5 h-5" />;
}

function buildInvoiceCode(req: JoinRequest, index: number): string {
  const short = req.id.replace(/[^a-zA-Z0-9]/g, '').slice(0, 4).toUpperCase() || '0000';
  return `INV-${String(index + 1).padStart(3, '0')}-${short}`;
}

export function AuditPage({
  loading,
  users,
  requests,
  inPersonRegs,
  auditLogs,
  moderators,
  onBack,
  onRefresh,
  onViewStudentProfile,
}: AuditPageProps) {
  const [activeTab, setActiveTab] = useState<AuditTab>('students');
  const [search, setSearch] = useState('');
  const [invoiceFilter, setInvoiceFilter] = useState<InvoiceFilter>('all');
  const [logFilter, setLogFilter] = useState<'all' | 'unlock' | 'certs' | 'courses'>('all');
  const [logSearch, setLogSearch] = useState('');
  const [previewImg, setPreviewImg] = useState<{ src: string; title: string } | null>(null);
  const [selectedInvoice, setSelectedInvoice] = useState<{ req: JoinRequest; code: string } | null>(
    null,
  );

  // Deduplicate enrolled students strictly (excludes Owners & Admins — only counts students with an opened/approved course)
  const students = useMemo<AuditStudentRow[]>(() => {
    const staffEmails = new Set<string>([
      ...OWNER_ADMIN_EMAILS.map((e) => e.toLowerCase()),
      ...moderators.map((e) => e.toLowerCase()),
    ]);
    const map = new Map<string, AuditStudentRow>();

    for (const u of users) {
      const emailLower = (u.email || '').trim().toLowerCase();
      if (emailLower && staffEmails.has(emailLower)) continue;
      map.set(u.uid, {
        uid: u.uid,
        name: u.name || 'طالب',
        email: emailLower,
        photo: u.photo || '',
        phone: u.phone || '',
        specialty: u.specialty,
        sources: ['profile'],
        status: null,
        isEnrolled: false,
        hoursCompleted: u.hoursCompleted ?? 0,
        lecturesAttended: u.lecturesAttended ?? 0,
        visits: u.visits ?? 0,
      });
    }

    for (const r of requests) {
      const emailLower = (r.email || '').trim().toLowerCase();
      if (emailLower && staffEmails.has(emailLower)) continue;
      const existing = map.get(r.uid);
      if (existing) {
        if (!existing.sources.includes('online')) existing.sources.push('online');
        existing.email = emailLower || existing.email;
        existing.status = r.status;
        if (r.status === 'approved') existing.isEnrolled = true;
        if (!existing.name || existing.name === 'طالب') existing.name = r.name;
        existing.specialty = existing.specialty || r.specialty;
      } else {
        map.set(r.uid, {
          uid: r.uid,
          name: r.name || 'طالب',
          email: emailLower,
          photo: '',
          phone: '',
          specialty: r.specialty,
          sources: ['online'],
          status: r.status,
          isEnrolled: r.status === 'approved',
          hoursCompleted: 0,
          lecturesAttended: 0,
          visits: 0,
        });
      }
    }

    for (const reg of inPersonRegs) {
      const existing = map.get(reg.uid);
      if (existing) {
        if (!existing.sources.includes('inperson')) existing.sources.push('inperson');
        if (!existing.phone) existing.phone = reg.phone;
        if (!existing.name || existing.name === 'طالب') existing.name = reg.name;
        if (!existing.status) existing.status = reg.status;
        if (reg.status === 'approved') existing.isEnrolled = true;
      } else {
        // Skip if reg uid belongs to staff
        const userObj = users.find((u) => u.uid === reg.uid);
        const userEmail = (userObj?.email || '').trim().toLowerCase();
        if (userEmail && staffEmails.has(userEmail)) continue;
        map.set(reg.uid, {
          uid: reg.uid,
          name: reg.name || 'طالب',
          email: userEmail,
          photo: userObj?.photo || '',
          phone: reg.phone || '',
          specialty: userObj?.specialty || 'التمريض والعناية السريرية',
          sources: ['inperson'],
          status: reg.status,
          isEnrolled: reg.status === 'approved',
          hoursCompleted: 0,
          lecturesAttended: 0,
          visits: 0,
        });
      }
    }

    return [...map.values()]
      .filter((s) => s.isEnrolled && !(s.email && staffEmails.has(s.email)))
      .sort((a, b) => a.name.localeCompare(b.name, 'ar'));
  }, [users, requests, inPersonRegs, moderators]);

  const filteredStudents = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return students;
    return students.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.email.toLowerCase().includes(q) ||
        s.phone.toLowerCase().includes(q) ||
        s.specialty.toLowerCase().includes(q),
    );
  }, [students, search]);

  const indexedInvoices = useMemo(
    () =>
      requests.map((req, idx) => ({
        req,
        code: buildInvoiceCode(req, idx),
      })),
    [requests],
  );

  const filteredInvoices = useMemo(() => {
    if (invoiceFilter === 'all') return indexedInvoices;
    return indexedInvoices.filter((item) => item.req.status === invoiceFilter);
  }, [indexedInvoices, invoiceFilter]);

  const filteredLogs = useMemo(() => {
    const q = logSearch.trim().toLowerCase();
    return auditLogs.filter((log) => {
      const a = log.action || '';
      const d = log.details || '';
      if (logFilter === 'unlock') {
        if (!/فتح|تفعيل|انضمام|رفض طلب|إعادة طلب/.test(a)) return false;
      } else if (logFilter === 'certs') {
        if (!/شهادة/.test(a)) return false;
      } else if (logFilter === 'courses') {
        if (!/دورة/.test(a) || /فتح دورة|تفعيل/.test(a)) return false;
      }
      if (!q) return true;
      return (
        a.toLowerCase().includes(q) ||
        d.toLowerCase().includes(q) ||
        log.actorName.toLowerCase().includes(q) ||
        log.actorEmail.toLowerCase().includes(q)
      );
    });
  }, [auditLogs, logFilter, logSearch]);

  const approvedCount = requests.filter((r) => r.status === 'approved').length;
  const pendingCount = requests.filter((r) => r.status === 'pending').length;

  return (
    <section className="max-w-[1200px] mx-auto px-4 sm:px-6 py-8 sm:py-10 animate-modal-enter">
      {/* Top Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[var(--surface)] border border-[var(--border)] text-[var(--ink)] text-[0.88rem] font-bold hover:border-[var(--teal)] hover:text-[var(--teal)] transition"
          >
            <ArrowRight className="w-4 h-4" />
            <span>العودة للرئيسية</span>
          </button>
          <div>
            <h1 className="text-[1.4rem] sm:text-[1.65rem] font-extrabold text-[var(--ink)] leading-tight">
              سجل تدقيق المشرفين والفواتير
            </h1>
            <p className="text-[0.84rem] text-[var(--muted)]">
              لوحة خاصة بمديري الموقع والمشرفين لمتابعة الطلاب المسجلين وطلبات الدفع وسجل العمليات.
            </p>
          </div>
        </div>

        <button
          type="button"
          disabled={loading}
          onClick={onRefresh}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[var(--teal)] hover:bg-[var(--teal-hover)] text-white text-[0.86rem] font-bold disabled:opacity-60 transition"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          <span>تحديث السجلات</span>
        </button>
      </div>

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 mb-6">
        <div className="rounded-2xl bg-[var(--surface)] border border-[var(--border)] p-4 flex items-center gap-3.5 shadow-sm">
          <span className="w-11 h-11 rounded-xl bg-[var(--ok-bg)] border border-[var(--ok-border)] text-[var(--ok)] inline-flex items-center justify-center shrink-0">
            <Users className="w-5 h-5" />
          </span>
          <div className="min-w-0">
            <span className="block text-[0.76rem] font-bold text-[var(--muted)]">
              عدد الطلاب المسجلين
            </span>
            <strong className="text-[1.45rem] font-extrabold text-[var(--ink)] tabular-nums leading-tight">
              {students.length}
            </strong>
          </div>
        </div>

        <div className="rounded-2xl bg-[var(--surface)] border border-[var(--border)] p-4 flex items-center gap-3.5 shadow-sm">
          <span className="w-11 h-11 rounded-xl bg-[var(--surface-soft)] border border-[var(--border)] text-[var(--teal)] inline-flex items-center justify-center shrink-0">
            <CreditCard className="w-5 h-5" />
          </span>
          <div className="min-w-0">
            <span className="block text-[0.76rem] font-bold text-[var(--muted)]">
              إجمالي طلبات الدفع
            </span>
            <strong className="text-[1.45rem] font-extrabold text-[var(--ink)] tabular-nums leading-tight">
              {requests.length}
            </strong>
            <span className="block text-[0.72rem] font-semibold text-[var(--warn)]">
              {pendingCount} قيد المراجعة
            </span>
          </div>
        </div>

        <div className="rounded-2xl bg-[var(--surface)] border border-[var(--border)] p-4 flex items-center gap-3.5 shadow-sm">
          <span className="w-11 h-11 rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-emerald-700 dark:text-emerald-300 inline-flex items-center justify-center shrink-0">
            <Receipt className="w-5 h-5" />
          </span>
          <div className="min-w-0">
            <span className="block text-[0.76rem] font-bold text-[var(--muted)]">
              الفواتير المعتمدة
            </span>
            <strong className="text-[1.45rem] font-extrabold text-[var(--ink)] tabular-nums leading-tight">
              {approvedCount}
            </strong>
          </div>
        </div>

        <div className="rounded-2xl bg-[var(--surface)] border border-[var(--border)] p-4 flex items-center gap-3.5 shadow-sm">
          <span className="w-11 h-11 rounded-xl bg-[var(--surface-soft)] border border-[var(--border)] text-[var(--ink)] inline-flex items-center justify-center shrink-0">
            <ShieldCheck className="w-5 h-5" />
          </span>
          <div className="min-w-0">
            <span className="block text-[0.76rem] font-bold text-[var(--muted)]">
              عمليات التدقيق
            </span>
            <strong className="text-[1.45rem] font-extrabold text-[var(--ink)] tabular-nums leading-tight">
              {auditLogs.length}
            </strong>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div
        role="tablist"
        aria-label="أقسام سجل التدقيق"
        className="inline-flex flex-wrap gap-1.5 p-1.5 rounded-2xl bg-[var(--surface-soft)] border border-[var(--border)] mb-5"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'students'}
          onClick={() => setActiveTab('students')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-[0.86rem] font-bold transition ${
            activeTab === 'students'
              ? 'bg-[var(--surface)] text-[var(--ink)] shadow-sm'
              : 'text-[var(--muted)] hover:text-[var(--ink)]'
          }`}
        >
          <Users className="w-4 h-4" />
          <span>الطلاب المسجلون ({students.length})</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'invoices'}
          onClick={() => setActiveTab('invoices')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-[0.86rem] font-bold transition ${
            activeTab === 'invoices'
              ? 'bg-[var(--surface)] text-[var(--ink)] shadow-sm'
              : 'text-[var(--muted)] hover:text-[var(--ink)]'
          }`}
        >
          <Receipt className="w-4 h-4" />
          <span>طلبات الدفع والفواتير ({requests.length})</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'logs'}
          onClick={() => setActiveTab('logs')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-[0.86rem] font-bold transition ${
            activeTab === 'logs'
              ? 'bg-[var(--surface)] text-[var(--ink)] shadow-sm'
              : 'text-[var(--muted)] hover:text-[var(--ink)]'
          }`}
        >
          <FileText className="w-4 h-4" />
          <span>سجل تدقيق المشرفين ({auditLogs.length})</span>
        </button>
      </div>

      {/* Tab Panel: Students */}
      {activeTab === 'students' && (
        <div className="rounded-[20px] border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-6 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <h2 className="text-[1.12rem] font-extrabold text-[var(--ink)]">
              قائمة الطلاب المسجلين وأسمائهم
            </h2>
            <div className="relative w-full sm:w-[280px]">
              <Search className="w-4 h-4 text-[var(--muted)] absolute top-1/2 -translate-y-1/2 right-3 pointer-events-none" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="بحث بالاسم أو البريد أو التخصص..."
                className="w-full pr-9 pl-3 py-2 rounded-xl border border-[var(--border-strong)] bg-[var(--bg)] text-[0.84rem]"
              />
            </div>
          </div>

          {filteredStudents.length === 0 ? (
            <p className="text-center text-[var(--muted)] py-8 font-semibold">
              {students.length === 0
                ? 'لا يوجد طلاب مسجّلون في الدورات بعد — بمجرد فتح دورة لطالب أو قبول طلبه يُضاف هنا تلقائياً.'
                : 'لا توجد نتائج مطابقة للبحث.'}
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-right border-collapse min-w-[680px]">
                <thead>
                  <tr className="border-b border-[var(--border)] text-[0.78rem] font-extrabold text-[var(--muted)]">
                    <th className="py-3 px-3">#</th>
                    <th className="py-3 px-3">الطالب</th>
                    <th className="py-3 px-3">الهاتف</th>
                    <th className="py-3 px-3">التخصص</th>
                    <th className="py-3 px-3">المصدر</th>
                    <th className="py-3 px-3">الساعات / المحاضرات</th>
                    <th className="py-3 px-3">الإجراء</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border)] text-[0.86rem]">
                  {filteredStudents.map((s, idx) => (
                    <tr key={s.uid} className="hover:bg-[var(--bg)] transition">
                      <td className="py-3 px-3 text-[var(--muted)] font-bold tabular-nums">
                        {idx + 1}
                      </td>
                      <td className="py-3 px-3">
                        <div className="flex items-center gap-2.5">
                          <span className="w-9 h-9 rounded-full border border-[var(--border-strong)] bg-[var(--ok-bg)] text-[var(--ok)] inline-flex items-center justify-center shrink-0 overflow-hidden font-extrabold text-[0.76rem]">
                            {s.photo ? (
                              <img
                                src={s.photo}
                                alt={s.name}
                                className="w-full h-full object-cover"
                                referrerPolicy="no-referrer"
                              />
                            ) : (
                              (s.name || 'ط').slice(0, 2).toUpperCase()
                            )}
                          </span>
                          <div className="min-w-0">
                            <div className="font-extrabold text-[var(--ink)] truncate">{s.name}</div>
                            {s.email && (
                              <div dir="ltr" className="text-[0.72rem] text-[var(--muted)] text-right truncate">
                                {s.email}
                              </div>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-3 text-[var(--muted)] text-[0.8rem]">
                        {s.phone ? (
                          <div dir="ltr" className="text-right">
                            {s.phone}
                          </div>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td className="py-3 px-3 font-bold text-[var(--ink)]">
                        {CATEGORY_SHORT_LABELS[s.specialty]}
                      </td>
                      <td className="py-3 px-3">
                        <div className="flex flex-wrap gap-1">
                          {s.sources.includes('online') && (
                            <span className="px-2 py-0.5 rounded-md bg-[var(--ok-bg)] border border-[var(--ok-border)] text-[var(--ok)] text-[0.72rem] font-extrabold">
                              أونلاين
                            </span>
                          )}
                          {s.sources.includes('inperson') && (
                            <span className="px-2 py-0.5 rounded-md bg-emerald-500/10 border border-emerald-500/25 text-emerald-700 dark:text-emerald-300 text-[0.72rem] font-extrabold">
                              وجاهي
                            </span>
                          )}
                          {!s.sources.includes('online') && !s.sources.includes('inperson') && (
                            <span className="px-2 py-0.5 rounded-md bg-[var(--surface-soft)] border border-[var(--border)] text-[var(--muted)] text-[0.72rem] font-bold">
                              حساب
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-3 px-3 text-[0.82rem] font-bold tabular-nums">
                        {s.hoursCompleted} س / {s.lecturesAttended} م
                      </td>
                      <td className="py-3 px-3">
                        <button
                          type="button"
                          onClick={() =>
                            onViewStudentProfile({
                              uid: s.uid,
                              name: s.name,
                              email: s.email,
                              specialty: s.specialty,
                              status: s.status || 'pending',
                            })
                          }
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[var(--surface-soft)] border border-[var(--border-strong)] text-[var(--ink)] text-[0.78rem] font-bold hover:border-[var(--teal)] transition whitespace-nowrap"
                        >
                          <UserIcon className="w-3.5 h-3.5 text-[var(--teal)]" />
                          <span>عرض الملف</span>
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Tab Panel: Payment Requests & Invoices */}
      {activeTab === 'invoices' && (
        <div className="rounded-[20px] border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-6 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <h2 className="text-[1.12rem] font-extrabold text-[var(--ink)]">
              سجل الفواتير وطلبات الدفع
            </h2>
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  ['all', 'الكل'],
                  ['approved', 'معتمدة'],
                  ['pending', 'قيد المراجعة'],
                  ['rejected', 'مرفوضة'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setInvoiceFilter(key)}
                  className={`px-3 py-1.5 rounded-lg text-[0.78rem] font-bold border transition ${
                    invoiceFilter === key
                      ? 'bg-[var(--teal)] text-white border-[var(--teal)]'
                      : 'bg-[var(--bg)] text-[var(--muted)] border-[var(--border)] hover:text-[var(--ink)]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {filteredInvoices.length === 0 ? (
            <p className="text-center text-[var(--muted)] py-8 font-semibold">
              لا توجد فواتير أو طلبات دفع ضمن هذا التصنيف.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-right border-collapse min-w-[760px]">
                <thead>
                  <tr className="border-b border-[var(--border)] text-[0.78rem] font-extrabold text-[var(--muted)]">
                    <th className="py-3 px-3">رقم الفاتورة</th>
                    <th className="py-3 px-3">اسم الطالب</th>
                    <th className="py-3 px-3">طريقة الدفع</th>
                    <th className="py-3 px-3">رقم العملية</th>
                    <th className="py-3 px-3">التاريخ</th>
                    <th className="py-3 px-3">فتحها / وقت التفعيل</th>
                    <th className="py-3 px-3">الحالة</th>
                    <th className="py-3 px-3">الإيصال / الطباعة</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border)] text-[0.85rem]">
                  {filteredInvoices.map(({ req, code }) => (
                    <tr key={req.id} className="hover:bg-[var(--bg)] transition">
                      <td
                        dir="ltr"
                        className="py-3 px-3 font-extrabold text-[var(--ink)] text-right tabular-nums whitespace-nowrap"
                      >
                        {code}
                      </td>
                      <td className="py-3 px-3">
                        <strong className="block font-extrabold text-[var(--ink)]">
                          {req.name}
                        </strong>
                        <span className="text-[0.76rem] text-[var(--muted)]">
                          {CATEGORY_SHORT_LABELS[req.specialty]}
                        </span>
                      </td>
                      <td className="py-3 px-3">
                        {req.paymentMethod ? (
                          <div className="inline-flex items-center gap-2 font-bold">
                            <PaymentIcon method={req.paymentMethod} />
                            <span>{PAYMENT_METHOD_LABELS[req.paymentMethod]}</span>
                          </div>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td dir="ltr" className="py-3 px-3 font-semibold text-right tabular-nums">
                        {req.receiptRef || '—'}
                      </td>
                      <td className="py-3 px-3 text-[var(--muted)] whitespace-nowrap text-[0.78rem]">
                        {req.createdAtLabel || '—'}
                      </td>
                      <td className="py-3 px-3 text-[0.78rem]">
                        {req.reviewedByName ? (
                          <div className="flex flex-col leading-snug">
                            <strong className="font-bold text-[var(--ink)]">{req.reviewedByName}</strong>
                            <span className="text-[0.72rem] text-[var(--muted)] tabular-nums">
                              {req.reviewedAtLabel || '—'}
                            </span>
                          </div>
                        ) : (
                          <span className="text-[var(--muted)]">—</span>
                        )}
                      </td>
                      <td className="py-3 px-3">
                        <span
                          className={`inline-block px-2.5 py-1 rounded-lg text-[0.74rem] font-extrabold whitespace-nowrap ${
                            req.status === 'approved'
                              ? 'bg-[var(--ok-bg)] text-[var(--ok)] border border-[var(--ok-border)]'
                              : req.status === 'rejected'
                                ? 'bg-[var(--danger-bg)] text-[var(--danger)] border border-[var(--danger-border)]'
                                : 'bg-[var(--warn-bg)] text-[var(--warn)] border border-[var(--warn-border)]'
                          }`}
                        >
                          {STATUS_LABELS[req.status]}
                        </span>
                      </td>
                      <td className="py-3 px-3">
                        <div className="flex items-center gap-1.5">
                          {req.receiptImage && (
                            <button
                              type="button"
                              onClick={() =>
                                setPreviewImg({
                                  src: req.receiptImage || '',
                                  title: `إشعار الفاتورة ${code} — ${req.name}`,
                                })
                              }
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[var(--ok-bg)] border border-[var(--ok-border)] text-[var(--ok)] text-[0.74rem] font-bold whitespace-nowrap"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              <span>الإشعار</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setSelectedInvoice({ req, code })}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[var(--surface-soft)] border border-[var(--border-strong)] text-[var(--ink)] text-[0.74rem] font-bold whitespace-nowrap hover:border-[var(--teal)]"
                          >
                            <Printer className="w-3.5 h-3.5" />
                            <span>فاتورة</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Tab Panel: Immutable Moderator Audit Logs */}
      {activeTab === 'logs' && (
        <div className="rounded-[20px] border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-6 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <h2 className="text-[1.12rem] font-extrabold text-[var(--ink)]">
              سجل تدقيق عمليات المديرين والمشرفين ({filteredLogs.length})
            </h2>
            <span className="text-[0.78rem] font-bold text-[var(--muted)]">
              سجل غير قابل للتعديل أو الحذف
            </span>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  ['all', 'الكل'],
                  ['unlock', 'فتح وتفعيل دورات'],
                  ['certs', 'الشهادات'],
                  ['courses', 'إدارة الدورات'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setLogFilter(key)}
                  className={`px-3 py-1.5 rounded-lg text-[0.78rem] font-bold border transition ${
                    logFilter === key
                      ? 'bg-[var(--teal)] text-white border-[var(--teal)]'
                      : 'bg-[var(--bg)] text-[var(--muted)] border-[var(--border)] hover:text-[var(--ink)]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            <div className="relative flex-1 min-w-[200px] max-w-[300px]">
              <Search className="w-4 h-4 text-[var(--muted)] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={logSearch}
                onChange={(e) => setLogSearch(e.target.value)}
                placeholder="بحث باسم الأدمن أو الطالب أو الدورة..."
                className="w-full pr-9 pl-3 py-2 rounded-xl border border-[var(--border-strong)] bg-[var(--bg)] text-[0.82rem]"
              />
            </div>
          </div>

          {filteredLogs.length === 0 ? (
            <p className="text-center text-[var(--muted)] py-8 font-semibold">
              {auditLogs.length === 0
                ? 'لا توجد عمليات مسجلة بعد — ستظهر هنا كل عملية فتح دورة أو موافقة أو رفض أو تعديل يقوم بها المشرفون تلقائياً.'
                : 'لا توجد نتائج مطابقة للبحث أو التصنيف المحدد.'}
            </p>
          ) : (
            <div className="flex flex-col gap-2.5">
              {filteredLogs.map((log) => (
                <div
                  key={log.id}
                  className="flex flex-wrap items-start justify-between gap-3 p-4 rounded-2xl border border-[var(--border)] bg-[var(--bg)]"
                >
                  <div className="flex items-start gap-3 min-w-0 flex-1">
                    <span className="w-9 h-9 rounded-xl bg-[var(--ok-bg)] border border-[var(--ok-border)] text-[var(--ok)] inline-flex items-center justify-center shrink-0 mt-0.5">
                      <ShieldCheck className="w-4 h-4" />
                    </span>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <strong className="text-[0.94rem] font-extrabold text-[var(--ink)]">
                          {log.action}
                        </strong>
                        <span
                          className={`px-2 py-0.5 rounded-md text-[0.7rem] font-extrabold leading-none ${
                            log.actorRole === 'admin'
                              ? 'bg-amber-600 text-white'
                              : 'bg-[var(--teal)] text-white'
                          }`}
                        >
                          {log.actorRole === 'admin' ? 'Owner' : 'Admin'}
                        </span>
                      </div>
                      {log.details && (
                        <p className="text-[0.84rem] text-[var(--ink)]/85 mt-0.5">{log.details}</p>
                      )}
                      <div className="text-[0.76rem] text-[var(--muted)] mt-1 flex flex-wrap items-center gap-x-2">
                        <span>المنفّذ: {log.actorName}</span>
                        <span aria-hidden="true">·</span>
                        <span dir="ltr">{log.actorEmail}</span>
                      </div>
                    </div>
                  </div>
                  <div className="inline-flex items-center gap-1.5 text-[0.76rem] font-bold text-[var(--muted)] shrink-0">
                    <Clock className="w-3.5 h-3.5" />
                    <span>{log.createdAtLabel || 'الآن'}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Printable In-App Invoice Modal */}
      {selectedInvoice && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#081e42]/70 backdrop-blur-sm"
          onClick={() => setSelectedInvoice(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-[520px] rounded-[20px] border border-[var(--border)] bg-[var(--surface)] text-[var(--ink)] p-6 shadow-2xl animate-modal-enter"
          >
            <button
              type="button"
              aria-label="إغلاق"
              onClick={() => setSelectedInvoice(null)}
              className="absolute top-4 left-4 w-9 h-9 rounded-[10px] inline-flex items-center justify-center bg-[var(--surface-soft)] border border-[var(--border)] text-[var(--muted)] print:hidden"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="border-b border-[var(--border)] pb-4 mb-4">
              <div className="text-[1.15rem] font-extrabold text-[var(--ink)]">
                فاتورة تسجيل — المدرسة الطبية
              </div>
              <div dir="ltr" className="text-[0.84rem] font-bold text-[var(--teal)] text-right mt-1">
                {selectedInvoice.code}
              </div>
            </div>

            <div className="flex flex-col gap-2.5 text-[0.88rem]">
              <div className="flex justify-between gap-2">
                <span className="text-[var(--muted)] font-semibold">اسم الطالب</span>
                <strong className="font-extrabold">{selectedInvoice.req.name}</strong>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[var(--muted)] font-semibold">البريد الإلكتروني</span>
                <strong dir="ltr" className="font-bold">
                  {selectedInvoice.req.email}
                </strong>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[var(--muted)] font-semibold">التخصص</span>
                <strong className="font-bold">{selectedInvoice.req.specialty}</strong>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[var(--muted)] font-semibold">طريقة الدفع</span>
                <strong className="font-bold">
                  {selectedInvoice.req.paymentMethod
                    ? PAYMENT_METHOD_LABELS[selectedInvoice.req.paymentMethod]
                    : '—'}
                </strong>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[var(--muted)] font-semibold">رقم العملية</span>
                <strong dir="ltr" className="font-bold tabular-nums">
                  {selectedInvoice.req.receiptRef || '—'}
                </strong>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[var(--muted)] font-semibold">تاريخ الطلب</span>
                <strong className="font-bold tabular-nums">{selectedInvoice.req.createdAtLabel || '—'}</strong>
              </div>
              {selectedInvoice.req.reviewedByName && (
                <div className="flex justify-between gap-2">
                  <span className="text-[var(--muted)] font-semibold">تم الفتح / المراجعة بواسطة</span>
                  <strong className="font-bold text-left">
                    {selectedInvoice.req.reviewedByName}
                    {selectedInvoice.req.reviewedByEmail ? (
                      <span dir="ltr" className="block text-[0.74rem] text-[var(--muted)] font-semibold">
                        {selectedInvoice.req.reviewedByEmail}
                      </span>
                    ) : null}
                  </strong>
                </div>
              )}
              {selectedInvoice.req.reviewedAtLabel && (
                <div className="flex justify-between gap-2">
                  <span className="text-[var(--muted)] font-semibold">وقت التفعيل / المراجعة</span>
                  <strong className="font-bold tabular-nums">{selectedInvoice.req.reviewedAtLabel}</strong>
                </div>
              )}
              {selectedInvoice.req.adminNote && (
                <div className="flex justify-between gap-2">
                  <span className="text-[var(--muted)] font-semibold">ملاحظة الإدارة</span>
                  <strong className="font-bold text-left max-w-[60%]">{selectedInvoice.req.adminNote}</strong>
                </div>
              )}
              <div className="flex justify-between gap-2 pt-2 border-t border-[var(--border)]">
                <span className="text-[var(--muted)] font-semibold">حالة الاعتماد</span>
                <strong
                  className={
                    selectedInvoice.req.status === 'approved'
                      ? 'text-[var(--ok)] font-extrabold'
                      : selectedInvoice.req.status === 'rejected'
                        ? 'text-[var(--danger)] font-extrabold'
                        : 'text-[var(--warn)] font-extrabold'
                  }
                >
                  {STATUS_LABELS[selectedInvoice.req.status]}
                </strong>
              </div>
            </div>

            <div className="flex gap-2.5 mt-5 print:hidden">
              <button
                type="button"
                onClick={() => window.print()}
                className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 rounded-xl bg-[var(--teal)] hover:bg-[var(--teal-hover)] text-white font-bold text-[0.88rem]"
              >
                <Printer className="w-4 h-4" />
                <span>طباعة الفاتورة</span>
              </button>
              <button
                type="button"
                onClick={() => setSelectedInvoice(null)}
                className="px-5 py-2.5 rounded-xl bg-[var(--bg)] border border-[var(--border)] font-bold text-[0.88rem]"
              >
                إغلاق
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Receipt Image Lightbox */}
      {previewImg && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm"
          onClick={() => setPreviewImg(null)}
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
    </section>
  );
}
