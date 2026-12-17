import { Check, Copy, RefreshCw } from 'lucide-react';
import { useState } from 'react';
import { GoalType } from '../shared/types';
import { pickRandomInsight, WellnessInsight } from '../data/wellnessTips';
import { triggerHaptic } from '../utils/haptics';

interface WellnessTipCardProps {
  goal?: GoalType;
  initialOffset?: number;
}

export function WellnessTipCard({ goal }: WellnessTipCardProps) {
  const [insight, setInsight] = useState<WellnessInsight>(() =>
    pickRandomInsight(undefined, goal)
  );
  const [copied, setCopied] = useState(false);

  const handleNext = () => {
    triggerHaptic(5);
    setCopied(false);
    setInsight((prev) => pickRandomInsight(prev.id, goal));
  };

  const handleCopy = async () => {
    triggerHaptic(6);
    try {
      await navigator.clipboard.writeText(`«${insight.text}» — همیشه باربی‌باش`);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard may be restricted
    }
  };

  return (
    <div className="shrink-0 bg-white rounded-2xl border border-[#0F1B18]/[0.07] shadow-[0_2px_12px_-4px_rgba(15,27,24,0.04)] px-3.5 py-2.5 flex items-center justify-between gap-2.5">
      <div key={insight.id} className="min-w-0 flex-1 animate-fade-slide-up">
        <p className="text-[11.5px] sm:text-[12px] font-medium text-[#0F1B18] leading-relaxed line-clamp-2">
          <span className="text-[#0A6650] font-bold">
            {insight.category === 'انگیزشی' ? 'انگیزشی' : insight.category}
            {' · '}
          </span>
          {insight.text}
        </p>
      </div>

      <div className="flex items-center gap-0.5 shrink-0">
        <button
          type="button"
          onClick={handleCopy}
          aria-label="کپی جمله"
          title={copied ? 'کپی شد' : 'کپی جمله'}
          className="w-7 h-7 rounded-lg hover:bg-[#F2F6F4] active:scale-95 text-[#52635E] hover:text-[#0A6650] flex items-center justify-center transition-colors cursor-pointer"
        >
          {copied ? <Check className="w-3.5 h-3.5 text-[#0A6650]" /> : <Copy className="w-3.5 h-3.5" />}
        </button>

        <button
          type="button"
          onClick={handleNext}
          aria-label="نکته بعدی"
          title="نکته جدید"
          className="w-7 h-7 rounded-lg hover:bg-[#F2F6F4] active:scale-95 text-[#0A6650] flex items-center justify-center transition-transform cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}
