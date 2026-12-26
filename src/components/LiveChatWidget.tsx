import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Ban,
  CheckCircle2,
  Clock,
  Headset,
  Lock,
  Maximize2,
  MessageCircle,
  Minimize2,
  RotateCcw,
  Send,
  ShieldCheck,
  Sparkles,
  Trash2,
  UserCheck,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  Timestamp,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type { ChatSenderRole, SupportChat, SupportChatMessage, SupportChatStatus } from '../types';

export interface ChatOpenRequest {
  nonce: number;
  mode: 'ai' | 'inbox' | 'support';
  chatId?: string | null;
}

interface LiveChatWidgetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  openRequest?: ChatOpenRequest | null;
  user: {
    uid: string;
    email: string;
    displayName: string;
    photoURL: string;
    emailVerified: boolean;
  } | null;
  profileName?: string;
  isAdmin: boolean;
  isOwner: boolean;
  isBanned: boolean;
  chats: SupportChat[];
  studentChat: SupportChat | null;
  unreadBadgeCount: number;
  coursesContext?: string;
  soundEnabled?: boolean;
  onToggleSound?: () => void;
  onRequireAuth: () => void;
  onNotify: (msg: string) => void;
}

type InboxFilter = 'all' | SupportChatStatus;
type StudentChatTab = 'ai' | 'support';

interface AiChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  isError?: boolean;
}

const QUICK_AI_QUESTIONS = [
  'كيف أشترك وأدفع للدورات؟',
  'ما الفرق بين الأونلاين والوجاهي؟',
  'كيف أحصل على الشهادة وأتحقق منها؟',
  'ملخص سريع عن قياس العلامات الحيوية',
];

const INITIAL_AI_TEXT =
  'أهلاً بك في المدرسة الطبية! اسألني عن الدورات، الدفع، الشهادات، أو أي سؤال علمي طبي. وإذا أردت التحدّث مباشرة مع أحد المشرفين اضغط «تواصل مع مشرف».';

function createWelcomeMessage(): AiChatMessage {
  return {
    id: `welcome_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    role: 'assistant',
    text: INITIAL_AI_TEXT,
  };
}

function safeHttpsPhoto(url: string | undefined): string {
  if (!url) return '';
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== 'https:') return '';
    return parsed.href.slice(0, 500);
  } catch {
    return '';
  }
}

function makeMsgId(suffix = ''): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `m_${Date.now()}_${rand}${suffix}`;
}

function formatChatTime(ts: unknown): string {
  if (ts instanceof Timestamp) {
    return ts.toDate().toLocaleString('ar-EG', {
      hour: '2-digit',
      minute: '2-digit',
      day: 'numeric',
      month: 'short',
    });
  }
  return 'الآن';
}

function parseMessageDoc(id: string, d: Record<string, unknown>): SupportChatMessage {
  return {
    id,
    senderUid: typeof d.senderUid === 'string' ? d.senderUid : '',
    senderName: typeof d.senderName === 'string' ? d.senderName : 'مستخدم',
    senderRole:
      d.senderRole === 'admin' || d.senderRole === 'system' ? d.senderRole : 'student',
    text: typeof d.text === 'string' ? d.text : '',
    createdAtLabel: formatChatTime(d.createdAt),
  };
}

function renderInlineFormatted(text: string): React.ReactNode {
  // Handle **bold** segments safely without dangerouslySetInnerHTML; gracefully strip trailing unmatched ** during streaming
  const cleaned = text.replace(/\*\*/g, (m, offset: number, whole: string) => {
    const count = (whole.match(/\*\*/g) || []).length;
    if (count % 2 === 1 && offset === whole.lastIndexOf('**')) return '';
    return m;
  });

  const parts = cleaned.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      const inner = part.slice(2, -2);
      return (
        <strong key={idx} className="font-extrabold text-[var(--ink)] dark:text-white">
          {inner}
        </strong>
      );
    }
    return <span key={idx}>{part.replace(/\*/g, '')}</span>;
  });
}

function renderListBody(rawBody: string): React.ReactNode {
  // Highlight "Label: detail" nicely if the label is concise and before the first colon
  const colonIdx = rawBody.indexOf(':');
  if (colonIdx > 0 && colonIdx <= 42 && !rawBody.slice(0, colonIdx).includes('http')) {
    const labelPart = rawBody.slice(0, colonIdx).replace(/\*\*/g, '').trim();
    const restPart = rawBody.slice(colonIdx + 1).trim();
    if (labelPart && restPart) {
      return (
        <>
          <strong className="font-extrabold text-[var(--ink)] dark:text-white">{labelPart}:</strong>{' '}
          <span className="text-[var(--ink)]/90 dark:text-[#d5e3f3]">{renderInlineFormatted(restPart)}</span>
        </>
      );
    }
  }
  return <span className="text-[var(--ink)]/90 dark:text-[#d5e3f3]">{renderInlineFormatted(rawBody)}</span>;
}

function AiFormattedContent({ text }: { text: string }) {
  const lines = text.split('\n');

  return (
    <div className="flex flex-col gap-1.5 text-[0.93rem] leading-[1.78] break-words">
      {lines.map((rawLine, idx) => {
        const line = rawLine.trim();
        if (!line) {
          return <div key={idx} className="h-1" aria-hidden="true" />;
        }

        // Section Heading: ### Heading or standalone **Heading** or short line ending with ":"
        const headingMatch = line.match(/^#{1,4}\s+(.+)$/);
        if (headingMatch) {
          const title = headingMatch[1].replace(/\*\*/g, '').trim();
          return (
            <h4
              key={idx}
              className="mt-1.5 first:mt-0 pt-1 pb-0.5 text-[0.95rem] font-extrabold text-[#0b6e82] dark:text-[#7ee8dc] border-b border-[var(--border)]/70 flex items-center gap-1.5"
            >
              <span className="w-1.5 h-4 rounded-full bg-[#0b6e82] dark:bg-[#38bdf8] shrink-0" />
              <span>{title}</span>
            </h4>
          );
        }

        // Standalone bold title line (e.g. **الخطوات:**)
        if (/^\*\*[^*]{2,55}\*\*:?$/.test(line)) {
          const title = line.replace(/\*\*/g, '').trim();
          return (
            <h4
              key={idx}
              className="mt-1.5 first:mt-0 text-[0.94rem] font-extrabold text-[#0b6e82] dark:text-[#7ee8dc]"
            >
              {title}
            </h4>
          );
        }

        // Numbered step: 1. ... / 2) ...
        const numMatch = line.match(/^(\d{1,2})[.)]\s+(.+)$/);
        if (numMatch) {
          return (
            <div key={idx} className="flex items-start gap-2.5 pr-0.5">
              <span className="mt-[3px] min-w-[21px] h-[21px] px-1 rounded-md bg-[#0b6e82]/12 dark:bg-[#38bdf8]/15 border border-[#0b6e82]/25 dark:border-[#38bdf8]/30 text-[#0b6e82] dark:text-[#7ee8dc] text-[0.75rem] font-extrabold inline-flex items-center justify-center shrink-0 tabular-nums">
                {numMatch[1]}
              </span>
              <p className="flex-1 min-w-0 leading-[1.72]">{renderListBody(numMatch[2])}</p>
            </div>
          );
        }

        // Bullet point: • ... or - ... or * ...
        const bulletMatch = line.match(/^(?:[•●▪\-*])\s+(.+)$/);
        if (bulletMatch) {
          return (
            <div key={idx} className="flex items-start gap-2.5 pr-1">
              <span
                className="mt-[10px] w-2 h-2 rounded-full bg-[#0b6e82] dark:bg-[#38bdf8] shrink-0"
                aria-hidden="true"
              />
              <p className="flex-1 min-w-0 leading-[1.72]">{renderListBody(bulletMatch[1])}</p>
            </div>
          );
        }

        // Short plain label ending with colon (e.g. أولاً: الدورات الإلكترونية:)
        if (line.endsWith(':') && line.length <= 48 && !line.includes('http')) {
          return (
            <h4
              key={idx}
              className="mt-1 first:mt-0 text-[0.94rem] font-extrabold text-[#0b6e82] dark:text-[#7ee8dc]"
            >
              {line.replace(/\*\*/g, '')}
            </h4>
          );
        }

        return (
          <p key={idx} className="text-[var(--ink)]/92 dark:text-[#e2edf9] leading-[1.76]">
            {renderInlineFormatted(line)}
          </p>
        );
      })}
    </div>
  );
}

const STATUS_META: Record<SupportChatStatus, { label: string; badgeClass: string }> = {
  waiting: {
    label: 'بانتظار القبول',
    badgeClass: 'bg-amber-500/15 border-amber-500/40 text-amber-700 dark:text-amber-300',
  },
  assigned: {
    label: 'قيد المتابعة',
    badgeClass: 'bg-[var(--ok-bg)] border-[var(--ok-border)] text-[var(--ok)]',
  },
  closed: {
    label: 'مغلقة',
    badgeClass: 'bg-[var(--surface-soft)] border-[var(--border)] text-[var(--muted)]',
  },
};

export function LiveChatWidget({
  open,
  onOpenChange,
  openRequest,
  user,
  profileName,
  isAdmin,
  isOwner,
  isBanned,
  chats,
  studentChat,
  unreadBadgeCount,
  coursesContext,
  soundEnabled = true,
  onToggleSound,
  onRequireAuth,
  onNotify,
}: LiveChatWidgetProps) {
  const [studentTab, setStudentTab] = useState<StudentChatTab>('ai');
  const [adminViewMode, setAdminViewMode] = useState<'inbox' | 'ai' | 'direct-support'>('ai');
  const [adminExpanded, setAdminExpanded] = useState(false);
  const [selectedChatId, setSelectedChatId] = useState<string | null>(null);
  const [filter, setFilter] = useState<InboxFilter>('all');
  const [messages, setMessages] = useState<SupportChatMessage[]>([]);
  const [messagesLoading, setMessagesLoading] = useState(false);
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirmDeleteChatId, setConfirmDeleteChatId] = useState<string | null>(null);
  const [confirmDeleteMsgId, setConfirmDeleteMsgId] = useState<string | null>(null);

  // AI Assistant state
  const [aiMessages, setAiMessages] = useState<AiChatMessage[]>(() => [createWelcomeMessage()]);
  const [aiDraft, setAiDraft] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [resetDone, setResetDone] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const aiEndRef = useRef<HTMLDivElement>(null);
  const aiScrollRef = useRef<HTMLDivElement>(null);
  const aiInputRef = useRef<HTMLTextAreaElement>(null);
  const supportInputRef = useRef<HTMLTextAreaElement>(null);
  const aiAbortRef = useRef<AbortController | null>(null);
  const resetTimerRef = useRef<number | null>(null);
  const prevOpenRef = useRef(false);
  const lastOpenNonceRef = useRef(0);

  const actorName = (
    profileName?.trim() ||
    user?.displayName?.trim() ||
    user?.email?.split('@')[0] ||
    (isAdmin ? 'أدمن' : 'طالب')
  ).slice(0, 80);

  const actorEmail = (user?.email || '').trim().toLowerCase().slice(0, 120);

  const effectiveOwnChat = useMemo(() => {
    if (studentChat) return studentChat;
    if (!user) return null;
    return chats.find((c) => c.id === user.uid) ?? null;
  }, [studentChat, chats, user]);

  const isDirectSupportView = isAdmin && adminViewMode === 'direct-support';

  const activeChatId = isAdmin
    ? isDirectSupportView
      ? user?.uid ?? null
      : selectedChatId
    : user?.uid ?? null;

  const activeAdminChat = useMemo(() => {
    if (!isAdmin || isDirectSupportView || !selectedChatId) return null;
    return chats.find((c) => c.id === selectedChatId) ?? null;
  }, [isAdmin, isDirectSupportView, selectedChatId, chats]);

  const activeChat = isAdmin
    ? isDirectSupportView
      ? effectiveOwnChat
      : activeAdminChat
    : studentChat;

  const filteredChats = useMemo(() => {
    if (filter === 'all') return chats;
    return chats.filter((c) => c.status === filter);
  }, [chats, filter]);

  const waitingCount = useMemo(
    () => chats.filter((c) => c.status === 'waiting').length,
    [chats],
  );

  // Route to requested conversation/tab from notifications, otherwise start on AI Assistant
  useEffect(() => {
    const justOpened = open && !prevOpenRef.current;
    prevOpenRef.current = open;
    if (!open) return;

    if (openRequest && openRequest.nonce !== lastOpenNonceRef.current) {
      lastOpenNonceRef.current = openRequest.nonce;
      if (openRequest.mode === 'inbox' && isAdmin) {
        setAdminViewMode('inbox');
        setSelectedChatId(openRequest.chatId ?? null);
        if (openRequest.chatId) setFilter('all');
        return;
      }
      if (openRequest.mode === 'support') {
        if (isAdmin) {
          setAdminViewMode('direct-support');
        } else {
          setStudentTab('support');
        }
        return;
      }
      setStudentTab('ai');
      setAdminViewMode('ai');
      setSelectedChatId(null);
      return;
    }

    if (justOpened) {
      setStudentTab('ai');
      setAdminViewMode('ai');
      setSelectedChatId(null);
    }
  }, [open, openRequest, isAdmin]);

  // Allow closing with Escape key
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onOpenChange(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onOpenChange]);

  // Abort any in-flight AI stream and clear timers on unmount
  useEffect(() => {
    return () => {
      aiAbortRef.current?.abort();
      if (resetTimerRef.current !== null) {
        window.clearTimeout(resetTimerRef.current);
      }
    };
  }, []);

  // Auto-focus input when opening chat drawer or switching tabs
  useEffect(() => {
    if (!open) return;
    const timer = window.setTimeout(() => {
      if ((isAdmin && adminViewMode === 'ai') || (!isAdmin && studentTab === 'ai')) {
        aiInputRef.current?.focus();
      } else if (
        (!isAdmin && studentTab === 'support' && user && !isBanned) ||
        (isAdmin && adminViewMode === 'direct-support' && user && !isBanned)
      ) {
        supportInputRef.current?.focus();
      }
    }, 120);
    return () => window.clearTimeout(timer);
  }, [open, isAdmin, adminViewMode, studentTab, user, isBanned]);

  // Subscribe to messages subcollection ONLY when chat panel is open and support tab is active
  useEffect(() => {
    if (!open || !user || !user.emailVerified || !activeChatId) {
      setMessages([]);
      return;
    }
    if (!isAdmin && studentTab !== 'support') return;
    if (isAdmin && adminViewMode === 'ai') return;

    if ((!isAdmin || isDirectSupportView) && !effectiveOwnChat) {
      setMessages([]);
      setMessagesLoading(false);
      return;
    }

    setMessagesLoading(true);
    const msgsPath = `support_chats/${activeChatId}/messages`;
    const q = query(collection(db, msgsPath), orderBy('createdAt', 'asc'), limit(120));
    const unsub = onSnapshot(
      q,
      (snap) => {
        setMessages(snap.docs.map((d) => parseMessageDoc(d.id, d.data() as Record<string, unknown>)));
        setMessagesLoading(false);
      },
      (error) => {
        setMessagesLoading(false);
        handleFirestoreError(error, OperationType.LIST, msgsPath);
      },
    );

    return () => unsub();
  }, [open, user, activeChatId, isAdmin, isDirectSupportView, effectiveOwnChat, studentTab, adminViewMode]);

  // Mark thread read automatically when opened in human support view
  useEffect(() => {
    if (!open || !user || !user.emailVerified || !activeChat) return;

    if (isAdmin && adminViewMode === 'inbox' && activeChat.unreadByAdmin) {
      void updateDoc(doc(db, 'support_chats', activeChat.id), {
        unreadByAdmin: false,
        updatedAt: serverTimestamp(),
      }).catch((err) => {
        handleFirestoreError(err, OperationType.UPDATE, `support_chats/${activeChat.id}`);
      });
    } else if (!isAdmin && studentTab === 'support' && !isBanned && activeChat.unreadByStudent) {
      void updateDoc(doc(db, 'support_chats', activeChat.id), {
        unreadByStudent: false,
        updatedAt: serverTimestamp(),
      }).catch((err) => {
        handleFirestoreError(err, OperationType.UPDATE, `support_chats/${activeChat.id}`);
      });
    }
  }, [
    open,
    user,
    isAdmin,
    isBanned,
    studentTab,
    adminViewMode,
    activeChat?.id,
    activeChat?.unreadByAdmin,
    activeChat?.unreadByStudent,
  ]);

  useEffect(() => {
    if (!open) return;
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, open, activeChatId, studentTab]);

  useEffect(() => {
    if (!open) return;
    if (aiMessages.length <= 1 && !aiLoading) {
      if (aiScrollRef.current) aiScrollRef.current.scrollTop = 0;
      return;
    }
    aiEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [aiMessages.length, aiMessages[aiMessages.length - 1]?.text.length, aiLoading, open, studentTab, adminViewMode]);

  // Streaming SSE call to /api/chat-ai for blazing-fast word-by-word replies
  const handleSendAiQuestion = async (rawText?: string) => {
    const text = (rawText ?? aiDraft).trim().slice(0, 1000);
    if (!text || aiLoading) return;

    const userMsg: AiChatMessage = {
      id: makeMsgId('_u'),
      role: 'user',
      text,
    };
    const botId = makeMsgId('_ai');
    const historyForApi = [...aiMessages.filter((m) => !m.isError && !m.id.startsWith('welcome_')), userMsg]
      .slice(-12)
      .map((m) => ({ role: m.role, text: m.text }));

    aiAbortRef.current?.abort();
    const controller = new AbortController();
    aiAbortRef.current = controller;

    setResetDone(false);
    setAiMessages((prev) => [...prev, userMsg, { id: botId, role: 'assistant', text: '' }]);
    setAiDraft('');
    setAiLoading(true);

    try {
      const response = await fetch('/api/chat-ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          messages: historyForApi,
          coursesContext: coursesContext || '',
          stream: true,
        }),
      });

      const contentType = response.headers.get('content-type') || '';

      if (!response.ok && !contentType.includes('text/event-stream')) {
        const data = (await response.json().catch(() => ({}))) as { error?: string };
        setAiMessages((prev) =>
          prev.map((m) =>
            m.id === botId
              ? {
                  ...m,
                  text:
                    data.error ||
                    'تعذّر الحصول على رد حالياً. جرّب مرة أخرى أو اضغط أيقونة «محادثة المشرف».',
                  isError: true,
                }
              : m,
          ),
        );
        return;
      }

      if (contentType.includes('text/event-stream') && response.body) {
        const reader = response.body.getReader();
        const decoder = new TextDecoder('utf-8');
        let buffer = '';
        let accumulated = '';
        let streamError = '';

        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });

          const parts = buffer.split('\n\n');
          buffer = parts.pop() || '';

          for (const chunk of parts) {
            const line = chunk.trim();
            if (!line.startsWith('data:')) continue;
            const dataStr = line.slice(5).trim();
            if (!dataStr || dataStr === '[DONE]') continue;
            try {
              const parsed = JSON.parse(dataStr) as { delta?: string; error?: string };
              if (parsed.error) {
                streamError = parsed.error;
              } else if (parsed.delta) {
                accumulated += parsed.delta;
                const snapshotText = accumulated;
                setAiMessages((prev) =>
                  prev.map((m) => (m.id === botId ? { ...m, text: snapshotText } : m)),
                );
              }
            } catch {
              // ignore malformed keep-alive fragments
            }
          }
        }

        if (streamError) {
          setAiMessages((prev) =>
            prev.map((m) =>
              m.id === botId ? { ...m, text: streamError, isError: !accumulated } : m,
            ),
          );
        } else if (!accumulated.trim()) {
          setAiMessages((prev) =>
            prev.map((m) =>
              m.id === botId
                ? {
                    ...m,
                    text: 'لم يصل رد واضح. جرّب إعادة صياغة سؤالك أو تواصل مباشرة مع أحد المشرفين.',
                    isError: true,
                  }
                : m,
            ),
          );
        }
        return;
      }

      // JSON fallback
      const data = (await response.json().catch(() => ({}))) as { reply?: string; error?: string };
      setAiMessages((prev) =>
        prev.map((m) =>
          m.id === botId
            ? {
                ...m,
                text: data.reply || data.error || 'تعذّر الحصول على رد حالياً.',
                isError: !data.reply,
              }
            : m,
        ),
      );
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return;
      }
      setAiMessages((prev) =>
        prev.map((m) =>
          m.id === botId
            ? {
                ...m,
                text: 'انقطع الاتصال بالخادم مؤقتاً. حاول مجدداً أو اضغط على «تواصل مع مشرف».',
                isError: true,
              }
            : m,
        ),
      );
    } finally {
      if (aiAbortRef.current === controller) {
        aiAbortRef.current = null;
        setAiLoading(false);
      }
    }
  };

  const handleResetAiChat = () => {
    if (aiAbortRef.current) {
      aiAbortRef.current.abort();
      aiAbortRef.current = null;
    }
    setAiLoading(false);
    setAiDraft('');
    setAiMessages([createWelcomeMessage()]);
    setResetDone(true);
    if (resetTimerRef.current !== null) {
      window.clearTimeout(resetTimerRef.current);
    }
    resetTimerRef.current = window.setTimeout(() => {
      setResetDone(false);
      resetTimerRef.current = null;
    }, 1800);
    window.setTimeout(() => {
      if (aiScrollRef.current) aiScrollRef.current.scrollTop = 0;
      aiInputRef.current?.focus();
    }, 0);
  };

  const handleStudentSend = async () => {
    if (!user || !user.emailVerified || isBanned) return;
    const text = draft.trim().slice(0, 1000);
    if (!text || busy) return;

    setBusy(true);
    const chatId = user.uid;
    const chatRef = doc(db, 'support_chats', chatId);
    const msgRef = doc(db, 'support_chats', chatId, 'messages', makeMsgId());
    const preview = text.slice(0, 300);

    try {
      const batch = writeBatch(db);
      if (!effectiveOwnChat) {
        batch.set(chatRef, {
          studentUid: user.uid,
          studentName: actorName,
          studentEmail: actorEmail,
          studentPhoto: safeHttpsPhoto(user.photoURL),
          status: 'waiting',
          assignedAdminUid: '',
          assignedAdminName: '',
          assignedAdminEmail: '',
          lastMessageText: preview,
          lastMessageSenderRole: 'student' satisfies ChatSenderRole,
          lastMessageAt: serverTimestamp(),
          unreadByAdmin: true,
          unreadByStudent: false,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else if (effectiveOwnChat.status === 'closed') {
        batch.update(chatRef, {
          studentName: actorName,
          studentPhoto: safeHttpsPhoto(user.photoURL),
          status: 'waiting',
          assignedAdminUid: '',
          assignedAdminName: '',
          assignedAdminEmail: '',
          lastMessageText: preview,
          lastMessageSenderRole: 'student' satisfies ChatSenderRole,
          lastMessageAt: serverTimestamp(),
          unreadByAdmin: true,
          unreadByStudent: false,
          updatedAt: serverTimestamp(),
        });
      } else {
        batch.update(chatRef, {
          studentName: actorName,
          studentPhoto: safeHttpsPhoto(user.photoURL),
          lastMessageText: preview,
          lastMessageSenderRole: 'student' satisfies ChatSenderRole,
          lastMessageAt: serverTimestamp(),
          unreadByAdmin: true,
          unreadByStudent: false,
          updatedAt: serverTimestamp(),
        });
      }

      batch.set(msgRef, {
        senderUid: user.uid,
        senderName: actorName,
        senderRole: 'student' satisfies ChatSenderRole,
        text,
        createdAt: serverTimestamp(),
      });

      await batch.commit();
      setDraft('');
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `support_chats/${chatId}`);
    } finally {
      setBusy(false);
    }
  };

  const handleAdminClaimOrTransfer = async (target: SupportChat) => {
    if (!user || !isAdmin || busy) return;
    const isInitialAccept =
      target.status === 'waiting' || target.status === 'closed' || !target.assignedAdminUid;
    if (!isInitialAccept && target.assignedAdminUid === user.uid) return;

    setBusy(true);
    const systemText = isInitialAccept
      ? `تم تحويلك إلى الأدمن ${actorName}`
      : `تم تحويل المحادثة إلى ${actorName}`;

    const chatRef = doc(db, 'support_chats', target.id);
    const sysMsgRef = doc(db, 'support_chats', target.id, 'messages', makeMsgId('_sys'));

    try {
      const batch = writeBatch(db);
      batch.update(chatRef, {
        status: 'assigned',
        assignedAdminUid: user.uid,
        assignedAdminName: actorName,
        assignedAdminEmail: actorEmail,
        lastMessageText: systemText.slice(0, 300),
        lastMessageSenderRole: 'system' satisfies ChatSenderRole,
        lastMessageAt: serverTimestamp(),
        unreadByAdmin: false,
        unreadByStudent: true,
        updatedAt: serverTimestamp(),
      });
      batch.set(sysMsgRef, {
        senderUid: user.uid,
        senderName: actorName,
        senderRole: 'system' satisfies ChatSenderRole,
        text: systemText,
        createdAt: serverTimestamp(),
      });
      await batch.commit();
      onNotify(
        isInitialAccept
          ? 'تم قبول المحادثة وتحويل الطالب إليك.'
          : 'تم استلام المحادثة وتحويلها إليك.',
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `support_chats/${target.id}`);
    } finally {
      setBusy(false);
    }
  };

  const handleAdminSend = async () => {
    if (!user || !isAdmin || !activeAdminChat || busy) return;
    const text = draft.trim().slice(0, 1000);
    if (!text) return;

    setBusy(true);
    const needsInitialAccept =
      activeAdminChat.status === 'waiting' ||
      activeAdminChat.status === 'closed' ||
      !activeAdminChat.assignedAdminUid;
    const needsTransfer =
      !needsInitialAccept && activeAdminChat.assignedAdminUid !== user.uid;

    const chatRef = doc(db, 'support_chats', activeAdminChat.id);
    const preview = text.slice(0, 300);

    try {
      const batch = writeBatch(db);

      if (needsInitialAccept || needsTransfer) {
        const systemText = needsInitialAccept
          ? `تم تحويلك إلى الأدمن ${actorName}`
          : `تم تحويل المحادثة إلى ${actorName}`;
        const sysMsgRef = doc(
          db,
          'support_chats',
          activeAdminChat.id,
          'messages',
          makeMsgId('_sys'),
        );
        batch.set(sysMsgRef, {
          senderUid: user.uid,
          senderName: actorName,
          senderRole: 'system' satisfies ChatSenderRole,
          text: systemText,
          createdAt: serverTimestamp(),
        });
      }

      batch.update(chatRef, {
        status: 'assigned',
        assignedAdminUid: user.uid,
        assignedAdminName: actorName,
        assignedAdminEmail: actorEmail,
        lastMessageText: preview,
        lastMessageSenderRole: 'admin' satisfies ChatSenderRole,
        lastMessageAt: serverTimestamp(),
        unreadByAdmin: false,
        unreadByStudent: true,
        updatedAt: serverTimestamp(),
      });

      const replyRef = doc(db, 'support_chats', activeAdminChat.id, 'messages', makeMsgId('_adm'));
      batch.set(replyRef, {
        senderUid: user.uid,
        senderName: actorName,
        senderRole: 'admin' satisfies ChatSenderRole,
        text,
        createdAt: serverTimestamp(),
      });

      await batch.commit();
      setDraft('');
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `support_chats/${activeAdminChat.id}`);
    } finally {
      setBusy(false);
    }
  };

  const handleAdminCloseChat = async (target: SupportChat) => {
    if (!user || !isAdmin || busy) return;
    setBusy(true);
    const systemText = `تم إغلاق المحادثة بواسطة ${actorName}`;
    const chatRef = doc(db, 'support_chats', target.id);
    const sysMsgRef = doc(db, 'support_chats', target.id, 'messages', makeMsgId('_cls'));

    try {
      const batch = writeBatch(db);
      batch.update(chatRef, {
        status: 'closed',
        lastMessageText: systemText.slice(0, 300),
        lastMessageSenderRole: 'system' satisfies ChatSenderRole,
        lastMessageAt: serverTimestamp(),
        unreadByAdmin: false,
        unreadByStudent: true,
        updatedAt: serverTimestamp(),
      });
      batch.set(sysMsgRef, {
        senderUid: user.uid,
        senderName: actorName,
        senderRole: 'system' satisfies ChatSenderRole,
        text: systemText,
        createdAt: serverTimestamp(),
      });
      await batch.commit();
      onNotify('تم إغلاق المحادثة.');
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `support_chats/${target.id}`);
    } finally {
      setBusy(false);
    }
  };

  const handleOwnerDeleteChat = async (target: SupportChat) => {
    if (!user || !isOwner || busy) return;
    setBusy(true);
    try {
      const msgsSnap = await getDocs(collection(db, 'support_chats', target.id, 'messages'));
      const docs = msgsSnap.docs;
      for (let i = 0; i < docs.length; i += 400) {
        const batch = writeBatch(db);
        for (const d of docs.slice(i, i + 400)) {
          batch.delete(d.ref);
        }
        await batch.commit();
      }
      await deleteDoc(doc(db, 'support_chats', target.id));
      if (selectedChatId === target.id) {
        setSelectedChatId(null);
      }
      setConfirmDeleteChatId(null);
      setConfirmDeleteMsgId(null);
      onNotify('تم حذف المحادثة.');
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `support_chats/${target.id}`);
    } finally {
      setBusy(false);
    }
  };

  const handleOwnerDeleteMessage = async (msgId: string) => {
    if (!user || !isOwner || !activeChatId || busy) return;
    setBusy(true);
    try {
      await deleteDoc(doc(db, 'support_chats', activeChatId, 'messages', msgId));
      setConfirmDeleteMsgId(null);
      onNotify('تم حذف الرسالة.');
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `support_chats/${activeChatId}/messages/${msgId}`);
    } finally {
      setBusy(false);
    }
  };

  const renderMessages = (viewerIsAdmin: boolean) => {
    if (messagesLoading) {
      return (
        <div className="flex-1 flex items-center justify-center p-6 text-[0.92rem] text-[var(--muted)] font-semibold">
          جاري تحميل الرسائل...
        </div>
      );
    }

    if (messages.length === 0) {
      return (
        <div className="flex-1 flex flex-col items-center justify-center p-6 text-center gap-2.5 text-[var(--muted)]">
          <span className="w-12 h-12 rounded-2xl bg-[var(--surface-soft)] border border-[var(--border)] inline-flex items-center justify-center text-[var(--teal)]">
            <Headset className="w-6 h-6" />
          </span>
          <p className="text-[0.96rem] font-extrabold text-[var(--ink)]">
            {viewerIsAdmin
              ? 'لا توجد رسائل في هذه المحادثة بعد.'
              : 'تواصل مباشرة مع فريق المدرسة الطبية'}
          </p>
          {!viewerIsAdmin && (
            <p className="text-[0.86rem] max-w-xs leading-[1.75]">
              اكتب رسالتك هنا وسيرى المشرفون طلبك فوراً.
            </p>
          )}
        </div>
      );
    }

    return (
      <div className="flex-1 overflow-y-auto px-4 py-4 pb-6 flex flex-col gap-3.5">
        {messages.map((msg) => {
          if (msg.senderRole === 'system') {
            return (
              <div
                key={msg.id}
                className="group/msg mx-auto my-1 px-4 py-2 rounded-xl bg-[var(--ok-bg)] border border-[var(--ok-border)] text-[0.82rem] font-extrabold text-[var(--ok)] text-center max-w-[94%] inline-flex items-center gap-2"
              >
                <span className="inline-flex items-center gap-1.5">
                  <UserCheck className="w-4 h-4 shrink-0" />
                  <span>{msg.text}</span>
                </span>
                {isOwner && (
                  confirmDeleteMsgId === msg.id ? (
                    <span className="inline-flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleOwnerDeleteMessage(msg.id)}
                        className="px-1.5 py-0.5 rounded bg-rose-600 text-white text-[0.68rem] font-extrabold hover:bg-rose-700 disabled:opacity-60"
                      >
                        تأكيد
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteMsgId(null)}
                        className="px-1.5 py-0.5 rounded bg-[var(--surface)] border border-[var(--border)] text-[var(--muted)] text-[0.68rem] font-bold"
                      >
                        إلغاء
                      </button>
                    </span>
                  ) : (
                    <button
                      type="button"
                      aria-label="حذف الرسالة"
                      onClick={() => setConfirmDeleteMsgId(msg.id)}
                      className="p-0.5 rounded text-[var(--muted)] hover:text-rose-600 transition shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )
                )}
              </div>
            );
          }

          const isMine = viewerIsAdmin ? msg.senderRole === 'admin' : msg.senderRole === 'student';
          return (
            <div
              key={msg.id}
              className={`group/msg flex flex-col max-w-[88%] ${
                isMine ? 'self-start items-start' : 'self-end items-end'
              }`}
            >
              <span className="text-[0.74rem] font-bold text-[var(--muted)] mb-1 px-1">
                {msg.senderRole === 'admin' ? `الأدمن: ${msg.senderName}` : msg.senderName}
              </span>
              <div
                className={`px-4 py-3 rounded-2xl text-[0.94rem] leading-[1.78] whitespace-pre-wrap break-words ${
                  isMine
                    ? 'bg-[var(--teal)] text-white rounded-tr-sm shadow-sm'
                    : 'bg-[var(--surface-soft)] text-[var(--ink)] border border-[var(--border-strong)] rounded-tl-sm'
                }`}
              >
                {msg.text}
              </div>
              <div className="flex items-center gap-2 mt-1 px-1">
                <span className="text-[0.68rem] text-[var(--muted)]">
                  {msg.createdAtLabel}
                </span>
                {isOwner && (
                  confirmDeleteMsgId === msg.id ? (
                    <span className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleOwnerDeleteMessage(msg.id)}
                        className="px-1.5 py-0.5 rounded bg-rose-600 text-white text-[0.66rem] font-extrabold hover:bg-rose-700 disabled:opacity-60"
                      >
                        تأكيد
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteMsgId(null)}
                        className="px-1.5 py-0.5 rounded bg-[var(--surface-soft)] border border-[var(--border)] text-[var(--muted)] text-[0.66rem] font-bold"
                      >
                        إلغاء
                      </button>
                    </span>
                  ) : (
                    <button
                      type="button"
                      aria-label="حذف الرسالة"
                      title="حذف الرسالة"
                      onClick={() => setConfirmDeleteMsgId(msg.id)}
                      className="text-[var(--muted)] hover:text-rose-600 transition p-0.5 rounded"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )
                )}
              </div>
            </div>
          );
        })}
        <div ref={messagesEndRef} />
      </div>
    );
  };

  const renderAiAssistant = (onOpenSupport: () => void, supportLabel = 'تواصل مع مشرف') => (
    <div className="flex-1 min-h-0 flex flex-col">
      <div
        ref={aiScrollRef}
        className="flex-1 overflow-y-auto px-3.5 py-3.5 pb-5 flex flex-col gap-3"
      >
        {aiMessages.map((msg) => {
          const isUser = msg.role === 'user';
          const isWaitingFirstChunk = !isUser && aiLoading && !msg.text;
          return (
            <div
              key={msg.id}
              className={`flex flex-col max-w-[92%] ${
                isUser ? 'self-start items-start' : 'self-end items-end'
              }`}
            >
              <span className="text-[0.74rem] font-bold text-[var(--muted)] mb-1 px-1 inline-flex items-center gap-1">
                {isUser ? (
                  'أنت'
                ) : (
                  <>
                    <Sparkles className="w-3.5 h-3.5 text-[var(--teal)]" />
                    <span>المساعد الذكي</span>
                  </>
                )}
              </span>

              {isWaitingFirstChunk ? (
                <div className="px-4 py-3 rounded-2xl rounded-tl-sm bg-[var(--surface-soft)] border border-[var(--border-strong)] inline-flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-[var(--teal)] animate-bounce [animation-delay:-0.2s]" />
                  <span className="w-2 h-2 rounded-full bg-[var(--teal)] animate-bounce [animation-delay:-0.1s]" />
                  <span className="w-2 h-2 rounded-full bg-[var(--teal)] animate-bounce" />
                </div>
              ) : (
                <div
                  className={`px-4 py-3 rounded-2xl text-[0.93rem] leading-[1.78] break-words ${
                    isUser
                      ? 'bg-[var(--teal)] text-white rounded-tr-sm shadow-sm whitespace-pre-wrap font-medium'
                      : msg.isError
                        ? 'bg-[var(--danger-bg)] text-[var(--danger)] border border-[var(--danger-border)] rounded-tl-sm whitespace-pre-wrap font-medium'
                        : 'bg-[var(--surface-soft)] text-[var(--ink)] border border-[var(--border-strong)] rounded-tl-sm'
                  }`}
                >
                  {isUser || msg.isError ? msg.text : <AiFormattedContent text={msg.text} />}
                </div>
              )}
            </div>
          );
        })}

        {/* Quick FAQ Starter Chips */}
        {aiMessages.length <= 1 && !aiLoading && (
          <div className="flex flex-col gap-1.5 pt-0.5">
            <span className="text-[0.76rem] font-extrabold text-[var(--muted)] px-1">
              اختصارات سريعة:
            </span>
            <div className="flex flex-wrap gap-1.5">
              {QUICK_AI_QUESTIONS.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => void handleSendAiQuestion(q)}
                  className="text-right px-3 py-1.5 rounded-xl text-[0.82rem] font-bold bg-[var(--bg)] border border-[var(--border-strong)] text-[var(--ink)] hover:border-[var(--teal)] hover:text-[var(--teal)] transition"
                >
                  {q}
                </button>
              ))}
            </div>
          </div>
        )}

        <div ref={aiEndRef} className="h-1 shrink-0" />
      </div>

      {/* Compact utility strip with New Chat & Direct Admin Contact */}
      <div className="px-3 py-1.5 border-t border-[var(--border)] bg-[var(--surface-soft)]/60 flex items-center justify-between gap-2 text-[0.78rem] shrink-0">
        <button
          type="button"
          onClick={handleResetAiChat}
          className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-lg font-bold transition ${
            resetDone
              ? 'text-[var(--ok)] bg-[var(--ok-bg)]'
              : 'text-[var(--muted)] hover:text-[var(--ink)] hover:bg-[var(--surface)]'
          }`}
        >
          {resetDone ? (
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
          ) : (
            <RotateCcw className="w-3.5 h-3.5 shrink-0" />
          )}
          <span>{resetDone ? 'تم البدء من جديد' : 'محادثة جديدة'}</span>
        </button>

        <button
          type="button"
          onClick={onOpenSupport}
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[var(--ok-bg)] border border-[var(--ok-border)] text-[var(--ok)] font-extrabold hover:border-[var(--teal)] transition whitespace-nowrap"
        >
          <Headset className="w-3.5 h-3.5 shrink-0" />
          <span>{supportLabel}</span>
        </button>
      </div>

      {/* AI Composer */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void handleSendAiQuestion();
        }}
        className="p-2.5 border-t border-[var(--border)] bg-[var(--bg)] flex items-end gap-2 shrink-0"
      >
        <textarea
          ref={aiInputRef}
          rows={1}
          value={aiDraft}
          onChange={(e) => setAiDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              void handleSendAiQuestion();
            }
          }}
          placeholder="اكتب سؤالك هنا..."
          maxLength={1000}
          className="flex-1 resize-none rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] px-3.5 py-2.5 text-[0.92rem] text-[var(--ink)] placeholder:text-[var(--muted)] focus:border-[var(--teal)] outline-none max-h-28"
        />
        <button
          type="submit"
          disabled={aiLoading || !aiDraft.trim()}
          aria-label="إرسال السؤال"
          className="h-[42px] w-[42px] rounded-xl bg-[var(--teal)] hover:bg-[var(--teal-hover)] disabled:opacity-50 text-white inline-flex items-center justify-center transition shrink-0"
        >
          <Send className="w-4 h-4" />
        </button>
      </form>
    </div>
  );

  // Docked bottom-right corner drawer — ALWAYS stays cleanly below the 68px sticky top header
  const adminPanelClass = adminExpanded
    ? 'fixed bottom-3 sm:bottom-4 right-3 left-3 sm:left-auto sm:right-5 sm:w-[min(860px,92vw)] h-[min(640px,calc(100dvh-96px))]'
    : 'fixed bottom-3 sm:bottom-4 right-3 left-3 sm:left-auto sm:right-5 sm:w-[440px] h-[min(620px,calc(100dvh-96px))]';

  return (
    <>
      {/* Floating Chat Trigger Button — hidden while chat drawer is open to maximize chat height */}
      {!open && (
        <button
          type="button"
          onClick={() => onOpenChange(true)}
          aria-label={
            isAdmin
              ? 'فتح المساعد الذكي ودردشة المشرفين'
              : 'فتح المساعد الذكي ومحادثة المشرفين'
          }
          className="group fixed bottom-3.5 right-3.5 sm:bottom-4 sm:right-4 z-40 h-11 w-11 sm:w-auto sm:pr-1.5 sm:pl-3.5 rounded-full bg-gradient-to-br from-[#2080e8] via-[#1565c0] to-[#0d4a96] border border-white/25 text-white shadow-[0_10px_24px_rgba(13,74,150,0.40),0_3px_8px_rgba(0,0,0,0.16)] inline-flex items-center justify-center gap-2 font-extrabold text-[0.82rem] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_14px_28px_rgba(21,101,192,0.52),0_4px_12px_rgba(0,0,0,0.18)] active:scale-95"
        >
          <span className="relative w-8 h-8 rounded-full bg-white/15 border border-white/20 inline-flex items-center justify-center shrink-0 transition-transform duration-200 group-hover:scale-105">
            <Sparkles className="w-4 h-4" />
            <span
              aria-hidden="true"
              className="absolute bottom-0 left-0 w-2 h-2 rounded-full bg-[#34d399] ring-[1.5px] ring-[#1565c0]"
            />
          </span>
          <span className="hidden sm:inline leading-none tracking-tight">المساعد الذكي</span>
          {unreadBadgeCount > 0 && (
            <span className="absolute -top-1 -left-1 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-600 ring-2 ring-[var(--bg)] text-white text-[0.65rem] font-extrabold inline-flex items-center justify-center tabular-nums shadow-md">
              {unreadBadgeCount}
            </span>
          )}
        </button>
      )}

      {/* Admin / Moderator Corner Drawer (Compact bottom-right by default) */}
      {open && isAdmin && (
        <div
          role="dialog"
          aria-modal="false"
          aria-labelledby="admin-chat-inbox-title"
          className={`${adminPanelClass} z-50 rounded-[22px] border border-[var(--border-strong)] bg-[var(--surface)] text-[var(--ink)] shadow-[0_24px_60px_-14px_rgba(4,12,26,0.58)] overflow-hidden flex flex-col animate-chat-enter transition-[width,height] duration-200`}
        >
          {/* Header */}
          <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 bg-[#0a2a4a] dark:bg-[#0f294a] text-white shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="w-9 h-9 rounded-xl bg-white/15 inline-flex items-center justify-center shrink-0">
                {adminViewMode === 'ai' ? (
                  <Sparkles className="w-5 h-5 text-[#7ee8dc]" />
                ) : (
                  <MessageCircle className="w-5 h-5 text-[#7ee8dc]" />
                )}
              </span>
              <div className="min-w-0">
                <h2
                  id="admin-chat-inbox-title"
                  className="text-[0.95rem] font-extrabold leading-tight truncate"
                >
                  {adminViewMode === 'ai'
                    ? 'المساعد الذكي'
                    : adminViewMode === 'direct-support'
                      ? 'محادثة المشرفين'
                      : 'رسائل الطلاب'}
                </h2>
                <p className="text-[0.72rem] text-white/80 truncate">
                  {adminViewMode === 'ai'
                    ? 'يفهم جميع اللهجات العربية ويجيب فوراً'
                    : adminViewMode === 'direct-support'
                      ? effectiveOwnChat?.status === 'assigned' && effectiveOwnChat.assignedAdminName
                        ? `تم تحويلك إلى ${effectiveOwnChat.assignedAdminName}`
                        : 'مباشر مع فريق الإدارة (معاينة/تجربة)'
                      : waitingCount > 0
                        ? `${waitingCount} محادثة بانتظار الرد`
                        : `${chats.length} محادثة`}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {onToggleSound && (
                <button
                  type="button"
                  title={soundEnabled ? 'كتم صوت تنبيه الرسائل' : 'تفعيل صوت تنبيه الرسائل'}
                  aria-label={soundEnabled ? 'كتم صوت التنبيهات' : 'تفعيل صوت التنبيهات'}
                  onClick={onToggleSound}
                  className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 inline-flex items-center justify-center transition"
                >
                  {soundEnabled ? (
                    <Volume2 className="w-4 h-4 text-[#7ee8dc]" />
                  ) : (
                    <VolumeX className="w-4 h-4 text-white/60" />
                  )}
                </button>
              )}
              <button
                type="button"
                title={adminExpanded ? 'تصغير النافذة' : 'توسيع النافذة'}
                aria-label={adminExpanded ? 'تصغير نافذة الدردشة' : 'توسيع نافذة الدردشة'}
                onClick={() => setAdminExpanded((prev) => !prev)}
                className="hidden sm:inline-flex w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 items-center justify-center transition"
              >
                {adminExpanded ? (
                  <Minimize2 className="w-4 h-4" />
                ) : (
                  <Maximize2 className="w-4 h-4" />
                )}
              </button>
              <button
                type="button"
                aria-label="إغلاق الدردشة"
                onClick={() => onOpenChange(false)}
                className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 inline-flex items-center justify-center transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* 2-Tab Switcher for Admin — AI Assistant first on the right */}
          <div className="grid grid-cols-2 gap-1 p-1.5 bg-[var(--surface-soft)] border-b border-[var(--border)] shrink-0">
            <button
              type="button"
              onClick={() => setAdminViewMode('ai')}
              className={`py-1.5 px-2 rounded-xl text-[0.82rem] font-extrabold inline-flex items-center justify-center gap-1.5 transition ${
                adminViewMode === 'ai'
                  ? 'bg-[var(--surface)] text-[var(--teal)] shadow-sm border border-[var(--border)]'
                  : 'text-[var(--muted)] hover:text-[var(--ink)]'
              }`}
            >
              <Sparkles className="w-4 h-4" />
              <span>المساعد الذكي</span>
            </button>
            <button
              type="button"
              onClick={() => setAdminViewMode('inbox')}
              className={`relative py-1.5 px-2 rounded-xl text-[0.82rem] font-extrabold inline-flex items-center justify-center gap-1.5 transition ${
                adminViewMode === 'inbox'
                  ? 'bg-[var(--surface)] text-[var(--teal)] shadow-sm border border-[var(--border)]'
                  : 'text-[var(--muted)] hover:text-[var(--ink)]'
              }`}
            >
              <Headset className="w-4 h-4" />
              <span>رسائل الطلاب</span>
              {unreadBadgeCount > 0 && adminViewMode !== 'inbox' && (
                <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-rose-600 text-white text-[0.68rem] font-extrabold inline-flex items-center justify-center tabular-nums">
                  {unreadBadgeCount}
                </span>
              )}
            </button>
          </div>

          {adminViewMode === 'ai' ? (
            renderAiAssistant(() => setAdminViewMode('direct-support'), 'تواصل مع مشرف')
          ) : adminViewMode === 'direct-support' ? (
            <div className="flex-1 min-h-0 flex flex-col">
              <div className="px-3 py-1.5 bg-[var(--ok-bg)] border-b border-[var(--ok-border)] flex items-center justify-between gap-2 text-[0.78rem] shrink-0">
                <span className="font-bold text-[var(--ok)] truncate">
                  شات المشرفين المباشر (تظهر رسائلك داخل «رسائل الطلاب»)
                </span>
                <button
                  type="button"
                  onClick={() => setAdminViewMode('inbox')}
                  className="px-2 py-0.5 rounded-md bg-[var(--surface)] border border-[var(--ok-border)] text-[var(--ink)] font-extrabold whitespace-nowrap hover:border-[var(--teal)] transition"
                >
                  عرض الوارد
                </button>
              </div>
              {renderMessages(false)}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void handleStudentSend();
                }}
                className="p-2.5 border-t border-[var(--border)] bg-[var(--bg)] flex items-end gap-2 shrink-0"
              >
                <textarea
                  ref={supportInputRef}
                  rows={1}
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      void handleStudentSend();
                    }
                  }}
                  placeholder="اكتب رسالتك للمشرفين..."
                  maxLength={1000}
                  className="flex-1 resize-none rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] px-3.5 py-2.5 text-[0.92rem] text-[var(--ink)] placeholder:text-[var(--muted)] focus:border-[var(--teal)] outline-none max-h-28"
                />
                <button
                  type="submit"
                  disabled={busy || !draft.trim()}
                  aria-label="إرسال الرسالة"
                  className="h-[42px] w-[42px] rounded-xl bg-[var(--teal)] hover:bg-[var(--teal-hover)] disabled:opacity-50 text-white inline-flex items-center justify-center transition shrink-0"
                >
                  <Send className="w-4 h-4" />
                </button>
              </form>
            </div>
          ) : (
            <div className="flex-1 min-h-0 flex">
              {/* Threads Sidebar */}
              <aside
                className={`${
                  selectedChatId
                    ? adminExpanded
                      ? 'hidden sm:flex sm:w-[290px] border-l border-[var(--border)]'
                      : 'hidden'
                    : 'flex w-full'
                } shrink-0 flex-col bg-[var(--bg)]`}
              >
                <div className="p-2 border-b border-[var(--border)] flex flex-wrap gap-1">
                  {(
                    [
                      ['all', 'الكل'],
                      ['waiting', 'بالانتظار'],
                      ['assigned', 'مستلمة'],
                      ['closed', 'مغلقة'],
                    ] as Array<[InboxFilter, string]>
                  ).map(([key, label]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setFilter(key)}
                      className={`px-2.5 py-1.5 rounded-lg text-[0.76rem] font-bold transition ${
                        filter === key
                          ? 'bg-[var(--teal)] text-white'
                          : 'bg-[var(--surface)] text-[var(--muted)] hover:text-[var(--ink)] border border-[var(--border)]'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                <div className="flex-1 overflow-y-auto divide-y divide-[var(--border)]">
                  {filteredChats.length === 0 ? (
                    <div className="p-6 text-center flex flex-col items-center gap-3 text-[var(--muted)]">
                      <span className="w-12 h-12 rounded-2xl bg-[var(--surface)] border border-[var(--border)] inline-flex items-center justify-center text-[var(--teal)]">
                        <Headset className="w-6 h-6" />
                      </span>
                      <p className="text-[0.94rem] font-extrabold text-[var(--ink)]">
                        لا توجد محادثات من الطلاب حالياً
                      </p>
                      <p className="text-[0.82rem] leading-[1.7] max-w-[260px]">
                        عندما يضغط أي طالب على «تواصل مع مشرف» ويرسل رسالة، ستظهر هنا فوراً للرد عليه.
                      </p>
                      <button
                        type="button"
                        onClick={() => setAdminViewMode('direct-support')}
                        className="mt-1 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[var(--ok-bg)] border border-[var(--ok-border)] text-[var(--ok)] text-[0.82rem] font-extrabold hover:border-[var(--teal)] transition"
                      >
                        <Headset className="w-4 h-4" />
                        <span>فتح شات المشرفين للتجربة</span>
                      </button>
                    </div>
                  ) : (
                    filteredChats.map((chat) => {
                      const active = chat.id === selectedChatId;
                      const meta = STATUS_META[chat.status];
                      const initial = (chat.studentName || 'ط').slice(0, 1).toUpperCase();
                      return (
                        <div
                          key={chat.id}
                          className={`w-full p-3.5 flex items-start gap-3 transition ${
                            active
                              ? 'bg-[var(--surface)] border-r-4 border-[var(--teal)]'
                              : 'hover:bg-[var(--surface)]/70'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => setSelectedChatId(chat.id)}
                            className="flex-1 min-w-0 text-right flex items-start gap-3"
                          >
                            <span className="w-10 h-10 rounded-full bg-[var(--teal)] text-white font-extrabold text-[0.86rem] inline-flex items-center justify-center shrink-0 overflow-hidden">
                              {chat.studentPhoto ? (
                                <img
                                  src={chat.studentPhoto}
                                  alt={chat.studentName}
                                  className="w-full h-full object-cover"
                                  referrerPolicy="no-referrer"
                                />
                              ) : (
                                initial
                              )}
                            </span>
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center justify-between gap-2">
                                <strong className="text-[0.92rem] font-extrabold truncate">
                                  {chat.studentName}
                                </strong>
                                {(chat.unreadByAdmin || chat.status === 'waiting') && (
                                  <span
                                    className="w-2.5 h-2.5 rounded-full bg-rose-600 shrink-0"
                                    aria-label="رسالة جديدة"
                                  />
                                )}
                              </div>
                              <p className="text-[0.8rem] text-[var(--muted)] truncate mt-0.5">
                                {chat.lastMessageText}
                              </p>
                              <div className="flex items-center justify-between gap-2 mt-1.5">
                                <span
                                  className={`text-[0.7rem] font-bold px-2 py-0.5 rounded-md border ${meta.badgeClass}`}
                                >
                                  {chat.status === 'assigned' && chat.assignedAdminName
                                    ? `لدى: ${chat.assignedAdminName}`
                                    : meta.label}
                                </span>
                                <span className="text-[0.68rem] text-[var(--muted)] shrink-0">
                                  {chat.lastMessageAtLabel}
                                </span>
                              </div>
                            </div>
                          </button>

                          {isOwner && (
                            <div className="shrink-0 flex items-center pt-0.5">
                              {confirmDeleteChatId === chat.id ? (
                                <div className="flex flex-col gap-1">
                                  <button
                                    type="button"
                                    disabled={busy}
                                    onClick={() => void handleOwnerDeleteChat(chat)}
                                    className="px-2 py-1 rounded-md bg-rose-600 hover:bg-rose-700 text-white text-[0.7rem] font-extrabold disabled:opacity-60"
                                  >
                                    حذف
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteChatId(null)}
                                    className="px-2 py-1 rounded-md bg-[var(--surface-soft)] border border-[var(--border)] text-[var(--muted)] text-[0.7rem] font-bold"
                                  >
                                    إلغاء
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  aria-label="حذف المحادثة"
                                  title="حذف المحادثة"
                                  onClick={() => setConfirmDeleteChatId(chat.id)}
                                  className="w-8 h-8 rounded-lg inline-flex items-center justify-center text-[var(--muted)] hover:text-rose-600 hover:bg-rose-500/10 transition"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              </aside>

              {/* Conversation Pane */}
              <div
                className={`${
                  selectedChatId ? 'flex' : adminExpanded ? 'hidden sm:flex' : 'hidden'
                } flex-1 min-w-0 flex-col bg-[var(--surface)]`}
              >
                {!activeAdminChat ? (
                  <div className="flex-1 flex flex-col items-center justify-center p-6 text-center text-[var(--muted)] gap-2">
                    <ShieldCheck className="w-10 h-10 opacity-40" />
                    <p className="text-[0.95rem] font-extrabold text-[var(--ink)]">
                      اختر محادثة من القائمة
                    </p>
                    <p className="text-[0.84rem] max-w-xs leading-relaxed">
                      عند قبول المحادثة أو الرد عليها سيظهر للطالب إشعار تلقائي باسمك: «تم تحويلك إلى
                      الأدمن {actorName}».
                    </p>
                  </div>
                ) : (
                  <>
                    <div className="px-3.5 py-2.5 border-b border-[var(--border)] flex flex-wrap items-center justify-between gap-2 bg-[var(--surface-soft)]/50 shrink-0">
                      <div className="flex items-center gap-2 min-w-0">
                        <button
                          type="button"
                          aria-label="العودة للقائمة"
                          onClick={() => setSelectedChatId(null)}
                          className={`${
                            adminExpanded ? 'sm:hidden' : ''
                          } w-8 h-8 rounded-lg inline-flex items-center justify-center bg-[var(--surface)] border border-[var(--border)] text-[var(--ink)] shrink-0`}
                        >
                          <ArrowRight className="w-4 h-4" />
                        </button>
                        <div className="min-w-0">
                          <h3 className="text-[0.92rem] font-extrabold truncate">
                            {activeAdminChat.studentName}
                          </h3>
                          <p className="text-[0.72rem] text-[var(--muted)] truncate" dir="ltr">
                            {activeAdminChat.studentEmail}
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        {activeAdminChat.status === 'waiting' ||
                        activeAdminChat.status === 'closed' ||
                        !activeAdminChat.assignedAdminUid ? (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleAdminClaimOrTransfer(activeAdminChat)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#16a34a] hover:bg-[#15803d] text-white text-[0.78rem] font-extrabold disabled:opacity-60 transition"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>قبول والرد</span>
                          </button>
                        ) : activeAdminChat.assignedAdminUid !== user?.uid ? (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleAdminClaimOrTransfer(activeAdminChat)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[var(--teal)] hover:bg-[var(--teal-hover)] text-white text-[0.78rem] font-extrabold disabled:opacity-60 transition"
                          >
                            <UserCheck className="w-3.5 h-3.5" />
                            <span>استلام</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleAdminCloseChat(activeAdminChat)}
                            className="px-2.5 py-1.5 rounded-lg border border-[var(--border-strong)] text-[var(--muted)] hover:text-[var(--danger)] hover:border-[var(--danger)] text-[0.76rem] font-bold transition"
                          >
                            إغلاق
                          </button>
                        )}

                        {isOwner && (
                          confirmDeleteChatId === activeAdminChat.id ? (
                            <span className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => void handleOwnerDeleteChat(activeAdminChat)}
                                className="px-2.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[0.75rem] font-extrabold disabled:opacity-60"
                              >
                                تأكيد الحذف
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteChatId(null)}
                                className="px-2 py-1.5 rounded-lg border border-[var(--border)] text-[var(--muted)] text-[0.75rem] font-bold"
                              >
                                إلغاء
                              </button>
                            </span>
                          ) : (
                            <button
                              type="button"
                              aria-label="حذف المحادثة"
                              title="حذف المحادثة"
                              onClick={() => setConfirmDeleteChatId(activeAdminChat.id)}
                              className="w-8 h-8 rounded-lg inline-flex items-center justify-center border border-[var(--border-strong)] text-[var(--muted)] hover:text-rose-600 hover:border-rose-500/60 hover:bg-rose-500/10 transition"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )
                        )}
                      </div>
                    </div>

                    {renderMessages(true)}

                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        void handleAdminSend();
                      }}
                      className="p-3 border-t border-[var(--border)] bg-[var(--bg)] flex items-end gap-2 shrink-0"
                    >
                      <textarea
                        rows={1}
                        value={draft}
                        onChange={(e) => setDraft(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' && !e.shiftKey) {
                            e.preventDefault();
                            void handleAdminSend();
                          }
                        }}
                        placeholder="اكتب ردك للطالب..."
                        maxLength={1000}
                        className="flex-1 resize-none rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] px-3.5 py-2.5 text-[0.92rem] text-[var(--ink)] placeholder:text-[var(--muted)] focus:border-[var(--teal)] outline-none max-h-28"
                      />
                      <button
                        type="submit"
                        disabled={busy || !draft.trim()}
                        aria-label="إرسال الرد"
                        className="h-[44px] w-[44px] rounded-xl bg-[var(--teal)] hover:bg-[var(--teal-hover)] disabled:opacity-50 text-white inline-flex items-center justify-center transition shrink-0"
                      >
                        <Send className="w-4 h-4" />
                      </button>
                    </form>
                  </>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Student / Visitor Corner Drawer — ALWAYS stays cleanly below the 68px sticky top header */}
      {open && !isAdmin && (
        <div
          role="dialog"
          aria-modal="false"
          aria-labelledby="student-chat-title"
          className="fixed bottom-3 sm:bottom-4 right-3 left-3 sm:left-auto sm:right-5 sm:w-[440px] h-[min(620px,calc(100dvh-96px))] z-50 rounded-[22px] border border-[var(--border-strong)] bg-[var(--surface)] text-[var(--ink)] shadow-[0_24px_60px_-14px_rgba(4,12,26,0.58)] flex flex-col overflow-hidden animate-chat-enter"
        >
          {/* Header with clear one-click icon to switch between AI and Human Admin */}
          <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 bg-[#0a2a4a] dark:bg-[#0f294a] text-white shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="w-9 h-9 rounded-xl bg-white/15 inline-flex items-center justify-center shrink-0">
                {studentTab === 'ai' ? (
                  <Sparkles className="w-5 h-5 text-[#7ee8dc]" />
                ) : (
                  <Headset className="w-5 h-5 text-[#7ee8dc]" />
                )}
              </span>
              <div className="min-w-0">
                <h2
                  id="student-chat-title"
                  className="text-[0.96rem] font-extrabold leading-tight truncate"
                >
                  {studentTab === 'ai' ? 'المساعد الذكي' : 'محادثة المشرفين'}
                </h2>
                <p className="text-[0.74rem] text-white/80 truncate flex items-center gap-1">
                  {studentTab === 'ai' ? (
                    <span>إجابات فورية واضحة</span>
                  ) : studentChat?.status === 'assigned' && studentChat.assignedAdminName ? (
                    <>
                      <UserCheck className="w-3.5 h-3.5 text-[#7ee8dc] shrink-0" />
                      <span>تم تحويلك إلى {studentChat.assignedAdminName}</span>
                    </>
                  ) : studentChat?.status === 'waiting' ? (
                    <>
                      <Clock className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                      <span>بانتظار رد أحد المشرفين...</span>
                    </>
                  ) : studentChat?.status === 'closed' ? (
                    <span>مغلقة — أرسل رسالة لفتحها مجدداً</span>
                  ) : (
                    <span>مباشر مع فريق الإدارة</span>
                  )}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setStudentTab((t) => (t === 'ai' ? 'support' : 'ai'))}
                title={studentTab === 'ai' ? 'التحدث مع مشرف بشري' : 'العودة للمساعد الذكي'}
                className="relative inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-white text-[0.76rem] font-extrabold transition"
              >
                {studentTab === 'ai' ? (
                  <>
                    <Headset className="w-3.5 h-3.5 text-[#7ee8dc]" />
                    <span>تواصل مع مشرف</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-3.5 h-3.5 text-[#7ee8dc]" />
                    <span>المساعد الذكي</span>
                  </>
                )}
                {unreadBadgeCount > 0 && studentTab === 'ai' && (
                  <span className="min-w-[16px] h-[16px] px-1 rounded-full bg-rose-600 text-white text-[0.65rem] font-extrabold inline-flex items-center justify-center tabular-nums">
                    {unreadBadgeCount}
                  </span>
                )}
              </button>

              <button
                type="button"
                aria-label="إغلاق الدردشة"
                onClick={() => onOpenChange(false)}
                className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 inline-flex items-center justify-center transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {studentTab === 'ai' ? (
            renderAiAssistant(() => setStudentTab('support'), 'تواصل مع مشرف')
          ) : !user ? (
            <div className="flex-1 flex flex-col items-center justify-center p-6 text-center gap-3">
              <span className="w-12 h-12 rounded-2xl bg-[var(--ok-bg)] border border-[var(--ok-border)] text-[var(--ok)] inline-flex items-center justify-center">
                <Lock className="w-6 h-6" />
              </span>
              <h3 className="text-[1rem] font-extrabold">سجّل دخولك لمراسلة المشرفين</h3>
              <p className="text-[0.88rem] text-[var(--muted)] leading-[1.75]">
                للتحدث مباشرة مع أحد المشرفين وحفظ محادثتك، سجّل دخولك بحساب Google. ويمكنك دائماً
                استخدام «المساعد الذكي» بدون تسجيل.
              </p>
              <button
                type="button"
                onClick={onRequireAuth}
                className="mt-1 px-5 py-2.5 rounded-xl bg-[var(--teal)] hover:bg-[var(--teal-hover)] text-white text-[0.9rem] font-extrabold transition"
              >
                تسجيل الدخول
              </button>
            </div>
          ) : isBanned ? (
            <div className="flex-1 flex flex-col items-center justify-center p-6 text-center gap-2 text-rose-600 dark:text-rose-400">
              <Ban className="w-9 h-9" />
              <p className="text-[0.92rem] font-extrabold">الدردشة غير متاحة لهذا الحساب المحظور.</p>
            </div>
          ) : (
            <>
              {renderMessages(false)}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void handleStudentSend();
                }}
                className="p-3 border-t border-[var(--border)] bg-[var(--bg)] flex items-end gap-2 shrink-0"
              >
                <textarea
                  ref={supportInputRef}
                  rows={1}
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      void handleStudentSend();
                    }
                  }}
                  placeholder="اكتب رسالتك للمشرفين..."
                  maxLength={1000}
                  className="flex-1 resize-none rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] px-3.5 py-2.5 text-[0.92rem] text-[var(--ink)] placeholder:text-[var(--muted)] focus:border-[var(--teal)] outline-none max-h-28"
                />
                <button
                  type="submit"
                  disabled={busy || !draft.trim()}
                  aria-label="إرسال الرسالة"
                  className="h-[44px] w-[44px] rounded-xl bg-[var(--teal)] hover:bg-[var(--teal-hover)] disabled:opacity-50 text-white inline-flex items-center justify-center transition shrink-0"
                >
                  <Send className="w-4 h-4" />
                </button>
              </form>
            </>
          )}
        </div>
      )}
    </>
  );
}
