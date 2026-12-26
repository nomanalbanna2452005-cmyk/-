import { useMemo } from 'react';
import { Award, BarChart3, CheckCircle2, Mail, Star, Users } from 'lucide-react';
import type {
  AttendanceRecord,
  CertificateRecord,
  ContactMessage,
  JoinRequest,
  OnlineCourse,
  StudentReview,
} from '../types';

interface AdminStatsSummaryProps {
  requests: JoinRequest[];
  onlineCourses: OnlineCourse[];
  attendanceRecords: AttendanceRecord[];
  certificates: CertificateRecord[];
  reviews: StudentReview[];
  contactMessages: ContactMessage[];
}

export function AdminStatsSummary({
  requests,
  onlineCourses,
  attendanceRecords,
  certificates,
  reviews,
  contactMessages,
}: AdminStatsSummaryProps) {
  const stats = useMemo(() => {
    const approvedReq = requests.filter((r) => r.status === 'approved').length;
    const pendingReq = requests.filter((r) => r.status === 'pending').length;
    const rejectedReq = requests.filter((r) => r.status === 'rejected').length;

    const courseCounts = new Map<string, number>();
    requests.forEach((req) => {
      const ids = new Set<string>([
        ...(req.requestedCourseIds || []),
        ...(req.approvedCourseIds || []),
      ]);
      ids.forEach((id) => {
        courseCounts.set(id, (courseCounts.get(id) || 0) + 1);
      });
    });

    const topCourses = onlineCourses
      .map((c) => ({
        id: c.id,
        title: c.title,
        count: courseCounts.get(c.id) || 0,
      }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 4);

    const maxCourseCount = Math.max(1, ...topCourses.map((c) => c.count));

    const totalAtt = attendanceRecords.length;
    const presentCount = attendanceRecords.filter((a) => a.status === 'present').length;
    const excusedCount = attendanceRecords.filter((a) => a.status === 'excused').length;
    const absentCount = attendanceRecords.filter((a) => a.status === 'absent').length;
    const attendanceRate = totalAtt > 0 ? Math.round((presentCount / totalAtt) * 100) : 0;

    const activeCerts = certificates.filter((c) => !c.revoked).length;
    const approvedReviews = reviews.filter((r) => r.status === 'approved').length;
    const unreadMsgs = contactMessages.filter((m) => !m.isRead).length;

    return {
      approvedReq,
      pendingReq,
      rejectedReq,
      topCourses,
      maxCourseCount,
      totalAtt,
      presentCount,
      excusedCount,
      absentCount,
      attendanceRate,
      activeCerts,
      approvedReviews,
      unreadMsgs,
    };
  }, [requests, onlineCourses, attendanceRecords, certificates, reviews, contactMessages]);

  return (
    <section
      aria-label="ملخص إحصائي سريع"
      className="grid grid-cols-1 lg:grid-cols-3 gap-4"
    >
      {/* Top Courses Demand */}
      <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <h3 className="text-[0.9rem] font-extrabold text-[var(--ink)] flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-[var(--teal)]" />
            <span>أكثر الدورات طلباً</span>
          </h3>
          <span className="text-[0.72rem] font-bold text-[var(--muted)] tabular-nums">
            {requests.length} طلب
          </span>
        </div>
        <div className="flex flex-col gap-2.5">
          {stats.topCourses.map((c) => {
            const pct = Math.round((c.count / stats.maxCourseCount) * 100);
            return (
              <div key={c.id} className="flex flex-col gap-1">
                <div className="flex items-center justify-between gap-2 text-[0.78rem]">
                  <span className="font-bold text-[var(--ink)] truncate">{c.title}</span>
                  <span className="font-extrabold text-[var(--teal)] tabular-nums shrink-0">
                    {c.count}
                  </span>
                </div>
                <div className="h-2 rounded-full bg-[var(--surface-soft)] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[var(--teal)] transition-all duration-500"
                    style={{ width: `${c.count > 0 ? Math.max(8, pct) : 0}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Attendance & Requests Breakdown */}
      <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <h3 className="text-[0.9rem] font-extrabold text-[var(--ink)] flex items-center gap-2">
            <Users className="w-4 h-4 text-[var(--ok)]" />
            <span>نسبة الحضور والطلبات</span>
          </h3>
          <span className="text-[0.8rem] font-extrabold text-[var(--ok)] tabular-nums">
            {stats.totalAtt > 0 ? `${stats.attendanceRate}% حضور` : 'لا يوجد سجل'}
          </span>
        </div>

        <div className="h-2.5 rounded-full bg-[var(--surface-soft)] overflow-hidden flex">
          {stats.totalAtt > 0 ? (
            <>
              <div
                className="h-full bg-emerald-500 transition-all"
                style={{ width: `${(stats.presentCount / stats.totalAtt) * 100}%` }}
              />
              <div
                className="h-full bg-amber-400 transition-all"
                style={{ width: `${(stats.excusedCount / stats.totalAtt) * 100}%` }}
              />
              <div
                className="h-full bg-rose-500 transition-all"
                style={{ width: `${(stats.absentCount / stats.totalAtt) * 100}%` }}
              />
            </>
          ) : null}
        </div>
        <div className="flex flex-wrap items-center gap-3 text-[0.75rem] font-bold text-[var(--muted)]">
          <span className="inline-flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-emerald-500" /> حاضر ({stats.presentCount})
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-amber-400" /> بعذر ({stats.excusedCount})
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-rose-500" /> غائب ({stats.absentCount})
          </span>
        </div>

        <div className="pt-2 border-t border-[var(--border)] grid grid-cols-3 gap-2 text-center">
          <div className="rounded-xl bg-[var(--ok-bg)] p-2">
            <strong className="block text-[0.98rem] font-extrabold text-[var(--ok)] tabular-nums">
              {stats.approvedReq}
            </strong>
            <span className="text-[0.68rem] font-bold text-[var(--muted)]">مقبول</span>
          </div>
          <div className="rounded-xl bg-amber-500/12 p-2">
            <strong className="block text-[0.98rem] font-extrabold text-amber-600 dark:text-amber-300 tabular-nums">
              {stats.pendingReq}
            </strong>
            <span className="text-[0.68rem] font-bold text-[var(--muted)]">انتظار</span>
          </div>
          <div className="rounded-xl bg-rose-500/10 p-2">
            <strong className="block text-[0.98rem] font-extrabold text-rose-600 dark:text-rose-400 tabular-nums">
              {stats.rejectedReq}
            </strong>
            <span className="text-[0.68rem] font-bold text-[var(--muted)]">مرفوض</span>
          </div>
        </div>
      </div>

      {/* Platform Health Highlights */}
      <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 flex flex-col justify-between gap-3">
        <h3 className="text-[0.9rem] font-extrabold text-[var(--ink)] flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-[var(--teal)]" />
          <span>مؤشرات سريعة</span>
        </h3>
        <div className="grid grid-cols-3 gap-2.5">
          <div className="rounded-xl bg-[var(--surface-soft)] border border-[var(--border)] p-3 text-center">
            <Award className="w-4 h-4 text-amber-500 mx-auto mb-1" />
            <strong className="block text-[1.1rem] font-extrabold text-[var(--ink)] tabular-nums">
              {stats.activeCerts}
            </strong>
            <span className="text-[0.68rem] font-bold text-[var(--muted)]">شهادة سارية</span>
          </div>
          <div className="rounded-xl bg-[var(--surface-soft)] border border-[var(--border)] p-3 text-center">
            <Star className="w-4 h-4 text-sky-500 mx-auto mb-1" />
            <strong className="block text-[1.1rem] font-extrabold text-[var(--ink)] tabular-nums">
              {stats.approvedReviews}
            </strong>
            <span className="text-[0.68rem] font-bold text-[var(--muted)]">تقييم منشور</span>
          </div>
          <div className="rounded-xl bg-[var(--surface-soft)] border border-[var(--border)] p-3 text-center">
            <Mail className="w-4 h-4 text-[var(--teal)] mx-auto mb-1" />
            <strong className="block text-[1.1rem] font-extrabold text-[var(--ink)] tabular-nums">
              {stats.unreadMsgs}
            </strong>
            <span className="text-[0.68rem] font-bold text-[var(--muted)]">رسالة جديدة</span>
          </div>
        </div>
        <p className="text-[0.75rem] text-[var(--muted)] leading-snug">
          يتم تحديث الإحصائيات تلقائياً من سجلات الموقع الحقيقية فور أي تغيير.
        </p>
      </div>
    </section>
  );
}
