import { BookmarkPlus, Check } from 'lucide-react';
import {
  formatPersianDecimal,
  toPersianDigits,
  WeightHistoryEntry,
} from '../utils/bodyAnalysis';

interface WeightProgressCardProps {
  currentWeightKg: number;
  currentBmi: number;
  optimalWeightKg?: number;
  history: WeightHistoryEntry[];
  onSaveEntry: () => void;
  onClearHistory: () => void;
}

export function WeightProgressCard({
  currentWeightKg,
  optimalWeightKg,
  history,
  onSaveEntry,
  onClearHistory,
}: WeightProgressCardProps) {
  const latest = history[history.length - 1];
  const first = history[0];
  const isAlreadySavedToday =
    latest && Math.abs(latest.weightKg - currentWeightKg) < 0.05;

  const totalDelta =
    history.length >= 2 && first && latest
      ? Math.round((latest.weightKg - first.weightKg) * 10) / 10
      : null;

  const remainingToOptimal =
    optimalWeightKg !== undefined
      ? Math.round((currentWeightKg - optimalWeightKg) * 10) / 10
      : null;

  // Build SVG Sparkline + Exponentially Smoothed Moving Average
  const chartW = 280;
  const chartH = 56;
  const padX = 10;
  const padY = 10;

  let pathD = '';
  let trendPathD = '';
  let points: { x: number; y: number; weight: number }[] = [];

  if (history.length >= 2) {
    const weights = history.map((h) => h.weightKg);
    const minW = Math.min(...weights) - 1;
    const maxW = Math.max(...weights) + 1;
    const range = Math.max(2, maxW - minW);

    let smoothed = weights[0];
    const trendPoints: { x: number; y: number }[] = [];

    points = history.map((entry, idx) => {
      smoothed = idx === 0 ? entry.weightKg : smoothed * 0.65 + entry.weightKg * 0.35;
      const x =
        padX + ((chartW - padX * 2) * idx) / Math.max(1, history.length - 1);
      const y =
        chartH - padY - ((entry.weightKg - minW) / range) * (chartH - padY * 2);
      const ty =
        chartH - padY - ((smoothed - minW) / range) * (chartH - padY * 2);
      trendPoints.push({ x, y: ty });
      return { x, y, weight: entry.weightKg };
    });

    pathD = points
      .map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
      .join(' ');
    trendPathD = trendPoints
      .map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
      .join(' ');
  }

  if (history.length === 0) {
    return (
      <div className="py-5 px-3 text-center flex flex-col items-center gap-3">
        <p className="text-[11.5px] text-[#52635E] leading-relaxed max-w-[240px]">
          با ثبت وزن امروز روی این دستگاه، نمودار روند واقعی کاهش وزن برای شما رسم می‌شود.
        </p>
        <button
          type="button"
          onClick={onSaveEntry}
          className="min-h-[40px] px-5 rounded-xl bg-[#0A6650] hover:bg-[#08503F] active:scale-[0.98] text-white text-[12px] font-semibold flex items-center gap-1.5 transition-all cursor-pointer"
        >
          <BookmarkPlus className="w-4 h-4" />
          <span>ثبت اولین وزن ({formatPersianDecimal(currentWeightKg)} ک‌گ)</span>
        </button>
      </div>
    );
  }

  return (
    <div className="py-1">
      <div className="flex items-center justify-between gap-2">
        <div>
          <span className="text-[12px] font-bold text-[#0F1B18] block">
            {toPersianDigits(history.length)} رکورد ثبت شده
          </span>
          {remainingToOptimal !== null && remainingToOptimal > 0.5 && (
            <span className="text-[10.5px] text-[#0A6650] font-medium tabular-nums">
              فاصله تا طلایی: {formatPersianDecimal(remainingToOptimal)} ک‌گ
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={onSaveEntry}
          disabled={Boolean(isAlreadySavedToday)}
          className={`min-h-[38px] px-3 rounded-xl text-[11.5px] font-semibold flex items-center gap-1.5 transition-all cursor-pointer ${
            isAlreadySavedToday
              ? 'bg-[#E4F3EE] text-[#0A6650] cursor-default'
              : 'bg-[#0F1B18] text-white hover:bg-[#1E2E29] active:scale-95'
          }`}
        >
          {isAlreadySavedToday ? (
            <>
              <Check className="w-3.5 h-3.5" />
              <span>امروز ثبت شد</span>
            </>
          ) : (
            <>
              <BookmarkPlus className="w-3.5 h-3.5" />
              <span>ثبت وزن امروز</span>
            </>
          )}
        </button>
      </div>

      {history.length >= 2 && (
        <div className="mt-3 pt-3 border-t border-[#0F1B18]/6">
          <div className="flex items-center justify-between text-[10.5px] mb-1.5">
            <span className="text-[#52635E]">خط ممتد: وزن · خط‌چین: روند میانگین</span>
            {totalDelta !== null && (
              <span
                className={`font-bold tabular-nums ${
                  totalDelta <= 0 ? 'text-[#0A6650]' : 'text-[#C6721D]'
                }`}
              >
                {totalDelta <= 0
                  ? `${formatPersianDecimal(Math.abs(totalDelta))} ک‌گ کاهش`
                  : `${formatPersianDecimal(totalDelta)} ک‌گ تغییر`}
              </span>
            )}
          </div>
          <svg viewBox={`0 0 ${chartW} ${chartH}`} className="w-full h-14 overflow-visible">
            {trendPathD && (
              <path
                d={trendPathD}
                fill="none"
                stroke="#7CE8C6"
                strokeWidth="2"
                strokeDasharray="4 3"
                strokeLinecap="round"
              />
            )}
            <path
              d={pathD}
              fill="none"
              stroke="#0A6650"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            {points.map((pt, idx) =>
              idx === 0 || idx === points.length - 1 ? (
                <circle
                  key={idx}
                  cx={pt.x}
                  cy={pt.y}
                  r={idx === points.length - 1 ? 4 : 3}
                  fill={idx === points.length - 1 ? '#0A6650' : '#FFFFFF'}
                  stroke="#0A6650"
                  strokeWidth="2"
                />
              ) : null
            )}
          </svg>
          <div className="mt-2 flex justify-end">
            <button
              type="button"
              onClick={onClearHistory}
              className="text-[10px] text-[#647570] hover:text-[#C84337] transition-colors cursor-pointer"
            >
              پاک کردن تاریخچه
            </button>
          </div>
        </div>
      )}

      {history.length === 1 && (
        <div className="mt-2.5 pt-2.5 border-t border-[#0F1B18]/6 flex items-center justify-between text-[11px] text-[#52635E]">
          <span>اولین رکورد: {history[0].dateLabel}</span>
          <span className="font-bold text-[#0F1B18] tabular-nums">
            {formatPersianDecimal(history[0].weightKg)} ک‌گ
          </span>
        </div>
      )}
    </div>
  );
}
