import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { doc, getDoc } from 'firebase/firestore';
import { Award, CheckCircle2, Search, ShieldAlert, ShieldCheck } from 'lucide-react';
import { db } from '../firebase';
import type { CertificateCourseType, CertificateRecord, MedicalSpecialty } from '../types';
import { CertificateCard } from './CertificateCard';

interface CertificateVerifyPageProps {
  initialCode?: string;
  onNotify?: (msg: string) => void;
}

export function CertificateVerifyPage({ initialCode = '', onNotify }: CertificateVerifyPageProps) {
  const [codeInput, setCodeInput] = useState(initialCode);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<CertificateRecord | null>(null);

  const runVerify = useCallback(async (raw: string) => {
    const cleaned = raw.trim().toUpperCase().replace(/[^A-Z0-9-]/g, '');
    if (cleaned.length < 6) {
      setError('يرجى إدخال رمز شهادة صحيح (مثال: MS-2026-AB12CD).');
      setResult(null);
      setSearched(false);
      return;
    }
    setLoading(true);
    setError('');
    setSearched(true);
    try {
      const snap = await getDoc(doc(db, 'certificates', cleaned));
      if (!snap.exists()) {
        setResult(null);
        return;
      }
      const d = snap.data();
      setResult({
        certCode: String(d.certCode || snap.id),
        studentUid: String(d.studentUid || ''),
        studentName: String(d.studentName || ''),
        studentGender:
          d.studentGender === 'female' ? 'female' : d.studentGender === 'male' ? 'male' : undefined,
        courseId: String(d.courseId || ''),
        courseTitle: String(d.courseTitle || ''),
        courseType: (d.courseType === 'inperson' ? 'inperson' : 'online') as CertificateCourseType,
        specialty: String(d.specialty || '') as MedicalSpecialty,
        issueDate: String(d.issueDate || ''),
        grade: String(d.grade || ''),
        instructorName: String(d.instructorName || ''),
        issuedByUid: String(d.issuedByUid || ''),
        issuedByName: String(d.issuedByName || ''),
        revoked: Boolean(d.revoked),
      });
    } catch {
      setError('تعذّر التحقق من الشهادة الآن، يرجى التأكد من صحة الرمز والمحاولة مجدداً.');
      setResult(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (initialCode) {
      setCodeInput(initialCode);
      void runVerify(initialCode);
    }
  }, [initialCode, runVerify]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void runVerify(codeInput);
  };

  return (
    <section className="max-w-[960px] mx-auto px-6 py-12 sm:py-16 flex flex-col gap-6">
      <div className="text-center flex flex-col items-center gap-2">
        <span className="w-12 h-12 rounded-2xl bg-[var(--ok-bg)] border border-[var(--ok-border)] text-[var(--ok)] inline-flex items-center justify-center">
          <ShieldCheck className="w-6 h-6" />
        </span>
        <h1 className="text-[clamp(1.6rem,3vw,2.15rem)] font-extrabold text-[var(--ink)]">
          التحقق من صحة الشهادات
        </h1>
        <p className="text-[0.94rem] text-[var(--muted)] max-w-[52ch]">
          أدخل الرقم التسلسلي المطبوع على الشهادة (أو امسح رمز QR) للتحقق الفوري من شهادات الدورات الإلكترونية والوجاهية الصادرة عن المدرسة الطبية.
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="flex flex-col sm:flex-row gap-2.5 p-4 rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-sm"
      >
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[var(--muted)] absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            dir="ltr"
            value={codeInput}
            onChange={(e) => setCodeInput(e.target.value.toUpperCase())}
            placeholder="MS-2026-XXXXXX"
            maxLength={32}
            className="w-full pr-10 pl-4 py-3 rounded-xl border border-[var(--border-strong)] bg-[var(--bg)] dark:bg-[#071324] font-bold text-[0.96rem] tracking-wider text-center sm:text-left"
          />
        </div>
        <button
          type="submit"
          disabled={loading}
          className="px-6 py-3 rounded-xl bg-[var(--teal)] hover:bg-[var(--teal-hover)] text-white font-extrabold text-[0.92rem] whitespace-nowrap transition disabled:opacity-60"
        >
          {loading ? 'جاري التحقق...' : 'تحقق الآن'}
        </button>
      </form>

      {error && (
        <div className="p-4 rounded-xl bg-[var(--danger-bg)] border border-[var(--danger-border)] text-[var(--danger)] text-[0.88rem] font-bold text-center">
          {error}
        </div>
      )}

      {searched && !loading && !error && !result && (
        <div className="p-8 rounded-2xl border border-[var(--danger-border)] bg-[var(--danger-bg)]/50 text-center flex flex-col items-center gap-2">
          <ShieldAlert className="w-10 h-10 text-[var(--danger)]" />
          <strong className="text-[1.08rem] font-extrabold text-[var(--ink)]">
            لم يتم العثور على شهادة بهذا الرمز
          </strong>
          <p className="text-[0.86rem] text-[var(--muted)] max-w-[44ch]">
            تأكد من كتابة الرقم التسلسلي كما يظهر على الشهادة بدون مسافات، أو تواصل معنا عبر الدردشة للاستفسار.
          </p>
        </div>
      )}

      {result && (
        <div className="flex flex-col gap-4">
          <div
            className={`p-3.5 rounded-xl border flex items-center justify-center gap-2 text-[0.9rem] font-extrabold ${
              result.revoked
                ? 'bg-[var(--danger-bg)] border-[var(--danger-border)] text-[var(--danger)]'
                : 'bg-[var(--ok-bg)] border-[var(--ok-border)] text-[var(--ok)]'
            }`}
          >
            {result.revoked ? (
              <>
                <ShieldAlert className="w-5 h-5" />
                <span>الشهادة موجودة لكن تم إلغاؤها من الإدارة.</span>
              </>
            ) : (
              <>
                <CheckCircle2 className="w-5 h-5" />
                <span>شهادة أصلية وموثّقة صادرة عن المدرسة الطبية.</span>
              </>
            )}
          </div>

          <CertificateCard certificate={result} onNotify={onNotify} />
        </div>
      )}

      {!searched && (
        <div className="flex items-center justify-center gap-2 text-[0.8rem] text-[var(--muted)] font-semibold">
          <Award className="w-4 h-4 text-[var(--teal)]" />
          <span>التحقق متاح مجاناً للطلاب وأصحاب العمل والمؤسسات الصحية على مدار الساعة.</span>
        </div>
      )}
    </section>
  );
}
