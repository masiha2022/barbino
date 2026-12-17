import { useMemo } from 'react';
import { BmiStatusKey, formatPersianDecimal } from '../utils/bodyAnalysis';
import { AnimatedNumber } from './AnimatedNumber';

interface BmiGaugeProps {
  bmi: number;
  statusKey: BmiStatusKey;
  statusLabel: string;
  compact?: boolean;
  stackedCompact?: boolean;
}

const STATUS_COLORS: Record<
  BmiStatusKey,
  { stroke: string; text: string; bg: string; border: string }
> = {
  underweight: {
    stroke: '#4F7CAC',
    text: 'text-[#2C5282]',
    bg: 'bg-[#EBF4FF]',
    border: 'border-[#4F7CAC]/25',
  },
  ideal: {
    stroke: '#0A6650',
    text: 'text-[#0A6650]',
    bg: 'bg-[#E6F4EF]',
    border: 'border-[#0A6650]/25',
  },
  overweight: {
    stroke: '#D97706',
    text: 'text-[#B45309]',
    bg: 'bg-[#FEF3C7]',
    border: 'border-[#D97706]/25',
  },
  obesity_1: {
    stroke: '#DC2626',
    text: 'text-[#B91C1C]',
    bg: 'bg-[#FEE2E2]',
    border: 'border-[#DC2626]/25',
  },
  obesity_2: {
    stroke: '#991B1B',
    text: 'text-[#7F1D1D]',
    bg: 'bg-[#FEE2E2]',
    border: 'border-[#991B1B]/25',
  },
};

export function BmiGauge({
  bmi,
  statusKey,
  statusLabel,
  compact = false,
  stackedCompact = false,
}: BmiGaugeProps) {
  const normalized = useMemo(() => {
    const clamped = Math.min(40, Math.max(15, bmi));
    return (clamped - 15) / (40 - 15);
  }, [bmi]);

  const palette = STATUS_COLORS[statusKey];

  // Calibrated full-width SVG semi-elliptical architectural gauge
  if (stackedCompact) {
    const cx = 180;
    const cy = 112;
    const rx = 156;
    const ry = 90;

    const angleRad = Math.PI * (1 - normalized);
    const markerX = cx + rx * Math.cos(angleRad);
    const markerY = cy - ry * Math.sin(angleRad);

    const wideArc = (bmiStart: number, bmiEnd: number) => {
      const t1 = (bmiStart - 15) / 25;
      const t2 = (bmiEnd - 15) / 25;
      const a1 = Math.PI * (1 - t1);
      const a2 = Math.PI * (1 - t2);
      const x1 = cx + rx * Math.cos(a1);
      const y1 = cy - ry * Math.sin(a1);
      const x2 = cx + rx * Math.cos(a2);
      const y2 = cy - ry * Math.sin(a2);
      return `M ${x1.toFixed(2)} ${y1.toFixed(2)} A ${rx} ${ry} 0 0 1 ${x2.toFixed(2)} ${y2.toFixed(2)}`;
    };

    return (
      <div className="relative w-full flex flex-col items-center select-none" dir="ltr">
        <svg
          viewBox="0 0 360 124"
          className="w-full max-w-[240px] sm:max-w-[380px] h-auto overflow-visible"
          role="img"
          aria-label={`شاخص توده بدنی ${bmi}`}
        >
          {/* Outer subtle architectural halo */}
          <path
            d={wideArc(15, 40)}
            fill="none"
            stroke="#0F1B18"
            strokeOpacity="0.045"
            strokeWidth="16"
            strokeLinecap="round"
          />

          {/* Calibrated 4 clinical BMI zone segments */}
          <path d={wideArc(15, 18.2)} fill="none" stroke="#4F7CAC" strokeOpacity="0.22" strokeWidth="10" strokeLinecap="round" />
          <path d={wideArc(18.8, 24.7)} fill="none" stroke="#0A6650" strokeOpacity="0.24" strokeWidth="10" strokeLinecap="round" />
          <path d={wideArc(25.3, 29.7)} fill="none" stroke="#D97706" strokeOpacity="0.25" strokeWidth="10" strokeLinecap="round" />
          <path d={wideArc(30.3, 40)} fill="none" stroke="#DC2626" strokeOpacity="0.22" strokeWidth="10" strokeLinecap="round" />

          {/* Active progress arc */}
          <path
            d={wideArc(15, Math.min(40, Math.max(15.3, bmi)))}
            fill="none"
            stroke={palette.stroke}
            strokeWidth="10"
            strokeLinecap="round"
            className="transition-all duration-500 ease-[cubic-bezier(0.16,1,0.3,1)]"
          />

          {/* Integrated SVG center typography for rock-solid positioning across all viewports */}
          <text
            x={cx}
            y={cy - 44}
            textAnchor="middle"
            className="fill-[#52635E] text-[10.5px] font-medium"
          >
            شاخص توده بدنی (BMI)
          </text>
          <text
            x={cx}
            y={cy - 10}
            textAnchor="middle"
            className="fill-[#0F1B18] text-[31px] font-extrabold tabular-nums"
          >
            {formatPersianDecimal(bmi)}
          </text>

          {/* Animated precision indicator dot */}
          <g
            style={{
              transform: `translate(${markerX}px, ${markerY}px)`,
              transition: 'transform 520ms cubic-bezier(0.16, 1, 0.3, 1)',
            }}
          >
            <circle r="13" fill={palette.stroke} fillOpacity="0.16" />
            <circle r="8.5" fill="#FFFFFF" stroke={palette.stroke} strokeWidth="3" />
            <circle r="2.8" fill={palette.stroke} />
          </g>
        </svg>

        <div className="mt-[-12px] flex justify-center" dir="rtl">
          <span
            className={`inline-flex items-center px-3 py-0.5 rounded-lg border text-[11px] font-bold ${palette.bg} ${palette.border} ${palette.text}`}
          >
            {statusLabel}
          </span>
        </div>
      </div>
    );
  }

  // Standard / compact semicircular mode
  const cx = 140;
  const cy = 128;
  const r = 102;
  const angleRad = Math.PI * (1 - normalized);
  const markerX = cx + r * Math.cos(angleRad);
  const markerY = cy - r * Math.sin(angleRad);

  const arcSegment = (bmiStart: number, bmiEnd: number) => {
    const t1 = (bmiStart - 15) / 25;
    const t2 = (bmiEnd - 15) / 25;
    const a1 = Math.PI * (1 - t1);
    const a2 = Math.PI * (1 - t2);
    const x1 = cx + r * Math.cos(a1);
    const y1 = cy - r * Math.sin(a1);
    const x2 = cx + r * Math.cos(a2);
    const y2 = cy - r * Math.sin(a2);
    return `M ${x1.toFixed(2)} ${y1.toFixed(2)} A ${r} ${r} 0 0 1 ${x2.toFixed(2)} ${y2.toFixed(2)}`;
  };

  return (
    <div
      className={`relative flex flex-col items-center select-none ${compact ? 'w-[132px] shrink-0 pt-0 pb-0' : 'pt-1 pb-2'}`}
      dir="ltr"
    >
      <svg
        viewBox="0 0 280 150"
        className={`w-full overflow-visible ${compact ? 'max-w-[132px]' : 'max-w-[268px]'}`}
        role="img"
        aria-label={`شاخص توده بدنی ${bmi}`}
      >
        <path d={arcSegment(15, 18.2)} fill="none" stroke="#4F7CAC" strokeOpacity="0.22" strokeWidth="10" strokeLinecap="round" />
        <path d={arcSegment(18.8, 24.7)} fill="none" stroke="#0A6650" strokeOpacity="0.24" strokeWidth="10" strokeLinecap="round" />
        <path d={arcSegment(25.3, 29.7)} fill="none" stroke="#D97706" strokeOpacity="0.25" strokeWidth="10" strokeLinecap="round" />
        <path d={arcSegment(30.3, 40)} fill="none" stroke="#DC2626" strokeOpacity="0.22" strokeWidth="10" strokeLinecap="round" />
        <path
          d={arcSegment(15, Math.min(40, Math.max(15.3, bmi)))}
          fill="none"
          stroke={palette.stroke}
          strokeWidth="10"
          strokeLinecap="round"
          className="transition-all duration-500 ease-[cubic-bezier(0.16,1,0.3,1)]"
        />
        <g
          style={{
            transform: `translate(${markerX}px, ${markerY}px)`,
            transition: 'transform 520ms cubic-bezier(0.16, 1, 0.3, 1)',
          }}
        >
          <circle r="10" fill="#FFFFFF" stroke={palette.stroke} strokeWidth="3.2" />
          <circle r="3" fill={palette.stroke} />
        </g>
      </svg>

      <div className={`${compact ? 'mt-[-42px]' : 'mt-[-58px]'} flex flex-col items-center text-center`} dir="rtl">
        <span className={`${compact ? 'text-[9.5px]' : 'text-[10.5px]'} font-medium text-[#52635E]`}>شاخص توده بدنی</span>
        <AnimatedNumber
          value={bmi}
          decimals={1}
          className={`mt-0.5 font-bold leading-none tracking-tight text-[#0F1B18] ${
            compact ? 'text-[22px]' : 'text-[36px]'
          }`}
        />
        <span
          className={`mt-1 inline-flex items-center px-2 py-0.5 rounded-lg border font-semibold ${
            compact ? 'text-[10px]' : 'text-[11.5px]'
          } ${palette.bg} ${palette.border} ${palette.text}`}
        >
          {statusLabel}
        </span>
      </div>
    </div>
  );
}
