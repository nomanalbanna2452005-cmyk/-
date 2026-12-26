import { useState } from 'react';
import { Clock, MapPin, Phone } from 'lucide-react';
import { buildWhatsAppUrl, CONTACT } from '../data/siteData';
import { FacebookIcon, InstagramIcon, WhatsAppIcon } from './Icons';
import { Reveal } from './Reveal';

interface ContactProps {
  user?: { uid: string; email: string; displayName: string } | null;
  onSubmitInquiry?: (name: string, email: string, message: string) => Promise<void>;
  onNotify: (msg: string) => void;
}

const MAP_ZOOMS = [
  {
    id: 'exact',
    label: 'الموقع الدقيق',
    dlat: 0.0012,
    dlng: 0.0018,
    zoom: 18,
    hint: 'عرض مبنى المدرسة والمحلات المجاورة لمفترق التايلندي — عمارة الكاشف بجوار مطعم بستاشيو، الطابق الثالث',
  },
  {
    id: 'street',
    label: 'الشارع',
    dlat: 0.0026,
    dlng: 0.004,
    zoom: 17,
    hint: 'شارع عبد القادر الحسيني وتقاطعه مع الشوارع المجاورة',
  },
  {
    id: 'area',
    label: 'الحي',
    dlat: 0.0072,
    dlng: 0.011,
    zoom: 15,
    hint: 'نطاق حي الرمال بالكامل والمعالم القريبة',
  },
];

export function Contact({ onNotify }: ContactProps) {
  const [zoomIdx, setZoomIdx] = useState(0);

  const z = MAP_ZOOMS[zoomIdx];
  const minLon = (CONTACT.lng - z.dlng).toFixed(5);
  const minLat = (CONTACT.lat - z.dlat).toFixed(5);
  const maxLon = (CONTACT.lng + z.dlng).toFixed(5);
  const maxLat = (CONTACT.lat + z.dlat).toFixed(5);
  const mapSrc = `https://www.openstreetmap.org/export/embed.html?bbox=${encodeURIComponent(
    `${minLon},${minLat},${maxLon},${maxLat}`,
  )}&layer=mapnik&marker=${CONTACT.lat}%2C${CONTACT.lng}`;
  const mapLink = `https://www.openstreetmap.org/?mlat=${CONTACT.lat}&mlon=${CONTACT.lng}#map=${z.zoom}/${CONTACT.lat}/${CONTACT.lng}`;

  const handleCopyAddress = async () => {
    try {
      await navigator.clipboard.writeText(CONTACT.address);
      onNotify('تم نسخ العنوان بنجاح.');
    } catch {
      onNotify('تعذّر نسخ العنوان، يمكنك نسخه يدوياً.');
    }
  };

  return (
    <section
      id="contact"
      className="bg-white dark:bg-[var(--surface-soft)] border-t border-[var(--border)] py-12 sm:py-16 px-4 sm:px-6"
    >
      <div className="max-w-[1200px] mx-auto grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-10 items-start">
        <Reveal className="flex flex-col gap-3.5">
          <h2 className="text-[clamp(1.55rem,3vw,2rem)] font-extrabold leading-[1.3]">
            الموقع والتواصل
          </h2>
          <p className="text-[0.95rem] text-[var(--muted)]">
            تواصل معنا مباشرة عبر الدردشة داخل الموقع أو قنوات التواصل الرسمية أدناه.
          </p>

          <div className="flex flex-col gap-3.5 mt-1.5">
            <div className="flex items-center gap-3.5">
              <a
                href={mapLink}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="فتح الموقع على الخريطة"
                className="w-12 h-12 rounded-[13px] shrink-0 inline-flex items-center justify-center bg-[var(--ok-bg)] text-[var(--ok)] border border-[var(--ok-border)] hover:border-[var(--teal)] transition"
              >
                <MapPin className="w-5 h-5" />
              </a>
              <div className="flex-1 min-w-0">
                <strong className="block text-[0.94rem] font-extrabold">العنوان</strong>
                <a
                  href={mapLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="block text-[0.86rem] text-[var(--muted)] hover:text-[var(--teal)] transition"
                >
                  {CONTACT.address}
                </a>
              </div>
              <button
                type="button"
                onClick={handleCopyAddress}
                className="px-3.5 py-2 rounded-[10px] text-[0.78rem] font-bold bg-[var(--surface-soft)] border border-[var(--border)] text-[var(--ok)] whitespace-nowrap hover:border-[var(--teal)] transition"
              >
                نسخ العنوان
              </button>
            </div>

            <div className="flex items-center gap-3.5">
              <a
                href={`tel:${CONTACT.phoneDisplay}`}
                aria-label="الاتصال برقم الهاتف"
                className="w-12 h-12 rounded-[13px] shrink-0 inline-flex items-center justify-center bg-[var(--ok-bg)] text-[var(--ok)] border border-[var(--ok-border)] hover:border-[var(--teal)] transition"
              >
                <Phone className="w-5 h-5" />
              </a>
              <div className="flex-1 min-w-0">
                <strong className="block text-[0.94rem] font-extrabold">الهاتف</strong>
                <a
                  href={`tel:${CONTACT.phoneDisplay}`}
                  dir="ltr"
                  className="inline-block text-[0.86rem] text-[var(--muted)] hover:text-[var(--teal)] text-right font-bold tabular-nums transition"
                >
                  {CONTACT.phoneDisplay}
                </a>
              </div>
              <a
                href={`tel:${CONTACT.phoneDisplay}`}
                className="px-3.5 py-2 rounded-[10px] text-[0.78rem] font-bold bg-[var(--surface-soft)] border border-[var(--border)] text-[var(--ok)] whitespace-nowrap hover:border-[var(--teal)] transition"
              >
                اتصال
              </a>
            </div>

            <div className="flex items-center gap-3.5">
              <a
                href={buildWhatsAppUrl()}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="فتح محادثة واتساب"
                className="w-12 h-12 rounded-[13px] shrink-0 inline-flex items-center justify-center bg-[var(--ok-bg)] text-[var(--ok)] border border-[var(--ok-border)] hover:border-[var(--teal)] transition"
              >
                <WhatsAppIcon className="w-5 h-5" />
              </a>
              <div className="flex-1 min-w-0">
                <strong className="block text-[0.94rem] font-extrabold">واتساب</strong>
                <a
                  href={buildWhatsAppUrl()}
                  target="_blank"
                  rel="noopener noreferrer"
                  dir="ltr"
                  className="inline-block text-[0.86rem] text-[var(--muted)] hover:text-[var(--teal)] text-right font-bold tabular-nums transition"
                >
                  {CONTACT.phoneDisplay}
                </a>
              </div>
              <a
                href={buildWhatsAppUrl()}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3.5 py-2 rounded-[10px] text-[0.78rem] font-bold bg-[var(--surface-soft)] border border-[var(--border)] text-[var(--ok)] whitespace-nowrap hover:border-[var(--teal)] transition"
              >
                مراسلة
              </a>
            </div>

            <div className="flex items-center gap-3.5">
              <a
                href={CONTACT.instagramUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="فتح حساب إنستغرام"
                className="w-12 h-12 rounded-[13px] shrink-0 inline-flex items-center justify-center bg-[var(--ok-bg)] text-[var(--ok)] border border-[var(--ok-border)] hover:border-[var(--teal)] transition"
              >
                <InstagramIcon className="w-5 h-5" />
              </a>
              <div className="flex-1 min-w-0">
                <strong className="block text-[0.94rem] font-extrabold">إنستغرام</strong>
                <a
                  href={CONTACT.instagramUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  dir="ltr"
                  className="inline-block text-[0.86rem] text-[var(--muted)] hover:text-[var(--teal)] text-right font-bold transition"
                >
                  {CONTACT.instagramHandle}
                </a>
              </div>
              <a
                href={CONTACT.instagramUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3.5 py-2 rounded-[10px] text-[0.78rem] font-bold bg-[var(--surface-soft)] border border-[var(--border)] text-[var(--ok)] whitespace-nowrap hover:border-[var(--teal)] transition"
              >
                زيارة
              </a>
            </div>

            <div className="flex items-center gap-3.5">
              <a
                href={CONTACT.facebookUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="فتح صفحة فيسبوك"
                className="w-12 h-12 rounded-[13px] shrink-0 inline-flex items-center justify-center bg-[var(--ok-bg)] text-[var(--ok)] border border-[var(--ok-border)] hover:border-[var(--teal)] transition"
              >
                <FacebookIcon className="w-5 h-5" />
              </a>
              <div className="flex-1 min-w-0">
                <strong className="block text-[0.94rem] font-extrabold">فيسبوك</strong>
                <a
                  href={CONTACT.facebookUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-block text-[0.86rem] text-[var(--muted)] hover:text-[var(--teal)] font-bold transition"
                >
                  المدرسة الطبية
                </a>
              </div>
              <a
                href={CONTACT.facebookUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3.5 py-2 rounded-[10px] text-[0.78rem] font-bold bg-[var(--surface-soft)] border border-[var(--border)] text-[var(--ok)] whitespace-nowrap hover:border-[var(--teal)] transition"
              >
                زيارة
              </a>
            </div>

            <div className="flex items-center gap-3.5">
              <span className="w-12 h-12 rounded-[13px] shrink-0 inline-flex items-center justify-center bg-[var(--ok-bg)] text-[var(--ok)] border border-[var(--ok-border)]">
                <Clock className="w-5 h-5" />
              </span>
              <div>
                <strong className="block text-[0.94rem] font-extrabold">أوقات العمل</strong>
                <p className="text-[0.86rem] text-emerald-600 dark:text-emerald-400 font-extrabold">
                  مفتوح يومياً
                </p>
              </div>
            </div>
          </div>
        </Reveal>

        {/* OpenStreetMap interactive embed */}
        <Reveal delayMs={90}>
        <div className="overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--bg)] dark:bg-[var(--surface)] shadow-[0_14px_38px_-24px_rgba(7,31,59,0.28)] dark:shadow-none lg:mt-2">
          <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-b border-[var(--border)]">
            <div className="inline-flex items-center gap-1.5 text-[0.8rem] font-extrabold text-[var(--ink)]">
              <MapPin className="w-4 h-4 text-[var(--teal)] shrink-0" />
              <span>مفترق التايلندي — الرمال</span>
            </div>
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="درجة التقريب">
              {MAP_ZOOMS.map((item, idx) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setZoomIdx(idx)}
                  className={`px-2.5 py-1 rounded-lg text-[0.74rem] font-bold transition ${
                    zoomIdx === idx
                      ? 'bg-[#0a2a4a] dark:bg-[var(--mint)] text-white dark:text-[#071324]'
                      : 'text-[var(--muted)] hover:text-[var(--ink)]'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>
          <div className="h-[340px] sm:h-[380px] w-full bg-[#e6effa] dark:bg-[#122f52]">
            <iframe
              title="خريطة مفترق التايلندي — الرمال"
              loading="lazy"
              src={mapSrc}
              className="osm-map-frame w-full h-full border-0 block"
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 text-[0.78rem] font-semibold text-[var(--muted)]">
            <span>{z.hint}</span>
            <div className="flex items-center gap-3 shrink-0">
              <a
                href={mapLink}
                target="_blank"
                rel="noopener noreferrer"
                className="text-[var(--ok)] font-bold hover:underline"
              >
                فتح بحجم كامل
              </a>
              <a
                href="https://www.openstreetmap.org/copyright"
                target="_blank"
                rel="noopener noreferrer"
                dir="ltr"
                className="text-[0.7rem] opacity-80 hover:underline"
              >
                © OpenStreetMap
              </a>
            </div>
          </div>
        </div>
        </Reveal>
      </div>
    </section>
  );
}
