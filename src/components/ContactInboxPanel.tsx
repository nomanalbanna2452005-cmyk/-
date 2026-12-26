import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Copy,
  Mail,
  MailOpen,
  Search,
  Trash2,
} from 'lucide-react';
import type { ContactMessage } from '../types';

interface ContactInboxPanelProps {
  messages: ContactMessage[];
  onToggleRead: (msg: ContactMessage) => Promise<void>;
  onDelete: (msgId: string) => Promise<void>;
  onNotify: (msg: string) => void;
}

export function ContactInboxPanel({
  messages,
  onToggleRead,
  onDelete,
  onNotify,
}: ContactInboxPanelProps) {
  const [filter, setFilter] = useState<'all' | 'unread'>('all');
  const [search, setSearch] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const unreadCount = useMemo(
    () => messages.filter((m) => !m.isRead).length,
    [messages],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return messages.filter((m) => {
      if (filter === 'unread' && m.isRead) return false;
      if (!q) return true;
      return (
        m.name.toLowerCase().includes(q) ||
        m.email.toLowerCase().includes(q) ||
        m.message.toLowerCase().includes(q)
      );
    });
  }, [messages, filter, search]);

  const handleCopyEmail = async (email: string) => {
    try {
      await navigator.clipboard.writeText(email);
      onNotify('تم نسخ البريد الإلكتروني.');
    } catch {
      onNotify('تعذّر نسخ البريد تلقائياً.');
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setFilter('all')}
            className={`px-3.5 py-1.5 rounded-xl text-[0.82rem] font-extrabold border transition ${
              filter === 'all'
                ? 'bg-[var(--teal)] border-[var(--teal)] text-white'
                : 'bg-[var(--surface-soft)] border-[var(--border)] text-[var(--muted)] hover:text-[var(--ink)]'
            }`}
          >
            الكل ({messages.length})
          </button>
          <button
            type="button"
            onClick={() => setFilter('unread')}
            className={`px-3.5 py-1.5 rounded-xl text-[0.82rem] font-extrabold border transition ${
              filter === 'unread'
                ? 'bg-amber-600 border-amber-600 text-white'
                : 'bg-[var(--surface-soft)] border-[var(--border)] text-[var(--muted)] hover:text-[var(--ink)]'
            }`}
          >
            غير مقروءة ({unreadCount})
          </button>
        </div>

        <div className="relative flex-1 min-w-[210px] max-w-[340px]">
          <Search className="w-4 h-4 text-[var(--muted)] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="بحث بالاسم أو البريد أو نص الرسالة..."
            className="w-full h-9 pr-9 pl-3 rounded-xl border border-[var(--border-strong)] bg-[var(--surface-soft)] text-[0.84rem] text-[var(--ink)] outline-none focus:border-[var(--teal)]"
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--surface-soft)] p-10 text-center">
          <MailOpen className="w-10 h-10 text-[var(--muted)] mx-auto mb-2 opacity-60" />
          <p className="text-[0.92rem] font-extrabold text-[var(--ink)]">
            {filter === 'unread' ? 'لا توجد رسائل غير مقروءة حالياً.' : 'لا توجد رسائل في نموذج التواصل بعد.'}
          </p>
          <p className="text-[0.8rem] text-[var(--muted)] mt-1">
            أي رسالة يرسلها الطالب عبر صفحة «التواصل» ستظهر هنا مباشرة لمتابعتها.
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {filtered.map((msg) => {
            const isBusy = busyId === msg.id;
            const confirming = confirmDeleteId === msg.id;
            return (
              <article
                key={msg.id}
                className={`rounded-2xl border p-4 transition ${
                  msg.isRead
                    ? 'border-[var(--border)] bg-[var(--surface)]'
                    : 'border-amber-500/45 bg-amber-500/[0.04]'
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      {!msg.isRead && (
                        <span className="px-2 py-0.5 rounded-md bg-amber-500/15 border border-amber-500/35 text-amber-700 dark:text-amber-300 text-[0.7rem] font-extrabold">
                          جديدة
                        </span>
                      )}
                      <strong className="text-[0.95rem] font-extrabold text-[var(--ink)]">
                        {msg.name}
                      </strong>
                      {msg.createdAtLabel && (
                        <span className="text-[0.74rem] text-[var(--muted)]">
                          {msg.createdAtLabel}
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-2 mt-1">
                      <a
                        href={`mailto:${msg.email}`}
                        dir="ltr"
                        className="text-[0.78rem] font-semibold text-[var(--teal)] hover:underline"
                      >
                        {msg.email}
                      </a>
                      <button
                        type="button"
                        onClick={() => void handleCopyEmail(msg.email)}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border border-[var(--border)] text-[0.7rem] font-bold text-[var(--muted)] hover:text-[var(--ink)] hover:border-[var(--teal)] transition"
                      >
                        <Copy className="w-3 h-3" />
                        <span>نسخ</span>
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={async () => {
                        setBusyId(msg.id);
                        try {
                          await onToggleRead(msg);
                        } finally {
                          setBusyId(null);
                        }
                      }}
                      className={`inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg border text-[0.76rem] font-extrabold transition ${
                        msg.isRead
                          ? 'bg-[var(--surface-soft)] border-[var(--border)] text-[var(--muted)] hover:text-[var(--ink)]'
                          : 'bg-[var(--ok-bg)] border-[var(--ok-border)] text-[var(--ok)] hover:opacity-90'
                      }`}
                    >
                      {msg.isRead ? (
                        <>
                          <Mail className="w-3.5 h-3.5" />
                          <span>تحديد كغير مقروءة</span>
                        </>
                      ) : (
                        <>
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>تمت القراءة</span>
                        </>
                      )}
                    </button>

                    <a
                      href={`mailto:${msg.email}?subject=${encodeURIComponent('رد من إدارة المدرسة الطبية')}`}
                      className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg bg-[var(--teal)] hover:bg-[var(--teal-hover)] text-white text-[0.76rem] font-extrabold transition"
                    >
                      <Mail className="w-3.5 h-3.5" />
                      <span>رد بالبريد</span>
                    </a>

                    {confirming ? (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={async () => {
                            setBusyId(msg.id);
                            try {
                              await onDelete(msg.id);
                              setConfirmDeleteId(null);
                            } finally {
                              setBusyId(null);
                            }
                          }}
                          className="h-8 px-2.5 rounded-lg bg-rose-600 text-white text-[0.74rem] font-extrabold"
                        >
                          تأكيد الحذف
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="h-8 px-2 rounded-lg border border-[var(--border)] text-[0.74rem] font-bold"
                        >
                          إلغاء
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(msg.id)}
                        aria-label="حذف الرسالة"
                        title="حذف الرسالة"
                        className="w-8 h-8 rounded-lg border border-[var(--border)] text-[var(--muted)] hover:text-rose-600 hover:border-rose-400 inline-flex items-center justify-center transition"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                <p className="mt-3 p-3 rounded-xl bg-[var(--surface-soft)] border border-[var(--border)] text-[0.88rem] text-[var(--ink)] leading-relaxed whitespace-pre-wrap break-words">
                  {msg.message}
                </p>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
