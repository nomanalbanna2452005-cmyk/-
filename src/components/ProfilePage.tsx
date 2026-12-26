import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  ArrowRight,
  Bookmark,
  BookOpen,
  Brain,
  Calendar,
  Camera,
  CheckCircle2,
  Clock,
  Eye,
  FlaskConical,
  HeartPulse,
  Mail,
  Pencil,
  Phone,
  Plus,
  ShieldCheck,
  Stethoscope,
  Trash2,
  User as UserIcon,
  Users,
} from 'lucide-react';
import { CATEGORY_SHORT_LABELS } from '../data/siteData';
import {
  MEDICAL_SPECIALTIES,
  STATUS_LABELS,
  type MedicalSpecialty,
  type RequestStatus,
  type UserProfile,
} from '../types';
import { WhatsAppIcon } from './Icons';

export interface ProfileSavedCourseItem {
  id: string;
  title: string;
  kind: 'online' | 'inperson';
}

export interface ProfileRegItem {
  id: string;
  courseTitle: string;
  status: RequestStatus;
}

interface ProfilePageProps {
  isSelf: boolean;
  loading: boolean;
  defaultName: string;
  email: string;
  photoFallback: string;
  profile: UserProfile | null;
  targetStatus: RequestStatus | null;
  targetRole: 'admin' | 'moderator' | 'student';
  canEditAttendance: boolean;
  hasProfileDoc: boolean;
  savedCourses: ProfileSavedCourseItem[];
  inPersonRegs: ProfileRegItem[];
  onBack: () => void;
  onSave: (
    data: Omit<UserProfile, 'uid' | 'visits' | 'hoursCompleted' | 'lecturesAttended' | 'lastVisitLabel' | 'joinedLabel'>,
  ) => Promise<void>;
  onUpdateAttendance?: (hours: number, lectures: number) => Promise<void>;
  onGoToCourses: () => void;
  onGoToOnlineCourses: () => void;
}

const SPECIALTY_META: Record<
  MedicalSpecialty,
  { icon: typeof Stethoscope; description: string; accent: string }
> = {
  'التمريض والعناية السريرية': {
    icon: Stethoscope,
    description: 'العلامات الحيوية، العناية السريرية بالمريض، ومهارات التمريض اليومية داخل المشفى.',
    accent: 'text-[#1565c0] dark:text-[#7cc0ff] bg-[#eff6ff] dark:bg-[#102847] border-[#bfdbfe] dark:border-[#1e497a]',
  },
  'الإسعافات الأولية والطوارئ': {
    icon: HeartPulse,
    description: 'الإنعاش القلبي الرئوي، التعامل مع الإصابات الحادة، والتدخل السريع في حالات الطوارئ.',
    accent: 'text-[#b91c1c] dark:text-[#fca5a5] bg-[#fef2f2] dark:bg-[#3a1619] border-[#fecaca] dark:border-[#7f1d1d]',
  },
  'الصيدلة والمختبرات الطبية': {
    icon: FlaskConical,
    description: 'الأدوية والجرعات الآمنة، التداخلات الدوائية، وقراءة التحاليل المخبرية الأساسية.',
    accent: 'text-[#0b7885] dark:text-[#7ee8dc] bg-[#edfbfb] dark:bg-[#0f2f38] border-[#a6e7e4] dark:border-[#1d5e66]',
  },
  'التشريح ووظائف الأعضاء': {
    icon: Brain,
    description: 'فهم بنية جسم الإنسان، الأجهزة الحيوية، والعلاقة بين التشريح والوظائف السريرية.',
    accent: 'text-[#15803d] dark:text-[#86efac] bg-[#f0fdf4] dark:bg-[#112d1d] border-[#bbf7d0] dark:border-[#1f5c39]',
  },
};

function safePhotoUrl(url: string | undefined): string {
  if (!url) return '';
  if (url.startsWith('data:image/')) return url;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' ? parsed.href : '';
  } catch {
    return '';
  }
}

function phoneToWaDigits(phone: string): string {
  const digits = phone.replace(/[^0-9]/g, '');
  if (digits.startsWith('05') && digits.length === 10) return `970${digits.slice(1)}`;
  return digits;
}

function resizePhotoToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = 160;
      canvas.height = 160;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        URL.revokeObjectURL(url);
        reject(new Error('canvas unavailable'));
        return;
      }
      const side = Math.min(img.width, img.height);
      ctx.drawImage(
        img,
        (img.width - side) / 2,
        (img.height - side) / 2,
        side,
        side,
        0,
        0,
        160,
        160,
      );
      URL.revokeObjectURL(url);
      resolve(canvas.toDataURL('image/jpeg', 0.8));
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('failed to load image'));
    };
    img.src = url;
  });
}

export function ProfilePage({
  isSelf,
  loading,
  defaultName,
  email,
  photoFallback,
  profile,
  targetStatus,
  targetRole,
  canEditAttendance,
  hasProfileDoc,
  savedCourses,
  inPersonRegs,
  onBack,
  onSave,
  onUpdateAttendance,
  onGoToCourses,
  onGoToOnlineCourses,
}: ProfilePageProps) {
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(profile?.name || defaultName);
  const [specialty, setSpecialty] = useState<MedicalSpecialty>(
    profile?.specialty || MEDICAL_SPECIALTIES[0],
  );
  const [phone, setPhone] = useState(profile?.phone || '');
  const [bio, setBio] = useState(profile?.bio || '');
  const [photo, setPhoto] = useState(profile?.photo || '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const [hoursDraft, setHoursDraft] = useState(String(profile?.hoursCompleted ?? 0));
  const [lecturesDraft, setLecturesDraft] = useState(String(profile?.lecturesAttended ?? 0));
  const [attBusy, setAttBusy] = useState(false);

  useEffect(() => {
    setName(profile?.name || defaultName);
    setSpecialty(profile?.specialty || MEDICAL_SPECIALTIES[0]);
    setPhone(profile?.phone || '');
    setBio(profile?.bio || '');
    setPhoto(profile?.photo || '');
    setHoursDraft(String(profile?.hoursCompleted ?? 0));
    setLecturesDraft(String(profile?.lecturesAttended ?? 0));
    setError('');
  }, [profile, defaultName]);

  useEffect(() => {
    if (!isSelf) setEditing(false);
  }, [isSelf]);

  const activeName = (profile?.name?.trim() || defaultName || email.split('@')[0] || 'طالب').trim();
  const activeSpecialty: MedicalSpecialty = profile?.specialty || MEDICAL_SPECIALTIES[0];
  const specMeta = SPECIALTY_META[activeSpecialty] || SPECIALTY_META[MEDICAL_SPECIALTIES[0]];
  const SpecIcon = specMeta.icon;

  const displayAvatar = editing
    ? safePhotoUrl(photo) || safePhotoUrl(photoFallback)
    : safePhotoUrl(profile?.photo) || safePhotoUrl(photoFallback);
  const initials = activeName.slice(0, 1).toUpperCase();
  const waDigits = phoneToWaDigits(profile?.phone || '');

  const handlePhotoChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await resizePhotoToDataUrl(file);
      if (dataUrl.length > 29000) {
        setError('حجم الصورة كبير، اختر صورة أصغر.');
        return;
      }
      setPhoto(dataUrl);
      setError('');
    } catch {
      setError('تعذّر قراءة الصورة المختارة.');
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const cleanedName = name.trim();
    if (cleanedName.length < 2) {
      setError('يرجى إدخال الاسم (حرفين على الأقل).');
      return;
    }
    setBusy(true);
    setError('');
    try {
      await onSave({
        name: cleanedName,
        specialty,
        phone: phone.trim(),
        bio: bio.trim(),
        photo,
      });
      setEditing(false);
    } catch {
      setError('تعذّر حفظ التغييرات، حاول مرة أخرى.');
    } finally {
      setBusy(false);
    }
  };

  const handleCancelEdit = () => {
    setName(profile?.name || defaultName);
    setSpecialty(profile?.specialty || MEDICAL_SPECIALTIES[0]);
    setPhone(profile?.phone || '');
    setBio(profile?.bio || '');
    setPhoto(profile?.photo || '');
    setError('');
    setEditing(false);
  };

  const handleSaveAttendance = async (e: FormEvent) => {
    e.preventDefault();
    if (!onUpdateAttendance) return;
    setAttBusy(true);
    try {
      const parsedHours = hoursDraft.trim() === '' ? 0 : Number.parseInt(hoursDraft, 10);
      const parsedLectures = lecturesDraft.trim() === '' ? 0 : Number.parseInt(lecturesDraft, 10);
      await onUpdateAttendance(
        Math.max(0, Math.min(100000, Number.isFinite(parsedHours) ? parsedHours : 0)),
        Math.max(0, Math.min(100000, Number.isFinite(parsedLectures) ? parsedLectures : 0)),
      );
    } finally {
      setAttBusy(false);
    }
  };

  const hoursCount = profile?.hoursCompleted ?? 0;
  const lecturesCount = profile?.lecturesAttended ?? 0;

  const isStaffProfile = targetRole === 'admin' || targetRole === 'moderator';

  const roleBadgeText =
    targetRole === 'admin'
      ? 'Owner — مالك الموقع'
      : targetRole === 'moderator'
        ? 'Admin'
        : 'طالب';

  const statusText =
    targetRole === 'admin' || targetRole === 'moderator'
      ? 'مفعّل بالكامل'
      : targetStatus
        ? STATUS_LABELS[targetStatus]
        : 'لم يُرسل طلب بعد';

  const statusColorClass =
    targetRole === 'admin' || targetRole === 'moderator' || targetStatus === 'approved'
      ? 'text-[var(--ok)]'
      : targetStatus === 'rejected'
        ? 'text-[var(--danger)]'
        : targetStatus === 'pending'
          ? 'text-[var(--warn)]'
          : 'text-[var(--muted)]';

  return (
    <section className="max-w-[1120px] mx-auto px-4 sm:px-6 py-8 sm:py-10 animate-modal-enter">
      {/* Top Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[var(--surface)] border border-[var(--border)] text-[var(--ink)] text-[0.88rem] font-bold hover:border-[var(--teal)] hover:text-[var(--teal)] transition"
        >
          <ArrowRight className="w-4 h-4" />
          <span>العودة للرئيسية</span>
        </button>

        {isSelf && !loading && (
          editing ? (
            <button
              type="button"
              onClick={handleCancelEdit}
              className="px-4 py-2 rounded-xl bg-[var(--surface-soft)] border border-[var(--border)] text-[var(--muted)] text-[0.86rem] font-bold hover:text-[var(--ink)] transition"
            >
              إلغاء التعديل
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setEditing(true)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[var(--teal)] hover:bg-[var(--teal-hover)] text-white text-[0.88rem] font-bold transition shadow-sm"
            >
              <Pencil className="w-4 h-4" />
              <span>تعديل الملف الشخصي</span>
            </button>
          )
        )}
      </div>

      {loading ? (
        <div className="rounded-[24px] border border-[var(--border)] bg-[var(--surface)] p-12 text-center text-[var(--muted)] font-bold">
          جاري تحميل بيانات الملف الشخصي...
        </div>
      ) : (
        <div className="flex flex-col gap-5">
          {/* Profile Hero Card */}
          <div className="overflow-hidden rounded-[24px] border border-[var(--border)] bg-[var(--surface)] shadow-sm">
            {/* Cover Banner */}
            <div className="relative z-0 h-32 sm:h-40 bg-gradient-to-l from-[#0a2a4a] via-[#12467c] to-[#0b7885] overflow-hidden">
              <div className="absolute inset-0 opacity-15 bg-[radial-gradient(#ffffff_1px,transparent_1px)] [background-size:20px_20px]" />
              {!isStaffProfile && (
                <div className="absolute bottom-4 left-5 hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white/15 backdrop-blur-sm text-white text-[0.78rem] font-bold">
                  <Eye className="w-4 h-4" />
                  <span>الزيارات: {profile?.visits ?? 1}</span>
                </div>
              )}
            </div>

            {/* Identity Section — only the avatar overlaps the banner; name & details sit cleanly below */}
            <div className="relative z-10 px-5 sm:px-8 pb-6 sm:pb-7">
              <div className="flex flex-col sm:flex-row sm:items-start gap-4 sm:gap-5 mb-5">
                {/* Avatar */}
                <div className="relative -mt-14 sm:-mt-16 w-28 h-28 sm:w-32 sm:h-32 shrink-0 z-10">
                  <div className="w-full h-full rounded-full border-4 border-[var(--surface)] bg-[var(--teal)] text-white shadow-lg overflow-hidden flex items-center justify-center text-[2.4rem] font-extrabold">
                    {displayAvatar ? (
                      <img
                        src={displayAvatar}
                        alt={activeName}
                        className="w-full h-full object-cover"
                        referrerPolicy="no-referrer"
                      />
                    ) : (
                      initials
                    )}
                  </div>
                  {isSelf && editing && (
                    <label
                      title="تغيير الصورة الشخصية"
                      className="absolute bottom-1 left-1 w-9 h-9 rounded-full bg-[#0a2a4a] hover:bg-[var(--teal)] text-white border-2 border-[var(--surface)] shadow-md flex items-center justify-center cursor-pointer transition"
                    >
                      <Camera className="w-4 h-4" />
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handlePhotoChange}
                        className="sr-only"
                      />
                    </label>
                  )}
                </div>

                {/* Name, Role & Specialty (strictly below banner so nothing is ever clipped) */}
                <div className="pt-1 sm:pt-4 min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h1 className="text-[1.45rem] sm:text-[1.8rem] font-extrabold text-[var(--ink)] leading-[1.3] break-words">
                      {activeName}
                    </h1>
                    <span
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[0.74rem] font-extrabold leading-none shrink-0 ${
                        targetRole === 'admin'
                          ? 'bg-[var(--teal)] text-white'
                          : targetRole === 'moderator'
                            ? 'bg-[var(--ok-bg)] border border-[var(--ok-border)] text-[var(--ok)]'
                            : 'bg-[var(--surface-soft)] border border-[var(--border)] text-[var(--muted)]'
                      }`}
                    >
                      {targetRole !== 'student' && <ShieldCheck className="w-3.5 h-3.5" />}
                      <span>{roleBadgeText}</span>
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-2 mt-2.5 text-[0.86rem]">
                    <span
                      className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg border font-extrabold text-[0.8rem] ${specMeta.accent}`}
                    >
                      <SpecIcon className="w-4 h-4 shrink-0" />
                      <span>{activeSpecialty}</span>
                    </span>

                    {email && (
                      <span
                        dir="ltr"
                        className="inline-flex items-center gap-1.5 text-[var(--muted)] font-semibold text-[0.82rem] break-all"
                      >
                        <Mail className="w-3.5 h-3.5 shrink-0" />
                        {email}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* 5 Key Stats Row (students only) */}
              {!isStaffProfile && (
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 pt-4 border-t border-[var(--border)]">
                  <div className="rounded-2xl bg-[var(--bg)] border border-[var(--border)] p-3.5 flex items-center gap-3">
                    <span className="w-10 h-10 rounded-xl bg-[var(--ok-bg)] border border-[var(--ok-border)] text-[var(--ok)] inline-flex items-center justify-center shrink-0">
                      <Clock className="w-5 h-5" />
                    </span>
                    <div className="min-w-0">
                      <div className="text-[0.74rem] font-bold text-[var(--muted)]">ساعات التدريب</div>
                      <div className="text-[1.18rem] font-extrabold text-[var(--ink)] tabular-nums leading-tight">
                        {hoursCount} <span className="text-[0.74rem] font-bold text-[var(--muted)]">ساعة</span>
                      </div>
                    </div>
                  </div>

                  <div className="rounded-2xl bg-[var(--bg)] border border-[var(--border)] p-3.5 flex items-center gap-3">
                    <span className="w-10 h-10 rounded-xl bg-[var(--surface-soft)] border border-[var(--border)] text-[var(--teal)] inline-flex items-center justify-center shrink-0">
                      <BookOpen className="w-5 h-5" />
                    </span>
                    <div className="min-w-0">
                      <div className="text-[0.74rem] font-bold text-[var(--muted)]">المحاضرات</div>
                      <div className="text-[1.18rem] font-extrabold text-[var(--ink)] tabular-nums leading-tight">
                        {lecturesCount}{' '}
                        <span className="text-[0.74rem] font-bold text-[var(--muted)]">محاضرة</span>
                      </div>
                    </div>
                  </div>

                  <div className="rounded-2xl bg-[var(--bg)] border border-[var(--border)] p-3.5 flex items-center gap-3">
                    <span className="w-10 h-10 rounded-xl bg-[var(--surface-soft)] border border-[var(--border)] text-[var(--ink)] inline-flex items-center justify-center shrink-0">
                      <Eye className="w-5 h-5" />
                    </span>
                    <div className="min-w-0">
                      <div className="text-[0.74rem] font-bold text-[var(--muted)]">عدد الزيارات</div>
                      <div className="text-[1.18rem] font-extrabold text-[var(--ink)] tabular-nums leading-tight">
                        {profile?.visits ?? 1}
                      </div>
                    </div>
                  </div>

                  <div className="rounded-2xl bg-[var(--bg)] border border-[var(--border)] p-3.5 flex items-center gap-3">
                    <span className="w-10 h-10 rounded-xl bg-[var(--surface-soft)] border border-[var(--border)] text-[var(--ink)] inline-flex items-center justify-center shrink-0">
                      <Users className="w-5 h-5" />
                    </span>
                    <div className="min-w-0">
                      <div className="text-[0.74rem] font-bold text-[var(--muted)]">التسجيلات الوجاهية</div>
                      <div className="text-[1.18rem] font-extrabold text-[var(--ink)] tabular-nums leading-tight">
                        {inPersonRegs.length}
                      </div>
                    </div>
                  </div>

                  <div className="col-span-2 sm:col-span-1 rounded-2xl bg-[var(--bg)] border border-[var(--border)] p-3.5 flex items-center gap-3">
                    <span className="w-10 h-10 rounded-xl bg-[var(--surface-soft)] border border-[var(--border)] text-[var(--ok)] inline-flex items-center justify-center shrink-0">
                      {isSelf ? <Bookmark className="w-5 h-5" /> : <CheckCircle2 className="w-5 h-5" />}
                    </span>
                    <div className="min-w-0">
                      <div className="text-[0.74rem] font-bold text-[var(--muted)]">
                        {isSelf ? 'الدورات المحفوظة' : 'التخصص'}
                      </div>
                      <div className="text-[0.98rem] font-extrabold text-[var(--ink)] truncate leading-tight">
                        {isSelf ? savedCourses.length : CATEGORY_SHORT_LABELS[activeSpecialty]}
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Main 2-Column Content */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            {/* Primary Column */}
            <div className="lg:col-span-2 flex flex-col gap-5">
              {isSelf && editing ? (
                <div className="rounded-[20px] border border-[var(--border)] bg-[var(--surface)] p-6 shadow-sm">
                  <h2 className="text-[1.2rem] font-extrabold text-[var(--ink)] mb-4">
                    تحديث بيانات الملف الشخصي
                  </h2>

                  {error && (
                    <div className="mb-4 p-3 rounded-xl bg-[var(--danger-bg)] border border-[var(--danger-border)] text-[var(--danger)] text-[0.84rem] font-semibold">
                      {error}
                    </div>
                  )}

                  <form onSubmit={handleSubmit} className="flex flex-col gap-4">
                    <div className="flex flex-wrap items-center gap-3 p-3.5 rounded-xl border border-[var(--border)] bg-[var(--bg)]">
                      <label className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[var(--surface)] border border-[var(--border-strong)] text-[0.84rem] font-bold text-[var(--ink)] cursor-pointer hover:border-[var(--teal)] transition">
                        <Camera className="w-4 h-4 text-[var(--teal)]" />
                        <span>رفع صورة جديدة</span>
                        <input
                          type="file"
                          accept="image/*"
                          onChange={handlePhotoChange}
                          className="sr-only"
                        />
                      </label>
                      {photo && (
                        <button
                          type="button"
                          onClick={() => setPhoto('')}
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[var(--danger-bg)] border border-[var(--danger-border)] text-[var(--danger)] text-[0.82rem] font-bold"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>إزالة الصورة</span>
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="flex flex-col gap-1.5">
                        <label htmlFor="profile-name-input" className="text-[0.85rem] font-bold">
                          الاسم الكامل
                        </label>
                        <input
                          id="profile-name-input"
                          type="text"
                          required
                          minLength={2}
                          maxLength={80}
                          value={name}
                          onChange={(e) => setName(e.target.value)}
                          className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] dark:bg-[#071324]"
                        />
                      </div>

                      <div className="flex flex-col gap-1.5">
                        <label htmlFor="profile-phone-input" className="text-[0.85rem] font-bold">
                          رقم الهاتف / واتساب
                        </label>
                        <input
                          id="profile-phone-input"
                          type="tel"
                          dir="ltr"
                          maxLength={24}
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          placeholder="+970 59..."
                          className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] dark:bg-[#071324] text-right"
                        />
                      </div>
                    </div>

                    <div className="flex flex-col gap-1.5">
                      <label htmlFor="profile-specialty-select" className="text-[0.85rem] font-bold">
                        التخصص الطبي
                      </label>
                      <select
                        id="profile-specialty-select"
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
                      <span className="text-[0.76rem] text-[var(--muted)]">
                        سيظهر التخصص المختار بوضوح لكل من يفتح ملفك الشخصي.
                      </span>
                    </div>

                    <div className="flex flex-col gap-1.5">
                      <label htmlFor="profile-bio-input" className="text-[0.85rem] font-bold">
                        نبذة عني
                      </label>
                      <textarea
                        id="profile-bio-input"
                        rows={4}
                        maxLength={300}
                        value={bio}
                        onChange={(e) => setBio(e.target.value)}
                        placeholder="اكتب نبذة مختصرة عن مستواك الدراسي أو اهتماماتك الطبية..."
                        className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] dark:bg-[#071324]"
                      />
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5 pt-2">
                      <button
                        type="submit"
                        disabled={busy}
                        className="px-6 py-2.5 rounded-xl bg-[var(--teal)] hover:bg-[var(--teal-hover)] text-white font-bold text-[0.9rem] disabled:opacity-60 transition"
                      >
                        {busy ? 'جاري الحفظ...' : 'حفظ التغييرات'}
                      </button>
                      <button
                        type="button"
                        onClick={handleCancelEdit}
                        className="px-5 py-2.5 rounded-xl bg-[var(--surface-soft)] border border-[var(--border)] text-[var(--ink)] font-bold text-[0.88rem]"
                      >
                        إلغاء
                      </button>
                    </div>
                  </form>
                </div>
              ) : (
                <>
                  {/* Selected Specialty Highlight Card */}
                  <div className="rounded-[20px] border border-[var(--border)] bg-[var(--surface)] p-6 shadow-sm">
                    <div className="flex items-start justify-between gap-3 mb-3">
                      <h2 className="text-[1.1rem] font-extrabold text-[var(--ink)]">
                        التخصص الطبي
                      </h2>
                      {isSelf && (
                        <button
                          type="button"
                          onClick={() => setEditing(true)}
                          className="text-[0.8rem] font-bold text-[var(--teal)] hover:underline"
                        >
                          تغيير التخصص
                        </button>
                      )}
                    </div>
                    <div
                      className={`flex items-start gap-4 p-4 rounded-2xl border ${specMeta.accent}`}
                    >
                      <span className="w-12 h-12 rounded-xl bg-[var(--surface)]/80 inline-flex items-center justify-center shrink-0 shadow-sm">
                        <SpecIcon className="w-6 h-6" />
                      </span>
                      <div>
                        <strong className="block text-[1.06rem] font-extrabold text-[var(--ink)]">
                          {activeSpecialty}
                        </strong>
                        <p className="text-[0.86rem] text-[var(--muted)] mt-1 leading-relaxed">
                          {specMeta.description}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Attendance: Hours & Lectures Card (students only) */}
                  {!isStaffProfile && (
                    <div className="rounded-[20px] border border-[var(--border)] bg-[var(--surface)] p-6 shadow-sm">
                      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                        <h2 className="text-[1.1rem] font-extrabold text-[var(--ink)]">
                          سجل الحضور والساعات التدريبية
                        </h2>
                        {isSelf && (
                          <button
                            type="button"
                            onClick={onGoToOnlineCourses}
                            className="text-[0.8rem] font-bold text-[var(--teal)] hover:underline"
                          >
                            دخول الدورات لتسجيل الحضور
                          </button>
                        )}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-3">
                        <div className="rounded-2xl border border-[var(--ok-border)] bg-[var(--ok-bg)] p-4 flex items-center justify-between">
                          <div>
                            <span className="block text-[0.78rem] font-bold text-[var(--muted)]">
                              إجمالي الساعات التدريبية
                            </span>
                            <strong className="text-[1.4rem] font-extrabold text-[var(--ink)] tabular-nums">
                              {hoursCount} ساعة
                            </strong>
                          </div>
                          <Clock className="w-7 h-7 text-[var(--ok)] shrink-0" />
                        </div>
                        <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-4 flex items-center justify-between">
                          <div>
                            <span className="block text-[0.78rem] font-bold text-[var(--muted)]">
                              إجمالي المحاضرات التي حضرها
                            </span>
                            <strong className="text-[1.4rem] font-extrabold text-[var(--ink)] tabular-nums">
                              {lecturesCount} محاضرة
                            </strong>
                          </div>
                          <BookOpen className="w-7 h-7 text-[var(--teal)] shrink-0" />
                        </div>
                      </div>

                      {canEditAttendance && onUpdateAttendance && (
                        hasProfileDoc ? (
                          <form
                            onSubmit={handleSaveAttendance}
                            className="mt-3 pt-3 border-t border-[var(--border)] flex flex-wrap items-end gap-3"
                          >
                            <div className="flex flex-col gap-1 flex-1 min-w-[120px]">
                              <label htmlFor="att-hours" className="text-[0.8rem] font-bold">
                                عدد الساعات
                              </label>
                              <input
                                id="att-hours"
                                type="text"
                                inputMode="numeric"
                                dir="ltr"
                                maxLength={6}
                                placeholder="0"
                                value={hoursDraft}
                                onChange={(e) => {
                                  const normalized = e.target.value
                                    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
                                    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
                                    .replace(/[^0-9]/g, '');
                                  setHoursDraft(normalized);
                                }}
                                className="w-full px-3 py-2 rounded-xl border border-[var(--border-strong)] bg-[var(--bg)] text-right tabular-nums"
                              />
                            </div>
                            <div className="flex flex-col gap-1 flex-1 min-w-[120px]">
                              <label htmlFor="att-lectures" className="text-[0.8rem] font-bold">
                                عدد المحاضرات
                              </label>
                              <input
                                id="att-lectures"
                                type="text"
                                inputMode="numeric"
                                dir="ltr"
                                maxLength={6}
                                placeholder="0"
                                value={lecturesDraft}
                                onChange={(e) => {
                                  const normalized = e.target.value
                                    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
                                    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
                                    .replace(/[^0-9]/g, '');
                                  setLecturesDraft(normalized);
                                }}
                                className="w-full px-3 py-2 rounded-xl border border-[var(--border-strong)] bg-[var(--bg)] text-right tabular-nums"
                              />
                            </div>
                            <button
                              type="submit"
                              disabled={attBusy}
                              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[var(--teal)] hover:bg-[var(--teal-hover)] text-white text-[0.84rem] font-bold disabled:opacity-60 transition"
                            >
                              <Plus className="w-4 h-4" />
                              <span>{attBusy ? 'جاري الحفظ...' : 'حفظ الحضور'}</span>
                            </button>
                          </form>
                        ) : (
                          <p className="text-[0.8rem] text-[var(--muted)] mt-2 pt-2 border-t border-[var(--border)]">
                            سيصبح تعديل ساعات التدريب والمحاضرات متاحاً فور دخول الطالب إلى صفحته الشخصية لأول مرة.
                          </p>
                        )
                      )}
                    </div>
                  )}

                  {/* Bio Card */}
                  <div className="rounded-[20px] border border-[var(--border)] bg-[var(--surface)] p-6 shadow-sm">
                    <h2 className="text-[1.1rem] font-extrabold text-[var(--ink)] mb-2.5">
                      نبذة عني
                    </h2>
                    <p className="text-[0.92rem] text-[var(--muted)] leading-relaxed whitespace-pre-line">
                      {profile?.bio?.trim()
                        ? profile.bio
                        : isSelf
                          ? 'لم تضف نبذة بعد — يمكنك الضغط على "تعديل الملف الشخصي" لإضافة نبذة عنك.'
                          : 'لم تتم إضافة نبذة شخصية بعد.'}
                    </p>
                  </div>

                  {/* In-Person Registrations (students only) */}
                  {!isStaffProfile && (
                    <div className="rounded-[20px] border border-[var(--border)] bg-[var(--surface)] p-6 shadow-sm">
                      <div className="flex items-center justify-between gap-2 mb-3">
                        <h2 className="text-[1.1rem] font-extrabold text-[var(--ink)]">
                          التسجيلات في الدورات الوجاهية ({inPersonRegs.length})
                        </h2>
                        {isSelf && (
                          <button
                            type="button"
                            onClick={onGoToCourses}
                            className="text-[0.8rem] font-bold text-[var(--teal)] hover:underline"
                          >
                            تصفح الدورات
                          </button>
                        )}
                      </div>
                      {inPersonRegs.length === 0 ? (
                        <p className="text-[0.88rem] text-[var(--muted)] py-3">
                          لا توجد تسجيلات وجاهية مسجلة حالياً.
                        </p>
                      ) : (
                        <div className="flex flex-col gap-2">
                          {inPersonRegs.map((reg) => (
                            <div
                              key={reg.id}
                              className="flex flex-wrap items-center justify-between gap-2 p-3.5 rounded-xl border border-[var(--border)] bg-[var(--bg)]"
                            >
                              <span className="text-[0.9rem] font-bold text-[var(--ink)]">
                                {reg.courseTitle}
                              </span>
                              <span
                                className={`text-[0.78rem] font-extrabold px-2.5 py-1 rounded-lg ${
                                  reg.status === 'approved'
                                    ? 'bg-[var(--ok-bg)] text-[var(--ok)] border border-[var(--ok-border)]'
                                    : reg.status === 'rejected'
                                      ? 'bg-[var(--danger-bg)] text-[var(--danger)] border border-[var(--danger-border)]'
                                      : 'bg-[var(--warn-bg)] text-[var(--warn)] border border-[var(--warn-border)]'
                                }`}
                              >
                                {STATUS_LABELS[reg.status]}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Saved Courses (only shown on own student profile) */}
                  {isSelf && !isStaffProfile && (
                    <div className="rounded-[20px] border border-[var(--border)] bg-[var(--surface)] p-6 shadow-sm">
                      <h2 className="text-[1.1rem] font-extrabold text-[var(--ink)] mb-3">
                        الدورات المحفوظة ({savedCourses.length})
                      </h2>
                      {savedCourses.length === 0 ? (
                        <p className="text-[0.88rem] text-[var(--muted)] py-2">
                          لم تحفظ أي دورة بعد — اضغط أيقونة الحفظ على أي دورة لتظهر هنا.
                        </p>
                      ) : (
                        <div className="flex flex-col gap-2">
                          {savedCourses.map((c) => (
                            <div
                              key={c.id}
                              className="flex items-center justify-between gap-2 p-3 rounded-xl border border-[var(--border)] bg-[var(--bg)]"
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                <Bookmark className="w-4 h-4 text-[var(--ok)] fill-current shrink-0" />
                                <span className="text-[0.88rem] font-bold text-[var(--ink)] truncate">
                                  {c.title}
                                </span>
                              </div>
                              <span className="text-[0.74rem] font-bold text-[var(--muted)] shrink-0">
                                {c.kind === 'online' ? 'أونلاين' : 'وجاهي'}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </>
              )}
            </div>

            {/* Sidebar Details Column */}
            <aside className="flex flex-col gap-5">
              <div className="rounded-[20px] border border-[var(--border)] bg-[var(--surface)] p-6 shadow-sm">
                <h2 className="text-[1.06rem] font-extrabold text-[var(--ink)] mb-4">
                  المعلومات والنشاط
                </h2>

                <div className="flex flex-col gap-3.5 text-[0.86rem]">
                  <div className="flex items-start gap-3">
                    <UserIcon className="w-4 h-4 text-[var(--teal)] mt-1 shrink-0" />
                    <div className="min-w-0">
                      <span className="block text-[0.76rem] font-bold text-[var(--muted)]">
                        الصلاحية
                      </span>
                      <strong className="text-[var(--ink)] font-extrabold">{roleBadgeText}</strong>
                    </div>
                  </div>

                  {!isStaffProfile && (
                    <div className="flex items-start gap-3 pt-3 border-t border-[var(--border)]">
                      <CheckCircle2 className="w-4 h-4 text-[var(--ok)] mt-1 shrink-0" />
                      <div className="min-w-0">
                        <span className="block text-[0.76rem] font-bold text-[var(--muted)]">
                          حالة الدورات الإلكترونية
                        </span>
                        <strong className={`font-extrabold ${statusColorClass}`}>{statusText}</strong>
                      </div>
                    </div>
                  )}

                  {email && (
                    <div className="flex items-start gap-3 pt-3 border-t border-[var(--border)]">
                      <Mail className="w-4 h-4 text-[var(--teal)] mt-1 shrink-0" />
                      <div className="min-w-0">
                        <span className="block text-[0.76rem] font-bold text-[var(--muted)]">
                          البريد الإلكتروني
                        </span>
                        <strong
                          dir="ltr"
                          className="block text-[var(--ink)] font-bold truncate text-right"
                        >
                          {email}
                        </strong>
                      </div>
                    </div>
                  )}

                  <div className="flex items-start gap-3 pt-3 border-t border-[var(--border)]">
                    <Phone className="w-4 h-4 text-[var(--ok)] mt-1 shrink-0" />
                    <div className="min-w-0 flex-1">
                      <span className="block text-[0.76rem] font-bold text-[var(--muted)]">
                        رقم الهاتف
                      </span>
                      {profile?.phone ? (
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <strong dir="ltr" className="text-[var(--ink)] font-bold">
                            {profile.phone}
                          </strong>
                          {waDigits && !isSelf && (
                            <a
                              href={`https://wa.me/${waDigits}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#16a34a] text-white text-[0.74rem] font-bold hover:bg-[#15803d]"
                            >
                              <WhatsAppIcon className="w-3.5 h-3.5" />
                              <span>واتساب</span>
                            </a>
                          )}
                        </div>
                      ) : (
                        <span className="text-[var(--muted)]">غير مضاف</span>
                      )}
                    </div>
                  </div>

                  {!isStaffProfile && (
                    <div className="flex items-start gap-3 pt-3 border-t border-[var(--border)]">
                      <Eye className="w-4 h-4 text-[var(--teal)] mt-1 shrink-0" />
                      <div>
                        <span className="block text-[0.76rem] font-bold text-[var(--muted)]">
                          إجمالي الزيارات
                        </span>
                        <strong className="text-[var(--ink)] font-extrabold tabular-nums">
                          {profile?.visits ?? 1} زيارة
                        </strong>
                      </div>
                    </div>
                  )}

                  <div className="flex items-start gap-3 pt-3 border-t border-[var(--border)]">
                    <Clock className="w-4 h-4 text-[var(--teal)] mt-1 shrink-0" />
                    <div>
                      <span className="block text-[0.76rem] font-bold text-[var(--muted)]">
                        آخر زيارة
                      </span>
                      <strong className="text-[var(--ink)] font-bold">
                        {profile?.lastVisitLabel || 'اليوم'}
                      </strong>
                    </div>
                  </div>

                  {profile?.joinedLabel && (
                    <div className="flex items-start gap-3 pt-3 border-t border-[var(--border)]">
                      <Calendar className="w-4 h-4 text-[var(--muted)] mt-1 shrink-0" />
                      <div>
                        <span className="block text-[0.76rem] font-bold text-[var(--muted)]">
                          تاريخ الانضمام
                        </span>
                        <strong className="text-[var(--ink)] font-bold">
                          {profile.joinedLabel}
                        </strong>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </aside>
          </div>
        </div>
      )}
    </section>
  );
}
