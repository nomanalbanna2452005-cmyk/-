import { useCallback, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  Timestamp,
} from 'firebase/firestore';
import { About } from './components/About';
import { AdminDashboard, type AdminTab } from './components/AdminDashboard';
import { AdminModal } from './components/AdminModal';
import { AnnouncementBanner } from './components/AnnouncementBanner';
import { AuditPage } from './components/AuditPage';
import { AuthModal } from './components/AuthModal';
import { BackToTop } from './components/BackToTop';
import type { AttendanceBatchPayload } from './components/AttendancePanel';
import type { FullBackupSnapshot } from './components/BackupExportPanel';
import { CertificateVerifyPage } from './components/CertificateVerifyPage';
import { Contact } from './components/Contact';
import { Footer } from './components/Footer';
import { Header, type AppView, type HeaderNotification } from './components/Header';
import { Hero } from './components/Hero';
import { HomeHub } from './components/HomeHub';
import { InPersonCourses } from './components/InPersonCourses';
import { LiveChatWidget, type ChatOpenRequest } from './components/LiveChatWidget';
import { MedicalInfo } from './components/MedicalInfo';
import { ModeratorsModal } from './components/ModeratorsModal';
import { MyCoursesPage } from './components/MyCoursesPage';
import { OnlineCourses, type OnlineCourseFormData } from './components/OnlineCourses';
import { PaymentMethods } from './components/PaymentMethods';
import { ProfilePage } from './components/ProfilePage';
import { Reveal } from './components/Reveal';
import { ReviewsSection } from './components/ReviewsSection';
import { Specialties } from './components/Specialties';
import { DEFAULT_INPERSON_COURSES, ONLINE_COURSES } from './data/siteData';
import { auth, db, googleProvider, handleFirestoreError, OperationType, testConnection } from './firebase';
import { ArrowRight, Ban, BookOpen, CheckCircle2, FileCheck2, Users, Wallet } from 'lucide-react';
import {
  EMPTY_ANNOUNCEMENT_SETTINGS,
  EMPTY_PAYMENT_SETTINGS,
  MEDICAL_SPECIALTIES,
  OWNER_ADMIN_EMAILS,
  STATUS_LABELS,
  type AnnouncementLinkTarget,
  type AnnouncementSettings,
  type AttendanceRecord,
  type AttendanceStatus,
  type AuditLogEntry,
  type BannedUser,
  type CertificateCourseType,
  type CertificateRecord,
  type ContactMessage,
  type CourseQuiz,
  type CourseResource,
  type CourseResourceType,
  type InPersonCourse,
  type InPersonRegistration,
  type JoinRequest,
  type MedicalSpecialty,
  type OnlineCourse,
  type PaymentMethodId,
  type PaymentSettings,
  type PublisherRole,
  type QuizAttempt,
  type RequestStatus,
  type StudentReview,
  type StudentGender,
  type SupportChat,
  type UserProfile,
} from './types';

const SAVED_KEY = 'med_school_saved_courses_v1';
const THEME_KEY = 'med_school_theme';
const GUEST_VID_KEY = 'med_school_guest_vid_v1';
const VID_RECORDED_PREFIX = 'med_school_vid_recorded_v1_';
const PRESENCE_SID_KEY = 'med_school_presence_sid_v1';
const ADMIN_SOUND_KEY = 'med_school_admin_sound_v1';
const ONLINE_WINDOW_MS = 150_000;

function playAdminChime() {
  try {
    const AudioCtx =
      window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const notes = [659.25, 880];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.11);
      gain.gain.setValueAtTime(0.0001, now + idx * 0.11);
      gain.gain.exponentialRampToValueAtTime(0.055, now + idx * 0.11 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.11 + 0.24);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.11);
      osc.stop(now + idx * 0.11 + 0.26);
    });
    window.setTimeout(() => {
      void ctx.close().catch(() => {});
    }, 600);
  } catch {
    // ignore autoplay/audio restrictions
  }
}

function getOrCreateGuestVisitorId(): string {
  try {
    const existing = localStorage.getItem(GUEST_VID_KEY);
    if (existing && /^g_[a-zA-Z0-9_-]{12,80}$/.test(existing)) return existing;
    const rand =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID().replace(/-/g, '')
        : `${Date.now()}_${Math.random().toString(36).slice(2, 12)}${Math.random().toString(36).slice(2, 8)}`;
    const next = `g_${rand}`.slice(0, 64);
    localStorage.setItem(GUEST_VID_KEY, next);
    return next;
  } catch {
    return `g_${Date.now()}_${Math.random().toString(36).slice(2, 12)}`.slice(0, 64);
  }
}

function getOrCreatePresenceSessionId(): string {
  try {
    const existing = sessionStorage.getItem(PRESENCE_SID_KEY);
    if (existing && /^[a-zA-Z0-9_-]{8,80}$/.test(existing)) return existing;
    const rand =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID().replace(/-/g, '')
        : `${Date.now()}_${Math.random().toString(36).slice(2, 12)}`;
    const next = `s_${rand}`.slice(0, 64);
    sessionStorage.setItem(PRESENCE_SID_KEY, next);
    return next;
  } catch {
    return `s_${Date.now()}_${Math.random().toString(36).slice(2, 12)}`.slice(0, 64);
  }
}

function loadSavedIds(): Set<string> {
  try {
    const raw = localStorage.getItem(SAVED_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? new Set(parsed.map(String)) : new Set();
  } catch {
    return new Set();
  }
}

function formatDateLabel(ts: unknown): string {
  if (!ts) return '';
  if (typeof ts === 'object' && ts !== null && 'toDate' in ts) {
    const d = (ts as Timestamp).toDate();
    return d.toLocaleDateString('ar-EG-u-nu-latn');
  }
  return '';
}

function formatDateTimeLabel(ts: unknown): string {
  if (!ts) return '';
  if (typeof ts === 'object' && ts !== null && 'toDate' in ts) {
    const d = (ts as Timestamp).toDate();
    return `${d.toLocaleDateString('ar-EG-u-nu-latn')} · ${d.toLocaleTimeString('ar-EG-u-nu-latn', {
      hour: '2-digit',
      minute: '2-digit',
    })}`;
  }
  return '';
}

function isOwnerEmail(email: string | null | undefined, verified: boolean | undefined): boolean {
  if (!email || !verified) return false;
  return (OWNER_ADMIN_EMAILS as readonly string[]).includes(email.trim().toLowerCase());
}

function generateCertCode(): string {
  const year = new Date().getFullYear();
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  for (let i = 0; i < 6; i += 1) {
    suffix += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return `MS-${year}-${suffix}`;
}

function parseVerifyCodeFromHash(): string {
  if (typeof window === 'undefined') return '';
  const hash = window.location.hash || '';
  if (!hash.startsWith('#verify')) return '';
  const qIndex = hash.indexOf('?');
  if (qIndex === -1) return '';
  const params = new URLSearchParams(hash.slice(qIndex + 1));
  return (params.get('code') || '').trim().toUpperCase().replace(/[^A-Z0-9-]/g, '');
}

interface ViewedProfileTarget {
  uid: string;
  name: string;
  email: string;
  specialty: MedicalSpecialty;
  status: RequestStatus | null;
  role: 'admin' | 'moderator' | 'student';
}

export default function App() {
  const [isDark, setIsDark] = useState<boolean>(() =>
    document.documentElement.classList.contains('dark'),
  );
  const [authReady, setAuthReady] = useState(false);
  const [fbUser, setFbUser] = useState<User | null>(null);
  const [isMod, setIsMod] = useState(false);
  const [profile, setProfile] = useState<UserProfile | null>(null);

  const [onlineCategory, setOnlineCategory] = useState<'all' | MedicalSpecialty>('all');
  const [inPersonCategory, setInPersonCategory] = useState<'all' | MedicalSpecialty>('all');
  const [savedIds, setSavedIds] = useState<Set<string>>(() => loadSavedIds());

  const [myJoinRequest, setMyJoinRequest] = useState<JoinRequest | null>(null);
  const [allRequests, setAllRequests] = useState<JoinRequest[]>([]);
  const [moderators, setModerators] = useState<string[]>([]);
  const [bannedUsers, setBannedUsers] = useState<BannedUser[]>([]);
  const [selfBanInfo, setSelfBanInfo] = useState<BannedUser | null>(null);

  const [customOnlineCourses, setCustomOnlineCourses] = useState<OnlineCourse[]>([]);
  const [inPersonCourses, setInPersonCourses] = useState<InPersonCourse[]>([]);
  const [coursesLoaded, setCoursesLoaded] = useState(false);
  const [inPersonRegs, setInPersonRegs] = useState<InPersonRegistration[]>([]);
  const [paymentSettings, setPaymentSettings] = useState<PaymentSettings>(EMPTY_PAYMENT_SETTINGS);

  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<'login' | 'apply'>('login');
  const [applyCourseId, setApplyCourseId] = useState<string | undefined>(undefined);
  const [applyAllowUpdate, setApplyAllowUpdate] = useState(false);
  const [adminModalOpen, setAdminModalOpen] = useState(false);
  const [modsModalOpen, setModsModalOpen] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [chatOpenRequest, setChatOpenRequest] = useState<ChatOpenRequest | null>(null);
  const [supportChats, setSupportChats] = useState<SupportChat[]>([]);
  const [studentChat, setStudentChat] = useState<SupportChat | null>(null);
  const [activeView, setActiveView] = useState<AppView>('home');
  const [coursesTab, setCoursesTab] = useState<'online' | 'inperson'>('online');
  const [viewedTarget, setViewedTarget] = useState<ViewedProfileTarget | null>(null);
  const [viewedProfile, setViewedProfile] = useState<UserProfile | null>(null);
  const [viewedProfileDocExists, setViewedProfileDocExists] = useState(false);
  const [viewedLoading, setViewedLoading] = useState(false);
  const [allUsers, setAllUsers] = useState<UserProfile[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [auditLoading, setAuditLoading] = useState(false);
  const [approvedReviews, setApprovedReviews] = useState<StudentReview[]>([]);
  const [allReviews, setAllReviews] = useState<StudentReview[]>([]);
  const [myReview, setMyReview] = useState<StudentReview | null>(null);
  const [myCertificates, setMyCertificates] = useState<CertificateRecord[]>([]);
  const [allCertificates, setAllCertificates] = useState<CertificateRecord[]>([]);
  const [attendanceRecords, setAttendanceRecords] = useState<AttendanceRecord[]>([]);
  const [contactMessages, setContactMessages] = useState<ContactMessage[]>([]);
  const [announcement, setAnnouncement] = useState<AnnouncementSettings>(
    EMPTY_ANNOUNCEMENT_SETTINGS,
  );
  const [courseResources, setCourseResources] = useState<CourseResource[]>([]);
  const [courseQuizzes, setCourseQuizzes] = useState<CourseQuiz[]>([]);
  const [quizAttempts, setQuizAttempts] = useState<QuizAttempt[]>([]);
  const [syncedProgress, setSyncedProgress] = useState<Record<string, number> | undefined>(
    undefined,
  );
  const [adminTab, setAdminTab] = useState<AdminTab>('requests');
  const [adminTabNonce, setAdminTabNonce] = useState(0);
  const [adminSoundEnabled, setAdminSoundEnabled] = useState<boolean>(() => {
    try {
      return localStorage.getItem(ADMIN_SOUND_KEY) !== '0';
    } catch {
      return true;
    }
  });
  const [verifyCodeParam, setVerifyCodeParam] = useState<string>('');
  const [totalVisits, setTotalVisits] = useState<number | null>(null);
  const [registeredCount, setRegisteredCount] = useState<number | null>(null);
  const [signedInOnlineNow, setSignedInOnlineNow] = useState<number | null>(null);
  const [onlineNow, setOnlineNow] = useState<number | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const modListenerInitRef = useRef(false);
  const lastModStateRef = useRef(false);
  const presenceSidRef = useRef<string>('');
  const recordedVisitorsRef = useRef<Set<string>>(new Set());
  const chatSnapshotInitRef = useRef(false);
  const seenChatTsRef = useRef<Map<string, number>>(new Map());
  const adminSoundRef = useRef(adminSoundEnabled);
  adminSoundRef.current = adminSoundEnabled;
  const progressSaveTimerRef = useRef<number | null>(null);

  const notify = useCallback((msg: string) => {
    setToast(msg);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(t);
  }, [toast]);

  const openChatInbox = useCallback((chatId?: string | null) => {
    setChatOpenRequest({ nonce: Date.now(), mode: 'inbox', chatId: chatId ?? null });
    setChatOpen(true);
  }, []);

  const openStudentSupportChat = useCallback(() => {
    setChatOpenRequest({ nonce: Date.now(), mode: 'support' });
    setChatOpen(true);
  }, []);

  const toggleAdminSound = useCallback(() => {
    setAdminSoundEnabled((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(ADMIN_SOUND_KEY, next ? '1' : '0');
      } catch {
        // ignore storage errors
      }
      notify(next ? 'تم تفعيل صوت تنبيه الرسائل الجديدة.' : 'تم كتم صوت تنبيه الرسائل.');
      return next;
    });
  }, [notify]);

  const toggleTheme = () => {
    setIsDark((prev) => {
      const next = !prev;
      document.documentElement.classList.toggle('dark', next);
      try {
        localStorage.setItem(THEME_KEY, next ? 'dark' : 'light');
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  const toggleSave = (courseId: string) => {
    setSavedIds((prev) => {
      const next = new Set(prev);
      if (next.has(courseId)) {
        next.delete(courseId);
        notify('تمت إزالة الدورة من المحفوظات.');
      } else {
        next.add(courseId);
        notify('تم حفظ الدورة.');
      }
      try {
        localStorage.setItem(SAVED_KEY, JSON.stringify([...next]));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  const isOwner = isOwnerEmail(fbUser?.email, fbUser?.emailVerified);
  const isSelfBanned = !isOwner && Boolean(selfBanInfo);
  const isAdmin = isOwner || (Boolean(fbUser?.emailVerified) && isMod && !isSelfBanned);
  const userStatus: RequestStatus | null = fbUser
    ? isAdmin
      ? 'approved'
      : myJoinRequest?.status || null
    : null;
  const allOnlineCourses: OnlineCourse[] = [...ONLINE_COURSES, ...customOnlineCourses];
  const approvedCourseIds: string[] = isAdmin
    ? allOnlineCourses.map((c) => c.id)
    : Array.isArray(myJoinRequest?.approvedCourseIds)
      ? myJoinRequest.approvedCourseIds
      : [];
  const requestedCourseIds: string[] = Array.isArray(myJoinRequest?.requestedCourseIds)
    ? myJoinRequest.requestedCourseIds
    : [];
  const pendingCount = allRequests.filter((r) => r.status === 'pending').length;
  const pendingReviewsCount = allReviews.filter((r) => r.status === 'pending').length;
  const adminUnreadChatsCount = supportChats.filter(
    (c) => c.unreadByAdmin || c.status === 'waiting',
  ).length;
  const chatUnreadBadgeCount = isAdmin
    ? adminUnreadChatsCount
    : studentChat?.unreadByStudent
      ? 1
      : 0;

  // Startup connection validation
  useEffect(() => {
    void testConnection();
  }, []);

  // Support QR / direct link verification via #verify?code=...
  useEffect(() => {
    const syncFromHash = () => {
      if (window.location.hash.startsWith('#verify')) {
        setVerifyCodeParam(parseVerifyCodeFromHash());
        setActiveView('verify');
      }
    };
    syncFromHash();
    window.addEventListener('hashchange', syncFromHash);
    return () => window.removeEventListener('hashchange', syncFromHash);
  }, []);

  // Real-time support chats listener (admin inbox or student single doc)
  useEffect(() => {
    if (!authReady || !fbUser || !fbUser.emailVerified) {
      setSupportChats([]);
      setStudentChat(null);
      return;
    }

    const mapChat = (id: string, d: Record<string, unknown>): SupportChat => {
      const ts = d.lastMessageAt;
      const ms = ts instanceof Timestamp ? ts.toMillis() : 0;
      const label =
        ts instanceof Timestamp
          ? ts.toDate().toLocaleString('ar-EG', {
              hour: '2-digit',
              minute: '2-digit',
              day: 'numeric',
              month: 'short',
            })
          : 'الآن';
      return {
        id,
        studentUid: typeof d.studentUid === 'string' ? d.studentUid : id,
        studentName: typeof d.studentName === 'string' ? d.studentName : 'طالب',
        studentEmail: typeof d.studentEmail === 'string' ? d.studentEmail : '',
        studentPhoto: typeof d.studentPhoto === 'string' ? d.studentPhoto : '',
        status: d.status === 'assigned' || d.status === 'closed' ? d.status : 'waiting',
        assignedAdminUid: typeof d.assignedAdminUid === 'string' ? d.assignedAdminUid : '',
        assignedAdminName: typeof d.assignedAdminName === 'string' ? d.assignedAdminName : '',
        assignedAdminEmail: typeof d.assignedAdminEmail === 'string' ? d.assignedAdminEmail : '',
        lastMessageText: typeof d.lastMessageText === 'string' ? d.lastMessageText : '',
        lastMessageSenderRole:
          d.lastMessageSenderRole === 'admin' || d.lastMessageSenderRole === 'system'
            ? d.lastMessageSenderRole
            : 'student',
        lastMessageAtMs: ms,
        lastMessageAtLabel: label,
        unreadByAdmin: Boolean(d.unreadByAdmin),
        unreadByStudent: Boolean(d.unreadByStudent),
      };
    };

    if (isAdmin) {
      setStudentChat(null);
      const q = query(
        collection(db, 'support_chats'),
        orderBy('lastMessageAt', 'desc'),
        limit(40),
      );
      const unsub = onSnapshot(
        q,
        (snap) => {
          const rows = snap.docs.map((docSnap) =>
            mapChat(docSnap.id, docSnap.data() as Record<string, unknown>),
          );
          if (!chatSnapshotInitRef.current) {
            chatSnapshotInitRef.current = true;
            const map = new Map<string, number>();
            rows.forEach((r) => map.set(r.id, r.lastMessageAtMs));
            seenChatTsRef.current = map;
          } else {
            let hasFreshStudentMsg = false;
            rows.forEach((r) => {
              const prevMs = seenChatTsRef.current.get(r.id);
              if (
                r.unreadByAdmin &&
                r.lastMessageSenderRole === 'student' &&
                (prevMs === undefined || r.lastMessageAtMs > prevMs)
              ) {
                hasFreshStudentMsg = true;
              }
              seenChatTsRef.current.set(r.id, r.lastMessageAtMs);
            });
            if (hasFreshStudentMsg && adminSoundRef.current) {
              playAdminChime();
            }
          }
          setSupportChats(rows);
        },
        (error) => {
          handleFirestoreError(error, OperationType.LIST, 'support_chats');
        },
      );
      return () => {
        chatSnapshotInitRef.current = false;
        unsub();
      };
    }

    setSupportChats([]);
    const ref = doc(db, 'support_chats', fbUser.uid);
    const unsub = onSnapshot(
      ref,
      (snap) => {
        if (!snap.exists()) {
          setStudentChat(null);
          return;
        }
        setStudentChat(mapChat(snap.id, snap.data() as Record<string, unknown>));
      },
      (error) => {
        handleFirestoreError(error, OperationType.GET, `support_chats/${fbUser.uid}`);
      },
    );
    return () => unsub();
  }, [authReady, fbUser, isAdmin]);

  // Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      setFbUser(u);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  // Track unique visitors strictly by account UID (u_<uid>) or persistent guest browser ID (g_<id>)
  useEffect(() => {
    if (!authReady) return;
    const isSignedIn = Boolean(fbUser?.uid);
    const visitorId = isSignedIn ? `u_${fbUser!.uid}` : getOrCreateGuestVisitorId();
    const kind: 'account' | 'guest' = isSignedIn ? 'account' : 'guest';

    if (recordedVisitorsRef.current.has(visitorId)) return;
    const storageKey = `${VID_RECORDED_PREFIX}${visitorId}`;
    try {
      if (localStorage.getItem(storageKey) === '1') {
        recordedVisitorsRef.current.add(visitorId);
        return;
      }
    } catch {
      // ignore storage errors
    }

    recordedVisitorsRef.current.add(visitorId);
    let markedLocally = false;
    try {
      localStorage.setItem(storageKey, '1');
      markedLocally = true;
    } catch {
      // ignore storage errors
    }

    const visitorRef = doc(db, 'unique_visitors', visitorId);
    void setDoc(visitorRef, {
      kind,
      updatedAt: serverTimestamp(),
    }).catch((err) => {
      if (markedLocally) {
        try {
          localStorage.removeItem(storageKey);
        } catch {
          // ignore storage errors
        }
      }
      recordedVisitorsRef.current.delete(visitorId);
      console.error('Failed to record unique visitor:', err);
    });
  }, [authReady, fbUser]);

  // Anonymous real-time presence heartbeat (only writes while tab is visible)
  useEffect(() => {
    if (!authReady) return;
    if (!presenceSidRef.current) {
      presenceSidRef.current = getOrCreatePresenceSessionId();
    }
    const sid = presenceSidRef.current;
    const pRef = doc(db, 'presence', sid);
    const isSignedIn = Boolean(fbUser);

    const sendHeartbeat = () => {
      if (document.visibilityState === 'hidden') return;
      void setDoc(pRef, {
        sessionId: sid,
        isSignedIn,
        lastSeen: serverTimestamp(),
      }).catch((err) => {
        console.error('Presence heartbeat error:', err);
      });
    };

    sendHeartbeat();
    const intervalId = window.setInterval(sendHeartbeat, 60_000);
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') sendHeartbeat();
    };
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [authReady, fbUser]);

  // Admin-only live listeners for visitors, registered accounts, signed-in online, and total online
  useEffect(() => {
    if (!authReady || !isAdmin) {
      setTotalVisits(null);
      setRegisteredCount(null);
      setSignedInOnlineNow(null);
      setOnlineNow(null);
      return;
    }

    const uniqueVisitorsQuery = query(collection(db, 'unique_visitors'), limit(1000));
    const unsubVisits = onSnapshot(
      uniqueVisitorsQuery,
      (snap) => {
        setTotalVisits(snap.size);
      },
      (err) => {
        console.error('Unique visitors listener error:', err);
      },
    );

    const usersQuery = query(collection(db, 'users'), limit(500));
    const unsubUsersCount = onSnapshot(
      usersQuery,
      (snap) => {
        setRegisteredCount(snap.size);
      },
      (err) => {
        console.error('Registered users count listener error:', err);
      },
    );

    let lastPresenceRows: Array<{ ms: number; isSignedIn: boolean }> = [];
    const recomputeOnline = () => {
      const now = Date.now();
      const activeRows = lastPresenceRows.filter((r) => now - r.ms <= ONLINE_WINDOW_MS);
      const signedInActive = activeRows.filter((r) => r.isSignedIn).length;
      setOnlineNow(Math.max(activeRows.length, 1));
      setSignedInOnlineNow(Math.max(signedInActive, fbUser ? 1 : 0));
    };

    const cutoff = Timestamp.fromMillis(Date.now() - ONLINE_WINDOW_MS);
    const presenceQuery = query(
      collection(db, 'presence'),
      where('lastSeen', '>=', cutoff),
      limit(200),
    );
    const unsubPresence = onSnapshot(
      presenceQuery,
      (snap) => {
        lastPresenceRows = snap.docs.map((d) => {
          const data = d.data();
          const ts = data.lastSeen;
          const ms =
            ts && typeof ts === 'object' && 'toMillis' in ts
              ? (ts as Timestamp).toMillis()
              : Date.now();
          return {
            ms,
            isSignedIn: Boolean(data.isSignedIn),
          };
        });
        recomputeOnline();
      },
      (err) => {
        console.error('Presence listener error:', err);
      },
    );

    const pruneTimer = window.setInterval(recomputeOnline, 30_000);

    return () => {
      unsubVisits();
      unsubUsersCount();
      unsubPresence();
      window.clearInterval(pruneTimer);
    };
  }, [authReady, isAdmin, fbUser]);

  // Load public in-person courses catalog
  const loadInPersonCourses = useCallback(async () => {
    const path = 'inperson_courses';
    try {
      const snap = await getDocs(query(collection(db, path), limit(50)));
      const rows: InPersonCourse[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          title: String(data.title || ''),
          category: (data.category || MEDICAL_SPECIALTIES[0]) as MedicalSpecialty,
          level: String(data.level || 'حضوري'),
          date: String(data.date || ''),
          place: String(data.place || ''),
          seats: Number(data.seats || 1),
          description: String(data.description || ''),
          imageKey: (data.imageKey || 'nursing') as InPersonCourse['imageKey'],
          imageUrl: String(data.imageUrl || ''),
          createdByName: String(data.createdByName || ''),
          createdByRole: (data.createdByRole === 'admin' || data.createdByRole === 'moderator'
            ? data.createdByRole
            : '') as PublisherRole,
        };
      });
      setInPersonCourses(rows);
      setCoursesLoaded(true);
    } catch (error) {
      setCoursesLoaded(true);
      handleFirestoreError(error, OperationType.LIST, path);
    }
  }, []);

  const loadPaymentSettings = useCallback(async () => {
    const path = 'settings/payment';
    try {
      const [paySnap, annSnap] = await Promise.all([
        getDoc(doc(db, 'settings', 'payment')),
        getDoc(doc(db, 'settings', 'announcement')),
      ]);
      if (paySnap.exists()) {
        const d = paySnap.data();
        setPaymentSettings({
          jawwalPayNumber: String(d.jawwalPayNumber || ''),
          palPayNumber: String(d.palPayNumber || ''),
          bopAccountName: String(d.bopAccountName || ''),
          bopAccountNumber: String(d.bopAccountNumber || ''),
          bopIban: String(d.bopIban || ''),
        });
      }
      if (annSnap.exists()) {
        const a = annSnap.data();
        setAnnouncement({
          enabled: Boolean(a.enabled),
          text: String(a.text || ''),
          tone: a.tone === 'ok' || a.tone === 'warn' ? a.tone : 'info',
          linkLabel: String(a.linkLabel || ''),
          linkTarget: (
            a.linkTarget === 'courses' ||
            a.linkTarget === 'inperson' ||
            a.linkTarget === 'payment' ||
            a.linkTarget === 'verify'
              ? a.linkTarget
              : ''
          ) as AnnouncementLinkTarget,
        });
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, path);
    }
  }, []);

  // Load public custom online courses catalog
  const loadOnlineCourses = useCallback(async () => {
    const path = 'online_courses';
    try {
      const snap = await getDocs(query(collection(db, path), limit(50)));
      const rows: OnlineCourse[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          title: String(data.title || ''),
          category: (data.category || MEDICAL_SPECIALTIES[0]) as MedicalSpecialty,
          level: String(data.level || 'تأسيسي'),
          units: String(data.units || '6 وحدات'),
          description: String(data.description || ''),
          imageKey: (data.imageKey || 'nursing') as OnlineCourse['imageKey'],
          imageUrl: String(data.imageUrl || ''),
          lessonsPublished: Boolean(data.lessonsPublished),
          lessons: [],
          isCustom: true,
          createdByName: String(data.createdByName || ''),
          createdByRole: (data.createdByRole === 'admin' || data.createdByRole === 'moderator'
            ? data.createdByRole
            : '') as PublisherRole,
        };
      });
      setCustomOnlineCourses(rows);
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  }, []);

  // Load public approved student reviews (strictly matches Firestore list rule)
  const loadApprovedReviews = useCallback(async () => {
    try {
      const snap = await getDocs(
        query(collection(db, 'reviews'), where('status', '==', 'approved'), limit(30)),
      );
      setApprovedReviews(
        snap.docs.map((d) => {
          const rd = d.data();
          return {
            id: d.id,
            uid: String(rd.uid || d.id),
            name: String(rd.name || ''),
            specialty: (rd.specialty || MEDICAL_SPECIALTIES[0]) as MedicalSpecialty,
            courseType: (rd.courseType === 'inperson' ? 'inperson' : 'online') as CertificateCourseType,
            rating: Number(rd.rating || 5),
            comment: String(rd.comment || ''),
            status: 'approved',
            createdAtLabel: formatDateLabel(rd.createdAt),
          };
        }),
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'reviews');
    }
  }, []);

  useEffect(() => {
    void loadOnlineCourses().catch(() => {
      // already logged inside handleFirestoreError
    });
    void loadInPersonCourses().catch(() => {
      // already logged inside handleFirestoreError
    });
    void loadPaymentSettings().catch(() => {
      // already logged inside handleFirestoreError
    });
    void loadApprovedReviews().catch(() => {
      // already logged inside handleFirestoreError
    });
  }, [loadOnlineCourses, loadInPersonCourses, loadPaymentSettings, loadApprovedReviews]);

  // Load user-specific data (profile, role, join requests, in-person registrations, certificates, reviews)
  const loadPrivateData = useCallback(async (u: User | null) => {
    if (!u || !u.emailVerified) {
      setIsMod(false);
      setProfile(null);
      setMyJoinRequest(null);
      setAllRequests([]);
      setModerators([]);
      setBannedUsers([]);
      setAllUsers([]);
      setSelfBanInfo(null);
      setInPersonRegs([]);
      setMyCertificates([]);
      setAllCertificates([]);
      setMyReview(null);
      setAllReviews([]);
      return;
    }

    const emailLower = (u.email || '').trim().toLowerCase();
    const owner = isOwnerEmail(emailLower, u.emailVerified);
    let modFlag = false;
    let bannedFlag = false;

    if (!owner && emailLower) {
      try {
        const myBanDoc = await getDoc(doc(db, 'banned_users', emailLower));
        if (myBanDoc.exists()) {
          const bd = myBanDoc.data();
          bannedFlag = true;
          setSelfBanInfo({
            email: String(bd.email || emailLower),
            name: String(bd.name || ''),
            photo: String(bd.photo || ''),
            reason: String(bd.reason || ''),
            bannedBy: String(bd.bannedBy || ''),
            createdAtLabel: formatDateLabel(bd.createdAt),
          });
        } else {
          setSelfBanInfo(null);
        }
      } catch (error) {
        console.error('Ban check error:', error);
      }
    } else {
      setSelfBanInfo(null);
    }

    if (owner) {
      modFlag = false;
    } else if (emailLower && !bannedFlag) {
      try {
        const myModDoc = await getDoc(doc(db, 'moderators', emailLower));
        modFlag = myModDoc.exists();
      } catch (error) {
        handleFirestoreError(error, OperationType.GET, `moderators/${emailLower}`);
      }
    }
    setIsMod(modFlag);
    const admin = owner || (modFlag && !bannedFlag);

    if (admin) {
      try {
        const [modSnap, bannedSnap, usersSnap] = await Promise.all([
          getDocs(query(collection(db, 'moderators'), limit(50))),
          getDocs(query(collection(db, 'banned_users'), limit(200))),
          getDocs(query(collection(db, 'users'), limit(200))),
        ]);
        setModerators(modSnap.docs.map((d) => d.id.toLowerCase()));
        setBannedUsers(
          bannedSnap.docs.map((d) => {
            const bd = d.data();
            return {
              email: String(bd.email || d.id).toLowerCase(),
              name: String(bd.name || ''),
              photo: String(bd.photo || ''),
              reason: String(bd.reason || ''),
              bannedBy: String(bd.bannedBy || ''),
              createdAtLabel: formatDateLabel(bd.createdAt),
            };
          }),
        );
        setAllUsers(
          usersSnap.docs.map((d) => {
            const pd = d.data();
            return {
              uid: String(pd.uid || d.id),
              name: String(pd.name || ''),
              email: pd.email ? String(pd.email).toLowerCase() : '',
              specialty: (pd.specialty || MEDICAL_SPECIALTIES[0]) as MedicalSpecialty,
              phone: String(pd.phone || ''),
              bio: String(pd.bio || ''),
              photo: String(pd.photo || ''),
              visits: typeof pd.visits === 'number' ? pd.visits : 1,
              hoursCompleted: typeof pd.hoursCompleted === 'number' ? pd.hoursCompleted : 0,
              lecturesAttended: typeof pd.lecturesAttended === 'number' ? pd.lecturesAttended : 0,
              lastVisitLabel: formatDateTimeLabel(pd.lastVisitAt || pd.updatedAt),
              joinedLabel: formatDateLabel(pd.createdAt),
            };
          }),
        );
      } catch (error) {
        console.error('Admin directory load error:', error);
      }
    } else {
      setModerators([]);
      setBannedUsers([]);
      setAllUsers([]);
    }

    try {
      const pRef = doc(db, 'users', u.uid);
      const pSnap = await getDoc(pRef);
      if (pSnap.exists()) {
        const pd = pSnap.data();
        const storedEmail = String(pd.email || '').trim().toLowerCase();
        const storedPhoto = String(pd.photo || '');
        const googlePhoto = (u.photoURL && u.photoURL.startsWith('https://') ? u.photoURL : '').slice(0, 30000);
        const patch: Record<string, unknown> = {};
        if (!storedEmail && emailLower) patch.email = emailLower.slice(0, 120);
        if (!storedPhoto && googlePhoto) patch.photo = googlePhoto;
        if (Object.keys(patch).length > 0) {
          patch.updatedAt = serverTimestamp();
          void updateDoc(pRef, patch).catch((err) => console.error('Profile email/photo sync error:', err));
        }
        setProfile({
          uid: u.uid,
          name: String(pd.name || ''),
          email: storedEmail || emailLower,
          specialty: (pd.specialty || MEDICAL_SPECIALTIES[0]) as MedicalSpecialty,
          phone: String(pd.phone || ''),
          bio: String(pd.bio || ''),
          photo: storedPhoto || googlePhoto,
          visits: typeof pd.visits === 'number' ? pd.visits : 1,
          hoursCompleted: typeof pd.hoursCompleted === 'number' ? pd.hoursCompleted : 0,
          lecturesAttended: typeof pd.lecturesAttended === 'number' ? pd.lecturesAttended : 0,
          lastVisitLabel: formatDateTimeLabel(pd.lastVisitAt || pd.updatedAt),
          joinedLabel: formatDateLabel(pd.createdAt),
        });
      } else {
        const rawName = (u.displayName || emailLower.split('@')[0] || 'طالب').trim();
        const safeName = (rawName.length >= 2 ? rawName : 'طالب').slice(0, 80);
        const safePhoto = (u.photoURL && u.photoURL.startsWith('https://') ? u.photoURL : '').slice(0, 30000);
        try {
          await setDoc(pRef, {
            uid: u.uid,
            name: safeName,
            email: emailLower.slice(0, 120),
            specialty: MEDICAL_SPECIALTIES[0],
            phone: '',
            bio: '',
            photo: safePhoto,
            visits: 1,
            hoursCompleted: 0,
            lecturesAttended: 0,
            lastVisitAt: serverTimestamp(),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          setProfile({
            uid: u.uid,
            name: safeName,
            email: emailLower,
            specialty: MEDICAL_SPECIALTIES[0],
            phone: '',
            bio: '',
            photo: safePhoto,
            visits: 1,
            hoursCompleted: 0,
            lecturesAttended: 0,
            lastVisitLabel: 'الآن',
            joinedLabel: new Date().toLocaleDateString('ar-EG'),
          });
        } catch (err) {
          console.error('Auto-create profile error:', err);
          setProfile(null);
        }
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, `users/${u.uid}`);
    }

    try {
      const myReqSnap = await getDoc(doc(db, 'requests', u.uid));
      if (myReqSnap.exists()) {
        const rd = myReqSnap.data();
        setMyJoinRequest({
          id: myReqSnap.id,
          uid: String(rd.uid || u.uid),
          name: String(rd.name || ''),
          email: String(rd.email || ''),
          specialty: (rd.specialty || MEDICAL_SPECIALTIES[0]) as MedicalSpecialty,
          note: String(rd.note || ''),
          paymentMethod: (rd.paymentMethod || undefined) as PaymentMethodId | undefined,
          receiptRef: String(rd.receiptRef || ''),
          receiptImage: String(rd.receiptImage || ''),
          requestedCourseIds: Array.isArray(rd.requestedCourseIds)
            ? rd.requestedCourseIds.map(String)
            : [],
          approvedCourseIds: Array.isArray(rd.approvedCourseIds)
            ? rd.approvedCourseIds.map(String)
            : [],
          status: (rd.status || 'pending') as RequestStatus,
          createdAtLabel: formatDateTimeLabel(rd.createdAt),
          reviewedByUid: rd.reviewedByUid ? String(rd.reviewedByUid) : undefined,
          reviewedByName: rd.reviewedByName ? String(rd.reviewedByName) : undefined,
          reviewedByEmail: rd.reviewedByEmail ? String(rd.reviewedByEmail) : undefined,
          reviewedAtLabel: formatDateTimeLabel(rd.reviewedAt),
          activationSource:
            rd.activationSource === 'direct_grant'
              ? 'direct_grant'
              : rd.activationSource === 'payment_request'
                ? 'payment_request'
                : undefined,
          adminNote: rd.adminNote ? String(rd.adminNote) : undefined,
        });
      } else {
        setMyJoinRequest(null);
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, `requests/${u.uid}`);
    }

    if (admin) {
      try {
        const reqsSnap = await getDocs(query(collection(db, 'requests'), limit(100)));
        setAllRequests(
          reqsSnap.docs.map((d) => {
            const rd = d.data();
            return {
              id: d.id,
              uid: String(rd.uid || d.id),
              name: String(rd.name || ''),
              email: String(rd.email || ''),
              specialty: (rd.specialty || MEDICAL_SPECIALTIES[0]) as MedicalSpecialty,
              note: String(rd.note || ''),
              paymentMethod: (rd.paymentMethod || undefined) as PaymentMethodId | undefined,
              receiptRef: String(rd.receiptRef || ''),
              receiptImage: String(rd.receiptImage || ''),
              requestedCourseIds: Array.isArray(rd.requestedCourseIds)
                ? rd.requestedCourseIds.map(String)
                : [],
              approvedCourseIds: Array.isArray(rd.approvedCourseIds)
                ? rd.approvedCourseIds.map(String)
                : [],
              status: (rd.status || 'pending') as RequestStatus,
              createdAtLabel: formatDateTimeLabel(rd.createdAt),
              reviewedByUid: rd.reviewedByUid ? String(rd.reviewedByUid) : undefined,
              reviewedByName: rd.reviewedByName ? String(rd.reviewedByName) : undefined,
              reviewedByEmail: rd.reviewedByEmail ? String(rd.reviewedByEmail) : undefined,
              reviewedAtLabel: formatDateTimeLabel(rd.reviewedAt),
              activationSource:
                rd.activationSource === 'direct_grant'
                  ? 'direct_grant'
                  : rd.activationSource === 'payment_request'
                    ? 'payment_request'
                    : undefined,
              adminNote: rd.adminNote ? String(rd.adminNote) : undefined,
            };
          }),
        );
      } catch (error) {
        handleFirestoreError(error, OperationType.LIST, 'requests');
      }
    } else {
      setAllRequests([]);
    }

    try {
      const regQuery = admin
        ? query(collection(db, 'inperson_regs'), limit(100))
        : query(collection(db, 'inperson_regs'), where('uid', '==', u.uid), limit(50));
      const regSnap = await getDocs(regQuery);
      setInPersonRegs(
        regSnap.docs.map((d) => {
          const r = d.data();
          return {
            id: d.id,
            courseId: String(r.courseId || ''),
            uid: String(r.uid || ''),
            name: String(r.name || ''),
            phone: String(r.phone || ''),
            note: String(r.note || ''),
            status: (r.status || 'pending') as RequestStatus,
          };
        }),
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'inperson_regs');
    }

    // Load student's own review
    try {
      const myRevSnap = await getDoc(doc(db, 'reviews', u.uid));
      if (myRevSnap.exists()) {
        const rd = myRevSnap.data();
        setMyReview({
          id: myRevSnap.id,
          uid: String(rd.uid || u.uid),
          name: String(rd.name || ''),
          specialty: (rd.specialty || MEDICAL_SPECIALTIES[0]) as MedicalSpecialty,
          courseType: (rd.courseType === 'inperson' ? 'inperson' : 'online') as CertificateCourseType,
          rating: Number(rd.rating || 5),
          comment: String(rd.comment || ''),
          status: (rd.status || 'pending') as RequestStatus,
          createdAtLabel: formatDateLabel(rd.createdAt),
        });
      } else {
        setMyReview(null);
      }
    } catch (error) {
      console.error('Load own review error:', error);
    }

    // Load student's own certificates
    try {
      const myCertSnap = await getDocs(
        query(collection(db, 'certificates'), where('studentUid', '==', u.uid), limit(50)),
      );
      setMyCertificates(
        myCertSnap.docs.map((d) => {
          const cd = d.data();
          return {
            certCode: String(cd.certCode || d.id),
            studentUid: String(cd.studentUid || ''),
            studentName: String(cd.studentName || ''),
            studentGender:
              cd.studentGender === 'female' ? 'female' : cd.studentGender === 'male' ? 'male' : undefined,
            courseId: String(cd.courseId || ''),
            courseTitle: String(cd.courseTitle || ''),
            courseType: (cd.courseType === 'inperson' ? 'inperson' : 'online') as CertificateCourseType,
            specialty: (cd.specialty || MEDICAL_SPECIALTIES[0]) as MedicalSpecialty,
            issueDate: String(cd.issueDate || ''),
            grade: String(cd.grade || ''),
            instructorName: String(cd.instructorName || ''),
            issuedByUid: String(cd.issuedByUid || ''),
            issuedByName: String(cd.issuedByName || ''),
            revoked: Boolean(cd.revoked),
          };
        }),
      );
    } catch (error) {
      console.error('Load own certificates error:', error);
    }

    // Admin: load all certificates, reviews, and attendance records for management
    if (admin) {
      try {
        const [certsSnap, revsSnap, attSnap] = await Promise.all([
          getDocs(query(collection(db, 'certificates'), limit(100))),
          getDocs(query(collection(db, 'reviews'), limit(100))),
          getDocs(query(collection(db, 'attendance_records'), limit(300))),
        ]);
        setAllCertificates(
          certsSnap.docs.map((d) => {
            const cd = d.data();
            return {
              certCode: String(cd.certCode || d.id),
              studentUid: String(cd.studentUid || ''),
              studentName: String(cd.studentName || ''),
              studentGender:
                cd.studentGender === 'female' ? 'female' : cd.studentGender === 'male' ? 'male' : undefined,
              courseId: String(cd.courseId || ''),
              courseTitle: String(cd.courseTitle || ''),
              courseType: (cd.courseType === 'inperson' ? 'inperson' : 'online') as CertificateCourseType,
              specialty: (cd.specialty || MEDICAL_SPECIALTIES[0]) as MedicalSpecialty,
              issueDate: String(cd.issueDate || ''),
              grade: String(cd.grade || ''),
              instructorName: String(cd.instructorName || ''),
              issuedByUid: String(cd.issuedByUid || ''),
              issuedByName: String(cd.issuedByName || ''),
              revoked: Boolean(cd.revoked),
            };
          }),
        );
        setAllReviews(
          revsSnap.docs.map((d) => {
            const rd = d.data();
            return {
              id: d.id,
              uid: String(rd.uid || d.id),
              name: String(rd.name || ''),
              specialty: (rd.specialty || MEDICAL_SPECIALTIES[0]) as MedicalSpecialty,
              courseType: (rd.courseType === 'inperson' ? 'inperson' : 'online') as CertificateCourseType,
              rating: Number(rd.rating || 5),
              comment: String(rd.comment || ''),
              status: (rd.status || 'pending') as RequestStatus,
              createdAtLabel: formatDateLabel(rd.createdAt),
            };
          }),
        );
        const loadedAttendance: AttendanceRecord[] = attSnap.docs
          .map((d) => {
            const ad = d.data();
            return {
              id: d.id,
              courseType: (ad.courseType === 'online' ? 'online' : 'inperson') as CertificateCourseType,
              courseId: String(ad.courseId || ''),
              courseTitle: String(ad.courseTitle || ''),
              specialty: (ad.specialty || MEDICAL_SPECIALTIES[0]) as MedicalSpecialty,
              sessionDate: String(ad.sessionDate || ''),
              sessionTitle: String(ad.sessionTitle || ''),
              instructorName: String(ad.instructorName || ''),
              studentUid: String(ad.studentUid || ''),
              studentName: String(ad.studentName || ''),
              status: (
                ad.status === 'absent' || ad.status === 'excused' ? ad.status : 'present'
              ) as AttendanceStatus,
              note: String(ad.note || ''),
              recordedByUid: String(ad.recordedByUid || ''),
              recordedByName: String(ad.recordedByName || ''),
              createdAtLabel: formatDateTimeLabel(ad.createdAt),
            };
          })
          .sort((a, b) => b.sessionDate.localeCompare(a.sessionDate));
        setAttendanceRecords(loadedAttendance);

        const [msgSnap, resSnap, quizSnap, attmpSnap] = await Promise.all([
          getDocs(query(collection(db, 'contact_messages'), orderBy('createdAt', 'desc'), limit(150))),
          getDocs(query(collection(db, 'course_resources'), limit(200))),
          getDocs(query(collection(db, 'course_quizzes'), limit(50))),
          getDocs(query(collection(db, 'quiz_attempts'), limit(300))),
        ]);
        setContactMessages(
          msgSnap.docs.map((d) => {
            const md = d.data();
            return {
              id: d.id,
              uid: String(md.uid || ''),
              name: String(md.name || ''),
              email: String(md.email || ''),
              message: String(md.message || ''),
              isRead: Boolean(md.isRead),
              createdAtLabel: formatDateTimeLabel(md.createdAt),
            };
          }),
        );
        setCourseResources(
          resSnap.docs.map((d) => {
            const rd = d.data();
            return {
              id: d.id,
              courseId: String(rd.courseId || ''),
              courseTitle: String(rd.courseTitle || ''),
              title: String(rd.title || ''),
              description: String(rd.description || ''),
              fileUrl: String(rd.fileUrl || ''),
              fileType: (
                rd.fileType === 'slides' || rd.fileType === 'sheet' || rd.fileType === 'link'
                  ? rd.fileType
                  : 'pdf'
              ) as CourseResourceType,
              createdByUid: String(rd.createdByUid || ''),
              createdByName: String(rd.createdByName || ''),
              createdAtLabel: formatDateTimeLabel(rd.createdAt),
            };
          }),
        );
        setCourseQuizzes(
          quizSnap.docs.map((d) => {
            const qd = d.data();
            return {
              courseId: String(qd.courseId || d.id),
              courseTitle: String(qd.courseTitle || ''),
              passScore: Number(qd.passScore || 70),
              enabled: Boolean(qd.enabled),
              questions: Array.isArray(qd.questions) ? qd.questions : [],
              updatedByUid: String(qd.updatedByUid || ''),
              updatedAtLabel: formatDateTimeLabel(qd.updatedAt),
            };
          }),
        );
        setQuizAttempts(
          attmpSnap.docs.map((d) => {
            const ad = d.data();
            return {
              id: d.id,
              courseId: String(ad.courseId || ''),
              courseTitle: String(ad.courseTitle || ''),
              studentUid: String(ad.studentUid || ''),
              studentName: String(ad.studentName || ''),
              score: Number(ad.score || 0),
              correctCount: Number(ad.correctCount || 0),
              totalQuestions: Number(ad.totalQuestions || 0),
              passed: Boolean(ad.passed),
              updatedAtLabel: formatDateTimeLabel(ad.updatedAt),
            };
          }),
        );
      } catch (error) {
        console.error('Admin certificates/reviews/attendance load error:', error);
      }
    } else {
      setAllCertificates([]);
      setAllReviews([]);
      setAttendanceRecords([]);
      setContactMessages([]);

      // Student: load synced course progress, own quiz attempts, and resources/quizzes for approved courses
      try {
        const [progSnap, myAttemptsSnap, myReqSnapForAccess] = await Promise.all([
          getDoc(doc(db, 'course_progress', u.uid)),
          getDocs(query(collection(db, 'quiz_attempts'), where('studentUid', '==', u.uid), limit(50))),
          getDoc(doc(db, 'requests', u.uid)),
        ]);
        if (progSnap.exists()) {
          const pd = progSnap.data().progress;
          if (pd && typeof pd === 'object') {
            const cleanMap: Record<string, number> = {};
            Object.entries(pd as Record<string, unknown>).forEach(([k, v]) => {
              if (typeof v === 'number' && Number.isFinite(v)) {
                cleanMap[k] = Math.max(0, Math.min(100, Math.round(v)));
              }
            });
            setSyncedProgress(cleanMap);
          }
        } else {
          setSyncedProgress(undefined);
        }
        setQuizAttempts(
          myAttemptsSnap.docs.map((d) => {
            const ad = d.data();
            return {
              id: d.id,
              courseId: String(ad.courseId || ''),
              courseTitle: String(ad.courseTitle || ''),
              studentUid: String(ad.studentUid || ''),
              studentName: String(ad.studentName || ''),
              score: Number(ad.score || 0),
              correctCount: Number(ad.correctCount || 0),
              totalQuestions: Number(ad.totalQuestions || 0),
              passed: Boolean(ad.passed),
              updatedAtLabel: formatDateTimeLabel(ad.updatedAt),
            };
          }),
        );
        const approvedIds: string[] =
          myReqSnapForAccess.exists() && Array.isArray(myReqSnapForAccess.data().approvedCourseIds)
            ? (myReqSnapForAccess.data().approvedCourseIds as unknown[])
                .map(String)
                .filter(Boolean)
                .slice(0, 10)
            : [];
        if (approvedIds.length > 0) {
          const [resSnap, quizSnap] = await Promise.all([
            getDocs(query(collection(db, 'course_resources'), where('courseId', 'in', approvedIds), limit(100))),
            getDocs(query(collection(db, 'course_quizzes'), where('courseId', 'in', approvedIds), limit(20))),
          ]);
          setCourseResources(
            resSnap.docs.map((d) => {
              const rd = d.data();
              return {
                id: d.id,
                courseId: String(rd.courseId || ''),
                courseTitle: String(rd.courseTitle || ''),
                title: String(rd.title || ''),
                description: String(rd.description || ''),
                fileUrl: String(rd.fileUrl || ''),
                fileType: (
                  rd.fileType === 'slides' || rd.fileType === 'sheet' || rd.fileType === 'link'
                    ? rd.fileType
                    : 'pdf'
                ) as CourseResourceType,
                createdByUid: String(rd.createdByUid || ''),
                createdByName: String(rd.createdByName || ''),
                createdAtLabel: formatDateTimeLabel(rd.createdAt),
              };
            }),
          );
          setCourseQuizzes(
            quizSnap.docs.map((d) => {
              const qd = d.data();
              return {
                courseId: String(qd.courseId || d.id),
                courseTitle: String(qd.courseTitle || ''),
                passScore: Number(qd.passScore || 70),
                enabled: Boolean(qd.enabled),
                questions: Array.isArray(qd.questions) ? qd.questions : [],
                updatedByUid: String(qd.updatedByUid || ''),
                updatedAtLabel: formatDateTimeLabel(qd.updatedAt),
              };
            }),
          );
        } else {
          setCourseResources([]);
          setCourseQuizzes([]);
        }
      } catch (error) {
        console.error('Student progress/resources/quizzes load error:', error);
      }
    }
  }, []);

  useEffect(() => {
    if (!authReady) return;
    void loadPrivateData(fbUser).catch(() => {
      // handled cleanly by handleFirestoreError
    });
  }, [authReady, fbUser, loadPrivateData]);

  // Real-time moderator status listener for verified non-owner users
  useEffect(() => {
    if (!authReady || !fbUser || !fbUser.emailVerified || !fbUser.email) {
      modListenerInitRef.current = false;
      lastModStateRef.current = false;
      return;
    }
    const emailLower = fbUser.email.trim().toLowerCase();
    if (isOwnerEmail(emailLower, fbUser.emailVerified)) {
      modListenerInitRef.current = false;
      lastModStateRef.current = false;
      return;
    }

    modListenerInitRef.current = false;
    const modRef = doc(db, 'moderators', emailLower);
    const unsubscribe = onSnapshot(
      modRef,
      (snap) => {
        const nextMod = snap.exists();
        const prevMod = lastModStateRef.current;
        lastModStateRef.current = nextMod;

        if (!modListenerInitRef.current) {
          modListenerInitRef.current = true;
          return;
        }

        if (nextMod !== prevMod) {
          setIsMod(nextMod);
          setModerators(nextMod ? [emailLower] : []);
          if (!nextMod) {
            setAllRequests([]);
            setAllUsers([]);
            setAuditLogs([]);
            setAllCertificates([]);
            setAllReviews([]);
            setAdminModalOpen(false);
            setModsModalOpen(false);
            setActiveView((prev) => (prev === 'audit' || prev === 'admin' ? 'home' : prev));
            notify('تمت إزالة صلاحية الإشراف من حسابك.');
          } else {
            notify('تم منح حسابك صلاحية مشرف.');
          }
          void loadPrivateData(fbUser).catch(() => {
            // handled cleanly by handleFirestoreError
          });
        }
      },
      (error) => {
        console.error('Moderator listener error:', error);
      },
    );

    return () => {
      unsubscribe();
    };
  }, [authReady, fbUser, loadPrivateData, notify]);

  // Real-time ban listener for verified non-owner users
  useEffect(() => {
    if (!authReady || !fbUser || !fbUser.emailVerified || !fbUser.email) {
      setSelfBanInfo(null);
      return;
    }
    const emailLower = fbUser.email.trim().toLowerCase();
    if (isOwnerEmail(emailLower, fbUser.emailVerified)) {
      setSelfBanInfo(null);
      return;
    }
    const banRef = doc(db, 'banned_users', emailLower);
    const unsubscribe = onSnapshot(
      banRef,
      (snap) => {
        if (snap.exists()) {
          const bd = snap.data();
          setSelfBanInfo({
            email: String(bd.email || emailLower),
            name: String(bd.name || ''),
            photo: String(bd.photo || ''),
            reason: String(bd.reason || ''),
            bannedBy: String(bd.bannedBy || ''),
            createdAtLabel: formatDateLabel(bd.createdAt),
          });
          setAdminModalOpen(false);
          setModsModalOpen(false);
        } else {
          setSelfBanInfo(null);
        }
      },
      (error) => {
        console.error('Ban listener error:', error);
      },
    );
    return () => unsubscribe();
  }, [authReady, fbUser]);

  const logAuditEvent = useCallback(
    async (action: string, details: string) => {
      if (!fbUser || !fbUser.emailVerified || !fbUser.email || !isAdmin) return;
      const actorEmail = fbUser.email.trim().toLowerCase().slice(0, 120);
      const rawName = (
        profile?.name ||
        fbUser.displayName ||
        (isOwner ? 'مدير الموقع' : 'مشرف')
      ).trim();
      const actorName = (rawName.length >= 1 ? rawName : 'مشرف').slice(0, 80);
      const logId = `log_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      try {
        await setDoc(doc(db, 'audit_logs', logId), {
          actorUid: fbUser.uid,
          actorName,
          actorEmail,
          actorRole: isOwner ? 'admin' : 'moderator',
          action: action.trim().slice(0, 80),
          details: details.trim().slice(0, 300),
          createdAt: serverTimestamp(),
        });
      } catch (error) {
        console.error('Audit log write error:', error);
      }
    },
    [fbUser, isAdmin, isOwner, profile?.name],
  );

  const loadAuditData = useCallback(async () => {
    if (!fbUser || !isAdmin) return;
    setAuditLoading(true);
    try {
      const [usersSnap, reqsSnap, regsSnap, logsSnap] = await Promise.all([
        getDocs(query(collection(db, 'users'), limit(200))),
        getDocs(query(collection(db, 'requests'), limit(100))),
        getDocs(query(collection(db, 'inperson_regs'), limit(100))),
        getDocs(query(collection(db, 'audit_logs'), orderBy('createdAt', 'desc'), limit(150))),
      ]);

      setAllUsers(
        usersSnap.docs.map((d) => {
          const pd = d.data();
          return {
            uid: String(pd.uid || d.id),
            name: String(pd.name || ''),
            email: pd.email ? String(pd.email).toLowerCase() : '',
            specialty: (pd.specialty || MEDICAL_SPECIALTIES[0]) as MedicalSpecialty,
            phone: String(pd.phone || ''),
            bio: String(pd.bio || ''),
            photo: String(pd.photo || ''),
            visits: typeof pd.visits === 'number' ? pd.visits : 1,
            hoursCompleted: typeof pd.hoursCompleted === 'number' ? pd.hoursCompleted : 0,
            lecturesAttended: typeof pd.lecturesAttended === 'number' ? pd.lecturesAttended : 0,
            lastVisitLabel: formatDateTimeLabel(pd.lastVisitAt || pd.updatedAt),
            joinedLabel: formatDateLabel(pd.createdAt),
          };
        }),
      );

      setAllRequests(
        reqsSnap.docs.map((d) => {
          const rd = d.data();
          return {
            id: d.id,
            uid: String(rd.uid || d.id),
            name: String(rd.name || ''),
            email: String(rd.email || ''),
            specialty: (rd.specialty || MEDICAL_SPECIALTIES[0]) as MedicalSpecialty,
            note: String(rd.note || ''),
            paymentMethod: (rd.paymentMethod || undefined) as PaymentMethodId | undefined,
            receiptRef: String(rd.receiptRef || ''),
            receiptImage: String(rd.receiptImage || ''),
            requestedCourseIds: Array.isArray(rd.requestedCourseIds)
              ? rd.requestedCourseIds.map(String)
              : [],
            approvedCourseIds: Array.isArray(rd.approvedCourseIds)
              ? rd.approvedCourseIds.map(String)
              : [],
            status: (rd.status || 'pending') as RequestStatus,
            createdAtLabel: formatDateTimeLabel(rd.createdAt),
            reviewedByUid: rd.reviewedByUid ? String(rd.reviewedByUid) : undefined,
            reviewedByName: rd.reviewedByName ? String(rd.reviewedByName) : undefined,
            reviewedByEmail: rd.reviewedByEmail ? String(rd.reviewedByEmail) : undefined,
            reviewedAtLabel: formatDateTimeLabel(rd.reviewedAt),
            activationSource:
              rd.activationSource === 'direct_grant'
                ? 'direct_grant'
                : rd.activationSource === 'payment_request'
                  ? 'payment_request'
                  : undefined,
            adminNote: rd.adminNote ? String(rd.adminNote) : undefined,
          };
        }),
      );

      setInPersonRegs(
        regsSnap.docs.map((d) => {
          const r = d.data();
          return {
            id: d.id,
            courseId: String(r.courseId || ''),
            uid: String(r.uid || ''),
            name: String(r.name || ''),
            phone: String(r.phone || ''),
            note: String(r.note || ''),
            status: (r.status || 'pending') as RequestStatus,
          };
        }),
      );

      setAuditLogs(
        logsSnap.docs.map((d) => {
          const ld = d.data();
          return {
            id: d.id,
            actorUid: String(ld.actorUid || ''),
            actorName: String(ld.actorName || ''),
            actorEmail: String(ld.actorEmail || ''),
            actorRole: ld.actorRole === 'admin' ? 'admin' : 'moderator',
            action: String(ld.action || ''),
            details: String(ld.details || ''),
            createdAtLabel: formatDateTimeLabel(ld.createdAt),
          };
        }),
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'audit_logs');
    } finally {
      setAuditLoading(false);
    }
  }, [fbUser, isAdmin]);

  const handleOpenAudit = () => {
    if (!fbUser || !isAdmin) return;
    setViewedTarget(null);
    setViewedProfile(null);
    setActiveView('audit');
    window.scrollTo({ top: 0, behavior: 'smooth' });
    void loadAuditData();
  };

  // Actions
  const handleGoogleSignIn = async () => {
    const res = await signInWithPopup(auth, googleProvider);
    setAuthModalOpen(false);
    notify(`أهلاً بك يا ${res.user.displayName || 'طالب'}`);
  };

  const handleLogout = async () => {
    await signOut(auth);
    setIsMod(false);
    setProfile(null);
    setMyJoinRequest(null);
    setAllRequests([]);
    setAllUsers([]);
    setAuditLogs([]);
    setModerators([]);
    setBannedUsers([]);
    setSelfBanInfo(null);
    setInPersonRegs([]);
    setMyCertificates([]);
    setAllCertificates([]);
    setMyReview(null);
    setAllReviews([]);
    setAdminModalOpen(false);
    setModsModalOpen(false);
    setActiveView('home');
    setViewedTarget(null);
    setViewedProfile(null);
    setViewedProfileDocExists(false);
    notify('تم تسجيل الخروج بنجاح.');
  };

  const handleNavigate = (view: AppView, sectionHref?: string) => {
    setActiveView(view);
    setViewedTarget(null);
    setViewedProfile(null);
    if (sectionHref && sectionHref.startsWith('#')) {
      setTimeout(() => {
        const target = document.querySelector(sectionHref);
        if (target) {
          target.scrollIntoView({ behavior: 'smooth' });
        } else {
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }
      }, 60);
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleGoHome = (sectionHref?: string) => {
    handleNavigate('home', sectionHref);
  };

  const recordSelfProfileVisit = async (u: User) => {
    if (!u.emailVerified) return;
    const sessionKey = `med_school_visit_counted_${u.uid}`;
    let alreadyCounted = false;
    try {
      alreadyCounted = sessionStorage.getItem(sessionKey) === '1';
    } catch {
      // ignore storage errors
    }

    const userDocRef = doc(db, 'users', u.uid);
    try {
      const snap = await getDoc(userDocRef);
      if (snap.exists()) {
        const pd = snap.data();
        const currentVisits = typeof pd.visits === 'number' ? pd.visits : 0;
        let nextVisits = currentVisits || 1;
        if (!alreadyCounted) {
          nextVisits = currentVisits + 1;
          await updateDoc(userDocRef, {
            visits: increment(1),
            lastVisitAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          try {
            sessionStorage.setItem(sessionKey, '1');
          } catch {
            // ignore storage errors
          }
        }
        setProfile({
          uid: u.uid,
          name: String(pd.name || ''),
          specialty: (pd.specialty || MEDICAL_SPECIALTIES[0]) as MedicalSpecialty,
          phone: String(pd.phone || ''),
          bio: String(pd.bio || ''),
          photo: String(pd.photo || ''),
          visits: nextVisits,
          hoursCompleted: typeof pd.hoursCompleted === 'number' ? pd.hoursCompleted : 0,
          lecturesAttended: typeof pd.lecturesAttended === 'number' ? pd.lecturesAttended : 0,
          lastVisitLabel: alreadyCounted
            ? formatDateTimeLabel(pd.lastVisitAt || pd.updatedAt)
            : 'الآن',
          joinedLabel: formatDateLabel(pd.createdAt),
        });
      } else {
        const rawName = (u.displayName || u.email?.split('@')[0] || 'طالب').trim();
        const safeName = (rawName.length >= 2 ? rawName : 'طالب').slice(0, 80);
        const safePhoto = (u.photoURL && u.photoURL.startsWith('https://') ? u.photoURL : '').slice(
          0,
          30000,
        );
        await setDoc(userDocRef, {
          uid: u.uid,
          name: safeName,
          email: (u.email || '').trim().toLowerCase().slice(0, 120),
          specialty: MEDICAL_SPECIALTIES[0],
          phone: '',
          bio: '',
          photo: safePhoto,
          visits: 1,
          hoursCompleted: 0,
          lecturesAttended: 0,
          lastVisitAt: serverTimestamp(),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        try {
          sessionStorage.setItem(sessionKey, '1');
        } catch {
          // ignore storage errors
        }
        setProfile({
          uid: u.uid,
          name: safeName,
          specialty: MEDICAL_SPECIALTIES[0],
          phone: '',
          bio: '',
          photo: safePhoto,
          visits: 1,
          hoursCompleted: 0,
          lecturesAttended: 0,
          lastVisitLabel: 'الآن',
          joinedLabel: new Date().toLocaleDateString('ar-EG'),
        });
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `users/${u.uid}`);
    }
  };

  const handleOpenOwnProfile = () => {
    if (!fbUser) {
      setAuthModalMode('login');
      setAuthModalOpen(true);
      return;
    }
    setViewedTarget(null);
    setViewedProfile(null);
    setActiveView('profile');
    window.scrollTo({ top: 0, behavior: 'smooth' });
    setViewedLoading(true);
    void recordSelfProfileVisit(fbUser)
      .catch(() => {
        // handled cleanly by handleFirestoreError
      })
      .finally(() => setViewedLoading(false));
  };

  const handleOpenStudentProfile = (target: {
    uid: string;
    name: string;
    email: string;
    specialty: MedicalSpecialty;
    status: RequestStatus;
  }) => {
    if (!fbUser || !isAdmin) return;
    if (target.uid === fbUser.uid) {
      setAdminModalOpen(false);
      handleOpenOwnProfile();
      return;
    }

    const emailLower = target.email.trim().toLowerCase();
    const role: 'admin' | 'moderator' | 'student' = (
      OWNER_ADMIN_EMAILS as readonly string[]
    ).includes(emailLower)
      ? 'admin'
      : moderators.includes(emailLower)
        ? 'moderator'
        : 'student';

    setAdminModalOpen(false);
    setViewedTarget({
      uid: target.uid,
      name: target.name,
      email: target.email,
      specialty: target.specialty,
      status: target.status,
      role,
    });
    setViewedProfile({
      uid: target.uid,
      name: target.name,
      specialty: target.specialty,
      phone: '',
      bio: '',
      photo: '',
      visits: 1,
      hoursCompleted: 0,
      lecturesAttended: 0,
      lastVisitLabel: 'اليوم',
    });
    setViewedProfileDocExists(false);
    setActiveView('profile');
    setViewedLoading(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });

    const sessionKey = `med_school_visit_counted_${target.uid}`;
    let alreadyCounted = false;
    try {
      alreadyCounted = sessionStorage.getItem(sessionKey) === '1';
    } catch {
      // ignore storage errors
    }

    const targetRef = doc(db, 'users', target.uid);
    void (async () => {
      try {
        const snap = await getDoc(targetRef);
        if (snap.exists()) {
          setViewedProfileDocExists(true);
          const pd = snap.data();
          const currentVisits = typeof pd.visits === 'number' ? pd.visits : 0;
          let nextVisits = currentVisits || 1;
          if (!alreadyCounted) {
            nextVisits = currentVisits + 1;
            await updateDoc(targetRef, {
              visits: increment(1),
              lastVisitAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
            try {
              sessionStorage.setItem(sessionKey, '1');
            } catch {
              // ignore storage errors
            }
          }
          setViewedProfile({
            uid: target.uid,
            name: String(pd.name || target.name),
            specialty: (pd.specialty || target.specialty) as MedicalSpecialty,
            phone: String(pd.phone || ''),
            bio: String(pd.bio || ''),
            photo: String(pd.photo || ''),
            visits: nextVisits,
            hoursCompleted: typeof pd.hoursCompleted === 'number' ? pd.hoursCompleted : 0,
            lecturesAttended: typeof pd.lecturesAttended === 'number' ? pd.lecturesAttended : 0,
            lastVisitLabel: alreadyCounted
              ? formatDateTimeLabel(pd.lastVisitAt || pd.updatedAt)
              : 'الآن',
            joinedLabel: formatDateLabel(pd.createdAt),
          });
        }
      } catch (error) {
        console.error('Failed to load student profile:', error);
      } finally {
        setViewedLoading(false);
      }
    })();
  };

  const handleOpenApply = () => {
    if (!fbUser) {
      setApplyCourseId(undefined);
      setApplyAllowUpdate(false);
      setAuthModalMode('login');
      setAuthModalOpen(true);
      return;
    }
    if (isAdmin) {
      setCoursesTab('online');
      handleNavigate('courses');
      return;
    }
    if (myJoinRequest?.status === 'pending') {
      notify('طلبك قيد المراجعة حالياً من إدارة المدرسة الطبية.');
      return;
    }
    const allUnlocked =
      allOnlineCourses.every((c) => approvedCourseIds.includes(c.id));
    if (allUnlocked) {
      setCoursesTab('online');
      handleNavigate('courses');
      return;
    }
    setApplyCourseId(undefined);
    setApplyAllowUpdate(Boolean(myJoinRequest));
    setAuthModalMode('apply');
    setAuthModalOpen(true);
  };

  const handleCourseAction = (courseTitle: string, courseId: string) => {
    if (!fbUser) {
      setApplyCourseId(courseId);
      setApplyAllowUpdate(false);
      setAuthModalMode('login');
      setAuthModalOpen(true);
      return;
    }
    if (isAdmin || approvedCourseIds.includes(courseId)) {
      notify(`دورة "${courseTitle}" مفعّلة لحسابك.`);
      return;
    }
    if (myJoinRequest?.status === 'pending' && requestedCourseIds.includes(courseId)) {
      notify('طلب تفعيل هذه الدورة قيد المراجعة — سيتم فتحها بعد تأكيد الدفع من الأدمن.');
      return;
    }
    setApplyCourseId(courseId);
    setApplyAllowUpdate(Boolean(myJoinRequest));
    setAuthModalMode('apply');
    setAuthModalOpen(true);
  };

  const handleSubmitJoinRequest = async (payload: {
    name: string;
    specialty: MedicalSpecialty;
    note: string;
    paymentMethod: PaymentMethodId;
    receiptRef: string;
    receiptImage: string;
    courseIds: string[];
  }) => {
    if (!fbUser || !fbUser.email) return;
    if (isSelfBanned) {
      notify('حسابك محظور ولا يمكن إرسال طلبات.');
      return;
    }
    const safeCourseIds = payload.courseIds.slice(0, 12);
    const path = `requests/${fbUser.uid}`;
    try {
      if (myJoinRequest) {
        const mergedRequested = Array.from(
          new Set([...(myJoinRequest.status === 'pending' ? requestedCourseIds : []), ...safeCourseIds]),
        ).slice(0, 12);
        const updatePayload: Record<string, unknown> = {
          name: payload.name.slice(0, 80),
          specialty: payload.specialty,
          note: payload.note.slice(0, 300),
          paymentMethod: payload.paymentMethod,
          receiptRef: payload.receiptRef.slice(0, 100),
          receiptImage: payload.receiptImage.slice(0, 120000),
          requestedCourseIds: mergedRequested,
          updatedAt: serverTimestamp(),
        };
        if (myJoinRequest.status !== 'pending') {
          updatePayload.status = 'pending';
        }
        await updateDoc(doc(db, 'requests', fbUser.uid), updatePayload);
      } else {
        await setDoc(doc(db, 'requests', fbUser.uid), {
          uid: fbUser.uid,
          name: payload.name.slice(0, 80),
          email: fbUser.email.trim().toLowerCase().slice(0, 120),
          specialty: payload.specialty,
          note: payload.note.slice(0, 300),
          paymentMethod: payload.paymentMethod,
          receiptRef: payload.receiptRef.slice(0, 100),
          receiptImage: payload.receiptImage.slice(0, 120000),
          requestedCourseIds: safeCourseIds,
          approvedCourseIds: [],
          status: 'pending',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      await loadPrivateData(fbUser);
      notify('تم إرسال طلب تفعيل الدورة مع إشعار الدفع لمراجعة المشرفين.');
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  };

  const handleUpdateRequestStatus = async (
    req: JoinRequest,
    status: RequestStatus,
    nextApprovedCourseIds: string[],
    adminNote = '',
  ) => {
    if (!fbUser || !isAdmin) return;
    const path = `requests/${req.id}`;
    const safeApproved = Array.from(new Set(nextApprovedCourseIds)).slice(0, 12);
    const actorEmail = (fbUser.email || '').trim().toLowerCase().slice(0, 120);
    const rawActorName = (
      profile?.name ||
      fbUser.displayName ||
      (isOwner ? 'مدير الموقع' : 'مشرف')
    ).trim();
    const actorName = (rawActorName.length >= 1 ? rawActorName : 'مشرف').slice(0, 80);
    const cleanedNote = adminNote.trim().slice(0, 300);
    const source = req.activationSource || 'payment_request';

    try {
      await updateDoc(doc(db, 'requests', req.id), {
        status,
        approvedCourseIds: safeApproved,
        reviewedByUid: fbUser.uid,
        reviewedByName: actorName,
        reviewedByEmail: actorEmail,
        reviewedAt: serverTimestamp(),
        activationSource: source,
        adminNote: cleanedNote || req.adminNote || '',
        updatedAt: serverTimestamp(),
      });
      await loadPrivateData(fbUser);
      const courseNames = safeApproved
        .map((id) => allOnlineCourses.find((c) => c.id === id)?.title || id)
        .join('، ');
      const actionLabel =
        status === 'approved'
          ? req.status === 'approved'
            ? 'تعديل تفعيل دورات لطالب'
            : 'فتح وتفعيل دورات لطالب'
          : status === 'rejected'
            ? 'رفض طلب تفعيل'
            : 'إعادة طلب للمراجعة';
      const notePart = cleanedNote ? ` · ملاحظة: ${cleanedNote}` : '';
      void logAuditEvent(
        actionLabel,
        `${req.name} (${req.email}) ← ${STATUS_LABELS[status]}${
          courseNames ? ` · الدورات: ${courseNames}` : ''
        }${notePart}`.slice(0, 300),
      );
      notify(
        status === 'approved'
          ? `تم تفعيل (${safeApproved.length}) دورة للطالب ${req.name} وتسجيل العملية باسمك.`
          : `تم تحديث حالة ${req.name} إلى: ${STATUS_LABELS[status]}`,
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  };

  const handleDirectGrantCourses = async (
    student: { uid: string; name: string; email: string; specialty: MedicalSpecialty },
    courseIds: string[],
    adminNote = '',
  ) => {
    if (!isAdmin || !fbUser) return;
    const safeCourseIds = Array.from(new Set(courseIds)).slice(0, 12);
    const path = `requests/${student.uid}`;
    const existing = allRequests.find((r) => r.uid === student.uid);
    const actorEmail = (fbUser.email || '').trim().toLowerCase().slice(0, 120);
    const rawActorName = (
      profile?.name ||
      fbUser.displayName ||
      (isOwner ? 'مدير الموقع' : 'مشرف')
    ).trim();
    const actorName = (rawActorName.length >= 1 ? rawActorName : 'مشرف').slice(0, 80);
    const cleanedNote = adminNote.trim().slice(0, 300) || 'تفعيل مباشر بعد التواصل والدفع';

    try {
      if (existing) {
        await updateDoc(doc(db, 'requests', student.uid), {
          status: 'approved',
          approvedCourseIds: safeCourseIds,
          reviewedByUid: fbUser.uid,
          reviewedByName: actorName,
          reviewedByEmail: actorEmail,
          reviewedAt: serverTimestamp(),
          activationSource: 'direct_grant',
          adminNote: cleanedNote,
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(doc(db, 'requests', student.uid), {
          uid: student.uid,
          name: student.name.slice(0, 80) || 'طالب',
          email: student.email.trim().toLowerCase().slice(0, 120),
          specialty: student.specialty,
          note: cleanedNote,
          paymentMethod: 'jawwalpay',
          receiptRef: '',
          receiptImage: '',
          requestedCourseIds: safeCourseIds,
          approvedCourseIds: safeCourseIds,
          status: 'approved',
          reviewedByUid: fbUser.uid,
          reviewedByName: actorName,
          reviewedByEmail: actorEmail,
          reviewedAt: serverTimestamp(),
          activationSource: 'direct_grant',
          adminNote: cleanedNote,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      await loadPrivateData(fbUser);
      const courseNames = safeCourseIds
        .map((id) => allOnlineCourses.find((c) => c.id === id)?.title || id)
        .join('، ');
      void logAuditEvent(
        'فتح دورة مباشرة لطالب',
        `${student.name} (${student.email}) · الدورات: ${courseNames} · ملاحظة: ${cleanedNote}`.slice(
          0,
          300,
        ),
      );
      notify(`تم فتح (${safeCourseIds.length}) دورة للطالب ${student.name} وتسجيل العملية باسمك.`);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
      throw error;
    }
  };

  const handleAddModerator = async (email: string) => {
    if (!fbUser?.email || !isOwner) return;
    const cleaned = email.trim().toLowerCase();
    const path = `moderators/${cleaned}`;
    try {
      await setDoc(doc(db, 'moderators', cleaned), {
        email: cleaned,
        addedBy: fbUser.email.trim().toLowerCase(),
        createdAt: serverTimestamp(),
      });
      await loadPrivateData(fbUser);
      void logAuditEvent('إضافة مشرف', cleaned);
      notify('تمت إضافة المشرف بنجاح.');
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  };

  const handleRemoveModerator = async (email: string) => {
    if (!isOwner) return;
    const path = `moderators/${email}`;
    try {
      await deleteDoc(doc(db, 'moderators', email));
      await loadPrivateData(fbUser);
      void logAuditEvent('إزالة مشرف', email);
      notify('تمت إزالة الأدمن بنجاح.');
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  };

  const handleBanUser = async (
    target: { email: string; name: string; photo: string },
    reason = '',
  ) => {
    if (!fbUser?.email || !isAdmin) return;
    const cleaned = target.email.trim().toLowerCase();
    if ((OWNER_ADMIN_EMAILS as readonly string[]).includes(cleaned)) {
      notify('لا يمكن حظر حساب مالك الموقع (Owner).');
      return;
    }
    const path = `banned_users/${cleaned}`;
    try {
      await setDoc(doc(db, 'banned_users', cleaned), {
        email: cleaned,
        name: (target.name || '').slice(0, 80),
        photo: (target.photo || '').slice(0, 30000),
        reason: reason.trim().slice(0, 240),
        bannedBy: fbUser.email.trim().toLowerCase(),
        createdAt: serverTimestamp(),
      });
      await loadPrivateData(fbUser);
      void logAuditEvent('حظر حساب', reason ? `${cleaned} (${reason})` : cleaned);
      notify(`تم حظر الحساب: ${cleaned}`);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  };

  const handleUnbanUser = async (email: string) => {
    if (!isAdmin) return;
    const cleaned = email.trim().toLowerCase();
    const path = `banned_users/${cleaned}`;
    try {
      await deleteDoc(doc(db, 'banned_users', cleaned));
      await loadPrivateData(fbUser);
      void logAuditEvent('فك حظر حساب', cleaned);
      notify(`تم فك الحظر عن: ${cleaned}`);
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  };

  const handleSaveProfile = async (
    data: Omit<UserProfile, 'uid' | 'visits' | 'hoursCompleted' | 'lecturesAttended' | 'lastVisitLabel' | 'joinedLabel'>,
  ) => {
    if (!fbUser) return;
    const path = `users/${fbUser.uid}`;
    const userDocRef = doc(db, 'users', fbUser.uid);
    try {
      const existingSnap = await getDoc(userDocRef);
      if (existingSnap.exists()) {
        await updateDoc(userDocRef, {
          name: data.name.slice(0, 80),
          specialty: data.specialty,
          phone: data.phone.slice(0, 24),
          bio: data.bio.slice(0, 300),
          photo: data.photo.slice(0, 30000),
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(userDocRef, {
          uid: fbUser.uid,
          name: data.name.slice(0, 80),
          email: (fbUser.email || '').trim().toLowerCase().slice(0, 120),
          specialty: data.specialty,
          phone: data.phone.slice(0, 24),
          bio: data.bio.slice(0, 300),
          photo: data.photo.slice(0, 30000),
          visits: 1,
          hoursCompleted: 0,
          lecturesAttended: 0,
          lastVisitAt: serverTimestamp(),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      setProfile((prev) => ({
        uid: fbUser.uid,
        ...data,
        visits: prev?.visits ?? 1,
        hoursCompleted: prev?.hoursCompleted ?? 0,
        lecturesAttended: prev?.lecturesAttended ?? 0,
        lastVisitLabel: prev?.lastVisitLabel || 'الآن',
        joinedLabel: prev?.joinedLabel || new Date().toLocaleDateString('ar-EG'),
      }));
      notify('تم حفظ ملفك الشخصي.');
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  };

  const handleLogLectureAttendance = async (courseTitle: string, hours: number) => {
    if (!fbUser || !fbUser.emailVerified) return;
    const safeHours = Math.max(1, Math.min(4, Math.round(hours)));
    const userDocRef = doc(db, 'users', fbUser.uid);
    const path = `users/${fbUser.uid}`;
    try {
      const snap = await getDoc(userDocRef);
      if (!snap.exists()) {
        const rawName = (fbUser.displayName || fbUser.email?.split('@')[0] || 'طالب').trim();
        const safeName = (rawName.length >= 2 ? rawName : 'طالب').slice(0, 80);
        const safePhoto = (fbUser.photoURL && fbUser.photoURL.startsWith('https://') ? fbUser.photoURL : '').slice(0, 30000);
        await setDoc(userDocRef, {
          uid: fbUser.uid,
          name: safeName,
          email: (fbUser.email || '').trim().toLowerCase().slice(0, 120),
          specialty: MEDICAL_SPECIALTIES[0],
          phone: '',
          bio: '',
          photo: safePhoto,
          visits: 1,
          hoursCompleted: 0,
          lecturesAttended: 0,
          lastVisitAt: serverTimestamp(),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      await updateDoc(userDocRef, {
        hoursCompleted: increment(safeHours),
        lecturesAttended: increment(1),
        updatedAt: serverTimestamp(),
      });
      setProfile((prev) => {
        const base: UserProfile = prev || {
          uid: fbUser.uid,
          name: fbUser.displayName || fbUser.email?.split('@')[0] || 'طالب',
          specialty: MEDICAL_SPECIALTIES[0],
          phone: '',
          bio: '',
          photo: fbUser.photoURL || '',
          visits: 1,
          hoursCompleted: 0,
          lecturesAttended: 0,
          lastVisitLabel: 'الآن',
          joinedLabel: new Date().toLocaleDateString('ar-EG'),
        };
        return {
          ...base,
          hoursCompleted: (base.hoursCompleted ?? 0) + safeHours,
          lecturesAttended: (base.lecturesAttended ?? 0) + 1,
        };
      });
      notify(
        `تم تسجيل حضور محاضرة في "${courseTitle}" (+${safeHours} ${safeHours === 1 ? 'ساعة' : 'ساعات'}).`,
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  };

  const handleUpdateStudentAttendance = async (hours: number, lectures: number) => {
    if (!fbUser || !isAdmin) return;
    const targetUid = viewedTarget ? viewedTarget.uid : fbUser.uid;
    const path = `users/${targetUid}`;
    try {
      await updateDoc(doc(db, 'users', targetUid), {
        hoursCompleted: hours,
        lecturesAttended: lectures,
        updatedAt: serverTimestamp(),
      });
      if (viewedTarget) {
        setViewedProfile((prev) =>
          prev
            ? { ...prev, hoursCompleted: hours, lecturesAttended: lectures }
            : prev,
        );
      } else {
        setProfile((prev) =>
          prev
            ? { ...prev, hoursCompleted: hours, lecturesAttended: lectures }
            : prev,
        );
      }
      void logAuditEvent(
        'تحديث حضور طالب',
        `${viewedTarget?.name || profile?.name || 'طالب'}: ${hours} ساعة، ${lectures} محاضرة`,
      );
      notify('تم تحديث عدد الساعات والمحاضرات بنجاح.');
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  };

  const handlePublishDefaultInPerson = async () => {
    if (!fbUser || !isAdmin) return;
    const publisherName = (
      profile?.name ||
      fbUser.displayName ||
      (isOwner ? 'مدير الموقع' : 'مشرف')
    ).slice(0, 80);
    const publisherRole: PublisherRole = isOwner ? 'admin' : 'moderator';
    try {
      const batch = writeBatch(db);
      for (const course of DEFAULT_INPERSON_COURSES) {
        batch.set(doc(db, 'inperson_courses', course.id), {
          title: course.title,
          category: course.category,
          level: course.level,
          date: course.date,
          place: course.place,
          seats: course.seats,
          description: course.description,
          imageKey: course.imageKey,
          imageUrl: course.imageUrl,
          createdBy: fbUser.uid,
          createdByName: publisherName,
          createdByRole: publisherRole,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
      await loadInPersonCourses();
      void logAuditEvent(
        'نشر الدورات الافتراضية',
        `تم نشر ${DEFAULT_INPERSON_COURSES.length} دورات وجاهية`,
      );
      notify('تم نشر الدورات الوجاهية الافتراضية بنجاح.');
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'inperson_courses');
    }
  };

  const handleSaveInPersonCourse = async (
    data: Omit<InPersonCourse, 'id' | 'isDefaultPreview'>,
    existingId?: string,
  ) => {
    if (!fbUser || !isAdmin) return;
    const courseId = existingId || `c_${Date.now()}`;
    const path = `inperson_courses/${courseId}`;
    const publisherName = (
      profile?.name ||
      fbUser.displayName ||
      (isOwner ? 'مدير الموقع' : 'مشرف')
    ).slice(0, 80);
    const publisherRole: PublisherRole = isOwner ? 'admin' : 'moderator';
    try {
      if (existingId) {
        await updateDoc(doc(db, 'inperson_courses', courseId), {
          title: data.title.slice(0, 120),
          category: data.category,
          level: data.level.slice(0, 40),
          date: data.date.slice(0, 120),
          place: data.place.slice(0, 160),
          seats: Math.max(1, Math.min(500, Math.round(data.seats))),
          description: data.description.slice(0, 400),
          imageKey: data.imageKey,
          imageUrl: data.imageUrl.slice(0, 500),
          updatedAt: serverTimestamp(),
        });
        notify('تم تحديث الدورة الوجاهية.');
        void logAuditEvent('تعديل دورة وجاهية', data.title);
      } else {
        await setDoc(doc(db, 'inperson_courses', courseId), {
          title: data.title.slice(0, 120),
          category: data.category,
          level: data.level.slice(0, 40),
          date: data.date.slice(0, 120),
          place: data.place.slice(0, 160),
          seats: Math.max(1, Math.min(500, Math.round(data.seats))),
          description: data.description.slice(0, 400),
          imageKey: data.imageKey,
          imageUrl: data.imageUrl.slice(0, 500),
          createdBy: fbUser.uid,
          createdByName: publisherName,
          createdByRole: publisherRole,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        notify('تم نشر الدورة الوجاهية بنجاح.');
        void logAuditEvent('إضافة دورة وجاهية', data.title);
      }
      await loadInPersonCourses();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  };

  const handleSaveOnlineCourse = async (
    data: OnlineCourseFormData,
    existingId?: string,
  ) => {
    if (!fbUser || !isAdmin) return;
    const courseId = existingId || `oc_${Date.now()}`;
    const path = `online_courses/${courseId}`;
    const publisherName = (
      profile?.name ||
      fbUser.displayName ||
      (isOwner ? 'مدير الموقع' : 'مشرف')
    ).slice(0, 80);
    const publisherRole: PublisherRole = isOwner ? 'admin' : 'moderator';
    try {
      if (existingId) {
        await updateDoc(doc(db, 'online_courses', courseId), {
          title: data.title.slice(0, 120),
          category: data.category,
          level: data.level.slice(0, 40),
          units: data.units.slice(0, 40),
          description: data.description.slice(0, 400),
          imageKey: data.imageKey,
          imageUrl: data.imageUrl.slice(0, 500),
          lessonsPublished: Boolean(data.lessonsPublished),
          updatedAt: serverTimestamp(),
        });
        notify('تم تحديث الدورة الإلكترونية.');
        void logAuditEvent('تعديل دورة إلكترونية', data.title);
      } else {
        await setDoc(doc(db, 'online_courses', courseId), {
          title: data.title.slice(0, 120),
          category: data.category,
          level: data.level.slice(0, 40),
          units: data.units.slice(0, 40),
          description: data.description.slice(0, 400),
          imageKey: data.imageKey,
          imageUrl: data.imageUrl.slice(0, 500),
          lessonsPublished: Boolean(data.lessonsPublished),
          createdBy: fbUser.uid,
          createdByName: publisherName,
          createdByRole: publisherRole,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        notify('تمت إضافة الدورة الإلكترونية بنجاح.');
        void logAuditEvent('إضافة دورة إلكترونية', data.title);
      }
      await loadOnlineCourses();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
      throw error;
    }
  };

  const handleDeleteOnlineCourse = async (courseId: string) => {
    if (!isAdmin) return;
    const path = `online_courses/${courseId}`;
    const courseTitle = customOnlineCourses.find((c) => c.id === courseId)?.title || courseId;
    try {
      await deleteDoc(doc(db, 'online_courses', courseId));
      await loadOnlineCourses();
      void logAuditEvent('حذف دورة إلكترونية', courseTitle);
      notify('تم حذف الدورة الإلكترونية.');
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  };

  const handleDeleteInPersonCourse = async (courseId: string) => {
    if (!isAdmin) return;
    const path = `inperson_courses/${courseId}`;
    const courseTitle = inPersonCourses.find((c) => c.id === courseId)?.title || courseId;
    try {
      await deleteDoc(doc(db, 'inperson_courses', courseId));
      await loadInPersonCourses();
      void logAuditEvent('حذف دورة وجاهية', courseTitle);
      notify('تم حذف الدورة الوجاهية.');
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  };

  const handleRegisterInPerson = async (
    courseId: string,
    name: string,
    phone: string,
    note: string,
  ) => {
    if (!fbUser) return;
    if (isSelfBanned) {
      notify('حسابك محظور ولا يمكن التسجيل في الدورات.');
      return;
    }
    const regId = `${courseId}_${fbUser.uid}`;
    const path = `inperson_regs/${regId}`;
    try {
      await setDoc(doc(db, 'inperson_regs', regId), {
        courseId,
        uid: fbUser.uid,
        name: name.slice(0, 80),
        phone: phone.slice(0, 24),
        note: note.slice(0, 240),
        status: 'pending',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await loadPrivateData(fbUser);
      notify('تم إرسال تسجيلك في الدورة الوجاهية بنجاح.');
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  };

  const handleCancelInPersonReg = async (regId: string) => {
    const path = `inperson_regs/${regId}`;
    try {
      await deleteDoc(doc(db, 'inperson_regs', regId));
      await loadPrivateData(fbUser);
      notify('تم إلغاء التسجيل.');
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  };

  const handleSetInPersonRegStatus = async (
    reg: InPersonRegistration,
    status: RequestStatus,
  ) => {
    const path = `inperson_regs/${reg.id}`;
    try {
      await updateDoc(doc(db, 'inperson_regs', reg.id), {
        status,
        updatedAt: serverTimestamp(),
      });
      await loadPrivateData(fbUser);
      void logAuditEvent(
        'تحديث تسجيل وجاهي',
        `${reg.name} ← ${STATUS_LABELS[status]}`,
      );
      notify(`تم تحديث حالة ${reg.name} إلى: ${STATUS_LABELS[status]}`);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  };

  const handleSubmitInquiry = async (name: string, email: string, message: string) => {
    if (!fbUser) return;
    if (isSelfBanned) {
      notify('حسابك محظور ولا يمكن إرسال رسائل.');
      return;
    }
    const msgId = `m_${Date.now()}`;
    const path = `contact_messages/${msgId}`;
    try {
      await setDoc(doc(db, 'contact_messages', msgId), {
        uid: fbUser.uid,
        name: name.slice(0, 80),
        email: email.slice(0, 120),
        message: message.slice(0, 1000),
        createdAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  };

  const handleSavePaymentSettings = async (next: PaymentSettings) => {
    if (!isAdmin) return;
    const path = 'settings/payment';
    try {
      await setDoc(doc(db, 'settings', 'payment'), {
        jawwalPayNumber: next.jawwalPayNumber.slice(0, 40),
        palPayNumber: next.palPayNumber.slice(0, 40),
        bopAccountName: next.bopAccountName.slice(0, 100),
        bopAccountNumber: next.bopAccountNumber.slice(0, 50),
        bopIban: next.bopIban.slice(0, 50),
        updatedAt: serverTimestamp(),
      });
      setPaymentSettings(next);
      void logAuditEvent('تحديث بيانات الدفع', 'تم تحديث أرقام وحسابات التحويل المالي');
      notify('تم حفظ بيانات الدفع بنجاح.');
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  };

  // Student Review Handlers
  const handleSubmitReview = async (payload: {
    name: string;
    specialty: MedicalSpecialty;
    courseType: CertificateCourseType;
    rating: number;
    comment: string;
  }) => {
    if (!fbUser || !fbUser.emailVerified) return;
    if (isSelfBanned) {
      notify('حسابك محظور ولا يمكن إرسال تقييم.');
      return;
    }
    const revRef = doc(db, 'reviews', fbUser.uid);
    const path = `reviews/${fbUser.uid}`;
    try {
      const existingSnap = await getDoc(revRef);
      if (existingSnap.exists()) {
        await updateDoc(revRef, {
          name: payload.name.slice(0, 80),
          specialty: payload.specialty,
          courseType: payload.courseType,
          rating: Math.max(1, Math.min(5, Math.round(payload.rating))),
          comment: payload.comment.slice(0, 400),
          status: 'pending',
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(revRef, {
          uid: fbUser.uid,
          name: payload.name.slice(0, 80),
          specialty: payload.specialty,
          courseType: payload.courseType,
          rating: Math.max(1, Math.min(5, Math.round(payload.rating))),
          comment: payload.comment.slice(0, 400),
          status: 'pending',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      await loadPrivateData(fbUser);
      await loadApprovedReviews();
      notify('تم إرسال تقييمك بنجاح وسينشر بعد مراجعة الإدارة.');
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
      throw error;
    }
  };

  const handleUpdateReviewStatus = async (review: StudentReview, status: RequestStatus) => {
    if (!isAdmin) return;
    const path = `reviews/${review.id}`;
    try {
      await updateDoc(doc(db, 'reviews', review.id), {
        status,
        updatedAt: serverTimestamp(),
      });
      await loadPrivateData(fbUser);
      await loadApprovedReviews();
      void logAuditEvent('مراجعة تقييم طالب', `${review.name} ← ${STATUS_LABELS[status]}`);
      notify(`تم تحديث حالة التقييم إلى: ${STATUS_LABELS[status]}`);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  };

  const handleDeleteReview = async (reviewId: string) => {
    if (!isAdmin) return;
    const path = `reviews/${reviewId}`;
    try {
      await deleteDoc(doc(db, 'reviews', reviewId));
      await loadPrivateData(fbUser);
      await loadApprovedReviews();
      void logAuditEvent('حذف تقييم طالب', reviewId);
      notify('تم حذف التقييم.');
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  };

  // Verifiable Certificates Handlers (Online & In-Person)
  const handleIssueCertificate = async (payload: {
    studentUid: string;
    studentName: string;
    studentGender: StudentGender;
    courseId: string;
    courseTitle: string;
    courseType: CertificateCourseType;
    specialty: MedicalSpecialty;
    issueDate: string;
    grade: string;
    instructorName: string;
  }): Promise<CertificateRecord> => {
    if (!fbUser || !isAdmin) {
      throw new Error('Unauthorized');
    }
    const certCode = generateCertCode();
    const issuerName = (
      profile?.name ||
      fbUser.displayName ||
      (isOwner ? 'مدير الموقع' : 'مشرف')
    ).slice(0, 80);
    const path = `certificates/${certCode}`;
    const docData = {
      certCode,
      studentUid: payload.studentUid.trim().slice(0, 128),
      studentName: payload.studentName.trim().slice(0, 80),
      studentGender: payload.studentGender,
      courseId: payload.courseId.trim().slice(0, 128),
      courseTitle: payload.courseTitle.trim().slice(0, 140),
      courseType: payload.courseType,
      specialty: payload.specialty,
      issueDate: payload.issueDate.trim().slice(0, 20),
      grade: payload.grade.trim().slice(0, 40),
      instructorName: payload.instructorName.trim().slice(0, 80),
      issuedByUid: fbUser.uid,
      issuedByName: issuerName,
      revoked: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    try {
      await setDoc(doc(db, 'certificates', certCode), docData);
      await loadPrivateData(fbUser);
      void logAuditEvent(
        'إصدار شهادة رقمية',
        `${docData.studentName} · ${docData.courseTitle} (${certCode})`.slice(0, 300),
      );
      notify(`تم إصدار الشهادة برمز: ${certCode}`);
      return {
        certCode,
        studentUid: docData.studentUid,
        studentName: docData.studentName,
        studentGender: docData.studentGender,
        courseId: docData.courseId,
        courseTitle: docData.courseTitle,
        courseType: docData.courseType,
        specialty: docData.specialty,
        issueDate: docData.issueDate,
        grade: docData.grade,
        instructorName: docData.instructorName,
        issuedByUid: docData.issuedByUid,
        issuedByName: docData.issuedByName,
        revoked: false,
      };
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
      throw error;
    }
  };

  const handleUpdateCertificateGender = async (
    cert: CertificateRecord,
    gender: StudentGender,
  ) => {
    if (!isAdmin) return;
    const path = `certificates/${cert.certCode}`;
    try {
      await updateDoc(doc(db, 'certificates', cert.certCode), {
        studentGender: gender,
        updatedAt: serverTimestamp(),
      });
      await loadPrivateData(fbUser);
      notify(gender === 'female' ? 'تم تحديث الصيغة إلى: الطالبة.' : 'تم تحديث الصيغة إلى: الطالب.');
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  };

  const handleToggleRevokeCertificate = async (cert: CertificateRecord) => {
    if (!isAdmin) return;
    const path = `certificates/${cert.certCode}`;
    const nextRevoked = !cert.revoked;
    try {
      await updateDoc(doc(db, 'certificates', cert.certCode), {
        revoked: nextRevoked,
        updatedAt: serverTimestamp(),
      });
      await loadPrivateData(fbUser);
      void logAuditEvent(
        nextRevoked ? 'إلغاء شهادة' : 'إعادة تفعيل شهادة',
        `${cert.studentName} (${cert.certCode})`,
      );
      notify(nextRevoked ? 'تم إلغاء سريان الشهادة.' : 'تمت إعادة تفعيل الشهادة.');
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  };

  const handleDeleteCertificate = async (certCode: string) => {
    if (!isAdmin) return;
    const path = `certificates/${certCode}`;
    try {
      await deleteDoc(doc(db, 'certificates', certCode));
      await loadPrivateData(fbUser);
      void logAuditEvent('حذف شهادة رقمية', certCode);
      notify('تم حذف الشهادة نهائياً.');
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  };

  const handleSaveAttendanceBatch = async (payload: AttendanceBatchPayload) => {
    if (!fbUser || !isAdmin) return;
    const actorName = profile?.name || fbUser.displayName || 'إدارة المدرسة الطبية';
    try {
      const batch = writeBatch(db);
      const stampBase = Date.now().toString(36);
      payload.entries.forEach((entry, idx) => {
        const recordId = `att_${stampBase}_${idx}_${Math.random().toString(36).slice(2, 6)}`;
        batch.set(doc(db, 'attendance_records', recordId), {
          courseType: payload.courseType,
          courseId: payload.courseId.slice(0, 128),
          courseTitle: payload.courseTitle.slice(0, 140),
          specialty: payload.specialty,
          sessionDate: payload.sessionDate,
          sessionTitle: payload.sessionTitle.slice(0, 120),
          instructorName: payload.instructorName.slice(0, 80),
          studentUid: entry.studentUid.slice(0, 128),
          studentName: entry.studentName.trim().slice(0, 80),
          status: entry.status,
          note: entry.note.trim().slice(0, 240),
          recordedByUid: fbUser.uid,
          recordedByName: actorName.slice(0, 80),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });
      await batch.commit();
      await loadPrivateData(fbUser);
      void logAuditEvent(
        'تسجيل حضور وغياب',
        `${payload.courseTitle} — ${payload.sessionTitle} (${payload.entries.length} طالب)`,
      );
      notify(`تم حفظ حضور ${payload.entries.length} طالب/طالبة بنجاح.`);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'attendance_records');
      throw error;
    }
  };

  const handleUpdateAttendanceStatus = async (
    record: AttendanceRecord,
    status: AttendanceStatus,
    note?: string,
  ) => {
    if (!fbUser || !isAdmin) return;
    const actorName = profile?.name || fbUser.displayName || 'إدارة المدرسة الطبية';
    const path = `attendance_records/${record.id}`;
    try {
      await updateDoc(doc(db, 'attendance_records', record.id), {
        status,
        note: (note !== undefined ? note : record.note).slice(0, 240),
        recordedByUid: fbUser.uid,
        recordedByName: actorName.slice(0, 80),
        updatedAt: serverTimestamp(),
      });
      setAttendanceRecords((prev) =>
        prev.map((r) =>
          r.id === record.id
            ? { ...r, status, note: note !== undefined ? note : r.note, recordedByName: actorName }
            : r,
        ),
      );
      notify(`تم تحديث حالة ${record.studentName}.`);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  };

  const handleDeleteAttendanceRecord = async (recordId: string) => {
    if (!isAdmin) return;
    const path = `attendance_records/${recordId}`;
    try {
      await deleteDoc(doc(db, 'attendance_records', recordId));
      setAttendanceRecords((prev) => prev.filter((r) => r.id !== recordId));
      void logAuditEvent('حذف قيد حضور', recordId);
      notify('تم حذف قيد الحضور.');
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  };

  const handleToggleContactRead = async (msg: ContactMessage) => {
    if (!isAdmin) return;
    const path = `contact_messages/${msg.id}`;
    const nextRead = !msg.isRead;
    try {
      await updateDoc(doc(db, 'contact_messages', msg.id), {
        isRead: nextRead,
        updatedAt: serverTimestamp(),
      });
      setContactMessages((prev) =>
        prev.map((m) => (m.id === msg.id ? { ...m, isRead: nextRead } : m)),
      );
      notify(nextRead ? 'تم تحديد الرسالة كمقروءة.' : 'تم إرجاع الرسالة كغير مقروءة.');
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  };

  const handleDeleteContactMessage = async (msgId: string) => {
    if (!isAdmin) return;
    const path = `contact_messages/${msgId}`;
    try {
      await deleteDoc(doc(db, 'contact_messages', msgId));
      setContactMessages((prev) => prev.filter((m) => m.id !== msgId));
      notify('تم حذف الرسالة.');
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  };

  const handleSaveCourseResource = async (payload: {
    id?: string;
    courseId: string;
    courseTitle: string;
    title: string;
    description: string;
    fileUrl: string;
    fileType: CourseResourceType;
  }) => {
    if (!fbUser || !isAdmin) return;
    const resourceId = payload.id || `res_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
    const path = `course_resources/${resourceId}`;
    const actorName = (profile?.name || fbUser.displayName || 'إدارة المدرسة الطبية').slice(0, 80);
    try {
      if (payload.id) {
        await updateDoc(doc(db, 'course_resources', resourceId), {
          courseId: payload.courseId.slice(0, 128),
          courseTitle: payload.courseTitle.slice(0, 140),
          title: payload.title.slice(0, 140),
          description: payload.description.slice(0, 300),
          fileUrl: payload.fileUrl.slice(0, 800),
          fileType: payload.fileType,
          updatedAt: serverTimestamp(),
        });
        setCourseResources((prev) =>
          prev.map((r) =>
            r.id === resourceId
              ? {
                  ...r,
                  courseId: payload.courseId,
                  courseTitle: payload.courseTitle,
                  title: payload.title,
                  description: payload.description,
                  fileUrl: payload.fileUrl,
                  fileType: payload.fileType,
                }
              : r,
          ),
        );
        void logAuditEvent('تعديل ملف في المكتبة', `${payload.title} (${payload.courseTitle})`);
        notify('تم تحديث بيانات الملف بنجاح.');
      } else {
        await setDoc(doc(db, 'course_resources', resourceId), {
          courseId: payload.courseId.slice(0, 128),
          courseTitle: payload.courseTitle.slice(0, 140),
          title: payload.title.slice(0, 140),
          description: payload.description.slice(0, 300),
          fileUrl: payload.fileUrl.slice(0, 800),
          fileType: payload.fileType,
          createdByUid: fbUser.uid,
          createdByName: actorName,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        setCourseResources((prev) => [
          {
            id: resourceId,
            courseId: payload.courseId,
            courseTitle: payload.courseTitle,
            title: payload.title,
            description: payload.description,
            fileUrl: payload.fileUrl,
            fileType: payload.fileType,
            createdByUid: fbUser.uid,
            createdByName: actorName,
            createdAtLabel: 'الآن',
          },
          ...prev,
        ]);
        void logAuditEvent('إضافة ملف للمكتبة', `${payload.title} (${payload.courseTitle})`);
        notify('تمت إضافة الملف إلى مكتبة الدورة بنجاح.');
      }
    } catch (error) {
      handleFirestoreError(error, payload.id ? OperationType.UPDATE : OperationType.CREATE, path);
      throw error;
    }
  };

  const handleDeleteCourseResource = async (resourceId: string) => {
    if (!isAdmin) return;
    const path = `course_resources/${resourceId}`;
    try {
      await deleteDoc(doc(db, 'course_resources', resourceId));
      setCourseResources((prev) => prev.filter((r) => r.id !== resourceId));
      notify('تم حذف الملف من المكتبة.');
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  };

  const handleSaveCourseQuiz = async (
    quiz: Omit<CourseQuiz, 'updatedByUid' | 'updatedAtLabel'>,
  ) => {
    if (!fbUser || !isAdmin) return;
    const path = `course_quizzes/${quiz.courseId}`;
    try {
      await setDoc(doc(db, 'course_quizzes', quiz.courseId), {
        courseId: quiz.courseId,
        courseTitle: quiz.courseTitle.slice(0, 140),
        passScore: Math.max(50, Math.min(100, Math.round(quiz.passScore))),
        enabled: quiz.enabled,
        questions: quiz.questions.slice(0, 15),
        updatedByUid: fbUser.uid,
        updatedAt: serverTimestamp(),
      });
      setCourseQuizzes((prev) => [
        { ...quiz, updatedByUid: fbUser.uid, updatedAtLabel: 'الآن' },
        ...prev.filter((q) => q.courseId !== quiz.courseId),
      ]);
      void logAuditEvent('حفظ اختبار دورة', `${quiz.courseTitle} (${quiz.questions.length} سؤال)`);
      notify('تم حفظ اختبار الدورة بنجاح.');
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
      throw error;
    }
  };

  const handleDeleteCourseQuiz = async (courseId: string) => {
    if (!isAdmin) return;
    const path = `course_quizzes/${courseId}`;
    try {
      await deleteDoc(doc(db, 'course_quizzes', courseId));
      setCourseQuizzes((prev) => prev.filter((q) => q.courseId !== courseId));
      notify('تم حذف الاختبار.');
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  };

  const handleSaveAnnouncement = async (settings: AnnouncementSettings) => {
    if (!isAdmin) return;
    const path = 'settings/announcement';
    try {
      await setDoc(doc(db, 'settings', 'announcement'), {
        enabled: settings.enabled,
        text: settings.text.slice(0, 220),
        tone: settings.tone,
        linkLabel: settings.linkLabel.slice(0, 40),
        linkTarget: settings.linkTarget,
        updatedAt: serverTimestamp(),
      });
      setAnnouncement(settings);
      try {
        sessionStorage.removeItem('med_school_dismissed_announcement_v1');
      } catch {
        // ignore storage errors
      }
      void logAuditEvent(
        'تحديث شريط الإعلانات',
        settings.enabled && settings.text.trim() ? settings.text.slice(0, 120) : 'إيقاف / حذف الإعلان',
      );
      notify(
        !settings.text.trim()
          ? 'تم حذف الإعلان وإخفاء الشريط.'
          : settings.enabled
            ? 'تم نشر الإعلان أعلى الموقع بنجاح.'
            : 'تم حفظ الإعلان وإيقاف ظهوره.',
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  };

  const handleSaveSyncedProgress = (nextMap: Record<string, number>) => {
    setSyncedProgress(nextMap);
    if (!fbUser || !fbUser.emailVerified) return;
    if (progressSaveTimerRef.current !== null) {
      window.clearTimeout(progressSaveTimerRef.current);
    }
    const uid = fbUser.uid;
    progressSaveTimerRef.current = window.setTimeout(() => {
      const compact: Record<string, number> = {};
      Object.entries(nextMap)
        .slice(0, 40)
        .forEach(([k, v]) => {
          compact[k] = Math.max(0, Math.min(100, Math.round(v)));
        });
      void setDoc(doc(db, 'course_progress', uid), {
        uid,
        progress: compact,
        updatedAt: serverTimestamp(),
      }).catch((err) => {
        console.error('Progress sync error:', err);
      });
    }, 600);
  };

  const handleSubmitQuizAttempt = async (result: {
    courseId: string;
    courseTitle: string;
    score: number;
    correctCount: number;
    totalQuestions: number;
    passed: boolean;
  }) => {
    if (!fbUser || !fbUser.emailVerified) return;
    const attemptId = `${result.courseId}_${fbUser.uid}`;
    const path = `quiz_attempts/${attemptId}`;
    const studentName = (profile?.name || fbUser.displayName || 'طالب').slice(0, 80);
    try {
      await setDoc(doc(db, 'quiz_attempts', attemptId), {
        courseId: result.courseId,
        courseTitle: result.courseTitle.slice(0, 140),
        studentUid: fbUser.uid,
        studentName,
        score: result.score,
        correctCount: result.correctCount,
        totalQuestions: result.totalQuestions,
        passed: result.passed,
        updatedAt: serverTimestamp(),
      });
      setQuizAttempts((prev) => [
        {
          id: attemptId,
          ...result,
          studentUid: fbUser.uid,
          studentName,
          updatedAtLabel: 'الآن',
        },
        ...prev.filter((a) => a.id !== attemptId),
      ]);
      notify(result.passed ? 'مبروك! تم تسجيل اجتيازك للاختبار.' : 'تم حفظ نتيجة المحاولة.');
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  };

  const openAdminTab = useCallback((tab: AdminTab) => {
    setAdminTab(tab);
    setAdminTabNonce((n) => n + 1);
    setActiveView('admin');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleRefreshBackupData = async (): Promise<FullBackupSnapshot> => {
    if (!fbUser || !isAdmin) {
      return {
        users: allUsers,
        requests: allRequests,
        inPersonRegs,
        onlineCourses: allOnlineCourses,
        inPersonCourses: catalogCourses,
        certificates: allCertificates,
        attendanceRecords,
        reviews: allReviews,
        auditLogs,
        moderators,
        bannedUsers,
        paymentSettings,
      };
    }

    try {
      const [usersSnap, reqsSnap, regsSnap, logsSnap, certsSnap, revsSnap, attSnap] =
        await Promise.all([
          getDocs(query(collection(db, 'users'), limit(500))),
          getDocs(query(collection(db, 'requests'), limit(500))),
          getDocs(query(collection(db, 'inperson_regs'), limit(500))),
          getDocs(query(collection(db, 'audit_logs'), orderBy('createdAt', 'desc'), limit(500))),
          getDocs(query(collection(db, 'certificates'), limit(500))),
          getDocs(query(collection(db, 'reviews'), limit(500))),
          getDocs(query(collection(db, 'attendance_records'), limit(500))),
        ]);

      const freshUsers: UserProfile[] = usersSnap.docs.map((d) => {
        const pd = d.data();
        return {
          uid: String(pd.uid || d.id),
          name: String(pd.name || ''),
          email: pd.email ? String(pd.email).toLowerCase() : '',
          specialty: (pd.specialty || MEDICAL_SPECIALTIES[0]) as MedicalSpecialty,
          phone: String(pd.phone || ''),
          bio: String(pd.bio || ''),
          photo: String(pd.photo || ''),
          visits: typeof pd.visits === 'number' ? pd.visits : 1,
          hoursCompleted: typeof pd.hoursCompleted === 'number' ? pd.hoursCompleted : 0,
          lecturesAttended: typeof pd.lecturesAttended === 'number' ? pd.lecturesAttended : 0,
          lastVisitLabel: formatDateTimeLabel(pd.lastVisitAt || pd.updatedAt),
          joinedLabel: formatDateLabel(pd.createdAt),
        };
      });

      const freshRequests: JoinRequest[] = reqsSnap.docs.map((d) => {
        const rd = d.data();
        return {
          id: d.id,
          uid: String(rd.uid || d.id),
          name: String(rd.name || ''),
          email: String(rd.email || ''),
          specialty: (rd.specialty || MEDICAL_SPECIALTIES[0]) as MedicalSpecialty,
          note: String(rd.note || ''),
          paymentMethod: (rd.paymentMethod || undefined) as PaymentMethodId | undefined,
          receiptRef: String(rd.receiptRef || ''),
          receiptImage: String(rd.receiptImage || ''),
          requestedCourseIds: Array.isArray(rd.requestedCourseIds)
            ? rd.requestedCourseIds.map(String)
            : [],
          approvedCourseIds: Array.isArray(rd.approvedCourseIds)
            ? rd.approvedCourseIds.map(String)
            : [],
          status: (rd.status || 'pending') as RequestStatus,
          createdAtLabel: formatDateTimeLabel(rd.createdAt),
          reviewedByUid: rd.reviewedByUid ? String(rd.reviewedByUid) : undefined,
          reviewedByName: rd.reviewedByName ? String(rd.reviewedByName) : undefined,
          reviewedByEmail: rd.reviewedByEmail ? String(rd.reviewedByEmail) : undefined,
          reviewedAtLabel: formatDateTimeLabel(rd.reviewedAt),
          activationSource:
            rd.activationSource === 'direct_grant'
              ? 'direct_grant'
              : rd.activationSource === 'payment_request'
                ? 'payment_request'
                : undefined,
          adminNote: rd.adminNote ? String(rd.adminNote) : undefined,
        };
      });

      const freshRegs: InPersonRegistration[] = regsSnap.docs.map((d) => {
        const r = d.data();
        return {
          id: d.id,
          courseId: String(r.courseId || ''),
          uid: String(r.uid || ''),
          name: String(r.name || ''),
          phone: String(r.phone || ''),
          note: String(r.note || ''),
          status: (r.status || 'pending') as RequestStatus,
        };
      });

      const freshLogs: AuditLogEntry[] = logsSnap.docs.map((d) => {
        const ld = d.data();
        return {
          id: d.id,
          actorUid: String(ld.actorUid || ''),
          actorName: String(ld.actorName || ''),
          actorEmail: String(ld.actorEmail || ''),
          actorRole: ld.actorRole === 'admin' ? 'admin' : 'moderator',
          action: String(ld.action || ''),
          details: String(ld.details || ''),
          createdAtLabel: formatDateTimeLabel(ld.createdAt),
        };
      });

      const freshCerts: CertificateRecord[] = certsSnap.docs.map((d) => {
        const cd = d.data();
        return {
          certCode: String(cd.certCode || d.id),
          studentUid: String(cd.studentUid || ''),
          studentName: String(cd.studentName || ''),
          studentGender:
            cd.studentGender === 'female' ? 'female' : cd.studentGender === 'male' ? 'male' : undefined,
          courseId: String(cd.courseId || ''),
          courseTitle: String(cd.courseTitle || ''),
          courseType: (cd.courseType === 'inperson' ? 'inperson' : 'online') as CertificateCourseType,
          specialty: (cd.specialty || MEDICAL_SPECIALTIES[0]) as MedicalSpecialty,
          issueDate: String(cd.issueDate || ''),
          grade: String(cd.grade || ''),
          instructorName: String(cd.instructorName || ''),
          issuedByUid: String(cd.issuedByUid || ''),
          issuedByName: String(cd.issuedByName || ''),
          revoked: Boolean(cd.revoked),
        };
      });

      const freshRevs: StudentReview[] = revsSnap.docs.map((d) => {
        const rd = d.data();
        return {
          id: d.id,
          uid: String(rd.uid || d.id),
          name: String(rd.name || ''),
          specialty: (rd.specialty || MEDICAL_SPECIALTIES[0]) as MedicalSpecialty,
          courseType: (rd.courseType === 'inperson' ? 'inperson' : 'online') as CertificateCourseType,
          rating: Number(rd.rating || 5),
          comment: String(rd.comment || ''),
          status: (rd.status || 'pending') as RequestStatus,
          createdAtLabel: formatDateLabel(rd.createdAt),
        };
      });

      const freshAttendance: AttendanceRecord[] = attSnap.docs
        .map((d) => {
          const ad = d.data();
          return {
            id: d.id,
            courseType: (ad.courseType === 'online' ? 'online' : 'inperson') as CertificateCourseType,
            courseId: String(ad.courseId || ''),
            courseTitle: String(ad.courseTitle || ''),
            specialty: (ad.specialty || MEDICAL_SPECIALTIES[0]) as MedicalSpecialty,
            sessionDate: String(ad.sessionDate || ''),
            sessionTitle: String(ad.sessionTitle || ''),
            instructorName: String(ad.instructorName || ''),
            studentUid: String(ad.studentUid || ''),
            studentName: String(ad.studentName || ''),
            status: (
              ad.status === 'absent' || ad.status === 'excused' ? ad.status : 'present'
            ) as AttendanceStatus,
            note: String(ad.note || ''),
            recordedByUid: String(ad.recordedByUid || ''),
            recordedByName: String(ad.recordedByName || ''),
            createdAtLabel: formatDateTimeLabel(ad.createdAt),
          };
        })
        .sort((a, b) => b.sessionDate.localeCompare(a.sessionDate));

      setAllUsers(freshUsers);
      setAllRequests(freshRequests);
      setInPersonRegs(freshRegs);
      setAuditLogs(freshLogs);
      setAllCertificates(freshCerts);
      setAllReviews(freshRevs);
      setAttendanceRecords(freshAttendance);

      return {
        users: freshUsers,
        requests: freshRequests,
        inPersonRegs: freshRegs,
        onlineCourses: allOnlineCourses,
        inPersonCourses: catalogCourses,
        certificates: freshCerts,
        attendanceRecords: freshAttendance,
        reviews: freshRevs,
        auditLogs: freshLogs,
        moderators,
        bannedUsers,
        paymentSettings,
      };
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'backup_export');
      throw error;
    }
  };

  const handleOpenVerifyWithCode = (code = '') => {
    const cleaned = code.trim().toUpperCase().replace(/[^A-Z0-9-]/g, '');
    setVerifyCodeParam(cleaned);
    handleNavigate('verify');
    if (cleaned) {
      window.history.replaceState(null, '', `#verify?code=${encodeURIComponent(cleaned)}`);
    } else {
      window.history.replaceState(null, '', '#verify');
    }
  };

  const handleSelectSpecialty = (cat: MedicalSpecialty, tab: 'online' | 'inperson' = 'online') => {
    setOnlineCategory(cat);
    setInPersonCategory(cat);
    setCoursesTab(tab);
    handleNavigate('courses');
  };

  const headerUser = fbUser
    ? {
        uid: fbUser.uid,
        email: fbUser.email || '',
        displayName: fbUser.displayName || '',
        photoURL: fbUser.photoURL || '',
      }
    : null;

  const usingDefaults = coursesLoaded && inPersonCourses.length === 0;
  const catalogCourses = usingDefaults ? DEFAULT_INPERSON_COURSES : inPersonCourses;
  const profileSavedCourses = [
    ...allOnlineCourses.filter((c) => savedIds.has(c.id)).map((c) => ({
      id: c.id,
      title: c.title,
      kind: 'online' as const,
    })),
    ...catalogCourses
      .filter((c) => savedIds.has(c.id))
      .map((c) => ({ id: c.id, title: c.title, kind: 'inperson' as const })),
  ];

  const profileTargetUid = viewedTarget ? viewedTarget.uid : fbUser?.uid || '';
  const profileRegs = inPersonRegs
    .filter((r) => r.uid === profileTargetUid)
    .map((r) => ({
      id: r.id,
      courseTitle:
        catalogCourses.find((c) => c.id === r.courseId)?.title || 'دورة وجاهية',
      status: r.status,
    }));

  const activeProfileRole: 'admin' | 'moderator' | 'student' = viewedTarget
    ? viewedTarget.role
    : isOwner
      ? 'admin'
      : isAdmin
        ? 'moderator'
        : 'student';

  const unreadContactCount = contactMessages.filter((m) => !m.isRead).length;
  const headerNotifications: HeaderNotification[] = [];
  if (fbUser) {
    if (isAdmin && pendingCount > 0) {
      headerNotifications.push({
        id: 'admin-reqs',
        title: `${pendingCount} طلب تفعيل بانتظار المراجعة`,
        desc: 'افتح لوحة الإدارة لمراجعة إشعارات الدفع وتفعيل الدورات.',
        tone: 'warn',
        onClick: () => openAdminTab('requests'),
      });
    }
    if (isAdmin && pendingReviewsCount > 0) {
      headerNotifications.push({
        id: 'admin-revs',
        title: `${pendingReviewsCount} تقييم طالب للمراجعة`,
        desc: 'اعتماد التقييمات الحقيقية لتظهر في الصفحة الرئيسية.',
        tone: 'info',
        onClick: () => openAdminTab('reviews'),
      });
    }
    if (isAdmin && unreadContactCount > 0) {
      headerNotifications.push({
        id: 'admin-contact-msgs',
        title: `${unreadContactCount} رسالة جديدة من نموذج التواصل`,
        desc: 'اضغط لفتح صندوق رسائل التواصل وقراءتها والرد عليها.',
        tone: 'info',
        onClick: () => openAdminTab('messages'),
      });
    }
    if (isAdmin && adminUnreadChatsCount > 0) {
      const pendingChats = supportChats.filter(
        (c) => c.unreadByAdmin || c.status === 'waiting',
      );
      pendingChats.slice(0, 3).forEach((chat) => {
        headerNotifications.push({
          id: `admin-chat-${chat.id}`,
          title:
            chat.status === 'waiting'
              ? `رسالة جديدة من ${chat.studentName || 'طالب'}`
              : `رد جديد من ${chat.studentName || 'طالب'}`,
          desc: chat.lastMessageText
            ? chat.lastMessageText.slice(0, 90)
            : 'اضغط لفتح المحادثة والرد مباشرة.',
          tone: 'warn',
          onClick: () => openChatInbox(chat.id),
        });
      });
      if (pendingChats.length > 3) {
        headerNotifications.push({
          id: 'admin-chats-more',
          title: `عرض باقي المحادثات (${pendingChats.length - 3})`,
          desc: 'افتح صندوق رسائل الطلاب لمتابعة جميع المحادثات.',
          tone: 'warn',
          onClick: () => openChatInbox(null),
        });
      }
    }
    if (!isAdmin && studentChat?.unreadByStudent) {
      headerNotifications.push({
        id: 'student-chat',
        title: 'رد جديد من فريق الإدارة',
        desc: studentChat.lastMessageText
          ? studentChat.lastMessageText.slice(0, 90)
          : 'لديك رسالة غير مقروءة في محادثة المشرفين.',
        tone: 'info',
        onClick: () => openStudentSupportChat(),
      });
    }
    if (!isAdmin && approvedCourseIds.length > 0) {
      headerNotifications.push({
        id: 'student-approved',
        title: `لديك ${approvedCourseIds.length} دورة إلكترونية مفعّلة`,
        desc: 'افتح لوحة «دوراتي» لمتابعة الدروس والمراجع المحمية.',
        tone: 'ok',
        onClick: () => handleNavigate('mycourses'),
      });
    }
    if (!isAdmin && myJoinRequest?.status === 'pending') {
      headerNotifications.push({
        id: 'student-pending',
        title: 'طلب الدفع قيد المراجعة',
        desc: 'سيتم تفعيل الدورة المطلوبة فور تأكيد الإشعار من الأدمن.',
        tone: 'warn',
        onClick: () => handleNavigate('mycourses'),
      });
    }
    if (myCertificates.length > 0) {
      headerNotifications.push({
        id: 'student-certs',
        title: `صدرت لك ${myCertificates.length} شهادة موثّقة`,
        desc: 'اضغط لعرض الشهادة وطباعتها أو مشاركة رمز التحقق QR.',
        tone: 'ok',
        onClick: () => handleNavigate('mycourses'),
      });
    }
  }

  return (
    <div dir="rtl" className="min-h-screen flex flex-col bg-[var(--bg)] text-[var(--ink)]">
      <Header
        isDark={isDark}
        onToggleTheme={toggleTheme}
        user={headerUser}
        profile={profile}
        userStatus={userStatus}
        isOwner={isOwner}
        isAdmin={isAdmin}
        pendingCount={pendingCount}
        pendingReviewsCount={pendingReviewsCount}
        unreadChatsCount={adminUnreadChatsCount}
        notifications={headerNotifications}
        activeView={activeView}
        onNavigate={handleNavigate}
        onOpenAuth={() => {
          setAuthModalMode('login');
          setAuthModalOpen(true);
        }}
        onOpenAdmin={() => setAdminModalOpen(true)}
        onOpenDashboard={() => handleNavigate('admin')}
        onOpenMyCourses={() => handleNavigate('mycourses')}
        onOpenVerify={() => handleOpenVerifyWithCode('')}
        onOpenChat={() => (isAdmin ? openChatInbox(null) : openStudentSupportChat())}
        onOpenModerators={() => {
          setModsModalOpen(true);
          if (fbUser && isAdmin) void loadPrivateData(fbUser);
        }}
        onOpenAudit={handleOpenAudit}
        onOpenProfile={handleOpenOwnProfile}
        onLogout={() => void handleLogout()}
      />

      <AnnouncementBanner
        settings={announcement}
        onNavigateTarget={(target) => {
          if (target === 'courses') {
            setCoursesTab('online');
            handleNavigate('courses');
          } else if (target === 'inperson') {
            setCoursesTab('inperson');
            handleNavigate('courses');
          } else if (target === 'payment') {
            handleNavigate('payment');
          } else if (target === 'verify') {
            handleOpenVerifyWithCode('');
          }
        }}
      />

      {isSelfBanned && (
        <div
          role="alert"
          className="bg-rose-600/15 border-b border-rose-500/40 text-rose-200 px-4 py-3 text-center text-[0.88rem] font-bold flex flex-wrap items-center justify-center gap-3"
        >
          <Ban className="w-4 h-4 text-rose-400 shrink-0" />
          <span>
            تم حظر هذا الحساب من قِبل إدارة المدرسة الطبية
            {selfBanInfo?.reason ? ` — السبب: ${selfBanInfo.reason}` : ''}.
          </span>
        </div>
      )}

      <main key={activeView} className="flex-1 animate-page-enter">
        {activeView === 'admin' && fbUser && isAdmin ? (
          <AdminDashboard
            isOwner={isOwner}
            requests={allRequests}
            users={allUsers}
            inPersonRegs={inPersonRegs}
            onlineCourses={allOnlineCourses}
            inPersonCourses={catalogCourses}
            certificates={allCertificates}
            attendanceRecords={attendanceRecords}
            reviews={allReviews}
            contactMessages={contactMessages}
            courseResources={courseResources}
            courseQuizzes={courseQuizzes}
            quizAttempts={quizAttempts}
            announcement={announcement}
            moderatorsCount={moderators.length}
            bannedEmails={bannedUsers.map((b) => b.email)}
            unreadChatsCount={adminUnreadChatsCount}
            initialTab={adminTab}
            tabRequestNonce={adminTabNonce}
            backupSnapshot={{
              users: allUsers,
              requests: allRequests,
              inPersonRegs,
              onlineCourses: allOnlineCourses,
              inPersonCourses: catalogCourses,
              certificates: allCertificates,
              attendanceRecords,
              reviews: allReviews,
              auditLogs,
              moderators,
              bannedUsers,
              paymentSettings,
            }}
            exportedBy={fbUser.email || profile?.name || 'admin'}
            onBack={() => handleGoHome()}
            onOpenModerators={() => {
              setModsModalOpen(true);
              if (fbUser) void loadPrivateData(fbUser);
            }}
            onOpenAudit={handleOpenAudit}
            onOpenChat={() => openChatInbox(null)}
            onOpenCoursesTab={(tab) => {
              setCoursesTab(tab);
              handleNavigate('courses');
            }}
            onGoToVerify={handleOpenVerifyWithCode}
            onViewProfile={handleOpenStudentProfile}
            onUpdateRequestStatus={handleUpdateRequestStatus}
            onDirectGrantCourses={handleDirectGrantCourses}
            onBanUser={handleBanUser}
            onUnbanUser={handleUnbanUser}
            onIssueCertificate={handleIssueCertificate}
            onUpdateCertificateGender={handleUpdateCertificateGender}
            onToggleRevokeCertificate={handleToggleRevokeCertificate}
            onDeleteCertificate={handleDeleteCertificate}
            onSaveAttendanceBatch={handleSaveAttendanceBatch}
            onUpdateAttendanceStatus={handleUpdateAttendanceStatus}
            onDeleteAttendanceRecord={handleDeleteAttendanceRecord}
            onRefreshBackupData={handleRefreshBackupData}
            onUpdateReviewStatus={handleUpdateReviewStatus}
            onDeleteReview={handleDeleteReview}
            onToggleContactRead={handleToggleContactRead}
            onDeleteContactMessage={handleDeleteContactMessage}
            onSaveCourseResource={handleSaveCourseResource}
            onDeleteCourseResource={handleDeleteCourseResource}
            onSaveCourseQuiz={handleSaveCourseQuiz}
            onDeleteCourseQuiz={handleDeleteCourseQuiz}
            onSaveAnnouncement={handleSaveAnnouncement}
            onNotify={notify}
          />
        ) : activeView === 'mycourses' && fbUser ? (
          <MyCoursesPage
            user={{
              uid: fbUser.uid,
              email: fbUser.email || '',
              displayName: profile?.name || fbUser.displayName || 'طالب',
            }}
            onlineCourses={allOnlineCourses}
            approvedCourseIds={approvedCourseIds}
            requestedCourseIds={requestedCourseIds}
            isPendingRequest={myJoinRequest?.status === 'pending'}
            lastActivatedAtLabel={myJoinRequest?.reviewedAtLabel}
            lastActivatedByName={myJoinRequest?.reviewedByName}
            isAdmin={isAdmin}
            inPersonCourses={catalogCourses}
            inPersonRegs={inPersonRegs}
            certificates={myCertificates}
            hoursCompleted={profile?.hoursCompleted ?? 0}
            syncedProgress={syncedProgress}
            courseResources={courseResources}
            courseQuizzes={courseQuizzes}
            quizAttempts={quizAttempts}
            onSaveProgress={handleSaveSyncedProgress}
            onSubmitQuizAttempt={handleSubmitQuizAttempt}
            onGoToCourses={() => {
              setCoursesTab('online');
              handleNavigate('courses');
            }}
            onGoToVerify={handleOpenVerifyWithCode}
            onLogAttendance={handleLogLectureAttendance}
            onNotify={notify}
          />
        ) : activeView === 'verify' ? (
          <div>
            <div className="max-w-[960px] mx-auto px-6 pt-6">
              <button
                type="button"
                onClick={() => {
                  window.history.replaceState(null, '', window.location.pathname);
                  handleGoHome();
                }}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[var(--surface)] border border-[var(--border)] text-[var(--ink)] text-[0.86rem] font-bold hover:border-[var(--teal)] hover:text-[var(--teal)] transition"
              >
                <ArrowRight className="w-4 h-4" />
                <span>العودة للرئيسية</span>
              </button>
            </div>
            <CertificateVerifyPage initialCode={verifyCodeParam} onNotify={notify} />
          </div>
        ) : activeView === 'audit' && fbUser && isAdmin ? (
          <AuditPage
            loading={auditLoading}
            users={allUsers}
            requests={allRequests}
            inPersonRegs={inPersonRegs}
            auditLogs={auditLogs}
            moderators={moderators}
            onBack={() => handleGoHome()}
            onRefresh={() => void loadAuditData()}
            onViewStudentProfile={handleOpenStudentProfile}
          />
        ) : activeView === 'profile' && fbUser ? (
          <ProfilePage
            isSelf={!viewedTarget}
            loading={viewedLoading}
            defaultName={viewedTarget ? viewedTarget.name : fbUser.displayName || ''}
            email={viewedTarget ? viewedTarget.email : fbUser.email || ''}
            photoFallback={viewedTarget ? '' : fbUser.photoURL || ''}
            profile={viewedTarget ? viewedProfile : profile}
            targetStatus={viewedTarget ? viewedTarget.status : userStatus}
            targetRole={activeProfileRole}
            canEditAttendance={isAdmin}
            hasProfileDoc={viewedTarget ? viewedProfileDocExists : Boolean(profile)}
            savedCourses={viewedTarget ? [] : profileSavedCourses}
            inPersonRegs={profileRegs}
            onBack={() => handleGoHome()}
            onSave={handleSaveProfile}
            onUpdateAttendance={handleUpdateStudentAttendance}
            onGoToCourses={() => {
              setCoursesTab('inperson');
              handleNavigate('courses');
            }}
            onGoToOnlineCourses={() => {
              setCoursesTab('online');
              handleNavigate('courses');
            }}
          />
        ) : activeView === 'specialties' ? (
          <div>
            <div className="max-w-[1248px] mx-auto px-6 pt-6">
              <button
                type="button"
                onClick={() => handleGoHome()}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[var(--surface)] border border-[var(--border)] text-[var(--ink)] text-[0.86rem] font-bold hover:border-[var(--teal)] hover:text-[var(--teal)] transition"
              >
                <ArrowRight className="w-4 h-4" />
                <span>العودة للرئيسية</span>
              </button>
            </div>
            <Specialties
              activeCategory={inPersonCategory}
              onSelectCategory={handleSelectSpecialty}
            />
          </div>
        ) : activeView === 'courses' ? (
          <div>
            <div className="max-w-[1248px] mx-auto px-6 pt-6 flex flex-wrap items-center justify-between gap-4">
              <button
                type="button"
                onClick={() => handleGoHome()}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[var(--surface)] border border-[var(--border)] text-[var(--ink)] text-[0.86rem] font-bold hover:border-[var(--teal)] hover:text-[var(--teal)] transition"
              >
                <ArrowRight className="w-4 h-4" />
                <span>العودة للرئيسية</span>
              </button>

              <div
                role="tablist"
                aria-label="نوع الدورات"
                className="inline-flex items-center gap-1 p-1 rounded-xl bg-[var(--surface-soft)] border border-[var(--border)]"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={coursesTab === 'online'}
                  onClick={() => setCoursesTab('online')}
                  className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-[0.86rem] font-extrabold transition whitespace-nowrap ${
                    coursesTab === 'online'
                      ? 'bg-[var(--teal)] text-white shadow-sm'
                      : 'text-[var(--muted)] hover:text-[var(--ink)]'
                  }`}
                >
                  <BookOpen className="w-4 h-4 shrink-0" />
                  <span>الدورات الإلكترونية ({allOnlineCourses.length})</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={coursesTab === 'inperson'}
                  onClick={() => setCoursesTab('inperson')}
                  className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-[0.86rem] font-extrabold transition whitespace-nowrap ${
                    coursesTab === 'inperson'
                      ? 'bg-[var(--teal)] text-white shadow-sm'
                      : 'text-[var(--muted)] hover:text-[var(--ink)]'
                  }`}
                >
                  <Users className="w-4 h-4 shrink-0" />
                  <span>الدورات الوجاهية ({catalogCourses.length})</span>
                </button>
              </div>
            </div>

            {coursesTab === 'online' ? (
              <OnlineCourses
                customCourses={customOnlineCourses}
                activeCategory={onlineCategory}
                onChangeCategory={setOnlineCategory}
                savedIds={savedIds}
                onToggleSave={toggleSave}
                user={headerUser}
                userStatus={userStatus}
                approvedCourseIds={approvedCourseIds}
                requestedCourseIds={requestedCourseIds}
                isAdmin={isAdmin}
                pendingCount={pendingCount}
                onApplyClick={handleOpenApply}
                onOpenAdmin={() => setAdminModalOpen(true)}
                onCourseAction={handleCourseAction}
                onLogAttendance={handleLogLectureAttendance}
                onSaveOnlineCourse={handleSaveOnlineCourse}
                onDeleteOnlineCourse={handleDeleteOnlineCourse}
                onGoToPayment={() => handleNavigate('payment')}
              />
            ) : (
              <InPersonCourses
                courses={inPersonCourses}
                usingDefaults={usingDefaults}
                regs={inPersonRegs}
                activeCategory={inPersonCategory}
                onChangeCategory={setInPersonCategory}
                savedIds={savedIds}
                onToggleSave={toggleSave}
                user={headerUser}
                profile={profile}
                isAdmin={isAdmin}
                onRequireAuth={() => {
                  setAuthModalMode('login');
                  setAuthModalOpen(true);
                }}
                onRegister={handleRegisterInPerson}
                onCancelReg={handleCancelInPersonReg}
                onSetRegStatus={handleSetInPersonRegStatus}
                onSaveCourse={handleSaveInPersonCourse}
                onDeleteCourse={handleDeleteInPersonCourse}
                onPublishDefaults={handlePublishDefaultInPerson}
                onNotify={notify}
              />
            )}
          </div>
        ) : activeView === 'payment' ? (
          <div>
            <div className="max-w-[1248px] mx-auto px-6 pt-6">
              <button
                type="button"
                onClick={() => handleGoHome()}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[var(--surface)] border border-[var(--border)] text-[var(--ink)] text-[0.86rem] font-bold hover:border-[var(--teal)] hover:text-[var(--teal)] transition"
              >
                <ArrowRight className="w-4 h-4" />
                <span>العودة للرئيسية</span>
              </button>
            </div>
            <PaymentMethods
              settings={paymentSettings}
              isAdmin={isAdmin}
              onSaveSettings={handleSavePaymentSettings}
              onNotify={notify}
            />
          </div>
        ) : activeView === 'info' ? (
          <div>
            <div className="max-w-[1248px] mx-auto px-6 pt-6">
              <button
                type="button"
                onClick={() => handleGoHome()}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[var(--surface)] border border-[var(--border)] text-[var(--ink)] text-[0.86rem] font-bold hover:border-[var(--teal)] hover:text-[var(--teal)] transition"
              >
                <ArrowRight className="w-4 h-4" />
                <span>العودة للرئيسية</span>
              </button>
            </div>
            <MedicalInfo />
          </div>
        ) : (
          <>
            <Hero
              userStatus={userStatus}
              isAdmin={isAdmin}
              onPrimaryAction={() => {
                setCoursesTab('online');
                handleNavigate('courses');
              }}
              onOpenInPerson={() => {
                setCoursesTab('inperson');
                handleNavigate('courses');
              }}
            />

            {/* Clear 3-Step Onboarding Strip */}
            <Reveal>
              <section
                aria-label="كيف تشترك في 3 خطوات"
                className="max-w-[1200px] mx-auto px-6 pt-12"
              >
                <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
                  <h2 className="text-[1.2rem] sm:text-[1.35rem] font-extrabold text-[var(--ink)]">
                    كيف تبدأ في 3 خطوات بسيطة
                  </h2>
                  <button
                    type="button"
                    onClick={() => handleOpenVerifyWithCode('')}
                    className="text-[0.84rem] font-extrabold text-[var(--teal)] hover:underline whitespace-nowrap"
                  >
                    لديك شهادة؟ تحقّق منها هنا
                  </button>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 flex items-start gap-3.5 hover:border-[var(--teal)]/45 hover:-translate-y-0.5 transition">
                    <span className="w-11 h-11 rounded-xl bg-[var(--ok-bg)] text-[var(--ok)] inline-flex items-center justify-center shrink-0">
                      <BookOpen className="w-5 h-5" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <span className="block text-[0.74rem] font-extrabold text-[var(--teal)] tabular-nums mb-1">
                        الخطوة 01
                      </span>
                      <strong className="block text-[0.96rem] font-extrabold text-[var(--ink)] leading-snug">
                        اختر الدورة واطّلع على المنهج
                      </strong>
                      <span className="block text-[0.84rem] text-[var(--muted)] mt-1 leading-relaxed">
                        تصفّح المحاور والوحدات واسم المحاضر قبل أي التزام.
                      </span>
                    </div>
                  </div>
                  <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 flex items-start gap-3.5 hover:border-[var(--teal)]/45 hover:-translate-y-0.5 transition">
                    <span className="w-11 h-11 rounded-xl bg-[var(--surface-soft)] text-[var(--teal)] inline-flex items-center justify-center shrink-0">
                      <Wallet className="w-5 h-5" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <span className="block text-[0.74rem] font-extrabold text-[var(--teal)] tabular-nums mb-1">
                        الخطوة 02
                      </span>
                      <strong className="block text-[0.96rem] font-extrabold text-[var(--ink)] leading-snug">
                        حوّل الدفعة وأرفق الإشعار
                      </strong>
                      <span className="block text-[0.84rem] text-[var(--muted)] mt-1 leading-relaxed">
                        عبر جوال بي، بال باي، أو بنك فلسطين للأونلاين — أو واتساب للوجاهي.
                      </span>
                    </div>
                  </div>
                  <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 flex items-start gap-3.5 hover:border-[var(--teal)]/45 hover:-translate-y-0.5 transition">
                    <span className="w-11 h-11 rounded-xl bg-amber-500/12 text-amber-600 dark:text-amber-400 inline-flex items-center justify-center shrink-0">
                      <FileCheck2 className="w-5 h-5" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <span className="block text-[0.74rem] font-extrabold text-[var(--teal)] tabular-nums mb-1">
                        الخطوة 03
                      </span>
                      <strong className="block text-[0.96rem] font-extrabold text-[var(--ink)] leading-snug">
                        تفعيل الدورة وإصدار الشهادة
                      </strong>
                      <span className="block text-[0.84rem] text-[var(--muted)] mt-1 leading-relaxed">
                        يُفعّل الأدمن دورتك الخاصة، وعند الإتمام تحصل على شهادة برمز QR.
                      </span>
                    </div>
                  </div>
                </div>
              </section>
            </Reveal>

            <Reveal delayMs={60}>
              <HomeHub
                onlineCount={allOnlineCourses.length}
                inPersonCount={catalogCourses.length}
                onNavigate={(view) => {
                  if (view === 'courses') setCoursesTab('online');
                  handleNavigate(view);
                }}
              />
            </Reveal>

            <Reveal delayMs={80}>
              <ReviewsSection
                reviews={approvedReviews}
                myReview={myReview}
                user={
                  fbUser
                    ? {
                        uid: fbUser.uid,
                        displayName: profile?.name || fbUser.displayName || '',
                      }
                    : null
                }
                onRequireAuth={() => {
                  setAuthModalMode('login');
                  setAuthModalOpen(true);
                }}
                onSubmitReview={handleSubmitReview}
              />
            </Reveal>

            <Reveal delayMs={80}>
              <About />
            </Reveal>
            <Reveal delayMs={80}>
              <Contact
                user={headerUser}
                onSubmitInquiry={handleSubmitInquiry}
                onNotify={notify}
              />
            </Reveal>
          </>
        )}
      </main>

      <Footer
        isAdmin={isAdmin}
        totalVisits={totalVisits}
        registeredCount={registeredCount}
        signedInOnlineNow={signedInOnlineNow}
        onlineNow={onlineNow}
        onOpenVerify={() => handleOpenVerifyWithCode('')}
      />

      {authModalOpen && (
        <AuthModal
          open={authModalOpen}
          mode={authModalMode}
          defaultName={profile?.name || fbUser?.displayName || ''}
          initialCourseId={applyCourseId}
          existingApprovedCourseIds={approvedCourseIds}
          allowUpdateRequest={applyAllowUpdate}
          onlineCourses={allOnlineCourses}
          paymentSettings={paymentSettings}
          isSignedIn={Boolean(fbUser)}
          hasExistingRequest={Boolean(myJoinRequest)}
          onClose={() => {
            setAuthModalOpen(false);
            setApplyCourseId(undefined);
            setApplyAllowUpdate(false);
          }}
          onGoogleSignIn={handleGoogleSignIn}
          onSubmitJoinRequest={handleSubmitJoinRequest}
        />
      )}

      {adminModalOpen && isAdmin && (
        <AdminModal
          open={adminModalOpen}
          isOwner={isOwner}
          requests={allRequests}
          users={allUsers}
          onlineCourses={allOnlineCourses}
          moderatorsCount={moderators.length}
          bannedEmails={bannedUsers.map((b) => b.email)}
          onClose={() => setAdminModalOpen(false)}
          onOpenModerators={() => {
            setAdminModalOpen(false);
            setModsModalOpen(true);
            if (fbUser) void loadPrivateData(fbUser);
          }}
          onViewProfile={handleOpenStudentProfile}
          onUpdateRequestStatus={handleUpdateRequestStatus}
          onDirectGrantCourses={handleDirectGrantCourses}
          onBanUser={handleBanUser}
          onUnbanUser={handleUnbanUser}
        />
      )}

      {modsModalOpen && isAdmin && (
        <ModeratorsModal
          open={modsModalOpen}
          isOwner={isOwner}
          currentEmail={fbUser?.email || ''}
          currentName={profile?.name || fbUser?.displayName || ''}
          currentPhoto={profile?.photo || fbUser?.photoURL || ''}
          moderators={moderators}
          users={allUsers}
          requests={allRequests}
          bannedUsers={bannedUsers}
          onClose={() => setModsModalOpen(false)}
          onAddModerator={handleAddModerator}
          onRemoveModerator={handleRemoveModerator}
          onBanUser={handleBanUser}
          onUnbanUser={handleUnbanUser}
        />
      )}

      <LiveChatWidget
        open={chatOpen}
        onOpenChange={setChatOpen}
        openRequest={chatOpenRequest}
        soundEnabled={adminSoundEnabled}
        onToggleSound={toggleAdminSound}
        user={
          fbUser
            ? {
                uid: fbUser.uid,
                email: fbUser.email || '',
                displayName: fbUser.displayName || '',
                photoURL: fbUser.photoURL || '',
                emailVerified: fbUser.emailVerified,
              }
            : null
        }
        profileName={profile?.name}
        isAdmin={isAdmin}
        isOwner={isOwner}
        isBanned={isSelfBanned}
        chats={supportChats}
        studentChat={studentChat}
        unreadBadgeCount={chatUnreadBadgeCount}
        coursesContext={[
          'الدورات الإلكترونية (الأونلاين):',
          ...allOnlineCourses.map((c) => `- ${c.title} (${c.category} — ${c.level})`),
          'الدورات الوجاهية:',
          ...catalogCourses.map((c) => `- ${c.title} (${c.category} — ${c.date} — ${c.place})`),
        ]
          .join('\n')
          .slice(0, 1900)}
        onRequireAuth={() => {
          setChatOpen(false);
          setAuthModalMode('login');
          setAuthModalOpen(true);
        }}
        onNotify={notify}
      />

      <BackToTop />

      {toast && (
        <div
          role="status"
          className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[60] px-5 py-2.5 rounded-xl bg-[#0a2a4a] dark:bg-[var(--mint)] text-white dark:text-[#071324] text-[0.88rem] font-bold shadow-[0_14px_30px_rgba(10,42,90,0.35)] animate-modal-enter whitespace-nowrap max-w-[90vw] truncate"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
