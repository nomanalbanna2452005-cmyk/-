import { useEffect, useRef, useState } from 'react';
import {
  Activity,
  Award,
  Bell,
  BookOpen,
  ClipboardList,
  FileText,
  GraduationCap,
  Home,
  Info,
  LayoutDashboard,
  LogOut,
  MapPin,
  Menu,
  MessageCircle,
  Moon,
  ShieldCheck,
  Sun,
  User as UserIcon,
  Wallet,
  X,
} from 'lucide-react';
import { STATUS_LABELS, type RequestStatus, type UserProfile } from '../types';
import { MedicalMarkIcon } from './Icons';

export type AppView =
  | 'home'
  | 'specialties'
  | 'courses'
  | 'payment'
  | 'info'
  | 'profile'
  | 'audit'
  | 'mycourses'
  | 'verify'
  | 'admin';

export interface HeaderNotification {
  id: string;
  title: string;
  desc: string;
  tone: 'ok' | 'warn' | 'info';
  onClick: () => void;
}

interface HeaderProps {
  isDark: boolean;
  onToggleTheme: () => void;
  user: { uid: string; email: string; displayName: string; photoURL: string } | null;
  profile: UserProfile | null;
  userStatus: RequestStatus | null;
  isOwner: boolean;
  isAdmin: boolean;
  pendingCount: number;
  pendingReviewsCount?: number;
  unreadChatsCount?: number;
  notifications?: HeaderNotification[];
  onOpenAuth: () => void;
  onOpenAdmin: () => void;
  onOpenDashboard?: () => void;
  onOpenMyCourses?: () => void;
  onOpenVerify?: () => void;
  onOpenChat?: () => void;
  onOpenModerators: () => void;
  onOpenAudit: () => void;
  onOpenProfile: () => void;
  onLogout: () => void;
  activeView?: AppView;
  onNavigate?: (view: AppView, sectionHref?: string) => void;
}

const NAV_ITEMS: Array<{
  key: 'home' | 'specialties' | 'courses' | 'payment' | 'info' | 'contact';
  label: string;
  icon: typeof Home;
  glowClass: string;
}> = [
  { key: 'home', label: 'الرئيسية', icon: Home, glowClass: '' },
  { key: 'specialties', label: 'التخصصات', icon: Activity, glowClass: 'glow-teal' },
  { key: 'courses', label: 'الدورات', icon: BookOpen, glowClass: 'glow-green' },
  { key: 'payment', label: 'الدفع', icon: Wallet, glowClass: 'glow-teal' },
  { key: 'info', label: 'معلومات طبية', icon: Info, glowClass: 'glow-teal' },
  { key: 'contact', label: 'التواصل', icon: MapPin, glowClass: '' },
];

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

export function Header({
  isDark,
  onToggleTheme,
  user,
  profile,
  userStatus,
  isOwner,
  isAdmin,
  pendingCount,
  pendingReviewsCount = 0,
  unreadChatsCount = 0,
  notifications = [],
  onOpenAuth,
  onOpenAdmin,
  onOpenDashboard,
  onOpenMyCourses,
  onOpenVerify,
  onOpenChat,
  onOpenModerators,
  onOpenAudit,
  onOpenProfile,
  onLogout,
  activeView = 'home',
  onNavigate,
}: HeaderProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [contactActive, setContactActive] = useState(false);
  const accountRef = useRef<HTMLDivElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);

  const combinedAdminBadge = pendingCount + pendingReviewsCount + unreadChatsCount;

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (accountRef.current && !accountRef.current.contains(e.target as Node)) {
        setAccountOpen(false);
      }
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setAccountOpen(false);
        setNotifOpen(false);
        setMenuOpen(false);
      }
    };
    document.addEventListener('click', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('click', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, []);

  useEffect(() => {
    if (activeView !== 'home') {
      setContactActive(false);
      return;
    }
    const updateContactState = () => {
      const el = document.querySelector('#contact');
      if (!el) {
        setContactActive(false);
        return;
      }
      const rect = el.getBoundingClientRect();
      setContactActive(rect.top <= 240);
    };
    updateContactState();
    window.addEventListener('scroll', updateContactState, { passive: true });
    return () => window.removeEventListener('scroll', updateContactState);
  }, [activeView]);

  const displayName =
    profile?.name?.trim() ||
    user?.displayName?.trim() ||
    user?.email?.split('@')[0] ||
    'طالب';
  const initials = displayName.slice(0, 1).toUpperCase();
  const avatarSrc = safePhotoUrl(profile?.photo) || safePhotoUrl(user?.photoURL);

  const handleNavSelect = (key: (typeof NAV_ITEMS)[number]['key']) => {
    setMenuOpen(false);
    if (!onNavigate) return;
    if (key === 'contact') {
      setContactActive(true);
      onNavigate('home', '#contact');
      return;
    }
    setContactActive(false);
    onNavigate(key);
  };

  return (
    <header className="sticky top-0 z-30 w-full bg-[var(--header-bg)] backdrop-blur-md border-b border-[var(--border)]">
      <div className="w-full max-w-[1480px] mx-auto h-[64px] sm:h-[68px] px-3 sm:px-5 lg:px-6 flex items-center justify-between gap-2 sm:gap-3">
        {/* Brand */}
        <button
          type="button"
          onClick={() => handleNavSelect('home')}
          className="logo-group inline-flex items-center gap-2 text-[0.98rem] sm:text-[1.04rem] font-extrabold text-[var(--ink)] whitespace-nowrap shrink-0"
        >
          <span className="logo-mark-box w-8 h-8 sm:w-9 sm:h-9 rounded-[10px] inline-flex items-center justify-center bg-[var(--ok-bg)] border border-[var(--ok-border)] transition-all duration-200 shrink-0">
            <MedicalMarkIcon className="w-5 h-5" />
          </span>
          <span>المدرسة الطبية</span>
        </button>

        {/* Primary Navigation — clean multi-page links */}
        <nav
          aria-label="التنقل الرئيسي"
          className={`${
            menuOpen
              ? 'flex flex-col items-stretch absolute top-[64px] sm:top-[68px] inset-x-0 max-h-[calc(100vh-68px)] overflow-y-auto bg-[var(--surface)] border-b border-[var(--border)] p-4 gap-1.5 shadow-xl z-50'
              : 'hidden lg:flex items-center gap-1 p-1 rounded-xl bg-[var(--surface-soft)] border border-[var(--border)] shrink-0'
          }`}
        >
          {NAV_ITEMS.map(({ key, label, icon: Icon, glowClass }) => {
            const isActive =
              key === 'contact'
                ? activeView === 'home' && contactActive
                : key === 'home'
                  ? activeView === 'home' && !contactActive
                  : activeView === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => handleNavSelect(key)}
                className={`glow-nav-link ${glowClass} ${
                  isActive ? 'is-active' : ''
                } inline-flex items-center gap-2 font-bold text-[0.84rem] text-[var(--muted)] px-3 py-2 lg:py-1.5 rounded-lg whitespace-nowrap shrink-0`}
              >
                <Icon className="w-4 h-4 shrink-0 lg:hidden" />
                <span>{label}</span>
              </button>
            );
          })}

          {menuOpen && user && (
            <div className="mt-2 pt-3 border-t border-[var(--border)] grid grid-cols-1 sm:grid-cols-2 gap-2">
              {onOpenMyCourses && (
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onOpenMyCourses();
                  }}
                  className={`inline-flex items-center justify-center gap-2 h-10 px-3 rounded-[10px] border text-[0.84rem] font-extrabold transition ${
                    activeView === 'mycourses'
                      ? 'bg-[var(--teal)] border-[var(--teal)] text-white'
                      : 'bg-[var(--ok-bg)] border-[var(--ok-border)] text-[var(--ok)]'
                  }`}
                >
                  <GraduationCap className="w-4 h-4 shrink-0" />
                  <span>دوراتي وشهاداتي</span>
                </button>
              )}
              {onOpenVerify && (
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onOpenVerify();
                  }}
                  className={`inline-flex items-center justify-center gap-2 h-10 px-3 rounded-[10px] border text-[0.84rem] font-extrabold transition ${
                    activeView === 'verify'
                      ? 'bg-[var(--teal)] border-[var(--teal)] text-white'
                      : 'bg-[var(--surface-soft)] border-[var(--border-strong)] text-[var(--ink)]'
                  }`}
                >
                  <Award className="w-4 h-4 shrink-0" />
                  <span>التحقق من الشهادة</span>
                </button>
              )}
            </div>
          )}

          {menuOpen && isAdmin && (
            <div className="mt-2 pt-3 border-t border-[var(--border)] grid grid-cols-1 sm:grid-cols-3 gap-2">
              {onOpenDashboard && (
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onOpenDashboard();
                  }}
                  className={`sm:col-span-3 inline-flex items-center justify-center gap-2 h-10 px-3 rounded-[10px] border text-[0.84rem] font-extrabold transition ${
                    activeView === 'admin'
                      ? 'bg-[var(--teal)] border-[var(--teal)] text-white'
                      : 'bg-[#0a2a4a] dark:bg-[var(--teal)] border-transparent text-white'
                  }`}
                >
                  <LayoutDashboard className="w-4 h-4 shrink-0" />
                  <span>لوحة الإدارة الموحّدة</span>
                  {combinedAdminBadge > 0 && (
                    <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-rose-600 text-white text-[0.72rem] font-extrabold inline-flex items-center justify-center tabular-nums">
                      {combinedAdminBadge}
                    </span>
                  )}
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onOpenAudit();
                }}
                className={`inline-flex items-center justify-center gap-2 h-10 px-3 rounded-[10px] border text-[0.84rem] font-extrabold transition ${
                  activeView === 'audit'
                    ? 'bg-[var(--teal)] border-[var(--teal)] text-white'
                    : 'bg-[var(--surface-soft)] border-[var(--border-strong)] text-[var(--ink)]'
                }`}
              >
                <FileText className="w-4 h-4 shrink-0" />
                <span>السجل والتدقيق</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onOpenModerators();
                }}
                className="inline-flex items-center justify-center gap-2 h-10 px-3 rounded-[10px] bg-[var(--surface-soft)] border border-[var(--border-strong)] text-[var(--ink)] text-[0.84rem] font-extrabold transition"
              >
                <ShieldCheck className="w-4 h-4 text-[var(--teal)] shrink-0" />
                <span>المشرفين والحسابات</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onOpenAdmin();
                }}
                className="inline-flex items-center justify-center gap-2 h-10 px-3 rounded-[10px] bg-[var(--ok-bg)] border border-[var(--ok-border)] text-[var(--ok)] text-[0.84rem] font-extrabold transition"
              >
                <ClipboardList className="w-4 h-4 shrink-0" />
                <span>الطلبات</span>
                {pendingCount > 0 && (
                  <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-rose-600 text-white text-[0.72rem] font-extrabold inline-flex items-center justify-center tabular-nums">
                    {pendingCount}
                  </span>
                )}
              </button>

              {onOpenChat && (
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onOpenChat();
                  }}
                  className="sm:col-span-3 inline-flex items-center justify-center gap-2 h-10 px-3 rounded-[10px] bg-[var(--surface-soft)] border border-[var(--border-strong)] text-[var(--ink)] text-[0.84rem] font-extrabold transition"
                >
                  <MessageCircle className="w-4 h-4 text-[var(--teal)] shrink-0" />
                  <span>الدردشة المباشرة</span>
                  {unreadChatsCount > 0 && (
                    <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-rose-600 text-white text-[0.72rem] font-extrabold inline-flex items-center justify-center tabular-nums">
                      {unreadChatsCount}
                    </span>
                  )}
                </button>
              )}
            </div>
          )}
        </nav>

        {/* Actions */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label="التبديل بين الوضع الداكن والفاتح"
            title="تبديل المظهر"
            className="w-9 h-9 sm:w-10 sm:h-10 rounded-[10px] inline-flex items-center justify-center bg-[var(--surface-soft)] border border-[var(--border)] text-[var(--ink)] dark:text-amber-400 hover:scale-105 hover:border-[#1e88e5] dark:hover:border-amber-300 transition shrink-0"
          >
            {isDark ? <Sun className="w-[18px] h-[18px]" /> : <Moon className="w-[18px] h-[18px]" />}
          </button>

          {user && (
            <div ref={notifRef} className="relative shrink-0">
              <button
                type="button"
                aria-expanded={notifOpen}
                aria-label="الإشعارات"
                title="الإشعارات والتحديثات"
                onClick={() => {
                  setAccountOpen(false);
                  setNotifOpen((prev) => !prev);
                }}
                className="relative w-9 h-9 sm:w-10 sm:h-10 rounded-[10px] inline-flex items-center justify-center bg-[var(--surface-soft)] border border-[var(--border)] text-[var(--ink)] hover:border-[var(--teal)] transition shrink-0"
              >
                <Bell className="w-[18px] h-[18px]" />
                {notifications.length > 0 && (
                  <span className="absolute -top-1 -left-1 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-600 text-white text-[0.65rem] font-extrabold inline-flex items-center justify-center tabular-nums">
                    {notifications.length}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute top-[calc(100%+8px)] left-0 z-50 w-[min(320px,calc(100vw-24px))] bg-[var(--surface)] text-[var(--ink)] border border-[var(--border)] rounded-[16px] shadow-[var(--shadow-lg)] p-2 animate-modal-enter">
                  <div className="px-3 py-2 border-b border-[var(--border)] flex items-center justify-between">
                    <strong className="text-[0.88rem] font-extrabold">الإشعارات</strong>
                    <span className="text-[0.72rem] font-bold text-[var(--muted)]">
                      {notifications.length} تنبيه
                    </span>
                  </div>
                  {notifications.length === 0 ? (
                    <p className="p-4 text-center text-[0.82rem] text-[var(--muted)] font-semibold">
                      لا توجد إشعارات جديدة حالياً.
                    </p>
                  ) : (
                    <div className="flex flex-col gap-1 max-h-[280px] overflow-y-auto pt-1">
                      {notifications.map((n) => (
                        <button
                          key={n.id}
                          type="button"
                          onClick={() => {
                            setNotifOpen(false);
                            n.onClick();
                          }}
                          className="w-full text-right p-2.5 rounded-xl hover:bg-[var(--bg)] transition flex flex-col gap-0.5"
                        >
                          <span
                            className={`text-[0.8rem] font-extrabold ${
                              n.tone === 'ok'
                                ? 'text-[var(--ok)]'
                                : n.tone === 'warn'
                                  ? 'text-amber-600 dark:text-amber-300'
                                  : 'text-[var(--teal)]'
                            }`}
                          >
                            {n.title}
                          </span>
                          <span className="text-[0.75rem] text-[var(--muted)] leading-snug">
                            {n.desc}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {isAdmin && (
            <div className="hidden sm:flex items-center gap-1.5 shrink-0">
              {onOpenDashboard ? (
                <button
                  type="button"
                  onClick={onOpenDashboard}
                  aria-label={
                    combinedAdminBadge > 0
                      ? `لوحة الإدارة (${combinedAdminBadge} إشعار)`
                      : 'لوحة الإدارة'
                  }
                  title="لوحة الإدارة الموحّدة (الطلبات، الشهادات، التقييمات، المشرفين، السجل، والدردشة)"
                  className={`relative inline-flex items-center justify-center gap-2 h-9 sm:h-10 px-3 sm:px-3.5 rounded-[10px] border text-[0.82rem] font-extrabold whitespace-nowrap hover:-translate-y-0.5 transition shrink-0 shadow-sm ${
                    activeView === 'admin'
                      ? 'bg-[var(--teal)] border-[var(--teal)] text-white'
                      : 'bg-[#0a2a4a] dark:bg-[var(--teal)] border-transparent text-white hover:bg-[var(--teal-hover)]'
                  }`}
                >
                  <LayoutDashboard className="w-[17px] h-[17px] shrink-0" />
                  <span className="hidden xl:inline">لوحة الإدارة</span>
                  {combinedAdminBadge > 0 && (
                    <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-rose-600 text-white text-[0.68rem] font-extrabold inline-flex items-center justify-center tabular-nums">
                      {combinedAdminBadge}
                    </span>
                  )}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onOpenAdmin}
                  aria-label={pendingCount > 0 ? `الطلبات (${pendingCount} بانتظار المراجعة)` : 'الطلبات'}
                  className="relative inline-flex items-center justify-center gap-1.5 h-9 sm:h-10 px-3 rounded-[10px] bg-[var(--ok-bg)] border border-[var(--ok-border)] text-[var(--ok)] text-[0.82rem] font-extrabold whitespace-nowrap transition shrink-0"
                >
                  <ClipboardList className="w-[17px] h-[17px] shrink-0" />
                  <span className="hidden xl:inline">الطلبات</span>
                  {pendingCount > 0 && (
                    <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-rose-600 text-white text-[0.68rem] font-extrabold inline-flex items-center justify-center tabular-nums">
                      {pendingCount}
                    </span>
                  )}
                </button>
              )}
            </div>
          )}

          {!user ? (
            <button
              type="button"
              onClick={onOpenAuth}
              className="login-shimmer relative overflow-hidden h-9 sm:h-10 px-3 sm:px-4 rounded-[10px] bg-[var(--teal)] hover:bg-[var(--teal-hover)] text-white text-[0.82rem] sm:text-[0.86rem] font-bold whitespace-nowrap transition shadow-sm hover:-translate-y-0.5 shrink-0"
            >
              دخول الطلاب
            </button>
          ) : (
            <div ref={accountRef} className="relative shrink-0">
              <button
                type="button"
                aria-expanded={accountOpen}
                aria-label={`حساب ${displayName}`}
                onClick={() => setAccountOpen((prev) => !prev)}
                className="flex items-center gap-1.5 sm:gap-2 h-9 sm:h-10 p-1 md:pr-1.5 md:pl-2.5 rounded-full bg-[var(--surface)] border border-[var(--border)] text-[var(--ink)] hover:border-[var(--teal)] transition whitespace-nowrap"
              >
                <span className="w-[28px] h-[28px] sm:w-[30px] sm:h-[30px] rounded-full inline-flex items-center justify-center bg-[var(--teal)] text-white font-extrabold text-[0.78rem] overflow-hidden shrink-0">
                  {avatarSrc ? (
                    <img
                      src={avatarSrc}
                      alt={displayName}
                      className="w-full h-full object-cover"
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    initials
                  )}
                </span>
                <span className="hidden md:inline max-w-[140px] truncate text-[0.82rem] font-bold">
                  {displayName}
                </span>
                {isAdmin && (
                  <span
                    className={`hidden md:inline px-1.5 py-0.5 rounded-md text-white text-[0.65rem] font-extrabold leading-none ${
                      isOwner ? 'bg-amber-600' : 'bg-[var(--teal)]'
                    }`}
                  >
                    {isOwner ? 'Owner' : 'Admin'}
                  </span>
                )}
              </button>

              {accountOpen && (
                <div className="absolute top-[calc(100%+8px)] left-0 z-50 w-[min(270px,calc(100vw-24px))] bg-[var(--surface)] text-[var(--ink)] border border-[var(--border)] rounded-[14px] shadow-[var(--shadow-lg)] p-2 animate-modal-enter">
                  <div className="px-3 pt-2.5 pb-3 border-b border-[var(--border)] mb-1.5">
                    <div className="flex items-center gap-2">
                      <strong className="text-[0.92rem] font-extrabold truncate">{displayName}</strong>
                      {isAdmin && (
                        <span
                          className={`px-1.5 py-0.5 rounded-md text-white text-[0.68rem] font-extrabold leading-none shrink-0 ${
                            isOwner ? 'bg-amber-600' : 'bg-[var(--teal)]'
                          }`}
                        >
                          {isOwner ? 'Owner' : 'Admin'}
                        </span>
                      )}
                    </div>
                    <span className="block text-[0.76rem] text-[var(--muted)] truncate" dir="ltr">
                      {user.email}
                    </span>
                    <span
                      className={`block mt-1.5 text-[0.76rem] font-bold ${
                        isAdmin || userStatus === 'approved'
                          ? 'text-[var(--ok)]'
                          : userStatus === 'rejected'
                            ? 'text-[var(--danger)]'
                            : 'text-[var(--warn)]'
                      }`}
                    >
                      {isAdmin
                        ? isOwner
                          ? 'صلاحية: مالك الموقع (Owner)'
                          : 'صلاحية: أدمن (Admin)'
                        : `حالة الطلب: ${STATUS_LABELS[userStatus || 'pending']}`}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setAccountOpen(false);
                      onOpenProfile();
                    }}
                    className="w-full flex items-center gap-2 text-right px-3 py-2 rounded-lg text-[0.86rem] font-bold hover:bg-[var(--bg)] transition"
                  >
                    <UserIcon className="w-4 h-4 text-[var(--muted)]" />
                    <span>ملفي الشخصي</span>
                  </button>
                  {onOpenMyCourses && (
                    <button
                      type="button"
                      onClick={() => {
                        setAccountOpen(false);
                        onOpenMyCourses();
                      }}
                      className="w-full flex items-center gap-2 text-right px-3 py-2 rounded-lg text-[0.86rem] font-bold hover:bg-[var(--bg)] transition"
                    >
                      <GraduationCap className="w-4 h-4 text-[var(--teal)]" />
                      <span>دوراتي وشهاداتي</span>
                    </button>
                  )}
                  {onOpenVerify && (
                    <button
                      type="button"
                      onClick={() => {
                        setAccountOpen(false);
                        onOpenVerify();
                      }}
                      className="w-full flex items-center gap-2 text-right px-3 py-2 rounded-lg text-[0.86rem] font-bold hover:bg-[var(--bg)] transition"
                    >
                      <Award className="w-4 h-4 text-amber-500" />
                      <span>التحقق من الشهادة</span>
                    </button>
                  )}
                  {isAdmin && (
                    <>
                      {onOpenDashboard && (
                        <button
                          type="button"
                          onClick={() => {
                            setAccountOpen(false);
                            onOpenDashboard();
                          }}
                          className="w-full flex items-center gap-2 text-right px-3 py-2 rounded-lg text-[0.86rem] font-bold hover:bg-[var(--bg)] transition"
                        >
                          <LayoutDashboard className="w-4 h-4 text-[var(--teal)]" />
                          <span>لوحة الإدارة الموحّدة</span>
                          {combinedAdminBadge > 0 && (
                            <span className="mr-auto min-w-[20px] h-5 px-1.5 rounded-full bg-rose-600 text-white text-[0.7rem] font-extrabold inline-flex items-center justify-center tabular-nums">
                              {combinedAdminBadge}
                            </span>
                          )}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setAccountOpen(false);
                          onOpenAudit();
                        }}
                        className="w-full flex items-center gap-2 text-right px-3 py-2 rounded-lg text-[0.86rem] font-bold hover:bg-[var(--bg)] transition"
                      >
                        <FileText className="w-4 h-4 text-[var(--teal)]" />
                        <span>سجل التدقيق والفواتير</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setAccountOpen(false);
                          onOpenModerators();
                        }}
                        className="w-full flex items-center gap-2 text-right px-3 py-2 rounded-lg text-[0.86rem] font-bold hover:bg-[var(--bg)] transition"
                      >
                        <ShieldCheck className="w-4 h-4 text-[var(--teal)]" />
                        <span>{isOwner ? 'إدارة المالكين والأدمن والحظر' : 'الفريق وحظر الحسابات'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setAccountOpen(false);
                          onOpenAdmin();
                        }}
                        className="w-full flex items-center gap-2 text-right px-3 py-2 rounded-lg text-[0.86rem] font-bold hover:bg-[var(--bg)] transition"
                      >
                        <ClipboardList className="w-4 h-4 text-[var(--ok)]" />
                        <span>الطلبات وإشعارات الدفع</span>
                        {pendingCount > 0 && (
                          <span className="mr-auto min-w-[20px] h-5 px-1.5 rounded-full bg-rose-600 text-white text-[0.7rem] font-extrabold inline-flex items-center justify-center tabular-nums">
                            {pendingCount}
                          </span>
                        )}
                      </button>
                      {onOpenChat && (
                        <button
                          type="button"
                          onClick={() => {
                            setAccountOpen(false);
                            onOpenChat();
                          }}
                          className="w-full flex items-center gap-2 text-right px-3 py-2 rounded-lg text-[0.86rem] font-bold hover:bg-[var(--bg)] transition"
                        >
                          <MessageCircle className="w-4 h-4 text-[var(--teal)]" />
                          <span>صندوق الدردشة المباشرة</span>
                          {unreadChatsCount > 0 && (
                            <span className="mr-auto min-w-[20px] h-5 px-1.5 rounded-full bg-rose-600 text-white text-[0.7rem] font-extrabold inline-flex items-center justify-center tabular-nums">
                              {unreadChatsCount}
                            </span>
                          )}
                        </button>
                      )}
                    </>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setAccountOpen(false);
                      onLogout();
                    }}
                    className="w-full flex items-center gap-2 text-right px-3 py-2 rounded-lg text-[0.86rem] font-bold text-[var(--danger)] hover:bg-[var(--danger-bg)] transition"
                  >
                    <LogOut className="w-4 h-4" />
                    <span>تسجيل الخروج</span>
                  </button>
                </div>
              )}
            </div>
          )}

          <button
            type="button"
            aria-label={menuOpen ? 'إغلاق القائمة' : 'فتح القائمة'}
            onClick={() => setMenuOpen((prev) => !prev)}
            className="lg:hidden inline-flex items-center justify-center w-9 h-9 sm:w-10 sm:h-10 rounded-[10px] bg-[var(--surface-soft)] border border-[var(--border)] text-[var(--ink)] shrink-0"
          >
            {menuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>
    </header>
  );
}
