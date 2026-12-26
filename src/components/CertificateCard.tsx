import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Award, CheckCircle2, Copy, Printer, ShieldAlert, Stethoscope } from 'lucide-react';
import type { CertificateRecord } from '../types';
import { MedicalMarkIcon } from './Icons';

interface CertificateCardProps {
  certificate: CertificateRecord;
  showActions?: boolean;
  onNotify?: (msg: string) => void;
}

function CornerOrnament({ className }: { className: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 48 48"
      className={`pointer-events-none absolute w-10 h-10 sm:w-12 sm:h-12 ${className}`}
      fill="none"
    >
      <path d="M4 44V10C4 6.686 6.686 4 10 4H44" stroke="currentColor" strokeWidth="2.4" />
      <path d="M10 38V14C10 11.79 11.79 10 14 10H38" stroke="currentColor" strokeWidth="1.2" opacity="0.7" />
      <rect x="7" y="7" width="5" height="5" transform="rotate(45 9.5 9.5)" fill="currentColor" opacity="0.85" />
    </svg>
  );
}

function OfficialMedicalSeal({ revoked }: { revoked: boolean }) {
  const strokeColor = revoked ? '#b91c1c' : '#0b6b70';
  const accentColor = revoked ? '#ef4444' : '#b8892c';

  return (
    <div
      className="relative w-20 h-20 sm:w-[88px] sm:h-[88px] shrink-0 select-none"
      aria-label={revoked ? 'ختم إلغاء الشهادة' : 'ختم المدرسة الطبية المعتمد'}
    >
      <svg viewBox="0 0 120 120" className="w-full h-full drop-shadow-sm">
        <defs>
          <radialGradient id={revoked ? 'sealBgRevoked' : 'sealBgValid'} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor={revoked ? '#fef2f2' : '#eefaf9'} />
            <stop offset="100%" stopColor={revoked ? '#fee2e2' : '#daf1ee'} />
          </radialGradient>
        </defs>
        <circle cx="60" cy="60" r="56" fill={`url(#${revoked ? 'sealBgRevoked' : 'sealBgValid'})`} stroke={strokeColor} strokeWidth="2.4" />
        <circle cx="60" cy="60" r="50" fill="none" stroke={accentColor} strokeWidth="1.2" strokeDasharray="3 2.5" />
        <circle cx="60" cy="60" r="39" fill="none" stroke={strokeColor} strokeWidth="1.2" opacity="0.7" />

        {/* Subtle medical cross with heartbeat line in center */}
        <path
          d="M54 44H66V54H76V66H66V76H54V66H44V54H54V44Z"
          fill={revoked ? '#fecaca' : '#c5e9e6'}
          stroke={strokeColor}
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
        <polyline
          points="42,60 51,60 54.5,53 59,68 63.5,56 66.5,60 78,60"
          fill="none"
          stroke={revoked ? '#991b1b' : '#082542'}
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Top & bottom seal text */}
        <text
          x="60"
          y="25"
          textAnchor="middle"
          fill={strokeColor}
          fontSize="8.8"
          fontWeight="800"
          fontFamily="Cairo, sans-serif"
        >
          المدرسة الطبية
        </text>
        <text
          x="60"
          y="101"
          textAnchor="middle"
          fill={revoked ? '#991b1b' : '#8a641b'}
          fontSize="8.8"
          fontWeight="800"
          fontFamily="Cairo, sans-serif"
        >
          {revoked ? 'شهادة ملغاة' : 'مُعتمد رقمياً'}
        </text>
      </svg>
    </div>
  );
}

export function CertificateCard({
  certificate,
  showActions = true,
  onNotify,
}: CertificateCardProps) {
  const [qrDataUrl, setQrDataUrl] = useState('');

  const verifyUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/#verify?code=${encodeURIComponent(certificate.certCode)}`
      : `https://medicaschool.app/#verify?code=${encodeURIComponent(certificate.certCode)}`;

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(verifyUrl, {
      width: 220,
      margin: 1,
      color: { dark: '#082542', light: '#ffffff' },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl('');
      });
    return () => {
      active = false;
    };
  }, [verifyUrl]);

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(certificate.certCode);
      onNotify?.(`تم نسخ رمز الشهادة: ${certificate.certCode}`);
    } catch {
      onNotify?.(`رمز الشهادة: ${certificate.certCode}`);
    }
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(verifyUrl);
      onNotify?.('تم نسخ رابط التحقق من الشهادة.');
    } catch {
      onNotify?.(verifyUrl);
    }
  };

  const studentLabel =
    certificate.studentGender === 'female'
      ? 'الطالبة'
      : certificate.studentGender === 'male'
        ? 'الطالب'
        : 'الطالب / الطالبة';

  const completedVerb = certificate.studentGender === 'female' ? 'أتمّت' : 'أتمّ';

  return (
    <div className="flex flex-col gap-3.5">
      <div
        className={`certificate-print-sheet relative rounded-[18px] bg-gradient-to-br from-[#fffdf9] via-[#ffffff] to-[#eef8f7] text-[#082542] shadow-2xl overflow-hidden border-[3px] ${
          certificate.revoked ? 'border-rose-700' : 'border-[#082542]'
        }`}
      >
        {/* Top prestigious navy/teal/gold clinical bar */}
        <div
          aria-hidden="true"
          className={`h-2.5 w-full ${
            certificate.revoked
              ? 'bg-gradient-to-l from-rose-800 via-rose-600 to-rose-800'
              : 'bg-gradient-to-l from-[#082542] via-[#0d6e6e] to-[#082542]'
          }`}
        />
        <div
          aria-hidden="true"
          className={`h-[2px] w-full ${
            certificate.revoked ? 'bg-rose-300' : 'bg-gradient-to-l from-[#b8892c] via-[#e2c275] to-[#b8892c]'
          }`}
        />

        {/* Inner ornate gold hairline border & corner brackets */}
        <div className="relative p-5 sm:p-9">
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute inset-2.5 sm:inset-3.5 rounded-[10px] border ${
              certificate.revoked ? 'border-rose-400/70' : 'border-[#b8892c]/60'
            }`}
          />
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute inset-3.5 sm:inset-4.5 rounded-[8px] border ${
              certificate.revoked ? 'border-rose-300/50' : 'border-[#0d6e6e]/25'
            }`}
          />

          <CornerOrnament
            className={`top-2.5 right-2.5 sm:top-3.5 sm:right-3.5 -scale-x-100 ${
              certificate.revoked ? 'text-rose-600/70' : 'text-[#b8892c]'
            }`}
          />
          <CornerOrnament
            className={`top-2.5 left-2.5 sm:top-3.5 sm:left-3.5 ${
              certificate.revoked ? 'text-rose-600/70' : 'text-[#b8892c]'
            }`}
          />
          <CornerOrnament
            className={`bottom-2.5 right-2.5 sm:bottom-3.5 sm:right-3.5 -scale-x-100 -scale-y-100 ${
              certificate.revoked ? 'text-rose-600/70' : 'text-[#b8892c]'
            }`}
          />
          <CornerOrnament
            className={`bottom-2.5 left-2.5 sm:bottom-3.5 sm:left-3.5 -scale-y-100 ${
              certificate.revoked ? 'text-rose-600/70' : 'text-[#b8892c]'
            }`}
          />

          {/* Centered clinical cross + ECG watermark behind text */}
          <svg
            aria-hidden="true"
            viewBox="0 0 240 240"
            className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[260px] h-[260px] sm:w-[320px] sm:h-[320px] opacity-[0.045]"
            fill="none"
          >
            <circle cx="120" cy="120" r="108" stroke="#0d6e6e" strokeWidth="3" />
            <circle cx="120" cy="120" r="94" stroke="#082542" strokeWidth="1.5" strokeDasharray="6 6" />
            <path
              d="M96 46H144V96H194V144H144V194H96V144H46V96H96V46Z"
              fill="#0d6e6e"
            />
            <polyline
              points="28,120 82,120 96,86 116,158 136,96 150,120 212,120"
              stroke="#ffffff"
              strokeWidth="8"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>

          {/* Revoked alert strip */}
          {certificate.revoked && (
            <div className="relative z-10 mb-5 flex items-center justify-center gap-2 p-2.5 rounded-lg bg-rose-50 border border-rose-300 text-rose-800 text-[0.84rem] font-extrabold">
              <ShieldAlert className="w-5 h-5 shrink-0" />
              <span>هذه الشهادة ملغاة حالياً من إدارة المدرسة الطبية ولا تُعد سارية المفعول.</span>
            </div>
          )}

          {/* Header lockup */}
          <div className="relative z-10 flex flex-col sm:flex-row items-center justify-between gap-3 pb-4 border-b border-[#0d6e6e]/20">
            <div className="flex items-center gap-3">
              <span className="w-12 h-12 rounded-xl bg-gradient-to-br from-[#e2f5f3] to-[#cdebe8] border border-[#8ed3cc] shadow-sm inline-flex items-center justify-center shrink-0">
                <MedicalMarkIcon className="w-7 h-7" />
              </span>
              <div className="text-right leading-tight">
                <strong className="block text-[1.18rem] font-extrabold text-[#082542]">
                  المدرسة الطبية
                </strong>
                <span className="text-[0.74rem] font-bold text-[#0d6e6e]">
                  ارتقاء أكاديمي · تأهيل سريري ومهني
                </span>
              </div>
            </div>

            <div className="text-center sm:text-left leading-tight" dir="ltr">
              <span className="block text-[0.72rem] font-extrabold tracking-[0.18em] text-[#082542]/80 uppercase">
                The Medical School
              </span>
              <span className="block text-[0.65rem] font-bold tracking-[0.12em] text-[#b8892c] uppercase mt-0.5">
                Official Training Certificate
              </span>
            </div>
          </div>

          {/* Main Certificate Body */}
          <div className="relative z-10 flex flex-col items-center text-center pt-5 sm:pt-6 pb-2 gap-2.5">
            <div className="flex items-center justify-center gap-3 w-full max-w-[440px]">
              <span className="h-[1.5px] flex-1 bg-gradient-to-l from-[#b8892c] to-transparent" />
              <span className="inline-flex items-center gap-1.5 text-[#0d6e6e] text-[0.82rem] sm:text-[0.86rem] font-extrabold tracking-wide whitespace-nowrap">
                <Stethoscope className="w-4 h-4 text-[#b8892c]" />
                <span>شهادة إتمام دورة تدريبية طبية</span>
              </span>
              <span className="h-[1.5px] flex-1 bg-gradient-to-r from-[#b8892c] to-transparent" />
            </div>

            <span className="text-[0.78rem] font-bold text-[#082542]/75">
              {certificate.courseType === 'online'
                ? 'ضمن برامج التدريب الإلكتروني التفاعلي (أونلاين)'
                : 'ضمن برامج التدريب الوجاهي العملي والسريري'}
            </span>

            <p className="text-[0.94rem] text-slate-600 font-semibold mt-2">
              تشهد إدارة المدرسة الطبية بأن{' '}
              <strong className="text-[#082542] font-extrabold">{studentLabel}</strong>
            </p>

            {/* Student Name with Royal Navy Typography + ECG Heartbeat Divider */}
            <h3 className="text-[clamp(1.75rem,3.6vw,2.55rem)] font-extrabold text-[#082542] leading-tight mt-0.5 px-4">
              {certificate.studentName}
            </h3>

            <div aria-hidden="true" className="w-full max-w-[340px] flex items-center justify-center -mt-1">
              <svg viewBox="0 0 320 26" className="w-full h-6" fill="none">
                <line x1="0" y1="13" x2="118" y2="13" stroke="#b8892c" strokeWidth="1.6" strokeLinecap="round" />
                <polyline
                  points="118,13 134,13 142,4 152,23 163,2 172,18 179,13 202,13"
                  stroke={certificate.revoked ? '#b91c1c' : '#0d6e6e'}
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <line x1="202" y1="13" x2="320" y2="13" stroke="#b8892c" strokeWidth="1.6" strokeLinecap="round" />
              </svg>
            </div>

            <p className="text-[0.95rem] sm:text-[1rem] text-slate-700 font-semibold max-w-[54ch] leading-relaxed mt-1">
              قد {completedVerb} بنجاح جميع متطلبات دورة{' '}
              <strong className="text-[#082542] font-extrabold">«{certificate.courseTitle}»</strong>
              <br className="hidden sm:inline" /> ضمن مسار{' '}
              <strong className="text-[#0d6e6e] font-extrabold">{certificate.specialty}</strong>
              {certificate.grade ? (
                <>
                  {' '}
                  بتقدير <strong className="text-[#082542] font-extrabold">{certificate.grade}</strong>
                </>
              ) : null}
              .
            </p>
          </div>

          {/* Official Footer: Metadata | QR Verification | Instructor + Medical Seal */}
          <div className="relative z-10 mt-6 pt-5 border-t border-[#0d6e6e]/20 grid grid-cols-1 sm:grid-cols-3 items-center gap-5 text-[0.8rem]">
            {/* Right (RTL start): Issue date & serial */}
            <div className="flex flex-col items-center sm:items-start gap-2 text-slate-600">
              <div>
                <span className="block text-[0.72rem] font-bold text-slate-500">تاريخ الإصدار</span>
                <strong dir="ltr" className="text-[#082542] font-extrabold text-[0.9rem] tabular-nums">
                  {certificate.issueDate}
                </strong>
              </div>
              <div>
                <span className="block text-[0.72rem] font-bold text-slate-500">الرقم التسلسلي</span>
                <strong
                  dir="ltr"
                  className={`font-extrabold text-[0.84rem] tracking-wider font-mono ${
                    certificate.revoked ? 'text-rose-700' : 'text-[#0d6e6e]'
                  }`}
                >
                  {certificate.certCode}
                </strong>
              </div>
            </div>

            {/* Center: Framed QR verification */}
            <div className="flex flex-col items-center justify-center gap-1.5">
              <div
                className={`p-1.5 rounded-xl bg-white shadow-sm border-2 ${
                  certificate.revoked ? 'border-rose-300' : 'border-[#b8892c]/60'
                }`}
              >
                {qrDataUrl ? (
                  <img
                    src={qrDataUrl}
                    alt={`رمز التحقق للشهادة ${certificate.certCode}`}
                    className="w-[88px] h-[88px] sm:w-24 sm:h-24 rounded-md bg-white block"
                  />
                ) : (
                  <div className="w-[88px] h-[88px] sm:w-24 sm:h-24 rounded-md bg-slate-50 flex items-center justify-center text-[0.68rem] text-slate-400 font-bold">
                    QR Code
                  </div>
                )}
              </div>
              <span className="text-[0.68rem] font-extrabold text-[#082542]/75">
                امسح الرمز للتحقق الرقمي
              </span>
            </div>

            {/* Left (RTL end): Official Seal & Instructor */}
            <div className="flex flex-col sm:flex-row items-center justify-center sm:justify-end gap-3 text-center sm:text-left">
              <div className="flex flex-col items-center sm:items-end gap-1 text-slate-600">
                <span className="text-[0.72rem] font-bold text-slate-500">المحاضر / المشرف</span>
                <strong className="text-[#082542] font-extrabold text-[0.84rem] leading-snug">
                  {certificate.instructorName || 'إدارة المدرسة الطبية'}
                </strong>
                <span
                  className={`mt-0.5 inline-flex items-center gap-1 text-[0.72rem] font-extrabold ${
                    certificate.revoked ? 'text-rose-700' : 'text-emerald-700'
                  }`}
                >
                  {certificate.revoked ? (
                    <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                  ) : (
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                  )}
                  <span>{certificate.revoked ? 'ملغاة من الإدارة' : 'مسجّلة في سجل المنصة'}</span>
                </span>
              </div>
              <OfficialMedicalSeal revoked={certificate.revoked} />
            </div>
          </div>

          {/* Micro verification note */}
          <p className="relative z-10 mt-4 pt-2.5 border-t border-slate-200/80 text-center text-[0.68rem] text-slate-500 font-semibold leading-relaxed">
            شهادة صادرة إلكترونياً عن المدرسة الطبية — يمكن التحقق من صحتها وسريانها في أي وقت عبر مسح رمز QR أو إدخال الرقم التسلسلي في بوابة التحقق على الموقع.
          </p>
        </div>

        {/* Bottom navy accent strip */}
        <div
          aria-hidden="true"
          className={`h-[2px] w-full ${
            certificate.revoked ? 'bg-rose-300' : 'bg-gradient-to-l from-[#b8892c] via-[#e2c275] to-[#b8892c]'
          }`}
        />
        <div
          aria-hidden="true"
          className={`h-2 w-full ${
            certificate.revoked
              ? 'bg-gradient-to-l from-rose-800 via-rose-600 to-rose-800'
              : 'bg-gradient-to-l from-[#082542] via-[#0d6e6e] to-[#082542]'
          }`}
        />
      </div>

      {showActions && (
        <div className="flex flex-wrap items-center justify-center gap-2 print:hidden">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[var(--teal)] hover:bg-[var(--teal-hover)] text-white text-[0.84rem] font-bold transition shadow-sm"
          >
            <Printer className="w-4 h-4" />
            <span>طباعة / حفظ كـ PDF</span>
          </button>
          <button
            type="button"
            onClick={() => void handleCopyCode()}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[var(--surface)] border border-[var(--border-strong)] hover:border-[var(--teal)] text-[var(--ink)] text-[0.84rem] font-bold transition"
          >
            <Copy className="w-4 h-4" />
            <span>نسخ رمز التحقق</span>
          </button>
          <button
            type="button"
            onClick={() => void handleCopyLink()}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[var(--surface)] border border-[var(--border-strong)] hover:border-[var(--teal)] text-[var(--ink)] text-[0.84rem] font-bold transition"
          >
            <Award className="w-4 h-4 text-[var(--teal)]" />
            <span>نسخ رابط الشهادة</span>
          </button>
        </div>
      )}
    </div>
  );
}
