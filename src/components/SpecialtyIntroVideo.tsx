import { useEffect, useRef, useState } from 'react';
import { Play } from 'lucide-react';
import type { SpecialtyIntroVideo } from '../data/specialtiesData';

interface SpecialtyIntroVideoProps {
  specialtyTitle: string;
  introVideo: SpecialtyIntroVideo;
}

export function SpecialtyIntroVideoPlayer({
  specialtyTitle,
  introVideo,
}: SpecialtyIntroVideoProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [hasStarted, setHasStarted] = useState(false);

  // Reset overlay cleanly whenever user switches specialty
  useEffect(() => {
    setHasStarted(false);
    if (videoRef.current) {
      videoRef.current.pause();
      videoRef.current.currentTime = 0;
      videoRef.current.load();
    }
  }, [introVideo.videoUrl]);

  const handleStart = () => {
    setHasStarted(true);
    const vid = videoRef.current;
    if (vid) {
      vid.play().catch(() => {
        // user can click native controls if autoplay blocked
      });
    }
  };

  return (
    <div className="rounded-[24px] border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-7 shadow-sm flex flex-col gap-5">
      {/* Section Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-[1.25rem] sm:text-[1.4rem] font-extrabold text-[var(--ink)] inline-flex items-center gap-2">
            <Play className="w-5 h-5 text-[var(--teal)] fill-[var(--teal)]/15 shrink-0" />
            <span>{introVideo.title}</span>
          </h2>
          <p className="text-[0.86rem] text-[var(--muted)] mt-1">
            {introVideo.summary}
          </p>
        </div>
      </div>

      {/* Real HD MP4 Video Player (with crisp branded poster + big center play button) */}
      <div className="relative overflow-hidden rounded-[20px] border border-[var(--border-strong)] bg-[#040d1d] shadow-[0_24px_54px_-18px_rgba(4,13,29,0.55)] aspect-video w-full">
        <video
          ref={videoRef}
          src={introVideo.videoUrl}
          poster={introVideo.posterUrl}
          controls={hasStarted}
          playsInline
          preload="metadata"
          aria-label={`فيديو تعريفي عن تخصص ${specialtyTitle}`}
          onPlay={() => setHasStarted(true)}
          className="w-full h-full object-cover bg-[#040d1d]"
        />

        {!hasStarted && (
          <button
            type="button"
            onClick={handleStart}
            aria-label={`تشغيل الفيديو التعريفي لتخصص ${specialtyTitle}`}
            className="group absolute inset-0 flex items-center justify-center bg-[#040d1d]/20 hover:bg-[#040d1d]/10 transition"
          >
            <span className="w-[78px] h-[78px] rounded-full bg-[var(--teal)] group-hover:bg-[var(--teal-hover)] text-white inline-flex items-center justify-center shadow-[0_0_34px_rgba(21,101,192,0.75)] ring-4 ring-white/30 transition-transform duration-200 group-hover:scale-105">
              <Play className="w-8 h-8 fill-white -mr-0.5" />
            </span>
          </button>
        )}
      </div>

      {/* Concise written transcript toggle for accessibility / quick reading */}
      <details className="rounded-xl border border-[var(--border)] bg-[var(--bg)] px-4 py-3 text-[0.86rem]">
        <summary className="cursor-pointer font-extrabold text-[var(--ink)] select-none">
          قراءة نص الشرح الصوتي للتخصص
        </summary>
        <p className="mt-2 text-[var(--muted)] leading-relaxed">
          {introVideo.transcript}
        </p>
      </details>
    </div>
  );
}
