import { useEffect, useState } from 'react';
import { ArrowUp } from 'lucide-react';

export function BackToTop() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      setVisible(window.scrollY > 360);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  if (!visible) return null;

  return (
    <button
      type="button"
      onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
      aria-label="العودة للأعلى"
      title="العودة للأعلى"
      className="fixed bottom-3.5 left-3.5 sm:bottom-4 sm:left-4 z-30 w-10 h-10 rounded-full bg-[var(--surface)]/95 hover:bg-[var(--teal)] text-[var(--ink)] hover:text-white border border-[var(--border-strong)] hover:border-[var(--teal)] shadow-[0_8px_20px_rgba(7,31,59,0.18)] dark:shadow-[0_10px_24px_rgba(0,0,0,0.45)] backdrop-blur-sm inline-flex items-center justify-center transition-all duration-200 hover:-translate-y-0.5 active:scale-95 animate-modal-enter"
    >
      <ArrowUp className="w-4 h-4" />
    </button>
  );
}
