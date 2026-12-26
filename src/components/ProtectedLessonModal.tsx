import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  EyeOff,
  HelpCircle,
  Lock,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  ShieldCheck,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { CourseLesson, LessonCheckpoint, OnlineCourse } from '../types';

interface ProtectedLessonModalProps {
  course: OnlineCourse;
  viewerName?: string;
  viewerEmail?: string;
  onClose: () => void;
  onLogAttendance: (courseTitle: string, hours: number) => Promise<void>;
}

const WATERMARK_POSITIONS = [
  'top-6 right-6 -rotate-6',
  'top-1/4 left-8 rotate-6',
  'bottom-20 right-10 rotate-3',
  'bottom-16 left-6 -rotate-6',
  'top-1/2 right-1/4 -rotate-3',
  'top-10 left-1/3 rotate-3',
] as const;

function formatTime(sec: number): string {
  const safe = Math.max(0, Math.floor(sec));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function formatNowLabel(): string {
  try {
    return new Date().toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}

export function ProtectedLessonModal({
  course,
  viewerName,
  viewerEmail,
  onClose,
  onLogAttendance,
}: ProtectedLessonModalProps) {
  const hasPublishedLessons = course.lessonsPublished && course.lessons.length > 0;
  const [activeLessonIndex, setActiveLessonIndex] = useState(0);
  const activeLesson: CourseLesson | null = hasPublishedLessons
    ? course.lessons[activeLessonIndex] ?? course.lessons[0]
    : null;

  const containerRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const warningTimerRef = useRef<number | null>(null);

  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);

  // Interactive timed quiz state
  const [answeredIds, setAnsweredIds] = useState<Set<string>>(() => new Set());
  const [activeCheckpoint, setActiveCheckpoint] = useState<LessonCheckpoint | null>(null);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [quizFeedback, setQuizFeedback] = useState<'idle' | 'correct' | 'wrong'>('idle');
  const [lessonCompleted, setLessonCompleted] = useState(false);
  const [logBusy, setLogBusy] = useState(false);

  // Copyright protection state
  const [privacyShieldReason, setPrivacyShieldReason] = useState<string | null>(null);
  const [protectionWarning, setProtectionWarning] = useState<string | null>(null);
  const [watermarkPosIdx, setWatermarkPosIdx] = useState(0);
  const [watermarkTime, setWatermarkTime] = useState(() => formatNowLabel());

  const watermarkPrimary = useMemo(() => {
    const cleanName = (viewerName || '').trim();
    if (cleanName) return cleanName;
    return 'المدرسة الطبية — نسخة محمية';
  }, [viewerName]);

  const watermarkSecondary = useMemo(() => {
    const cleanEmail = (viewerEmail || '').trim();
    return cleanEmail || 'محتوى خاص بالطالب فقط';
  }, [viewerEmail]);

  const showWarning = useCallback((message: string) => {
    setProtectionWarning(message);
    if (warningTimerRef.current !== null) {
      window.clearTimeout(warningTimerRef.current);
    }
    warningTimerRef.current = window.setTimeout(() => {
      setProtectionWarning(null);
      warningTimerRef.current = null;
    }, 3200);
  }, []);

  const engageShield = useCallback((reason: string) => {
    const video = videoRef.current;
    if (video && !video.paused) {
      video.pause();
    }
    setIsPlaying(false);
    setPrivacyShieldReason(reason);
  }, []);

  // Reset playback/quiz when switching lesson
  useEffect(() => {
    setCurrentTime(0);
    setDuration(activeLesson?.durationSec ?? 0);
    setIsPlaying(false);
    setAnsweredIds(new Set());
    setActiveCheckpoint(null);
    setSelectedOption(null);
    setQuizFeedback('idle');
    setLessonCompleted(false);
  }, [activeLesson?.id, activeLesson?.durationSec]);

  // Move forensic watermark periodically
  useEffect(() => {
    const timer = window.setInterval(() => {
      setWatermarkPosIdx((prev) => (prev + 1) % WATERMARK_POSITIONS.length);
      setWatermarkTime(formatNowLabel());
    }, 4000);
    return () => window.clearInterval(timer);
  }, []);

  // Global copyright protections active while modal is open
  useEffect(() => {
    document.body.classList.add('lesson-protection-active');

    const handleVisibilityChange = () => {
      if (document.hidden) {
        engageShield('تم إخفاء العرض لحماية حقوق المحاضرة عند مغادرة الصفحة أو تبديل التطبيق.');
      }
    };

    const handleWindowBlur = () => {
      engageShield('تم إخفاء العرض مؤقتاً لحماية المحتوى عند الخروج من نافذة المتصفح.');
    };

    const handleBeforePrint = () => {
      engageShield('طباعة أو حفظ المحاضرة كملف PDF غير مسموح به لحماية حقوق الملكية.');
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      const isCtrlOrMeta = e.ctrlKey || e.metaKey;

      const isPrintScreen = e.key === 'PrintScreen' || key === 'printscreen';
      const isMacScreenshot = e.metaKey && e.shiftKey && ['3', '4', '5', 's'].includes(key);
      const isWinSnip = e.metaKey && e.shiftKey && key === 's';
      const isDevTools =
        e.key === 'F12' || (isCtrlOrMeta && e.shiftKey && ['i', 'j', 'c', 's'].includes(key));
      const isSaveOrPrintOrViewSource =
        isCtrlOrMeta && ['s', 'p', 'u'].includes(key);

      if (isPrintScreen || isMacScreenshot || isWinSnip) {
        e.preventDefault();
        try {
          void navigator.clipboard?.writeText('');
        } catch {
          // Clipboard clearing is best-effort only
        }
        engageShield('التقاط صور الشاشة غير مسموح به داخل منطقة المحاضرات لحماية حقوق الملكية.');
        return;
      }

      if (isDevTools || isSaveOrPrintOrViewSource) {
        e.preventDefault();
        engageShield('حفظ المحتوى أو فتح أدوات الفحص غير مسموح به داخل منطقة المحاضرات.');
        return;
      }

      if (e.key === 'Escape' && !document.fullscreenElement) {
        onClose();
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'PrintScreen') {
        try {
          void navigator.clipboard?.writeText('');
        } catch {
          // Best-effort clipboard clear
        }
        engageShield('التقاط صور الشاشة غير مسموح به داخل منطقة المحاضرات لحماية حقوق الملكية.');
      }
    };

    const handleFullscreenChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('blur', handleWindowBlur);
    window.addEventListener('beforeprint', handleBeforePrint);
    window.addEventListener('keydown', handleKeyDown, { capture: true });
    window.addEventListener('keyup', handleKeyUp, { capture: true });
    document.addEventListener('fullscreenchange', handleFullscreenChange);

    return () => {
      document.body.classList.remove('lesson-protection-active');
      if (warningTimerRef.current !== null) {
        window.clearTimeout(warningTimerRef.current);
      }
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('blur', handleWindowBlur);
      window.removeEventListener('beforeprint', handleBeforePrint);
      window.removeEventListener('keydown', handleKeyDown, { capture: true });
      window.removeEventListener('keyup', handleKeyUp, { capture: true });
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
    };
  }, [engageShield, onClose]);

  const sortedCheckpoints = useMemo(() => {
    if (!activeLesson) return [];
    return [...activeLesson.checkpoints].sort((a, b) => a.timeSec - b.timeSec);
  }, [activeLesson]);

  const nextUnansweredCheckpoint = useMemo(() => {
    return sortedCheckpoints.find((cp) => !answeredIds.has(cp.id)) ?? null;
  }, [sortedCheckpoints, answeredIds]);

  const maxAllowedSeekTime = nextUnansweredCheckpoint
    ? nextUnansweredCheckpoint.timeSec
    : duration || 0;

  const handleTimeUpdate = () => {
    const video = videoRef.current;
    if (!video) return;
    const t = video.currentTime;
    setCurrentTime(t);

    if (
      !activeCheckpoint &&
      nextUnansweredCheckpoint &&
      t >= nextUnansweredCheckpoint.timeSec
    ) {
      video.pause();
      video.currentTime = nextUnansweredCheckpoint.timeSec;
      setCurrentTime(nextUnansweredCheckpoint.timeSec);
      setIsPlaying(false);
      setSelectedOption(null);
      setQuizFeedback('idle');
      setActiveCheckpoint(nextUnansweredCheckpoint);
    }
  };

  const handleSeek = (target: number) => {
    const video = videoRef.current;
    if (!video) return;
    if (nextUnansweredCheckpoint && target > maxAllowedSeekTime) {
      video.currentTime = maxAllowedSeekTime;
      setCurrentTime(maxAllowedSeekTime);
      showWarning('أجب على سؤال الشرح أولاً قبل تخطّي هذا الجزء من المحاضرة.');
      return;
    }
    video.currentTime = target;
    setCurrentTime(target);
  };

  const togglePlay = () => {
    const video = videoRef.current;
    if (!video || activeCheckpoint || privacyShieldReason) return;
    if (video.paused) {
      void video.play().catch(() => {
        showWarning('تعذّر تشغيل الفيديو تلقائياً — اضغط مرة أخرى للمحاولة.');
      });
    } else {
      video.pause();
    }
  };

  const toggleMute = () => {
    const video = videoRef.current;
    if (!video) return;
    video.muted = !video.muted;
    setIsMuted(video.muted);
  };

  const toggleFullscreen = () => {
    const el = containerRef.current;
    if (!el) return;
    if (document.fullscreenElement) {
      void document.exitFullscreen();
    } else if (el.requestFullscreen) {
      void el.requestFullscreen();
    }
  };

  const handleSubmitAnswer = () => {
    if (!activeCheckpoint || selectedOption === null) return;
    if (selectedOption === activeCheckpoint.correctIndex) {
      setQuizFeedback('correct');
    } else {
      setQuizFeedback('wrong');
    }
  };

  const handleContinueAfterQuiz = () => {
    if (!activeCheckpoint) return;
    setAnsweredIds((prev) => {
      const next = new Set(prev);
      next.add(activeCheckpoint.id);
      return next;
    });
    setActiveCheckpoint(null);
    setSelectedOption(null);
    setQuizFeedback('idle');
    const video = videoRef.current;
    if (video && !privacyShieldReason) {
      void video.play().catch(() => undefined);
    }
  };

  const blockInteraction = (e: React.SyntheticEvent) => {
    e.preventDefault();
    showWarning('محتوى محمي بحقوق الملكية — النسخ أو الحفظ أو السحب غير مسموح.');
  };

  const watermarkNode = (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden z-20"
    >
      <div
        className={`absolute transition-all duration-700 ${WATERMARK_POSITIONS[watermarkPosIdx]}`}
      >
        <div className="px-3 py-1.5 rounded-lg bg-black/25 border border-white/15 backdrop-blur-[1px] text-white/55 text-[0.72rem] sm:text-[0.78rem] font-bold leading-tight text-center select-none">
          <div>{watermarkPrimary}</div>
          <div className="text-[0.65rem] text-white/45 font-semibold" dir="ltr">
            {watermarkSecondary}
          </div>
          {watermarkTime && (
            <div className="text-[0.62rem] text-white/40 tabular-nums">{watermarkTime}</div>
          )}
        </div>
      </div>
    </div>
  );

  const shieldOverlayNode = privacyShieldReason ? (
    <div className="absolute inset-0 z-40 bg-[#050d1a] flex flex-col items-center justify-center p-6 text-center text-white">
      <div className="w-14 h-14 rounded-2xl bg-amber-500/15 border border-amber-400/40 text-amber-300 flex items-center justify-center mb-4">
        <EyeOff className="w-7 h-7" />
      </div>
      <h4 className="text-[1.1rem] sm:text-[1.25rem] font-extrabold mb-2">
        تم إخفاء المحاضرة مؤقتاً
      </h4>
      <p className="text-[0.86rem] sm:text-[0.92rem] text-slate-300 max-w-md leading-relaxed mb-5">
        {privacyShieldReason}
      </p>
      <button
        type="button"
        onClick={() => setPrivacyShieldReason(null)}
        className="px-5 py-2.5 rounded-xl bg-[var(--teal)] hover:bg-[var(--teal-hover)] text-white text-[0.88rem] font-bold transition"
      >
        متابعة المشاهدة
      </button>
    </div>
  ) : null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-[#040c1a]/80 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="protected-lesson-title"
        onClick={(e) => e.stopPropagation()}
        onContextMenu={blockInteraction}
        onCopy={blockInteraction}
        onCut={blockInteraction}
        onDragStart={blockInteraction}
        className="protected-video-zone relative w-full max-w-[820px] max-h-[92vh] overflow-y-auto rounded-[22px] border border-[var(--border)] bg-[var(--surface)] text-[var(--ink)] shadow-[var(--shadow-lg)] animate-modal-enter"
      >
        {/* Header */}
        <div className="sticky top-0 z-30 flex items-start justify-between gap-3 px-5 py-4 sm:px-6 bg-[var(--surface)]/95 backdrop-blur border-b border-[var(--border)]">
          <div className="flex items-start gap-3 min-w-0">
            <span className="w-10 h-10 rounded-xl bg-[var(--ok-bg)] border border-[var(--ok-border)] text-[var(--ok)] inline-flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </span>
            <div className="min-w-0">
              <h3
                id="protected-lesson-title"
                className="text-[1.08rem] sm:text-[1.22rem] font-extrabold leading-snug"
              >
                {course.title}
              </h3>
              <p className="text-[0.8rem] text-[var(--muted)] mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                <span>{course.level}</span>
                <span aria-hidden="true">·</span>
                <span>{course.units}</span>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1 text-[var(--ok)] font-bold">
                  <Lock className="w-3.5 h-3.5" />
                  <span>مشغّل محمي بحقوق الملكية</span>
                </span>
              </p>
            </div>
          </div>

          <button
            type="button"
            aria-label="إغلاق"
            onClick={onClose}
            className="w-9 h-9 rounded-[10px] inline-flex items-center justify-center bg-[var(--surface-soft)] border border-[var(--border)] text-[var(--muted)] hover:text-[var(--ink)] shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 sm:p-6 flex flex-col gap-5">
          {protectionWarning && (
            <div
              role="alert"
              className="flex items-center gap-2.5 px-4 py-2.5 rounded-xl bg-amber-500/10 border border-amber-500/35 text-amber-700 dark:text-amber-300 text-[0.84rem] font-bold"
            >
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{protectionWarning}</span>
            </div>
          )}

          {/* Published Interactive Video Player OR Unpublished Protected Preview */}
          {!hasPublishedLessons ? (
            <>
              <div
                ref={containerRef}
                className="relative aspect-[16/9] w-full rounded-2xl overflow-hidden bg-gradient-to-br from-[#061529] via-[#0b2342] to-[#081a33] border border-[#1d3a63] flex flex-col items-center justify-center text-center p-6"
              >
                {watermarkNode}
                {shieldOverlayNode}

                <div className="relative z-10 flex flex-col items-center max-w-md">
                  <span className="w-14 h-14 rounded-2xl bg-white/10 border border-white/20 text-[#7ee8dc] inline-flex items-center justify-center mb-4">
                    <Clock className="w-7 h-7" />
                  </span>
                  <h4 className="text-[1.15rem] sm:text-[1.3rem] font-extrabold text-white mb-2">
                    لم يتم نشر المحاضرات الإلكترونية بعد
                  </h4>
                  <p className="text-[0.86rem] sm:text-[0.92rem] text-slate-300 leading-relaxed">
                    يجري تجهيز محاضرات هذه الدورة مع شرح مرئي كامل وأسئلة تفاعلية موقوتة داخل
                    الفيديو، وستظهر هنا تلقائياً فور نشرها.
                  </p>
                </div>
              </div>

              {/* How this system will work for all courses */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="p-4 rounded-xl border border-[var(--border)] bg-[var(--bg)] flex flex-col gap-2">
                  <div className="inline-flex items-center gap-2 text-[0.88rem] font-extrabold text-[var(--ink)]">
                    <Play className="w-4 h-4 text-[var(--teal)] shrink-0" />
                    <span>1. شرح بالفيديو</span>
                  </div>
                  <p className="text-[0.81rem] text-[var(--muted)] leading-relaxed">
                    مشغّل خاص داخل الموقع بدون زر تنزيل أو روابط مباشرة لحفظ المحاضرات.
                  </p>
                </div>

                <div className="p-4 rounded-xl border border-[var(--border)] bg-[var(--bg)] flex flex-col gap-2">
                  <div className="inline-flex items-center gap-2 text-[0.88rem] font-extrabold text-[var(--ink)]">
                    <HelpCircle className="w-4 h-4 text-[var(--ok)] shrink-0" />
                    <span>2. أسئلة داخل الفيديو</span>
                  </div>
                  <p className="text-[0.81rem] text-[var(--muted)] leading-relaxed">
                    يتوقف الفيديو تلقائياً عند وقت محدد ليظهر سؤال على ما تم شرحه قبل المتابعة.
                  </p>
                </div>

                <div className="p-4 rounded-xl border border-[var(--border)] bg-[var(--bg)] flex flex-col gap-2">
                  <div className="inline-flex items-center gap-2 text-[0.88rem] font-extrabold text-[var(--ink)]">
                    <ShieldCheck className="w-4 h-4 text-amber-500 shrink-0" />
                    <span>3. حماية الملكية</span>
                  </div>
                  <p className="text-[0.81rem] text-[var(--muted)] leading-relaxed">
                    علامة مائية متغيّرة ببيانات حسابك وحجب فوري للشاشة عند محاولة التصوير أو النسخ.
                  </p>
                </div>
              </div>
            </>
          ) : (
            activeLesson && (
              <>
                {course.lessons.length > 1 && (
                  <div className="flex flex-wrap gap-2">
                    {course.lessons.map((lesson, idx) => (
                      <button
                        key={lesson.id}
                        type="button"
                        onClick={() => setActiveLessonIndex(idx)}
                        className={`px-3.5 py-2 rounded-xl text-[0.82rem] font-bold border transition ${
                          idx === activeLessonIndex
                            ? 'bg-[var(--teal)] text-white border-[var(--teal)]'
                            : 'bg-[var(--bg)] text-[var(--ink)] border-[var(--border)] hover:border-[var(--teal)]'
                        }`}
                      >
                        {idx + 1}. {lesson.title}
                      </button>
                    ))}
                  </div>
                )}

                <div
                  ref={containerRef}
                  className="relative aspect-[16/9] w-full rounded-2xl overflow-hidden bg-black border border-[#1d3a63]"
                >
                  <video
                    ref={videoRef}
                    key={activeLesson.id}
                    src={activeLesson.videoUrl}
                    poster={activeLesson.posterUrl}
                    playsInline
                    controls={false}
                    controlsList="nodownload noplaybackrate noremoteplayback"
                    disablePictureInPicture
                    disableRemotePlayback
                    onContextMenu={blockInteraction}
                    onDragStart={blockInteraction}
                    onPlay={() => setIsPlaying(true)}
                    onPause={() => setIsPlaying(false)}
                    onTimeUpdate={handleTimeUpdate}
                    onLoadedMetadata={(e) => {
                      const d = e.currentTarget.duration;
                      if (Number.isFinite(d) && d > 0) setDuration(d);
                    }}
                    onEnded={() => {
                      setIsPlaying(false);
                      if (!nextUnansweredCheckpoint) {
                        setLessonCompleted(true);
                      }
                    }}
                    onClick={togglePlay}
                    className="w-full h-full object-contain cursor-pointer"
                  />

                  {watermarkNode}
                  {shieldOverlayNode}

                  {/* Timed interactive quiz overlay */}
                  {activeCheckpoint && !privacyShieldReason && (
                    <div className="absolute inset-0 z-30 bg-[#050e1c]/95 backdrop-blur-sm flex items-center justify-center p-4 sm:p-6 overflow-y-auto">
                      <div className="w-full max-w-lg rounded-2xl border border-[#244672] bg-[#0b1f3a] text-white p-5 sm:p-6 shadow-2xl">
                        <div className="flex items-center gap-2 text-[#7ee8dc] text-[0.78rem] font-extrabold mb-2">
                          <HelpCircle className="w-4 h-4 shrink-0" />
                          <span>
                            سؤال تفاعلي عند الدقيقة {formatTime(activeCheckpoint.timeSec)}
                          </span>
                        </div>
                        <h4 className="text-[1rem] sm:text-[1.12rem] font-extrabold leading-relaxed mb-4">
                          {activeCheckpoint.question}
                        </h4>

                        <div className="flex flex-col gap-2 mb-4">
                          {activeCheckpoint.options.map((opt, idx) => {
                            const selected = selectedOption === idx;
                            const isRightShown =
                              quizFeedback === 'correct' && idx === activeCheckpoint.correctIndex;
                            const isWrongShown = quizFeedback === 'wrong' && selected;
                            return (
                              <button
                                key={opt}
                                type="button"
                                disabled={quizFeedback === 'correct'}
                                onClick={() => {
                                  setSelectedOption(idx);
                                  if (quizFeedback === 'wrong') setQuizFeedback('idle');
                                }}
                                className={`w-full text-right px-4 py-2.5 rounded-xl border text-[0.88rem] font-bold transition ${
                                  isRightShown
                                    ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                                    : isWrongShown
                                      ? 'bg-rose-500/20 border-rose-400 text-rose-200'
                                      : selected
                                        ? 'bg-[var(--teal)]/25 border-[#60a5fa] text-white'
                                        : 'bg-white/5 border-white/15 text-slate-200 hover:border-white/35'
                                }`}
                              >
                                {opt}
                              </button>
                            );
                          })}
                        </div>

                        {quizFeedback === 'wrong' && (
                          <p className="text-[0.84rem] font-bold text-rose-300 mb-3">
                            الإجابة غير صحيحة — راجع الشرح وحاول اختيار إجابة أخرى.
                          </p>
                        )}

                        {quizFeedback === 'correct' && (
                          <div className="mb-3 p-3 rounded-xl bg-emerald-500/15 border border-emerald-400/35 text-emerald-200 text-[0.84rem] font-semibold">
                            <span className="font-extrabold">إجابة صحيحة! </span>
                            {activeCheckpoint.explanation || 'يمكنك الآن متابعة المحاضرة.'}
                          </div>
                        )}

                        {quizFeedback === 'correct' ? (
                          <button
                            type="button"
                            onClick={handleContinueAfterQuiz}
                            className="w-full py-2.5 rounded-xl bg-[#16a34a] hover:bg-[#15803d] text-white font-extrabold text-[0.9rem] transition"
                          >
                            متابعة الفيديو
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={selectedOption === null}
                            onClick={handleSubmitAnswer}
                            className="w-full py-2.5 rounded-xl bg-[var(--teal)] hover:bg-[var(--teal-hover)] disabled:opacity-50 text-white font-extrabold text-[0.9rem] transition"
                          >
                            تحقق من الإجابة
                          </button>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Custom anti-download control bar */}
                  {!activeCheckpoint && !privacyShieldReason && (
                    <div
                      dir="ltr"
                      className="absolute inset-x-0 bottom-0 z-25 bg-gradient-to-t from-black/90 via-black/60 to-transparent px-4 pt-8 pb-3 flex flex-col gap-2"
                    >
                      <div className="flex items-center gap-2">
                        <input
                          type="range"
                          aria-label="تقديم أو تأخير الفيديو"
                          min={0}
                          max={Math.max(duration, 1)}
                          step={0.5}
                          value={Math.min(currentTime, Math.max(duration, 1))}
                          onChange={(e) => handleSeek(Number(e.target.value))}
                          className="w-full accent-[#1d6fd1] cursor-pointer h-1.5"
                        />
                      </div>

                      <div className="flex items-center justify-between gap-3 text-white">
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            aria-label={isPlaying ? 'إيقاف مؤقت' : 'تشغيل'}
                            onClick={togglePlay}
                            className="w-8 h-8 rounded-lg bg-white/15 hover:bg-white/25 inline-flex items-center justify-center transition"
                          >
                            {isPlaying ? (
                              <Pause className="w-4 h-4" />
                            ) : (
                              <Play className="w-4 h-4" />
                            )}
                          </button>
                          <button
                            type="button"
                            aria-label={isMuted ? 'إلغاء الكتم' : 'كتم الصوت'}
                            onClick={toggleMute}
                            className="w-8 h-8 rounded-lg bg-white/15 hover:bg-white/25 inline-flex items-center justify-center transition"
                          >
                            {isMuted ? (
                              <VolumeX className="w-4 h-4" />
                            ) : (
                              <Volume2 className="w-4 h-4" />
                            )}
                          </button>
                          <span className="text-[0.76rem] font-bold tabular-nums text-white/90">
                            {formatTime(currentTime)} / {formatTime(duration)}
                          </span>
                        </div>

                        <div className="flex items-center gap-2">
                          {sortedCheckpoints.length > 0 && (
                            <span
                              dir="rtl"
                              className="text-[0.74rem] font-bold text-[#7ee8dc]"
                            >
                              الأسئلة: {answeredIds.size}/{sortedCheckpoints.length}
                            </span>
                          )}
                          <button
                            type="button"
                            aria-label={isFullscreen ? 'إنهاء ملء الشاشة' : 'ملء الشاشة'}
                            onClick={toggleFullscreen}
                            className="w-8 h-8 rounded-lg bg-white/15 hover:bg-white/25 inline-flex items-center justify-center transition"
                          >
                            {isFullscreen ? (
                              <Minimize2 className="w-4 h-4" />
                            ) : (
                              <Maximize2 className="w-4 h-4" />
                            )}
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {lessonCompleted && (
                  <button
                    type="button"
                    disabled={logBusy}
                    onClick={async () => {
                      setLogBusy(true);
                      try {
                        const hours = Math.max(1, Math.round((duration || 3600) / 3600));
                        await onLogAttendance(`${course.title} — ${activeLesson.title}`, hours);
                        onClose();
                      } finally {
                        setLogBusy(false);
                      }
                    }}
                    className="w-full py-3 rounded-xl bg-[#16a34a] hover:bg-[#15803d] text-white font-extrabold text-[0.92rem] inline-flex items-center justify-center gap-2 disabled:opacity-60 transition"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>{logBusy ? 'جاري التسجيل...' : 'تسجيل إتمام المحاضرة'}</span>
                  </button>
                )}
              </>
            )
          )}

          {/* Copyright policy footer notice */}
          <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-[var(--bg)] border border-[var(--border)] text-[0.8rem] text-[var(--muted)] leading-relaxed">
            <Lock className="w-4 h-4 text-[var(--teal)] shrink-0 mt-0.5" />
            <span>
              حماية حقوق الملكية فعّالة داخل هذه النافذة: يُمنع تنزيل المحاضرات أو نسخها أو طباعتها
              أو تصوير الشاشة، وتظهر علامة مائية مرتبطة ببيانات حسابك لمنع التداول غير المصرّح به.
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
