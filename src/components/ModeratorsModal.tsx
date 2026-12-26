import { useMemo, useState, type FormEvent } from 'react';
import {
  Ban,
  CheckCircle2,
  Crown,
  Search,
  ShieldCheck,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {
  OWNER_ADMIN_EMAILS,
  type BannedUser,
  type JoinRequest,
  type UserProfile,
} from '../types';

interface AccountSummary {
  email: string;
  name: string;
  photo: string;
  role: 'owner' | 'admin' | 'student';
  isBanned: boolean;
  banReason: string;
}

interface ModeratorsModalProps {
  open: boolean;
  isOwner: boolean;
  currentEmail: string;
  currentName: string;
  currentPhoto: string;
  moderators: string[];
  users: UserProfile[];
  requests: JoinRequest[];
  bannedUsers: BannedUser[];
  onClose: () => void;
  onAddModerator: (email: string) => Promise<void>;
  onRemoveModerator: (email: string) => Promise<void>;
  onBanUser: (target: { email: string; name: string; photo: string }, reason?: string) => Promise<void>;
  onUnbanUser: (email: string) => Promise<void>;
}

function getInitials(name: string, email: string): string {
  const source = (name || email.split('@')[0] || 'م').trim();
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

function AccountAvatar({
  photo,
  name,
  email,
  tone,
}: {
  photo: string;
  name: string;
  email: string;
  tone: 'owner' | 'admin' | 'student' | 'banned';
}) {
  const bg =
    tone === 'owner'
      ? 'bg-amber-500/20 text-amber-300 border-amber-400/50'
      : tone === 'admin'
        ? 'bg-[var(--ok-bg)] text-[var(--ok)] border-[var(--ok-border)]'
        : tone === 'banned'
          ? 'bg-[var(--danger-bg)] text-[var(--danger)] border-[var(--danger-border)]'
          : 'bg-[var(--surface-soft)] text-[var(--ink)] border-[var(--border-strong)]';

  return (
    <span
      className={`w-11 h-11 rounded-full border inline-flex items-center justify-center shrink-0 overflow-hidden font-extrabold text-[0.82rem] ${bg}`}
    >
      {photo ? (
        <img
          src={photo}
          alt={name || email}
          className="w-full h-full object-cover"
          referrerPolicy="no-referrer"
        />
      ) : (
        getInitials(name, email)
      )}
    </span>
  );
}

export function ModeratorsModal({
  open,
  isOwner,
  currentEmail,
  currentName,
  currentPhoto,
  moderators,
  users,
  requests,
  bannedUsers,
  onClose,
  onAddModerator,
  onRemoveModerator,
  onBanUser,
  onUnbanUser,
}: ModeratorsModalProps) {
  const [tab, setTab] = useState<'team' | 'accounts'>('team');
  const [emailInput, setEmailInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [confirmRemove, setConfirmRemove] = useState<string | null>(null);
  const [confirmBan, setConfirmBan] = useState<string | null>(null);
  const [banReason, setBanReason] = useState('');

  const accountsMap = useMemo(() => {
    const map = new Map<string, AccountSummary>();
    const ownerSet = new Set<string>(OWNER_ADMIN_EMAILS.map((e) => e.toLowerCase()));
    const modSet = new Set<string>(moderators.map((e) => e.toLowerCase()));
    const bannedMap = new Map<string, BannedUser>();
    bannedUsers.forEach((b) => bannedMap.set(b.email.toLowerCase(), b));

    const ensure = (rawEmail: string): AccountSummary | null => {
      const email = rawEmail.trim().toLowerCase();
      if (!email) return null;
      const existing = map.get(email);
      if (existing) return existing;
      const banned = bannedMap.get(email);
      const role: AccountSummary['role'] = ownerSet.has(email)
        ? 'owner'
        : modSet.has(email)
          ? 'admin'
          : 'student';
      const entry: AccountSummary = {
        email,
        name: banned?.name || '',
        photo: banned?.photo || '',
        role,
        isBanned: Boolean(banned),
        banReason: banned?.reason || '',
      };
      map.set(email, entry);
      return entry;
    };

    OWNER_ADMIN_EMAILS.forEach((e) => ensure(e));
    moderators.forEach((e) => ensure(e));
    bannedUsers.forEach((b) => {
      const entry = ensure(b.email);
      if (entry) {
        if (b.name && !entry.name) entry.name = b.name;
        if (b.photo && !entry.photo) entry.photo = b.photo;
      }
    });
    requests.forEach((r) => {
      const entry = ensure(r.email);
      if (entry && r.name && !entry.name) {
        entry.name = r.name;
      }
    });
    users.forEach((u) => {
      if (!u.email) return;
      const entry = ensure(u.email);
      if (entry) {
        if (u.name) entry.name = u.name;
        if (u.photo) entry.photo = u.photo;
      }
    });
    if (currentEmail) {
      const self = ensure(currentEmail);
      if (self) {
        if (currentName && !self.name) self.name = currentName;
        if (currentPhoto && !self.photo) self.photo = currentPhoto;
      }
    }

    return map;
  }, [bannedUsers, currentEmail, currentName, currentPhoto, moderators, requests, users]);

  const ownerAccounts = useMemo(
    () =>
      OWNER_ADMIN_EMAILS.map((email) => {
        const key = email.toLowerCase();
        return (
          accountsMap.get(key) || {
            email: key,
            name: '',
            photo: '',
            role: 'owner' as const,
            isBanned: false,
            banReason: '',
          }
        );
      }),
    [accountsMap],
  );

  const adminAccounts = useMemo(
    () =>
      moderators
        .map((email) => email.toLowerCase())
        .filter((email) => !(OWNER_ADMIN_EMAILS as readonly string[]).includes(email))
        .map(
          (email) =>
            accountsMap.get(email) || {
              email,
              name: '',
              photo: '',
              role: 'admin' as const,
              isBanned: false,
              banReason: '',
            },
        ),
    [accountsMap, moderators],
  );

  const teamQuickMatches = useMemo(() => {
    const q = emailInput.trim().toLowerCase();
    if (!q) return [];
    const ownerSetLocal = new Set<string>(OWNER_ADMIN_EMAILS.map((e) => e.toLowerCase()));
    return [...accountsMap.values()]
      .filter(
        (acc) =>
          !ownerSetLocal.has(acc.email) &&
          (acc.email.includes(q) || acc.name.toLowerCase().includes(q)),
      )
      .slice(0, 5);
  }, [accountsMap, emailInput]);

  const filteredAccounts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = [...accountsMap.values()].sort((a, b) => {
      const order = { owner: 0, admin: 1, student: 2 };
      if (order[a.role] !== order[b.role]) return order[a.role] - order[b.role];
      return a.email.localeCompare(b.email);
    });
    if (!q) return list;
    return list.filter(
      (acc) => acc.email.includes(q) || acc.name.toLowerCase().includes(q),
    );
  }, [accountsMap, searchQuery]);

  if (!open) return null;

  const ownerSet = new Set<string>(OWNER_ADMIN_EMAILS.map((e) => e.toLowerCase()));

  const handleAdd = async (e: FormEvent) => {
    e.preventDefault();
    const raw = emailInput.trim();
    const cleaned = raw.toLowerCase();

    // Allow adding by exact name match from registered accounts if not an email
    let targetEmail = cleaned;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleaned)) {
      if (teamQuickMatches.length === 1 && teamQuickMatches[0].role !== 'admin') {
        targetEmail = teamQuickMatches[0].email;
      } else {
        setError('اكتب بريد Gmail صحيح أو اختر الحساب من القائمة أدناه.');
        return;
      }
    }
    if (ownerSet.has(targetEmail)) {
      setError('هذا البريد يملك صلاحية Owner بالفعل.');
      return;
    }
    if (moderators.map((m) => m.toLowerCase()).includes(targetEmail)) {
      setError('هذا البريد مضاف كأدمن بالفعل.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      await onAddModerator(targetEmail);
      setEmailInput('');
    } catch {
      setError('تعذّر إضافة الأدمن، تأكد من الصلاحية وحاول مرة أخرى.');
    } finally {
      setBusy(false);
    }
  };

  const handleQuickPromote = async (email: string) => {
    setBusy(true);
    setError('');
    try {
      await onAddModerator(email.trim().toLowerCase());
    } catch {
      setError('تعذّر ترقية هذا الحساب.');
    } finally {
      setBusy(false);
    }
  };

  const handleRemove = async (email: string) => {
    if (confirmRemove !== email) {
      setConfirmRemove(email);
      return;
    }
    setBusy(true);
    setError('');
    try {
      await onRemoveModerator(email);
      setConfirmRemove(null);
    } catch {
      setError('تعذّر إزالة الأدمن، حاول مرة أخرى.');
    } finally {
      setBusy(false);
    }
  };

  const handleBanClick = async (acc: AccountSummary) => {
    if (confirmBan !== acc.email) {
      setConfirmBan(acc.email);
      setBanReason('');
      return;
    }
    setBusy(true);
    setError('');
    try {
      await onBanUser(
        { email: acc.email, name: acc.name, photo: acc.photo },
        banReason.trim(),
      );
      setConfirmBan(null);
      setBanReason('');
    } catch {
      setError('تعذّر حظر هذا الحساب، تأكد من الصلاحية وحاول مرة أخرى.');
    } finally {
      setBusy(false);
    }
  };

  const handleUnbanClick = async (email: string) => {
    setBusy(true);
    setError('');
    try {
      await onUnbanUser(email);
    } catch {
      setError('تعذّر فك الحظر، حاول مرة أخرى.');
    } finally {
      setBusy(false);
    }
  };

  const bannedCount = bannedUsers.length;
  const currentLower = currentEmail.trim().toLowerCase();

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#081e42]/65 backdrop-blur-sm overflow-y-auto"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="mods-modal-title"
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-[640px] my-auto rounded-[20px] border border-[var(--border)] bg-[var(--surface)] text-[var(--ink)] p-6 shadow-[var(--shadow-lg)] animate-modal-enter"
      >
        <button
          type="button"
          aria-label="إغلاق نافذة المشرفين"
          onClick={onClose}
          className="absolute top-4 left-4 w-9 h-9 rounded-[10px] inline-flex items-center justify-center bg-[var(--surface-soft)] border border-[var(--border)] text-[var(--muted)] hover:text-[var(--ink)]"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="pl-10 mb-4 flex items-center gap-3">
          <span className="w-10 h-10 rounded-xl bg-[var(--ok-bg)] border border-[var(--ok-border)] text-[var(--ok)] inline-flex items-center justify-center shrink-0">
            <ShieldCheck className="w-5 h-5" />
          </span>
          <div>
            <h2 id="mods-modal-title" className="text-[1.28rem] font-extrabold leading-tight">
              إدارة الفريق والحسابات
            </h2>
            {!isOwner && (
              <p className="text-[0.83rem] text-[var(--muted)] mt-0.5">
                الأدمن يمكنهم مراجعة الطلبات وحظر أو فك حظر الطلاب.
              </p>
            )}
          </div>
        </div>

        {/* Tabs */}
        <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-[var(--bg)] border border-[var(--border)] mb-4">
          <button
            type="button"
            onClick={() => {
              setTab('team');
              setError('');
            }}
            className={`inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-[0.84rem] font-extrabold transition ${
              tab === 'team'
                ? 'bg-[var(--surface)] text-[var(--ink)] shadow-sm border border-[var(--border)]'
                : 'text-[var(--muted)] hover:text-[var(--ink)]'
            }`}
          >
            <Crown className="w-4 h-4 text-amber-500" />
            <span>الفريق ({ownerAccounts.length + adminAccounts.length})</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('accounts');
              setError('');
            }}
            className={`inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-[0.84rem] font-extrabold transition ${
              tab === 'accounts'
                ? 'bg-[var(--surface)] text-[var(--ink)] shadow-sm border border-[var(--border)]'
                : 'text-[var(--muted)] hover:text-[var(--ink)]'
            }`}
          >
            <Users className="w-4 h-4 text-[var(--teal)]" />
            <span>
              كل الحسابات ({accountsMap.size})
              {bannedCount > 0 ? ` · محظور ${bannedCount}` : ''}
            </span>
          </button>
        </div>

        {error && (
          <p className="mb-3 text-[0.82rem] font-semibold text-[var(--danger)] bg-[var(--danger-bg)] border border-[var(--danger-border)] rounded-xl px-3 py-2">
            {error}
          </p>
        )}

        {tab === 'team' ? (
          <div className="flex flex-col gap-4 max-h-[58vh] overflow-y-auto pl-0.5">
            {/* Owners Section */}
            <div className="flex flex-col gap-2">
              <div className="flex items-center gap-2">
                <Crown className="w-4 h-4 text-amber-500" />
                <h3 className="text-[0.9rem] font-extrabold text-[var(--ink)]">
                  أصحاب الملكية
                </h3>
                <span className="px-2 py-0.5 rounded-md bg-amber-600 text-white text-[0.7rem] font-extrabold">
                  Owner
                </span>
              </div>

              <div className="flex flex-col gap-2">
                {ownerAccounts.map((acc) => {
                  const isMe = acc.email === currentLower;
                  return (
                    <div
                      key={acc.email}
                      className="flex items-center justify-between gap-3 p-3 rounded-xl border border-amber-500/35 bg-amber-500/5"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <AccountAvatar
                          photo={acc.photo}
                          name={acc.name}
                          email={acc.email}
                          tone="owner"
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <strong className="text-[0.9rem] font-extrabold text-[var(--ink)] truncate">
                              {acc.name || acc.email.split('@')[0]}
                            </strong>
                            {isMe && (
                              <span className="text-[0.7rem] font-bold text-[var(--muted)]">
                                (أنت)
                              </span>
                            )}
                          </div>
                          <span
                            dir="ltr"
                            className="block text-[0.79rem] text-[var(--muted)] truncate"
                          >
                            {acc.email}
                          </span>
                        </div>
                      </div>
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-600 text-white text-[0.72rem] font-extrabold shrink-0">
                        <Crown className="w-3.5 h-3.5" />
                        <span>Owner</span>
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Add / Remove Admin by Name or Gmail (Owner ONLY) */}
            {isOwner ? (
              <form
                onSubmit={handleAdd}
                className="flex flex-col gap-2 pt-3 border-t border-[var(--border)]"
              >
                <label htmlFor="add-mod-email" className="text-[0.86rem] font-extrabold">
                  إضافة أو إزالة أدمن (اكتب الاسم أو بريد Gmail)
                </label>
                <div className="flex flex-wrap gap-2">
                  <input
                    id="add-mod-email"
                    type="text"
                    required
                    value={emailInput}
                    onChange={(e) => {
                      setEmailInput(e.target.value);
                      if (error) setError('');
                    }}
                    placeholder="اكتب اسم الحساب أو example@gmail.com"
                    className="flex-1 min-w-[200px] px-3.5 py-2.5 rounded-xl border border-[var(--border-strong)] bg-[var(--bg)] text-right"
                  />
                  <button
                    type="submit"
                    disabled={busy}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[var(--teal)] hover:bg-[var(--teal-hover)] text-white text-[0.86rem] font-bold whitespace-nowrap disabled:opacity-60 transition"
                  >
                    <UserPlus className="w-4 h-4" />
                    <span>إضافة أدمن</span>
                  </button>
                </div>

                {teamQuickMatches.length > 0 && (
                  <div className="flex flex-col gap-1.5 mt-1 p-2 rounded-xl border border-[var(--border)] bg-[var(--bg)]">
                    {teamQuickMatches.map((match) => (
                      <div
                        key={match.email}
                        className="flex items-center justify-between gap-2.5 p-2 rounded-lg hover:bg-[var(--surface)] transition"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <AccountAvatar
                            photo={match.photo}
                            name={match.name}
                            email={match.email}
                            tone={match.isBanned ? 'banned' : match.role === 'admin' ? 'admin' : 'student'}
                          />
                          <div className="min-w-0">
                            <strong className="block text-[0.84rem] font-extrabold text-[var(--ink)] truncate">
                              {match.name || match.email.split('@')[0]}
                            </strong>
                            <span dir="ltr" className="block text-[0.74rem] text-[var(--muted)] truncate text-right">
                              {match.email}
                            </span>
                          </div>
                        </div>
                        {match.role === 'admin' ? (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleRemove(match.email)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[var(--danger-bg)] text-[var(--danger)] border border-[var(--danger-border)] text-[0.75rem] font-bold shrink-0"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>{confirmRemove === match.email ? 'تأكيد' : 'إزالة'}</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => {
                              void handleQuickPromote(match.email);
                              setEmailInput('');
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[var(--ok-bg)] border border-[var(--ok-border)] text-[var(--ok)] text-[0.75rem] font-extrabold shrink-0"
                          >
                            <UserPlus className="w-3.5 h-3.5" />
                            <span>إضافة</span>
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </form>
            ) : (
              <div className="p-3 rounded-xl border border-[var(--border)] bg-[var(--bg)] text-[0.8rem] text-[var(--muted)]">
                حسابك بصلاحية <strong className="text-[var(--ink)]">Admin</strong> — لا يمكنك إضافة أو إزالة المشرفين أو المساس بالمالكين (Owner)، لكن يمكنك مراجعة الطلبات وحظر حسابات الطلاب من تبويب «كل الحسابات».
              </div>
            )}

            {/* Added Admins List */}
            <div className="flex flex-col gap-2 pt-2 border-t border-[var(--border)]">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <h3 className="text-[0.9rem] font-extrabold text-[var(--ink)]">
                    الأدمن والمشرفون ({adminAccounts.length})
                  </h3>
                  <span className="px-2 py-0.5 rounded-md bg-[var(--teal)] text-white text-[0.7rem] font-extrabold">
                    Admin
                  </span>
                </div>
              </div>

              {adminAccounts.length === 0 ? (
                <p className="text-[0.84rem] text-[var(--muted)] p-4 rounded-xl border border-dashed border-[var(--border-strong)] text-center">
                  لا يوجد أدمن مضافون حالياً.
                </p>
              ) : (
                <div className="flex flex-col gap-2">
                  {adminAccounts.map((acc) => (
                    <div
                      key={acc.email}
                      className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-xl border border-[var(--border)] bg-[var(--bg)]"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <AccountAvatar
                          photo={acc.photo}
                          name={acc.name}
                          email={acc.email}
                          tone={acc.isBanned ? 'banned' : 'admin'}
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <strong className="text-[0.88rem] font-extrabold text-[var(--ink)] truncate">
                              {acc.name || acc.email.split('@')[0]}
                            </strong>
                            <span className="px-2 py-0.5 rounded-md bg-[var(--ok-bg)] border border-[var(--ok-border)] text-[var(--ok)] text-[0.68rem] font-extrabold shrink-0">
                              Admin
                            </span>
                            {acc.isBanned && (
                              <span className="px-2 py-0.5 rounded-md bg-[var(--danger-bg)] border border-[var(--danger-border)] text-[var(--danger)] text-[0.68rem] font-extrabold shrink-0">
                                محظور
                              </span>
                            )}
                          </div>
                          <span
                            dir="ltr"
                            className="block text-[0.79rem] text-[var(--muted)] truncate"
                          >
                            {acc.email}
                          </span>
                        </div>
                      </div>

                      {isOwner && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleRemove(acc.email)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[var(--danger-bg)] text-[var(--danger)] border border-[var(--danger-border)] text-[0.78rem] font-bold shrink-0 hover:opacity-90 disabled:opacity-60"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>{confirmRemove === acc.email ? 'تأكيد الإزالة' : 'إزالة'}</span>
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            {/* Search box */}
            <div className="relative">
              <Search className="w-4 h-4 text-[var(--muted)] absolute top-1/2 -translate-y-1/2 right-3.5 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="ابحث بالاسم أو بريد Gmail..."
                className="w-full pr-10 pl-3.5 py-2.5 rounded-xl border border-[var(--border-strong)] bg-[var(--bg)] text-[0.86rem]"
              />
            </div>

            <div className="flex flex-col gap-2 max-h-[50vh] overflow-y-auto pl-0.5">
              {filteredAccounts.length === 0 ? (
                <p className="text-[0.84rem] text-[var(--muted)] p-5 rounded-xl border border-dashed border-[var(--border-strong)] text-center">
                  لا توجد حسابات مطابقة للبحث.
                </p>
              ) : (
                filteredAccounts.map((acc) => {
                  const isTargetOwner = acc.role === 'owner';
                  const isTargetAdmin = acc.role === 'admin';
                  const canBanThis = !isTargetOwner && (isOwner || !isTargetAdmin);
                  const tone = acc.isBanned
                    ? 'banned'
                    : isTargetOwner
                      ? 'owner'
                      : isTargetAdmin
                        ? 'admin'
                        : 'student';

                  return (
                    <div
                      key={acc.email}
                      className={`flex flex-col gap-2.5 p-3 rounded-xl border ${
                        acc.isBanned
                          ? 'border-[var(--danger-border)] bg-[var(--danger-bg)]/50'
                          : isTargetOwner
                            ? 'border-amber-500/35 bg-amber-500/5'
                            : 'border-[var(--border)] bg-[var(--bg)]'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2.5">
                        <div className="flex items-center gap-3 min-w-0 flex-1">
                          <AccountAvatar
                            photo={acc.photo}
                            name={acc.name}
                            email={acc.email}
                            tone={tone}
                          />
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <strong className="text-[0.88rem] font-extrabold text-[var(--ink)] truncate">
                                {acc.name || acc.email.split('@')[0]}
                              </strong>
                              {isTargetOwner && (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-600 text-white text-[0.68rem] font-extrabold">
                                  <Crown className="w-3 h-3" />
                                  <span>Owner</span>
                                </span>
                              )}
                              {isTargetAdmin && (
                                <span className="px-2 py-0.5 rounded-md bg-[var(--teal)] text-white text-[0.68rem] font-extrabold">
                                  Admin
                                </span>
                              )}
                              {!isTargetOwner && !isTargetAdmin && !acc.isBanned && (
                                <span className="px-2 py-0.5 rounded-md bg-[var(--surface-soft)] border border-[var(--border)] text-[var(--muted)] text-[0.68rem] font-bold">
                                  طالب
                                </span>
                              )}
                              {acc.isBanned && (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-rose-600 text-white text-[0.68rem] font-extrabold">
                                  <Ban className="w-3 h-3" />
                                  <span>محظور</span>
                                </span>
                              )}
                            </div>
                            <span
                              dir="ltr"
                              className="block text-[0.78rem] text-[var(--muted)] truncate"
                            >
                              {acc.email}
                            </span>
                            {acc.isBanned && acc.banReason && (
                              <span className="block text-[0.74rem] text-[var(--danger)] mt-0.5">
                                السبب: {acc.banReason}
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                          {isOwner && !isTargetOwner && (
                            isTargetAdmin ? (
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => void handleRemove(acc.email)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[var(--surface)] border border-[var(--border-strong)] text-[var(--ink)] text-[0.76rem] font-bold hover:border-[var(--danger)] hover:text-[var(--danger)] disabled:opacity-60"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                <span>
                                  {confirmRemove === acc.email ? 'تأكيد' : 'إزالة الأدمن'}
                                </span>
                              </button>
                            ) : (
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => void handleQuickPromote(acc.email)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[var(--ok-bg)] border border-[var(--ok-border)] text-[var(--ok)] text-[0.76rem] font-extrabold hover:border-[var(--teal)] disabled:opacity-60"
                              >
                                <UserPlus className="w-3.5 h-3.5" />
                                <span>ترقية لأدمن</span>
                              </button>
                            )
                          )}

                          {canBanThis && (
                            acc.isBanned ? (
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => void handleUnbanClick(acc.email)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#16a34a] hover:bg-[#15803d] text-white text-[0.76rem] font-extrabold disabled:opacity-60"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                <span>فك الحظر</span>
                              </button>
                            ) : (
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => void handleBanClick(acc)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[var(--danger-bg)] text-[var(--danger)] border border-[var(--danger-border)] text-[0.76rem] font-bold hover:opacity-90 disabled:opacity-60"
                              >
                                <Ban className="w-3.5 h-3.5" />
                                <span>{confirmBan === acc.email ? 'تأكيد الحظر' : 'حظر'}</span>
                              </button>
                            )
                          )}

                          {isTargetOwner && (
                            <span className="text-[0.74rem] font-bold text-amber-500/90 px-2">
                              محمي
                            </span>
                          )}
                        </div>
                      </div>

                      {confirmBan === acc.email && !acc.isBanned && (
                        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[var(--border)]">
                          <input
                            type="text"
                            maxLength={240}
                            value={banReason}
                            onChange={(e) => setBanReason(e.target.value)}
                            placeholder="سبب الحظر (اختياري)..."
                            className="flex-1 min-w-[160px] px-3 py-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] text-[0.8rem]"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              setConfirmBan(null);
                              setBanReason('');
                            }}
                            className="px-2.5 py-1.5 rounded-lg bg-[var(--surface)] border border-[var(--border)] text-[var(--muted)] text-[0.76rem] font-bold"
                          >
                            إلغاء
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
