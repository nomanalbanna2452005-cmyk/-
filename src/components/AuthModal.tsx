import { useState, type ChangeEvent, type FormEvent } from 'react';
import { Check, Trash2, Upload, X } from 'lucide-react';
import { ONLINE_COURSES } from '../data/siteData';
import {
  MEDICAL_SPECIALTIES,
  PAYMENT_METHOD_LABELS,
  type MedicalSpecialty,
  type OnlineCourse,
  type PaymentMethodId,
  type PaymentSettings,
} from '../types';
import {
  BankOfPalestineIcon,
  GoogleIcon,
  JawwalPayIcon,
  MedicalMarkIcon,
  PalPayIcon,
} from './Icons';

interface AuthModalProps {
  open: boolean;
  mode: 'login' | 'apply';
  defaultName?: string;
  initialCourseId?: string;
  existingApprovedCourseIds?: string[];
  allowUpdateRequest?: boolean;
  onlineCourses?: OnlineCourse[];
  paymentSettings: PaymentSettings;
  onClose: () => void;
  onGoogleSignIn: () => Promise<void>;
  onSubmitJoinRequest: (payload: {
    name: string;
    specialty: MedicalSpecialty;
    note: string;
    paymentMethod: PaymentMethodId;
    receiptRef: string;
    receiptImage: string;
    courseIds: string[];
  }) => Promise<void>;
  isSignedIn: boolean;
  hasExistingRequest: boolean;
}

function compressReceiptImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const maxDim = 480;
      let width = img.width;
      let height = img.height;
      if (width > maxDim || height > maxDim) {
        if (width >= height) {
          height = Math.round((height * maxDim) / width);
          width = maxDim;
        } else {
          width = Math.round((width * maxDim) / height);
          height = maxDim;
        }
      }
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        URL.revokeObjectURL(url);
        reject(new Error('canvas unavailable'));
        return;
      }
      ctx.drawImage(img, 0, 0, width, height);
      URL.revokeObjectURL(url);
      let dataUrl = canvas.toDataURL('image/jpeg', 0.68);
      if (dataUrl.length > 115000) {
        dataUrl = canvas.toDataURL('image/jpeg', 0.48);
      }
      resolve(dataUrl);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('invalid image'));
    };
    img.src = url;
  });
}

export function AuthModal({
  open,
  mode,
  defaultName = '',
  initialCourseId,
  existingApprovedCourseIds = [],
  allowUpdateRequest = false,
  onlineCourses = ONLINE_COURSES,
  paymentSettings,
  onClose,
  onGoogleSignIn,
  onSubmitJoinRequest,
  isSignedIn,
  hasExistingRequest,
}: AuthModalProps) {
  const approvedSet = new Set(existingApprovedCourseIds);
  const defaultSelectedCourse =
    initialCourseId && !approvedSet.has(initialCourseId)
      ? [initialCourseId]
      : (() => {
          const firstLocked = onlineCourses.find((c) => !approvedSet.has(c.id));
          return firstLocked ? [firstLocked.id] : [];
        })();
  const initialSpecialty =
    onlineCourses.find((c) => c.id === defaultSelectedCourse[0])?.category ||
    MEDICAL_SPECIALTIES[0];

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [name, setName] = useState(defaultName);
  const [specialty, setSpecialty] = useState<MedicalSpecialty>(initialSpecialty);
  const [selectedCourseIds, setSelectedCourseIds] = useState<string[]>(defaultSelectedCourse);
  const [note, setNote] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethodId>('jawwalpay');
  const [receiptRef, setReceiptRef] = useState('');
  const [receiptImage, setReceiptImage] = useState('');

  if (!open) return null;

  const toggleCourseSelection = (courseId: string) => {
    if (approvedSet.has(courseId)) return;
    setSelectedCourseIds((prev) => {
      if (prev.includes(courseId)) {
        return prev.filter((id) => id !== courseId);
      }
      const next = [...prev, courseId];
      const matched = onlineCourses.find((c) => c.id === courseId);
      if (next.length === 1 && matched) {
        setSpecialty(matched.category);
      }
      return next;
    });
    setError('');
  };

  const handleGoogle = async () => {
    setBusy(true);
    setError('');
    try {
      await onGoogleSignIn();
    } catch (err) {
      const code = (err as { code?: string })?.code || '';
      console.error('Google Sign-In Error:', code, err);
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        setError('');
      } else if (code === 'auth/popup-blocked') {
        setError('المتصفح منع نافذة Google، اسمح بالنوافذ المنبثقة وحاول مجدداً.');
      } else if (code === 'auth/unauthorized-domain') {
        const host = typeof window !== 'undefined' ? window.location.hostname : '';
        setError(
          `هذا النطاق غير مضاف في النطاقات المصرّح بها داخل Firebase Auth${host ? ` (${host})` : ''}. أضفه من إعدادات Authentication في Firebase Console.`
        );
      } else if (code === 'auth/operation-not-allowed') {
        setError('تسجيل الدخول بحساب Google غير مفعّل في مشروع Firebase الحالي.');
      } else if (code === 'auth/network-request-failed') {
        setError('تعذّر الاتصال بخدمات Google، تحقق من الإنترنت أو مانع الإعلانات وحاول مجدداً.');
      } else {
        setError(
          code
            ? `تعذّر تسجيل الدخول عبر Google (${code})، يرجى المحاولة مرة أخرى.`
            : 'تعذّر تسجيل الدخول عبر Google، يرجى المحاولة مرة أخرى.'
        );
      }
    } finally {
      setBusy(false);
    }
  };

  const handleReceiptFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressReceiptImage(file);
      if (dataUrl.length > 118000) {
        setError('حجم صورة الإشعار كبير، يرجى اختيار صورة أوضح وأصغر.');
        return;
      }
      setReceiptImage(dataUrl);
      setError('');
    } catch {
      setError('تعذّر قراءة صورة الإشعار المختارة.');
    }
  };

  const handleApply = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (trimmed.length < 2) {
      setError('يرجى إدخال اسمك الكامل.');
      return;
    }
    if (selectedCourseIds.length === 0) {
      setError('يرجى اختيار دورة إلكترونية واحدة على الأقل قمت بالدفع لها.');
      return;
    }
    if (!receiptRef.trim() && !receiptImage) {
      setError('يرجى إدخال رقم العملية / الإشعار أو إرفاق صورة إشعار الدفع ليتمكن المشرفون من التحقق.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      await onSubmitJoinRequest({
        name: trimmed,
        specialty,
        note: note.trim(),
        paymentMethod,
        receiptRef: receiptRef.trim(),
        receiptImage,
        courseIds: selectedCourseIds,
      });
      onClose();
    } catch {
      setError('تعذّر إرسال طلب الانضمام، يرجى المحاولة مرة أخرى.');
    } finally {
      setBusy(false);
    }
  };

  const showApplyForm = isSignedIn && mode === 'apply' && (!hasExistingRequest || allowUpdateRequest);

  const accountHint =
    paymentMethod === 'jawwalpay'
      ? paymentSettings.jawwalPayNumber
        ? `رقم محفظة جوال بي: ${paymentSettings.jawwalPayNumber}`
        : 'راجع قسم طرق الدفع أو تواصل واتساب للحصول على رقم جوال بي.'
      : paymentMethod === 'palpay'
        ? paymentSettings.palPayNumber
          ? `رقم محفظة بال باي: ${paymentSettings.palPayNumber}`
          : 'راجع قسم طرق الدفع أو تواصل واتساب للحصول على رقم بال باي.'
        : paymentSettings.bopAccountNumber || paymentSettings.bopIban
          ? `حساب بنك فلسطين: ${paymentSettings.bopAccountNumber || paymentSettings.bopIban}${
              paymentSettings.bopAccountName ? ` (${paymentSettings.bopAccountName})` : ''
            }`
          : 'راجع قسم طرق الدفع أو تواصل واتساب للحصول على بيانات بنك فلسطين.';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#081e42]/65 backdrop-blur-sm overflow-y-auto"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="auth-modal-title"
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-[480px] my-auto rounded-[20px] border border-[var(--border)] bg-[var(--surface)] text-[var(--ink)] p-6 shadow-[var(--shadow-lg)] animate-modal-enter"
      >
        <button
          type="button"
          aria-label="إغلاق النافذة"
          onClick={onClose}
          className="absolute top-4 left-4 w-9 h-9 rounded-[10px] inline-flex items-center justify-center bg-[var(--surface-soft)] border border-[var(--border)] text-[var(--muted)] hover:text-[var(--ink)]"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="flex flex-col items-center text-center gap-1.5 mb-5">
          <div className="w-[52px] h-[52px] rounded-[14px] bg-[var(--ok-bg)] border border-[var(--ok-border)] flex items-center justify-center mb-1">
            <MedicalMarkIcon className="w-7 h-7" />
          </div>
          <h2 id="auth-modal-title" className="text-[1.35rem] font-extrabold">
            {showApplyForm
              ? allowUpdateRequest
                ? 'طلب تفعيل دورة إلكترونية إضافية'
                : 'طلب تفعيل دورة إلكترونية'
              : 'دخول الطلاب'}
          </h2>
          <p className="text-[0.86rem] text-[var(--muted)] max-w-[38ch]">
            {showApplyForm
              ? 'حدّد الدورة المطلوبة، اختر طريقة الدفع وأرفق الإشعار ليقوم الأدمن بتفعيل الدورة التي دفعت لها فقط.'
              : 'سجّل دخولك بحساب Google لمتابعة حالة قبولك والدورات الإلكترونية والوجاهية.'}
          </p>
        </div>

        {error && (
          <div
            role="alert"
            className="mb-4 p-3 rounded-xl bg-[var(--danger-bg)] border border-[var(--danger-border)] text-[var(--danger)] text-[0.84rem] font-semibold"
          >
            {error}
          </div>
        )}

        {!showApplyForm ? (
          <div className="flex flex-col gap-3">
            <button
              type="button"
              disabled={busy}
              onClick={handleGoogle}
              className="w-full min-h-[48px] flex items-center justify-center gap-2.5 px-4 py-2.5 rounded-xl bg-[var(--surface)] border border-[var(--border-strong)] hover:border-[var(--teal)] text-[var(--ink)] text-[0.94rem] font-bold transition disabled:opacity-60"
            >
              <GoogleIcon className="w-5 h-5" />
              <span>{busy ? 'جاري تسجيل الدخول...' : 'المتابعة باستخدام Google / Gmail'}</span>
            </button>
          </div>
        ) : (
          <form onSubmit={handleApply} className="flex flex-col gap-3.5">
            {/* 3-Step Visual Checkout Progress */}
            <div className="grid grid-cols-3 gap-1.5 p-2 rounded-xl bg-[var(--bg)] border border-[var(--border)] text-[0.72rem] font-extrabold">
              {[
                { num: 1, label: 'اختيار الدورة', done: selectedCourseIds.length > 0 },
                { num: 2, label: 'تحويل الدفعة', done: Boolean(paymentMethod) },
                { num: 3, label: 'رفع الإشعار', done: Boolean(receiptRef.trim() || receiptImage) },
              ].map((step) => (
                <div
                  key={step.num}
                  className={`flex items-center justify-center gap-1.5 px-2 py-1.5 rounded-lg transition ${
                    step.done
                      ? 'bg-[var(--ok-bg)] text-[var(--ok)] border border-[var(--ok-border)]'
                      : 'bg-[var(--surface)] text-[var(--muted)] border border-[var(--border)]'
                  }`}
                >
                  <span
                    className={`w-4 h-4 rounded-full text-[0.66rem] inline-flex items-center justify-center shrink-0 ${
                      step.done ? 'bg-[var(--ok)] text-white' : 'bg-[var(--surface-soft)] text-[var(--muted)]'
                    }`}
                  >
                    {step.done ? <Check className="w-2.5 h-2.5" /> : step.num}
                  </span>
                  <span className="truncate">{step.label}</span>
                </div>
              ))}
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="join-name" className="text-[0.85rem] font-bold">
                الاسم الكامل
              </label>
              <input
                id="join-name"
                type="text"
                required
                minLength={2}
                maxLength={80}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="مثال: سارة أحمد"
                className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] dark:bg-[#071324]"
              />
            </div>

            {/* Per-course online selector */}
            <div className="flex flex-col gap-1.5">
              <span className="text-[0.85rem] font-bold">
                الدورة / الدورات المطلوب تفعيلها
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {onlineCourses.map((course) => {
                  const alreadyUnlocked = approvedSet.has(course.id);
                  const isSelected = selectedCourseIds.includes(course.id);
                  return (
                    <button
                      key={course.id}
                      type="button"
                      disabled={alreadyUnlocked}
                      aria-pressed={isSelected}
                      onClick={() => toggleCourseSelection(course.id)}
                      className={`flex items-start justify-between gap-2 p-2.5 rounded-xl border text-right text-[0.78rem] font-bold transition ${
                        alreadyUnlocked
                          ? 'border-[var(--ok-border)] bg-[var(--ok-bg)]/60 text-[var(--ok)] opacity-80 cursor-not-allowed'
                          : isSelected
                            ? 'border-[var(--teal)] bg-[var(--ok-bg)] text-[var(--ink)]'
                            : 'border-[var(--border)] bg-[var(--bg)] text-[var(--muted)] hover:border-[var(--border-strong)] hover:text-[var(--ink)]'
                      }`}
                    >
                      <span className="leading-snug">{course.title}</span>
                      {alreadyUnlocked ? (
                        <span className="shrink-0 text-[0.68rem] font-extrabold text-[var(--ok)]">
                          مفعّلة
                        </span>
                      ) : isSelected ? (
                        <span className="w-4 h-4 rounded-md bg-[var(--teal)] text-white inline-flex items-center justify-center shrink-0 mt-0.5">
                          <Check className="w-3 h-3" />
                        </span>
                      ) : (
                        <span className="w-4 h-4 rounded-md border border-[var(--border-strong)] shrink-0 mt-0.5" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="join-specialty" className="text-[0.85rem] font-bold">
                التخصص الطبي
              </label>
              <select
                id="join-specialty"
                value={specialty}
                onChange={(e) => setSpecialty(e.target.value as MedicalSpecialty)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] dark:bg-[#071324]"
              >
                {MEDICAL_SPECIALTIES.map((sp) => (
                  <option key={sp} value={sp}>
                    {sp}
                  </option>
                ))}
              </select>
            </div>

            {/* Online Payment Method Selector with official app icons */}
            <div className="flex flex-col gap-1.5">
              <span className="text-[0.85rem] font-bold">طريقة الدفع (للأونلاين)</span>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { id: 'jawwalpay', label: 'جوال بي', Icon: JawwalPayIcon },
                    { id: 'palpay', label: 'بال باي', Icon: PalPayIcon },
                    { id: 'bop', label: 'بنك فلسطين', Icon: BankOfPalestineIcon },
                  ] as const
                ).map(({ id, label, Icon }) => {
                  const selected = paymentMethod === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setPaymentMethod(id)}
                      aria-pressed={selected}
                      className={`flex flex-col items-center gap-1.5 p-2.5 rounded-xl border text-[0.76rem] font-bold transition ${
                        selected
                          ? 'border-[var(--teal)] bg-[var(--ok-bg)] text-[var(--ink)]'
                          : 'border-[var(--border)] bg-[var(--bg)] text-[var(--muted)] hover:border-[var(--border-strong)]'
                      }`}
                    >
                      <Icon className="w-8 h-8" />
                      <span>{label}</span>
                    </button>
                  );
                })}
              </div>
              <p className="text-[0.78rem] font-semibold text-[var(--ok)] px-2.5 py-1.5 rounded-lg bg-[var(--ok-bg)] border border-[var(--ok-border)]">
                {accountHint}
              </p>
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="join-receipt-ref" className="text-[0.85rem] font-bold">
                رقم العملية / إشعار الدفع ({PAYMENT_METHOD_LABELS[paymentMethod]})
              </label>
              <input
                id="join-receipt-ref"
                type="text"
                dir="ltr"
                maxLength={100}
                value={receiptRef}
                onChange={(e) => setReceiptRef(e.target.value)}
                placeholder="مثال: TRX-123456 أو اسم المحوِّل"
                className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] dark:bg-[#071324] text-right"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <span className="text-[0.85rem] font-bold">صورة إشعار التحويل</span>
              {receiptImage ? (
                <div className="relative rounded-xl overflow-hidden border border-[var(--border)] bg-[var(--bg)] p-2 flex items-center gap-3">
                  <img
                    src={receiptImage}
                    alt="معاينة إشعار الدفع"
                    className="w-16 h-16 rounded-lg object-cover border border-[var(--border)]"
                  />
                  <span className="text-[0.82rem] font-bold text-[var(--ok)] flex-1">
                    تم إرفاق صورة الإشعار
                  </span>
                  <button
                    type="button"
                    aria-label="حذف صورة الإشعار"
                    onClick={() => setReceiptImage('')}
                    className="p-2 rounded-lg bg-[var(--danger-bg)] text-[var(--danger)] border border-[var(--danger-border)]"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                <label className="flex items-center justify-center gap-2 px-4 py-3 rounded-xl border border-dashed border-[var(--border-strong)] bg-[var(--bg)] hover:border-[var(--teal)] text-[0.84rem] font-bold text-[var(--muted)] hover:text-[var(--ink)] cursor-pointer transition">
                  <Upload className="w-4 h-4" />
                  <span>اختر صورة إشعار الدفع</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleReceiptFile}
                    className="sr-only"
                  />
                </label>
              )}
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="join-note" className="text-[0.85rem] font-bold">
                ملاحظة قصيرة للإدارة (اختياري)
              </label>
              <input
                id="join-note"
                type="text"
                maxLength={300}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="مثال: اسم المحوّل أو سنة دراسية"
                className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] dark:bg-[#071324]"
              />
            </div>

            <button
              type="submit"
              disabled={busy}
              className="w-full py-3 rounded-xl bg-[var(--teal)] hover:bg-[var(--teal-hover)] text-white font-bold text-[0.94rem] disabled:opacity-60 transition"
            >
              {busy ? 'جاري إرسال الطلب...' : 'إرسال الطلب مع إشعار الدفع'}
            </button>
          </form>
        )}

        <p className="text-center text-[0.76rem] text-[var(--muted)] mt-5 pt-3 border-t border-[var(--border)]">
          بياناتك محمية ومشفّرة عبر Firebase Auth
        </p>
      </div>
    </div>
  );
}
