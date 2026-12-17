import { Check, MessageCircle, Send } from 'lucide-react';
import { useState } from 'react';
import { BRAND_INFO } from '../data/brand';
import { trackFunnelEvent } from '../utils/analyticsClient';
import {
  BodyAnalysisResult,
  BodyInput,
  buildConsultationMessage,
} from '../utils/bodyAnalysis';

interface LeadCaptureBoxProps {
  input: BodyInput;
  result: BodyAnalysisResult;
  compact?: boolean;
}

export function LeadCaptureBox({
  input,
  result,
  compact = false,
}: LeadCaptureBoxProps) {
  const [telegramCopiedNotice, setTelegramCopiedNotice] = useState(false);

  const consultationMessage = buildConsultationMessage(input, result);
  const encodedMsg = encodeURIComponent(consultationMessage);
  const whatsappShareUrl = `${BRAND_INFO.whatsappUrl}?text=${encodedMsg}`;
  const telegramShareUrl = `${BRAND_INFO.telegramSupportUrl}?text=${encodedMsg}`;

  const handleTelegramClick = async () => {
    trackFunnelEvent('telegram_click');
    try {
      await navigator.clipboard.writeText(consultationMessage);
      setTelegramCopiedNotice(true);
      setTimeout(() => setTelegramCopiedNotice(false), 2000);
    } catch {
      // Clipboard may be restricted
    }
  };

  return (
    <div
      className={`bg-[#0F1B18] text-white rounded-2xl shadow-[0_6px_20px_-10px_rgba(15,27,24,0.35)] animate-stagger-2 select-none ${
        compact ? 'p-2.5' : 'p-3.5'
      }`}
    >
      <p className="text-[11px] font-semibold text-white/90 text-center">
        ارسال گزارش و دریافت مشاوره در:
      </p>

      <div className="mt-2 grid grid-cols-2 gap-2">
        <a
          href={whatsappShareUrl}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => trackFunnelEvent('whatsapp_click')}
          className="min-h-[40px] px-3 rounded-xl bg-[#0A6650] hover:bg-[#0D7B61] active:scale-[0.985] text-white text-[12px] font-semibold flex items-center justify-center gap-1.5 transition-all whitespace-nowrap"
        >
          <MessageCircle className="w-4 h-4 shrink-0" />
          <span>واتساپ</span>
        </a>

        <a
          href={telegramShareUrl}
          target="_blank"
          rel="noopener noreferrer"
          onClick={handleTelegramClick}
          className="min-h-[40px] px-3 rounded-xl bg-white/12 hover:bg-white/20 active:scale-[0.985] text-white text-[12px] font-semibold flex items-center justify-center gap-1.5 transition-all whitespace-nowrap"
        >
          {telegramCopiedNotice ? (
            <>
              <Check className="w-4 h-4 text-[#7CE8C6] shrink-0" />
              <span className="text-[#7CE8C6]">کپی شد · تلگرام</span>
            </>
          ) : (
            <>
              <Send className="w-4 h-4 shrink-0" />
              <span>تلگرام</span>
            </>
          )}
        </a>
      </div>
    </div>
  );
}
