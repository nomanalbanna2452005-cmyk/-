import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  HeartPulse,
  Image as ImageIcon,
  Maximize2,
  Microscope,
  Pill,
  Stethoscope,
  Users,
  X,
} from 'lucide-react';
import { SPECIALTY_SHOWCASES } from '../data/specialtiesData';
import type { MedicalSpecialty } from '../types';
import { Reveal } from './Reveal';
import { SpecialtyIntroVideoPlayer } from './SpecialtyIntroVideo';

interface SpecialtiesProps {
  activeCategory: 'all' | MedicalSpecialty;
  onSelectCategory: (cat: MedicalSpecialty, tab?: 'online' | 'inperson') => void;
}

const ICONS = {
  nursing: Stethoscope,
  emergency: HeartPulse,
  pharmacy: Pill,
  anatomy: Microscope,
};

export function Specialties({ activeCategory, onSelectCategory }: SpecialtiesProps) {
  const initialSpec: MedicalSpecialty =
    activeCategory === 'all' ? SPECIALTY_SHOWCASES[0].id : activeCategory;
  const [selectedId, setSelectedId] = useState<MedicalSpecialty>(initialSpec);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  const selected =
    SPECIALTY_SHOWCASES.find((s) => s.id === selectedId) || SPECIALTY_SHOWCASES[0];
  const SelectedIcon = ICONS[selected.icon];

  useEffect(() => {
    setLightboxIndex(null);
  }, [selectedId]);

  useEffect(() => {
    if (lightboxIndex === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxIndex(null);
      if (e.key === 'ArrowLeft') {
        setLightboxIndex((i) => (i === null ? null : (i + 1) % selected.gallery.length));
      }
      if (e.key === 'ArrowRight') {
        setLightboxIndex((i) =>
          i === null ? null : (i - 1 + selected.gallery.length) % selected.gallery.length,
        );
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [lightboxIndex, selected.gallery.length]);

  const activeLightboxPhoto =
    lightboxIndex !== null ? selected.gallery[lightboxIndex] : null;

  return (
    <section id="specialties" className="py-8 sm:py-10 px-4 sm:px-6 max-w-[1248px] mx-auto flex flex-col gap-8">
      {/* Page Header (removed requested subtitle line) */}
      <div>
        <span className="inline-flex items-center gap-1.5 text-[0.78rem] font-extrabold text-[var(--teal)] mb-2">
          <Stethoscope className="w-4 h-4" />
          <span>المسارات التعليمية</span>
        </span>
        <h1 className="text-[clamp(1.7rem,3.4vw,2.35rem)] font-extrabold leading-[1.28] text-[var(--ink)]">
          التخصصات الطبية
        </h1>
      </div>

      {/* 4 Specialty Selector Cards (clean top-aligned framing so faces are never clipped) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {SPECIALTY_SHOWCASES.map((spec, idx) => {
          const Icon = ICONS[spec.icon];
          const isSelected = spec.id === selected.id;
          return (
            <Reveal key={spec.id} delayMs={idx * 60} className="h-full">
            <button
              type="button"
              onClick={() => setSelectedId(spec.id)}
              className={`w-full h-full group text-right overflow-hidden rounded-[20px] border bg-[var(--surface)] transition hover:-translate-y-0.5 flex flex-col ${
                isSelected
                  ? 'border-[var(--teal)] ring-2 ring-[var(--teal)]/25 shadow-md'
                  : 'border-[var(--border)] hover:border-[var(--teal)]/70 shadow-sm'
              }`}
            >
              <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#0a2347]">
                <img
                  src={spec.bannerImage}
                  alt={spec.title}
                  className="w-full h-full object-cover object-top transition-transform duration-500 group-hover:scale-105"
                />
                <span
                  className={`absolute top-2.5 right-2.5 w-8 h-8 rounded-lg inline-flex items-center justify-center border backdrop-blur-sm ${
                    isSelected
                      ? 'bg-[var(--teal)] text-white border-[var(--teal)]'
                      : 'bg-[#071833]/75 text-[var(--mint)] border-white/20'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                </span>
              </div>

              <div className="p-4 flex-1 flex flex-col gap-1.5">
                <h2 className="text-[1rem] font-extrabold text-[var(--ink)] leading-snug">
                  {spec.title}
                </h2>
                <p className="text-[0.82rem] text-[var(--muted)] leading-relaxed flex-1">
                  {spec.tagline}
                </p>
                <div className="pt-2.5 mt-1 border-t border-[var(--border)] flex items-center justify-between text-[0.76rem] font-bold">
                  <span className="text-[var(--muted)]">
                    فيديو {spec.introVideo.durationLabel} · {spec.totalUniquePhotos} صور خاصة
                  </span>
                  <span
                    className={
                      isSelected
                        ? 'text-[var(--teal)] inline-flex items-center gap-1'
                        : 'text-[var(--muted)] group-hover:text-[var(--teal)] inline-flex items-center gap-1'
                    }
                  >
                    <span>{isSelected ? 'مُختار' : 'عرض'}</span>
                    <ArrowLeft className="w-3.5 h-3.5" />
                  </span>
                </div>
              </div>
            </button>
            </Reveal>
          );
        })}
      </div>

      {/* Section 1: Real HD MP4 Intro Video with Studio Arabic Voiceover */}
      <Reveal>
        <SpecialtyIntroVideoPlayer
          specialtyTitle={selected.title}
          introVideo={selected.introVideo}
        />
      </Reveal>

      {/* Section 2: Selected Specialty Overview (distinct overview photo — zero face cropping or text overlap) */}
      <Reveal>
      <div className="overflow-hidden rounded-[24px] border border-[var(--border)] bg-[var(--surface)] shadow-sm">
        <div className="grid grid-cols-1 lg:grid-cols-12">
          <div className="lg:col-span-5 relative aspect-[16/10] lg:aspect-auto lg:min-h-[320px] bg-[#0a2347] overflow-hidden">
            <img
              src={selected.overviewImage}
              alt={selected.title}
              className="w-full h-full object-cover object-top"
            />
          </div>

          <div className="lg:col-span-7 p-6 sm:p-7 flex flex-col justify-between gap-5">
            <div>
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[var(--ok-bg)] border border-[var(--ok-border)] text-[var(--ok)] text-[0.76rem] font-extrabold mb-3">
                <SelectedIcon className="w-3.5 h-3.5" />
                <span>{selected.level} · {selected.durationLabel}</span>
              </span>
              <h2 className="text-[1.45rem] sm:text-[1.9rem] font-extrabold text-[var(--ink)] leading-tight">
                {selected.title}
              </h2>
              <p className="text-[0.92rem] text-[var(--muted)] mt-2 leading-relaxed">
                {selected.overview}
              </p>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {selected.quickStats.map((st) => (
                <div
                  key={st.label}
                  className="rounded-xl border border-[var(--border)] bg-[var(--bg)] p-3"
                >
                  <span className="block text-[0.7rem] font-bold text-[var(--muted)]">
                    {st.label}
                  </span>
                  <strong className="block text-[0.84rem] font-extrabold text-[var(--ink)] mt-0.5 tabular-nums">
                    {st.value}
                  </strong>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => onSelectCategory(selected.id, 'online')}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[var(--teal)] hover:bg-[var(--teal-hover)] text-white text-[0.86rem] font-extrabold transition shadow-sm"
              >
                <BookOpen className="w-4 h-4 shrink-0" />
                <span>دورات {selected.shortTitle} أونلاين</span>
              </button>
              <button
                type="button"
                onClick={() => onSelectCategory(selected.id, 'inperson')}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[var(--surface-soft)] hover:border-[var(--teal)] border border-[var(--border-strong)] text-[var(--ink)] text-[0.86rem] font-extrabold transition"
              >
                <Users className="w-4 h-4 text-[var(--teal)] shrink-0" />
                <span>دورات {selected.shortTitle} وجاهي</span>
              </button>
            </div>
          </div>
        </div>

        {/* Key Skills Row */}
        <div className="px-6 sm:px-7 py-5 border-t border-[var(--border)] bg-[var(--bg)]/60">
          <h3 className="text-[0.98rem] font-extrabold text-[var(--ink)] mb-3">
            ماذا ستتعلّم في هذا التخصص؟
          </h3>
          <ul className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {selected.skills.map((skill) => (
              <li
                key={skill}
                className="flex items-start gap-2.5 text-[0.87rem] text-[var(--muted)] leading-relaxed"
              >
                <CheckCircle2 className="w-4 h-4 text-[var(--ok)] shrink-0 mt-1" />
                <span>{skill}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
      </Reveal>

      {/* Section 3: Dedicated Specialty Photos Section (100% distinct from video frames) */}
      <Reveal>
      <div className="rounded-[24px] border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-7 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
          <div>
            <h2 className="text-[1.25rem] sm:text-[1.4rem] font-extrabold text-[var(--ink)] inline-flex items-center gap-2">
              <ImageIcon className="w-5 h-5 text-[var(--teal)] shrink-0" />
              <span>{selected.galleryTitle}</span>
            </h2>
            <p className="text-[0.86rem] text-[var(--muted)] mt-1">
              اضغط على أي صورة لعرضها بالحجم الكامل والتنقل بين الصور بسهولة.
            </p>
          </div>
        </div>

        <div
          className={`grid grid-cols-1 sm:grid-cols-2 gap-4 ${
            selected.gallery.length === 5 ? 'lg:grid-cols-3' : 'lg:grid-cols-4'
          }`}
        >
          {selected.gallery.map((photo, idx) => {
            const isFeatured = selected.gallery.length === 5 && idx === 0;
            return (
              <button
                key={photo.title}
                type="button"
                onClick={() => setLightboxIndex(idx)}
                className={`group text-right overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--bg)] hover:border-[var(--teal)] hover:-translate-y-0.5 transition flex flex-col ${
                  isFeatured ? 'sm:col-span-2 lg:col-span-2' : ''
                }`}
              >
                <div
                  className={`relative w-full overflow-hidden bg-[#0a2347] ${
                    isFeatured ? 'aspect-[16/9] lg:aspect-[21/9]' : 'aspect-[16/10]'
                  }`}
                >
                  <img
                    src={photo.image}
                    alt={photo.title}
                    className="w-full h-full object-cover object-top transition-transform duration-300 group-hover:scale-105"
                  />
                  <span className="absolute top-2.5 left-2.5 w-8 h-8 rounded-lg bg-[#071833]/75 text-white border border-white/20 inline-flex items-center justify-center opacity-0 group-hover:opacity-100 transition backdrop-blur-sm">
                    <Maximize2 className="w-3.5 h-3.5" />
                  </span>
                </div>
                <div className="p-3.5 flex-1 flex flex-col gap-1">
                  <h3 className="text-[0.92rem] font-extrabold text-[var(--ink)] leading-snug">
                    {photo.title}
                  </h3>
                  <p className="text-[0.81rem] text-[var(--muted)] leading-relaxed">
                    {photo.caption}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </div>
      </Reveal>

      {/* Fullscreen Photo Lightbox */}
      {activeLightboxPhoto && lightboxIndex !== null && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={activeLightboxPhoto.title}
          onClick={() => setLightboxIndex(null)}
          className="fixed inset-0 z-50 bg-black/90 backdrop-blur-sm p-4 sm:p-6 flex items-center justify-center"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-4xl flex flex-col gap-3"
          >
            <div className="flex items-center justify-between text-white">
              <span className="text-[0.9rem] font-extrabold tabular-nums">
                {activeLightboxPhoto.title} ({lightboxIndex + 1} / {selected.gallery.length})
              </span>
              <button
                type="button"
                aria-label="إغلاق"
                onClick={() => setLightboxIndex(null)}
                className="w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 text-white inline-flex items-center justify-center transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="relative rounded-2xl overflow-hidden bg-black">
              <img
                src={activeLightboxPhoto.image}
                alt={activeLightboxPhoto.title}
                className="w-full max-h-[75vh] object-contain mx-auto"
              />
              <button
                type="button"
                onClick={() =>
                  setLightboxIndex((i) =>
                    i === null ? null : (i - 1 + selected.gallery.length) % selected.gallery.length,
                  )
                }
                aria-label="الصورة السابقة"
                className="absolute right-3 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-black/60 hover:bg-[var(--teal)] text-white inline-flex items-center justify-center transition"
              >
                <ChevronRight className="w-6 h-6" />
              </button>
              <button
                type="button"
                onClick={() =>
                  setLightboxIndex((i) =>
                    i === null ? null : (i + 1) % selected.gallery.length,
                  )
                }
                aria-label="الصورة التالية"
                className="absolute left-3 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-black/60 hover:bg-[var(--teal)] text-white inline-flex items-center justify-center transition"
              >
                <ChevronLeft className="w-6 h-6" />
              </button>
            </div>

            <p className="text-[0.88rem] text-white/85 text-center leading-relaxed">
              {activeLightboxPhoto.caption} — {activeLightboxPhoto.tip}
            </p>
          </div>
        </div>
      )}
    </section>
  );
}
