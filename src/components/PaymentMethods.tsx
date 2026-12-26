import { useState, type FormEvent, type ReactNode } from 'react';
import { Check, Copy, Pencil, X } from 'lucide-react';
import { buildWhatsAppUrl } from '../data/siteData';
import type { PaymentMethodId, PaymentSettings } from '../types';
import {
  BankOfPalestineIcon,
  JawwalPayIcon,
  PalPayIcon,
  WhatsAppIcon,
} from './Icons';
import { Reveal } from './Reveal';

interface PaymentMethodsProps {
  settings: PaymentSettings;
  isAdmin: boolean;
  onSaveSettings: (next: PaymentSettings) => Promise<void>;
  onNotify: (msg: string) => void;
}

export function PaymentMethods({
  settings,
  isAdmin,
  onSaveSettings,
  onNotify,
}: PaymentMethodsProps) {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [editOpen, setEditOpen] = useState(false);
  const [jawwalPayNumber, setJawwalPayNumber] = useState(settings.jawwalPayNumber);
  const [palPayNumber, setPalPayNumber] = useState(settings.palPayNumber);
  const [bopAccountName, setBopAccountName] = useState(settings.bopAccountName);
  const [bopAccountNumber, setBopAccountNumber] = useState(settings.bopAccountNumber);
  const [bopIban, setBopIban] = useState(settings.bopIban);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const handleCopy = async (key: string, value: string, label: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      onNotify(`تم نسخ ${label}.`);
      setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 2000);
    } catch {
      onNotify(`تعذّر نسخ ${label}، يمكنك نسخه يدوياً.`);
    }
  };

  const openEdit = () => {
    setJawwalPayNumber(settings.jawwalPayNumber);
    setPalPayNumber(settings.palPayNumber);
    setBopAccountName(settings.bopAccountName);
    setBopAccountNumber(settings.bopAccountNumber);
    setBopIban(settings.bopIban);
    setError('');
    setEditOpen(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      await onSaveSettings({
        jawwalPayNumber: jawwalPayNumber.trim(),
        palPayNumber: palPayNumber.trim(),
        bopAccountName: bopAccountName.trim(),
        bopAccountNumber: bopAccountNumber.trim(),
        bopIban: bopIban.trim(),
      });
      setEditOpen(false);
    } catch {
      setError('تعذّر حفظ بيانات الدفع، تأكد من صلاحية الإدارة وحاول مرة أخرى.');
    } finally {
      setSaving(false);
    }
  };

  const methods: {
    id: PaymentMethodId;
    title: string;
    subtitle: string;
    accentBorder: string;
    icon: ReactNode;
    rows: { key: string; label: string; value: string; ltr?: boolean }[];
    waMessage: string;
  }[] = [
    {
      id: 'jawwalpay',
      title: 'جوال بي',
      subtitle: 'Jawwal Pay — محفظة إلكترونية',
      accentBorder: 'hover:border-[#66b512]',
      icon: <JawwalPayIcon className="w-12 h-12 shrink-0" />,
      rows: settings.jawwalPayNumber
        ? [{ key: 'jp-num', label: 'رقم محفظة جوال بي', value: settings.jawwalPayNumber, ltr: true }]
        : [],
      waMessage: 'مرحباً، أرغب بالدفع عبر محفظة جوال بي (Jawwal Pay) وتأكيد تسجيل الدورة.',
    },
    {
      id: 'palpay',
      title: 'محفظة بال باي',
      subtitle: 'PalPay — تحويل فوري عبر المحفظة',
      accentBorder: 'hover:border-[#a020f0]',
      icon: <PalPayIcon className="w-12 h-12 shrink-0" />,
      rows: settings.palPayNumber
        ? [{ key: 'pp-num', label: 'رقم محفظة بال باي', value: settings.palPayNumber, ltr: true }]
        : [],
      waMessage: 'مرحباً، أرغب بالدفع عبر محفظة بال باي (PalPay) وتأكيد تسجيل الدورة.',
    },
    {
      id: 'bop',
      title: 'بنك فلسطين',
      subtitle: 'Bank of Palestine — تحويل بنكي',
      accentBorder: 'hover:border-[#a91d72]',
      icon: <BankOfPalestineIcon className="w-12 h-12 shrink-0" />,
      rows: [
        ...(settings.bopAccountName
          ? [{ key: 'bop-name', label: 'اسم صاحب الحساب', value: settings.bopAccountName }]
          : []),
        ...(settings.bopAccountNumber
          ? [
              {
                key: 'bop-acc',
                label: 'رقم الحساب',
                value: settings.bopAccountNumber,
                ltr: true,
              },
            ]
          : []),
        ...(settings.bopIban
          ? [{ key: 'bop-iban', label: 'رقم الآيبان (IBAN)', value: settings.bopIban, ltr: true }]
          : []),
      ],
      waMessage: 'مرحباً، أرغب بالدفع عبر تحويل بنك فلسطين وتأكيد تسجيل الدورة.',
    },
  ];

  return (
    <section
      id="payment"
      className="bg-white dark:bg-[var(--surface-soft)] border-y border-[var(--border)] py-12 sm:py-16 px-4 sm:px-6"
    >
      <div className="max-w-[1200px] mx-auto">
        <Reveal>
        <div className="flex flex-wrap justify-between items-end gap-4 mb-7">
          <div>
            <h2 className="text-[clamp(1.45rem,3vw,2rem)] font-extrabold leading-[1.3]">
              طرق الدفع للدورات الإلكترونية (أونلاين)
            </h2>
            <p className="text-[var(--muted)] text-[0.93rem] sm:text-[0.95rem] mt-1">
              مخصّصة لطلاب الدورات الأونلاين فقط — حوّل الرسوم ثم أرفق إشعار الدفع في طلب الانضمام ليقوم المشرفون بالتحقق والموافقة على طلبك.
            </p>
          </div>

          {isAdmin && (
            <button
              type="button"
              onClick={openEdit}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-[10px] bg-[var(--surface)] border border-[var(--border-strong)] hover:border-[var(--teal)] text-[var(--ink)] text-[0.84rem] font-bold whitespace-nowrap transition"
            >
              <Pencil className="w-4 h-4 text-[var(--teal)]" />
              <span>تحديث بيانات الدفع</span>
            </button>
          )}
        </div>
        </Reveal>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-5">
          {methods.map((method, idx) => (
            <Reveal key={method.id} delayMs={idx * 75} className="h-full">
            <article
              className={`h-full flex flex-col gap-4 p-5 sm:p-6 rounded-2xl bg-[var(--bg)] dark:bg-[var(--surface)] border border-[var(--border)] transition hover:-translate-y-0.5 ${method.accentBorder}`}
            >
              <div className="flex items-center gap-3.5">
                {method.icon}
                <div className="min-w-0">
                  <h3 className="text-[1.12rem] font-extrabold text-[var(--ink)] leading-tight">
                    {method.title}
                  </h3>
                  <p className="text-[0.8rem] font-semibold text-[var(--muted)] mt-0.5">
                    {method.subtitle}
                  </p>
                </div>
              </div>

              <div className="flex flex-col gap-2.5 flex-1">
                {method.rows.length > 0 ? (
                  method.rows.map((row) => (
                    <div
                      key={row.key}
                      className="flex items-center justify-between gap-2 p-3 rounded-xl bg-[var(--surface)] dark:bg-[#071324] border border-[var(--border)]"
                    >
                      <div className="min-w-0 flex-1">
                        <span className="block text-[0.74rem] font-bold text-[var(--muted)]">
                          {row.label}
                        </span>
                        <span
                          dir={row.ltr ? 'ltr' : undefined}
                          className={`block text-[0.9rem] font-extrabold text-[var(--ink)] break-all tabular-nums ${
                            row.ltr ? 'text-right' : ''
                          }`}
                        >
                          {row.value}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleCopy(row.key, row.value, row.label)}
                        aria-label={`نسخ ${row.label}`}
                        className="shrink-0 w-9 h-9 rounded-lg inline-flex items-center justify-center bg-[var(--surface-soft)] border border-[var(--border)] text-[var(--ok)] hover:border-[var(--teal)] transition"
                      >
                        {copiedKey === row.key ? (
                          <Check className="w-4 h-4" />
                        ) : (
                          <Copy className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  ))
                ) : (
                  <div className="p-3.5 rounded-xl bg-[var(--surface)] dark:bg-[#071324] border border-dashed border-[var(--border-strong)] text-[0.84rem] font-semibold text-[var(--muted)]">
                    تواصل معنا عبر الواتساب للحصول على رقم التحويل وإتمام الدفع بأمان.
                  </div>
                )}
              </div>

              <a
                href={buildWhatsAppUrl(method.waMessage)}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-auto w-full py-2.5 px-4 rounded-xl bg-[#16a34a] hover:bg-[#15803d] text-white text-[0.86rem] font-extrabold inline-flex items-center justify-center gap-2 transition hover:-translate-y-0.5"
              >
                <WhatsAppIcon className="w-4 h-4" />
                <span>
                  {method.rows.length > 0 ? 'تأكيد الدفع عبر الواتساب' : 'طلب بيانات التحويل'}
                </span>
              </a>
            </article>
            </Reveal>
          ))}
        </div>
      </div>

      {/* Admin edit payment details modal */}
      {editOpen && isAdmin && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#081e42]/65 backdrop-blur-sm overflow-y-auto"
          onClick={() => setEditOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="payment-edit-title"
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-[500px] my-auto rounded-[20px] border border-[var(--border)] bg-[var(--surface)] text-[var(--ink)] p-6 shadow-[var(--shadow-lg)] animate-modal-enter"
          >
            <button
              type="button"
              aria-label="إغلاق"
              onClick={() => setEditOpen(false)}
              className="absolute top-4 left-4 w-9 h-9 rounded-[10px] inline-flex items-center justify-center bg-[var(--surface-soft)] border border-[var(--border)] text-[var(--muted)] hover:text-[var(--ink)]"
            >
              <X className="w-4 h-4" />
            </button>

            <h3 id="payment-edit-title" className="text-[1.25rem] font-extrabold mb-1 pl-10">
              تحديث بيانات الدفع
            </h3>
            <p className="text-[0.84rem] text-[var(--muted)] mb-4">
              تظهر هذه البيانات للطلاب في قسم طرق الدفع لنسخها والتحويل إليها.
            </p>

            {error && (
              <div className="mb-3 p-3 rounded-xl bg-[var(--danger-bg)] border border-[var(--danger-border)] text-[var(--danger)] text-[0.84rem] font-semibold">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="flex flex-col gap-3.5">
              <div className="flex flex-col gap-1">
                <label className="inline-flex items-center gap-2 text-[0.85rem] font-bold">
                  <JawwalPayIcon className="w-6 h-6" />
                  <span>رقم محفظة جوال بي (Jawwal Pay)</span>
                </label>
                <input
                  type="text"
                  dir="ltr"
                  maxLength={40}
                  value={jawwalPayNumber}
                  onChange={(e) => setJawwalPayNumber(e.target.value)}
                  placeholder="059..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] dark:bg-[#071324] text-right"
                />
              </div>

              <div className="flex flex-col gap-1">
                <label className="inline-flex items-center gap-2 text-[0.85rem] font-bold">
                  <PalPayIcon className="w-6 h-6" />
                  <span>رقم محفظة بال باي (PalPay)</span>
                </label>
                <input
                  type="text"
                  dir="ltr"
                  maxLength={40}
                  value={palPayNumber}
                  onChange={(e) => setPalPayNumber(e.target.value)}
                  placeholder="059... / 056..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] dark:bg-[#071324] text-right"
                />
              </div>

              <div className="pt-2 border-t border-[var(--border)] flex flex-col gap-3">
                <div className="inline-flex items-center gap-2 text-[0.85rem] font-extrabold">
                  <BankOfPalestineIcon className="w-6 h-6" />
                  <span>بيانات بنك فلسطين</span>
                </div>

                <input
                  type="text"
                  maxLength={100}
                  value={bopAccountName}
                  onChange={(e) => setBopAccountName(e.target.value)}
                  placeholder="اسم صاحب الحساب"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] dark:bg-[#071324]"
                />
                <input
                  type="text"
                  dir="ltr"
                  maxLength={50}
                  value={bopAccountNumber}
                  onChange={(e) => setBopAccountNumber(e.target.value)}
                  placeholder="رقم الحساب"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] dark:bg-[#071324] text-right"
                />
                <input
                  type="text"
                  dir="ltr"
                  maxLength={50}
                  value={bopIban}
                  onChange={(e) => setBopIban(e.target.value)}
                  placeholder="رقم الآيبان (IBAN)"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] dark:bg-[#071324] text-right"
                />
              </div>

              <button
                type="submit"
                disabled={saving}
                className="w-full py-3 mt-1 rounded-xl bg-[var(--teal)] hover:bg-[var(--teal-hover)] text-white font-bold text-[0.94rem] disabled:opacity-60 transition"
              >
                {saving ? 'جاري الحفظ...' : 'حفظ بيانات الدفع'}
              </button>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}
