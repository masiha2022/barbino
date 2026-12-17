import {
  ArrowLeft,
  Award,
  Calendar,
  Check,
  Download,
  QrCode,
  Share2,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { trackFunnelEvent } from '../utils/analyticsClient';
import {
  BodyAnalysisResult,
  BodyInput,
  computeTrajectory,
  formatPersianDecimal,
  STRESS_LABELS,
  toPersianDigits,
  TrajectoryPace,
  WeightHistoryEntry,
} from '../utils/bodyAnalysis';
import { triggerHaptic } from '../utils/haptics';
import { buildChallengeCaption, IncomingChallenge } from '../utils/shareLink';
import { generateAndDownloadStoryCard } from '../utils/storyCard';
import {
  APP_THEMES,
  AppThemeKey,
  applyThemeToDocument,
  loadSavedDarkMode,
  loadSavedTheme,
  saveThemePreference,
} from '../utils/theme';
import { AnimatedNumber } from './AnimatedNumber';
import { BmiGauge } from './BmiGauge';
import { LeadCaptureBox } from './LeadCaptureBox';
import { WellnessTipCard } from './WellnessTipCard';

interface ResultViewProps {
  input: BodyInput;
  result: BodyAnalysisResult;
  phone?: string;
  leadStatus?: 'none' | 'online' | 'offline';
  history?: WeightHistoryEntry[];
  incomingChallenge?: IncomingChallenge | null;
  onSaveHistory?: () => void;
  onClearHistory?: () => void;
  onOpenTools?: (initialTab?: 'meals' | 'habits' | 'stress' | 'birthday') => void;
}

type ReportTab = 'composition' | 'trajectory' | 'before_after';

const PACE_OPTIONS: { key: TrajectoryPace; label: string }[] = [
  { key: 'gentle', label: 'آرام' },
  { key: 'balanced', label: 'استاندارد' },
  { key: 'focused', label: 'متمرکز' },
];

const REPORT_TABS: { key: ReportTab; label: string }[] = [
  { key: 'composition', label: 'آنالیز بدن' },
  { key: 'trajectory', label: 'مسیر آینده' },
  { key: 'before_after', label: 'قبل و بعد' },
];

const THEME_KEYS: AppThemeKey[] = ['mineral', 'barbie', 'athletic'];

export function ResultView({
  input,
  result,
  incomingChallenge,
  onOpenTools,
}: ResultViewProps) {
  const [storyStatus, setStoryStatus] = useState<'idle' | 'creating' | 'done'>('idle');
  const [challengeCopied, setChallengeCopied] = useState(false);
  const [showShareModal, setShowShareModal] = useState(false);
  const [activeReportTab, setActiveReportTab] = useState<ReportTab>('composition');
  const [pace, setPace] = useState<TrajectoryPace>('balanced');
  const [themeKey, setThemeKey] = useState<AppThemeKey>(() => loadSavedTheme());
  const [showCelebration, setShowCelebration] = useState(
    () => result.excessOverCeilingKg === 0 && result.underweightDeficitKg === 0
  );

  useEffect(() => {
    if (!showCelebration) return;
    const t = setTimeout(() => setShowCelebration(false), 2400);
    return () => clearTimeout(t);
  }, [showCelebration]);

  const minSimWeight = Math.max(46, Math.round(result.idealMinKg - 2));
  const maxSimWeight = Math.min(180, Math.round(Math.max(input.weightKg + 4, result.optimalWeightKg + 18)));
  const [simTargetWeight, setSimTargetWeight] = useState<number>(() =>
    Math.min(maxSimWeight, Math.max(minSimWeight, Math.round(result.optimalWeightKg)))
  );

  const clampedSimWeight = Math.min(maxSimWeight, Math.max(minSimWeight, simTargetWeight));
  const heightM = input.heightCm / 100;
  const simBmi = Math.round((clampedSimWeight / (heightM * heightM)) * 10) / 10;
  const simWeightDiff = Math.round((input.weightKg - clampedSimWeight) * 10) / 10;
  const simWaistDelta =
    simWeightDiff > 0.4
      ? Math.max(1, Math.round(simWeightDiff * 0.85))
      : simWeightDiff < -0.4
        ? -Math.max(1, Math.round(Math.abs(simWeightDiff) * 0.65))
        : 0;
  const simWeeks =
    Math.abs(simWeightDiff) >= 0.5
      ? Math.max(2, Math.ceil((Math.abs(simWeightDiff) / 0.68) * 1.08))
      : 0;

  const activeTheme = APP_THEMES[themeKey];

  const trajectory = useMemo(
    () => computeTrajectory(input, result, pace),
    [input, result, pace]
  );

  const handleSelectTheme = (next: AppThemeKey) => {
    triggerHaptic(6);
    setThemeKey(next);
    saveThemePreference(next);
    applyThemeToDocument(next, loadSavedDarkMode());
  };

  const handleDownloadStory = async () => {
    if (storyStatus === 'creating') return;
    setStoryStatus('creating');
    triggerHaptic(10);
    trackFunnelEvent('story_download');
    try {
      await generateAndDownloadStoryCard(input, result, themeKey);
      setStoryStatus('done');
      setTimeout(() => setStoryStatus('idle'), 2000);
    } catch {
      setStoryStatus('idle');
    }
  };

  const handleShareChallenge = async () => {
    triggerHaptic(8);
    const caption = buildChallengeCaption(
      result.metabolicAge,
      input.age,
      result.bodyScore,
      input.goal,
      result.rank.title
    );
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'چالش سن متابولیک همیشه باربی‌باش',
          text: caption,
        });
        return;
      } catch {
        // Fallback to clipboard copy
      }
    }
    try {
      await navigator.clipboard.writeText(caption);
      setChallengeCopied(true);
      setTimeout(() => setChallengeCopied(false), 2000);
    } catch {
      // Clipboard may be restricted
    }
  };

  // Spectrum bar coordinates
  const scaleMin = Math.max(40, Math.min(result.idealMinKg - 10, input.weightKg - 6));
  const scaleMax = Math.min(185, Math.max(result.idealMaxKg + 16, input.weightKg + 6));
  const span = Math.max(10, scaleMax - scaleMin);

  const idealStartPct = ((result.idealMinKg - scaleMin) / span) * 100;
  const idealWidthPct = ((result.idealMaxKg - result.idealMinKg) / span) * 100;
  const optimalPct = ((result.optimalWeightKg - scaleMin) / span) * 100;
  const currentPct = ((input.weightKg - scaleMin) / span) * 100;

  // Smooth trajectory SVG coordinates
  const trajW = 340;
  const trajH = 82;
  const padX = 18;
  const padY = 14;

  const trajCoords = useMemo(() => {
    const pts = trajectory.points;
    const weights = pts.map((p) => p.weightKg);
    const minW = Math.min(...weights) - 0.8;
    const maxW = Math.max(...weights) + 0.8;
    const wSpan = Math.max(1.5, maxW - minW);
    return pts.map((p, idx) => {
      const x = padX + ((trajW - padX * 2) * idx) / Math.max(1, pts.length - 1);
      const y = trajH - padY - ((p.weightKg - minW) / wSpan) * (trajH - padY * 2);
      return { x, y, ...p };
    });
  }, [trajectory.points]);

  const trajLineD = useMemo(() => {
    if (trajCoords.length === 0) return '';
    if (trajCoords.length === 1) return `M ${trajCoords[0].x} ${trajCoords[0].y}`;
    let d = `M ${trajCoords[0].x.toFixed(1)} ${trajCoords[0].y.toFixed(1)}`;
    for (let i = 0; i < trajCoords.length - 1; i++) {
      const curr = trajCoords[i];
      const next = trajCoords[i + 1];
      const midX = ((curr.x + next.x) / 2).toFixed(1);
      d += ` C ${midX} ${curr.y.toFixed(1)}, ${midX} ${next.y.toFixed(1)}, ${next.x.toFixed(1)} ${next.y.toFixed(1)}`;
    }
    return d;
  }, [trajCoords]);

  const trajAreaD =
    trajCoords.length > 0
      ? `${trajLineD} L ${trajCoords[trajCoords.length - 1].x.toFixed(1)} ${trajH} L ${trajCoords[0].x.toFixed(1)} ${trajH} Z`
      : '';

  const leanSharePct = Math.round(
    (result.leanMassKg / Math.max(1, result.leanMassKg + result.fatMassKg)) * 100
  );
  const fatSharePct = Math.max(5, 100 - leanSharePct);

  const metabolicDelta = result.metabolicAgeDelta;
  const metabolicBadge =
    metabolicDelta < 0
      ? {
          text: `${toPersianDigits(Math.abs(metabolicDelta))} سال جوان‌تر`,
          cls: 'bg-[#E4F3EE] text-[#0A6650]',
        }
      : metabolicDelta === 0
        ? {
            text: 'هم‌تراز با سن تقویمی',
            cls: 'bg-[#EFF3F1] text-[#52635E]',
          }
        : {
            text: `${toPersianDigits(metabolicDelta)} سال بالاتر`,
            cls: 'bg-[#FEF3C7] text-[#B45309]',
          };

  const visceralColor =
    result.visceralFatGrade <= 9
      ? 'bg-[#0A6650]'
      : result.visceralFatGrade <= 14
        ? 'bg-[#D97706]'
        : 'bg-[#DC2626]';

  // Miniature dual-silhouette waist geometry for Before / After simulator
  const currentExp = Math.max(-0.14, Math.min(1.0, (result.bmi - 21.5) / 14));
  const simExp = Math.max(-0.14, Math.min(1.0, (simBmi - 21.5) / 14));

  const buildMiniTorso = (expVal: number) => {
    const sh = 17 + Math.max(0, expVal) * 2.5;
    const wa = 9.5 + expVal * 8.2;
    const hi = 15 + expVal * 6.0;
    return `M ${30 - sh} 22 C ${30 - sh - 2} 34, ${30 - wa - 1} 43, ${30 - wa} 52 C ${30 - wa} 60, ${30 - hi} 68, ${30 - hi + 1} 80 L 25 108 L 28 108 L 30 78 L 32 108 L 35 108 L ${30 + hi - 1} 80 C ${30 + hi} 68, ${30 + wa} 60, ${30 + wa} 52 C ${30 + wa + 1} 43, ${30 + sh + 2} 34, ${30 + sh} 22 Z`;
  };

  return (
    <div className="relative h-full min-h-0 flex flex-col justify-between gap-1.5 sm:gap-4 pb-0 sm:pb-4 animate-fade-slide-up select-none overflow-hidden sm:overflow-visible">
      {showCelebration && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-x-0 top-14 z-40 flex justify-center gap-3 animate-fade-slide-up"
        >
          {['✨', '🌟', '💚', '✨'].map((sym, idx) => (
            <span key={idx} className="text-[16px] sm:text-[20px] opacity-85 animate-bounce">
              {sym}
            </span>
          ))}
        </div>
      )}
      {/* Top & Middle Report Bento */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-1.5 sm:gap-4 items-stretch min-h-0">
        {/* Bento Cell A: Hero BMI Gauge & Body Equilibrium Spectrum */}
        <div className="md:col-span-5 bg-white rounded-2xl border border-[#0F1B18]/[0.07] shadow-[0_2px_16px_-6px_rgba(15,27,24,0.06)] px-3 sm:px-5 py-2 sm:py-4 flex flex-col justify-between">
          <BmiGauge
            bmi={result.bmi}
            statusKey={result.statusKey}
            statusLabel={result.statusLabel}
            stackedCompact
          />

          <div className="mt-1 sm:mt-2 pt-1.5 sm:pt-2.5 border-t border-[#0F1B18]/[0.06] flex flex-wrap items-center justify-between gap-1.5">
            <div className="min-w-0">
              {result.excessOverCeilingKg > 0 ? (
                <div className="flex items-baseline gap-1">
                  <span className="text-[10.5px] sm:text-[12px] font-medium text-[#52635E]">
                    اضافه وزن
                  </span>
                  <AnimatedNumber
                    value={result.excessOverCeilingKg}
                    decimals={1}
                    className="text-[16px] sm:text-[22px] font-extrabold text-[#C6721D] leading-none"
                  />
                  <span className="text-[10.5px] sm:text-[12px] font-semibold text-[#C6721D]">
                    کیلوگرم
                  </span>
                </div>
              ) : result.underweightDeficitKg > 0 ? (
                <div className="flex items-baseline gap-1">
                  <span className="text-[10.5px] sm:text-[12px] font-medium text-[#52635E]">
                    کمبود وزن
                  </span>
                  <AnimatedNumber
                    value={result.underweightDeficitKg}
                    decimals={1}
                    className="text-[16px] sm:text-[22px] font-extrabold text-[#39628E] leading-none"
                  />
                  <span className="text-[10.5px] sm:text-[12px] font-semibold text-[#39628E]">
                    کیلوگرم
                  </span>
                </div>
              ) : (
                <span className="text-[13px] sm:text-[15px] font-extrabold text-[#0A6650]">
                  تعادل استاندارد اندام
                </span>
              )}
            </div>

            <div className="text-[10px] sm:text-[11.5px] text-[#52635E] tabular-nums shrink-0 flex items-center gap-1 bg-[#F4F8F6] px-2 py-0.5 sm:py-1 rounded-lg">
              <Calendar className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-[#0A6650]" />
              {result.phaseOneKg > 0 ? (
                <span>
                  گام اول ({formatPersianDecimal(result.phaseOneKg)} ک‌گ):{' '}
                  <strong className="text-[#0A6650]">{result.phaseOneJalaliDate}</strong>
                </span>
              ) : (
                <span>
                  وزن طلایی:{' '}
                  <strong className="text-[#0A6650]">
                    {formatPersianDecimal(result.optimalWeightKg)} ک‌گ
                  </strong>
                </span>
              )}
            </div>
          </div>

          <div className="mt-1.5 sm:mt-2.5">
            <div className="relative h-1.5 sm:h-2 rounded-full bg-[#ECF2F0] overflow-visible" dir="ltr">
              <div
                className="absolute top-0 bottom-0 rounded-full bg-[#0A6650]/22 transition-all duration-500"
                style={{
                  left: `${idealStartPct}%`,
                  width: `${idealWidthPct}%`,
                }}
              />
              <div
                className="absolute -top-0.5 w-0.5 h-2.5 sm:h-3 bg-[#0A6650] rounded-full transition-all duration-500"
                style={{ left: `${optimalPct}%` }}
              />
              <div
                className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-3 h-3 sm:w-3.5 sm:h-3.5 rounded-full bg-white border-[2.5px] border-[#0F1B18] shadow-sm transition-all duration-500"
                style={{ left: `${Math.min(98, Math.max(2, currentPct))}%` }}
              />
            </div>
            <div className="mt-1 flex items-center justify-between text-[9.5px] sm:text-[11px] text-[#52635E] tabular-nums">
              <span>
                بازه سلامت: {toPersianDigits(result.idealMinKg)} تا{' '}
                {toPersianDigits(result.idealMaxKg)} ک‌گ
              </span>
              <span className="font-semibold text-[#0F1B18]">
                فعلی: {formatPersianDecimal(input.weightKg)} ک‌گ
              </span>
            </div>
          </div>
        </div>

        {/* Bento Cell B: Focused 3-Tab Body Report Analysis */}
        <div className="md:col-span-7 bg-white rounded-2xl border border-[#0F1B18]/[0.07] shadow-[0_2px_16px_-6px_rgba(15,27,24,0.05)] p-2 sm:p-4 flex flex-col justify-between animate-stagger-1">
          <div className="grid grid-cols-3 gap-1 bg-[#EFF3F1] p-0.5 sm:p-1 rounded-xl mb-1.5 sm:mb-3 shrink-0">
            {REPORT_TABS.map((tab) => {
              const active = activeReportTab === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => {
                    triggerHaptic(6);
                    setActiveReportTab(tab.key);
                  }}
                  className={`min-h-[26px] sm:min-h-[34px] px-1.5 rounded-lg text-[10.5px] sm:text-[12px] font-bold transition-all whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-white text-[#0A6650] shadow-[0_1px_4px_rgba(15,27,24,0.08)]'
                      : 'text-[#52635E] hover:text-[#0F1B18]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {/* TAB 1: Body Composition, Rank & Peer Comparison */}
          {activeReportTab === 'composition' && (
            <div className="space-y-1.5 sm:space-y-2.5 flex-1 flex flex-col justify-between">
              <div className="rounded-xl bg-[#F6F9F8] border border-[#0F1B18]/[0.05] px-2.5 py-1.5 sm:p-3 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <div className="w-8 h-8 sm:w-11 sm:h-11 rounded-lg sm:rounded-xl bg-[#0A6650] text-white flex flex-col items-center justify-center shrink-0 tabular-nums shadow-xs">
                    <span className="text-[13px] sm:text-[16px] font-extrabold leading-none">
                      {toPersianDigits(result.bodyScore)}
                    </span>
                    <span className="text-[8px] sm:text-[9px] text-white/75">از ۱۰۰</span>
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-[11px] sm:text-[12px] font-extrabold text-[#0F1B18] truncate">
                        {result.rank.title}
                      </span>
                      <span className="text-[9px] sm:text-[10px] font-bold text-[#0A6650] bg-[#E4F3EE] px-1.5 py-0.5 rounded-md shrink-0 tabular-nums">
                        برتر از {toPersianDigits(result.peerPercentile)}٪ هم‌سن‌ها
                      </span>
                    </div>
                    <span className="text-[9.5px] sm:text-[10.5px] text-[#52635E] tabular-nums block truncate">
                      خالص {formatPersianDecimal(result.leanMassKg)} · چربی{' '}
                      {formatPersianDecimal(result.fatMassKg)} ک‌گ
                    </span>
                  </div>
                </div>

                <div className="w-20 sm:w-36 shrink-0">
                  <div className="h-2 rounded-full bg-[#E3EBE7] overflow-hidden flex" dir="ltr">
                    <div
                      className="h-full bg-[#0A6650] transition-all duration-500"
                      style={{ width: `${leanSharePct}%` }}
                    />
                    <div
                      className="h-full bg-[#D97706]/80 transition-all duration-500"
                      style={{ width: `${fatSharePct}%` }}
                    />
                  </div>
                  <div className="mt-0.5 flex items-center justify-between text-[9px] sm:text-[10px] text-[#52635E] tabular-nums">
                    <span className="text-[#0A6650] font-semibold">
                      {toPersianDigits(leanSharePct)}٪
                    </span>
                    <span className="text-[#B45309] font-semibold">
                      {toPersianDigits(fatSharePct)}٪
                    </span>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-1.5 sm:gap-2">
                <div className="rounded-xl border border-[#0F1B18]/[0.06] bg-white p-2 sm:p-2.5">
                  <span className="block text-[10px] sm:text-[10.5px] font-medium text-[#52635E]">
                    درصد چربی بدن
                  </span>
                  <div className="mt-0.5 flex items-baseline gap-1">
                    <AnimatedNumber
                      value={result.estimatedBodyFatPct}
                      decimals={1}
                      className="text-[15px] sm:text-[18px] font-extrabold text-[#0F1B18]"
                    />
                    <span className="text-[10px] font-semibold text-[#52635E]">٪</span>
                  </div>
                  <span className="hidden sm:block mt-0.5 text-[9.5px] text-[#647570] truncate">
                    {result.bodyFatMethodLabel}
                  </span>
                </div>

                <div className="rounded-xl border border-[#0F1B18]/[0.06] bg-white p-2 sm:p-2.5">
                  <span className="block text-[10px] sm:text-[10.5px] font-medium text-[#52635E]">
                    عضله اسکلتی
                  </span>
                  <div className="mt-0.5 flex items-baseline gap-1">
                    <AnimatedNumber
                      value={result.skeletalMuscleKg}
                      decimals={1}
                      className="text-[15px] sm:text-[18px] font-extrabold text-[#0A6650]"
                    />
                    <span className="text-[10px] font-semibold text-[#52635E]">ک‌گ</span>
                  </div>
                  <span className="hidden sm:block mt-0.5 text-[9.5px] text-[#647570] tabular-nums">
                    {formatPersianDecimal(result.skeletalMusclePct, 1)}٪ از وزن کل
                  </span>
                </div>

                <div className="rounded-xl border border-[#0F1B18]/[0.06] bg-white p-2 sm:p-2.5">
                  <span className="block text-[10px] sm:text-[10.5px] font-medium text-[#52635E]">
                    سن متابولیک
                  </span>
                  <div className="mt-0.5 flex items-baseline justify-between gap-1">
                    <span className="text-[15px] sm:text-[18px] font-extrabold text-[#0F1B18] tabular-nums">
                      {toPersianDigits(result.metabolicAge)} سال
                    </span>
                    <span
                      className={`px-1.5 py-0.5 rounded text-[9px] font-bold tabular-nums ${metabolicBadge.cls}`}
                    >
                      {metabolicBadge.text}
                    </span>
                  </div>
                </div>

                <div className="rounded-xl border border-[#0F1B18]/[0.06] bg-white p-2 sm:p-2.5">
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-[10px] sm:text-[10.5px] font-medium text-[#52635E]">
                      چربی احشایی
                    </span>
                    <span className="text-[9.5px] font-bold text-[#0F1B18] tabular-nums">
                      BRI {formatPersianDecimal(result.bodyRoundnessIndex, 1)}
                    </span>
                  </div>
                  <div className="mt-0.5 flex items-center gap-2">
                    <span className="text-[15px] sm:text-[18px] font-extrabold text-[#0F1B18] tabular-nums">
                      {toPersianDigits(result.visceralFatGrade)}
                    </span>
                    <div className="flex-1 h-1.5 rounded-full bg-[#EFF3F1] overflow-hidden" dir="ltr">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${visceralColor}`}
                        style={{ width: `${(result.visceralFatGrade / 20) * 100}%` }}
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: Interactive Future Trajectory Simulator */}
          {activeReportTab === 'trajectory' && (
            <div className="space-y-1.5 sm:space-y-3 flex-1 flex flex-col justify-between">
              <div className="flex flex-wrap items-center justify-between gap-1.5">
                <div className="flex items-center gap-0.5 bg-[#EFF3F1] p-0.5 rounded-lg sm:rounded-xl">
                  {PACE_OPTIONS.map((opt) => {
                    const active = pace === opt.key;
                    return (
                      <button
                        key={opt.key}
                        type="button"
                        onClick={() => {
                          triggerHaptic(6);
                          setPace(opt.key);
                        }}
                        className={`min-h-[24px] sm:min-h-[30px] px-2.5 sm:px-3 rounded-md sm:rounded-lg text-[10px] sm:text-[11px] font-bold transition-all cursor-pointer ${
                          active
                            ? 'bg-[#0A6650] text-white shadow-xs'
                            : 'text-[#52635E] hover:text-[#0F1B18]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>

                <div className="text-[10px] sm:text-[11.5px] font-bold text-[#0A6650] tabular-nums bg-[#E4F3EE] px-2.5 py-0.5 sm:py-1 rounded-lg">
                  {trajectory.totalWeeks > 0
                    ? `${toPersianDigits(trajectory.totalWeeks)} هفته (${trajectory.targetJalaliDate})`
                    : trajectory.targetJalaliDate}
                </div>
              </div>

              <div className="rounded-xl bg-[#F6F9F8] border border-[#0F1B18]/[0.05] px-2.5 py-1.5 sm:p-3">
                <svg
                  viewBox={`0 0 ${trajW} ${trajH}`}
                  className="w-full h-14 sm:h-20 overflow-visible"
                  role="img"
                  aria-label="نمودار مسیر رسیدن به وزن طلایی"
                >
                  <defs>
                    <linearGradient id="trajAreaGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#0A6650" stopOpacity="0.22" />
                      <stop offset="100%" stopColor="#0A6650" stopOpacity="0.01" />
                    </linearGradient>
                  </defs>

                  <line
                    x1={padX}
                    y1={padY}
                    x2={trajW - padX}
                    y2={padY}
                    stroke="#0F1B18"
                    strokeOpacity="0.06"
                    strokeDasharray="3 3"
                  />
                  <line
                    x1={padX}
                    y1={trajH - padY}
                    x2={trajW - padX}
                    y2={trajH - padY}
                    stroke="#0F1B18"
                    strokeOpacity="0.06"
                    strokeDasharray="3 3"
                  />

                  {trajAreaD && <path d={trajAreaD} fill="url(#trajAreaGrad)" />}
                  {trajLineD && (
                    <path
                      d={trajLineD}
                      fill="none"
                      stroke="#0A6650"
                      strokeWidth="2.4"
                      strokeLinecap="round"
                    />
                  )}

                  {trajCoords.map((pt, i) => {
                    if (i !== 0 && i !== trajCoords.length - 1) return null;
                    const isEnd = i === trajCoords.length - 1;
                    return (
                      <g key={i}>
                        <circle
                          cx={pt.x}
                          cy={pt.y}
                          r={isEnd ? 4.5 : 3.5}
                          fill={isEnd ? '#0A6650' : '#FFFFFF'}
                          stroke="#0A6650"
                          strokeWidth="2"
                        />
                        <text
                          x={pt.x}
                          y={Math.max(10, pt.y - 8)}
                          textAnchor={isEnd ? 'end' : 'start'}
                          className="fill-[#0F1B18] text-[9.5px] font-bold tabular-nums"
                        >
                          {formatPersianDecimal(pt.weightKg)} ک‌گ
                        </text>
                      </g>
                    );
                  })}
                </svg>
              </div>

              <div className="grid grid-cols-2 gap-1.5 sm:gap-2 tabular-nums">
                <div className="rounded-xl border border-[#0F1B18]/[0.06] px-2.5 py-1.5 sm:p-2.5">
                  <span className="block text-[9.5px] sm:text-[10px] text-[#52635E]">
                    کالری و سرعت مسیر
                  </span>
                  <span className="block text-[11.5px] sm:text-[13px] font-extrabold text-[#0F1B18]">
                    {toPersianDigits(trajectory.dailyCalories)} کالری ·{' '}
                    {trajectory.weeklyRateKg > 0
                      ? `${formatPersianDecimal(trajectory.weeklyRateKg, 2)} ک‌گ/هفته`
                      : 'تثبیت'}
                  </span>
                </div>

                <div className="rounded-xl border border-[#0F1B18]/[0.06] px-2.5 py-1.5 sm:p-2.5">
                  <span className="block text-[9.5px] sm:text-[10px] text-[#52635E]">
                    کاهش سایز و استرس
                  </span>
                  <span className="block text-[11.5px] sm:text-[13px] font-extrabold text-[#0A6650] truncate">
                    {result.estimatedWaistReductionCm > 0
                      ? `${toPersianDigits(result.estimatedWaistReductionCm)}− سم کمر`
                      : STRESS_LABELS[input.stressLevel ?? 'moderate']}
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: Interactive Before / After Target Weight Simulator */}
          {activeReportTab === 'before_after' && (
            <div className="space-y-1.5 sm:space-y-2.5 flex-1 flex flex-col justify-between">
              <div className="rounded-xl bg-[#F6F9F8] border border-[#0F1B18]/[0.05] px-3 py-2 flex items-center justify-around gap-2">
                {/* Current Silhouette */}
                <div className="flex flex-col items-center">
                  <span className="text-[9.5px] sm:text-[10.5px] font-semibold text-[#647570]">
                    امروز ({formatPersianDecimal(input.weightKg)} ک‌گ)
                  </span>
                  <svg viewBox="0 0 60 112" className="w-14 h-20 sm:w-16 sm:h-24">
                    <circle cx="30" cy="11" r="6.5" fill="rgba(217,119,6,0.16)" stroke="#D97706" strokeWidth="1.4" />
                    <path
                      d={buildMiniTorso(currentExp)}
                      fill="rgba(217,119,6,0.16)"
                      stroke="#D97706"
                      strokeWidth="1.4"
                      strokeLinejoin="round"
                    />
                  </svg>
                </div>

                <div className="flex flex-col items-center gap-0.5 text-center tabular-nums">
                  <span className="text-[14px] sm:text-[18px] font-extrabold text-[#0A6650]">←</span>
                  <span className="px-2 py-0.5 rounded-md bg-[#E4F3EE] text-[#0A6650] text-[9.5px] sm:text-[10.5px] font-extrabold">
                    {simWeightDiff > 0
                      ? `${formatPersianDecimal(simWeightDiff)}− ک‌گ`
                      : simWeightDiff < 0
                        ? `${formatPersianDecimal(Math.abs(simWeightDiff))}+ ک‌گ`
                        : 'تعادل'}
                  </span>
                </div>

                {/* Simulated Target Silhouette */}
                <div className="flex flex-col items-center">
                  <span className="text-[9.5px] sm:text-[10.5px] font-bold text-[#0A6650]">
                    هدف ({formatPersianDecimal(clampedSimWeight)} ک‌گ)
                  </span>
                  <svg viewBox="0 0 60 112" className="w-14 h-20 sm:w-16 sm:h-24">
                    <circle cx="30" cy="11" r="6.5" fill="rgba(10,102,80,0.18)" stroke="#0A6650" strokeWidth="1.5" />
                    <path
                      d={buildMiniTorso(simExp)}
                      fill="rgba(10,102,80,0.18)"
                      stroke="#0A6650"
                      strokeWidth="1.5"
                      strokeLinejoin="round"
                      className="transition-all duration-150"
                    />
                  </svg>
                </div>
              </div>

              {/* Interactive Weight Slider */}
              <div className="px-1">
                <div className="flex items-center justify-between text-[10px] sm:text-[11px] font-bold text-[#0F1B18] mb-1 tabular-nums">
                  <span>شبیه‌ساز وزن هدف را حرکت دهید:</span>
                  <span className="text-[#0A6650]">{formatPersianDecimal(clampedSimWeight)} کیلوگرم</span>
                </div>
                <input
                  type="range"
                  aria-label="اسلایدر وزن قبل و بعد"
                  min={minSimWeight}
                  max={maxSimWeight}
                  step={0.5}
                  value={clampedSimWeight}
                  onChange={(e) => {
                    const nextVal = Number(e.target.value);
                    setSimTargetWeight(nextVal);
                    if (Math.abs(nextVal - result.optimalWeightKg) <= 0.6) {
                      setShowCelebration(true);
                    }
                  }}
                  style={{
                    background: `linear-gradient(to left, var(--accent) 0%, var(--accent) ${Math.round(
                      ((clampedSimWeight - minSimWeight) / Math.max(1, maxSimWeight - minSimWeight)) * 100
                    )}%, #DCE5E1 ${Math.round(
                      ((clampedSimWeight - minSimWeight) / Math.max(1, maxSimWeight - minSimWeight)) * 100
                    )}%, #DCE5E1 100%)`,
                  }}
                  className="barbi-slider"
                />
              </div>

              {/* Live Simulated Outcomes */}
              <div className="grid grid-cols-3 gap-1.5 text-center tabular-nums">
                <div className="rounded-xl border border-[#0F1B18]/[0.06] py-1.5 px-1">
                  <span className="block text-[9px] sm:text-[10px] text-[#52635E]">BMI شبیه‌سازی</span>
                  <strong className="text-[12px] sm:text-[13px] font-extrabold text-[#0F1B18]">
                    {formatPersianDecimal(simBmi)}
                  </strong>
                </div>
                <div className="rounded-xl border border-[#0F1B18]/[0.06] py-1.5 px-1">
                  <span className="block text-[9px] sm:text-[10px] text-[#52635E]">تغییر دور کمر</span>
                  <strong className="text-[12px] sm:text-[13px] font-extrabold text-[#0A6650]">
                    {simWaistDelta > 0
                      ? `${toPersianDigits(simWaistDelta)}− سم`
                      : simWaistDelta < 0
                        ? `${toPersianDigits(Math.abs(simWaistDelta))}+ سم`
                        : 'ثابت'}
                  </strong>
                </div>
                <div className="rounded-xl border border-[#0F1B18]/[0.06] py-1.5 px-1">
                  <span className="block text-[9px] sm:text-[10px] text-[#52635E]">زمان تقریبی</span>
                  <strong className="text-[12px] sm:text-[13px] font-extrabold text-[#0F1B18]">
                    {simWeeks > 0 ? `${toPersianDigits(simWeeks)} هفته` : 'هم‌اکنون'}
                  </strong>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Middle Action Row & Wellness Insight */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-1.5 sm:gap-3 items-center shrink-0">
        <div className="md:col-span-7 hidden sm:block">
          <WellnessTipCard goal={input.goal} />
        </div>
        <div className="md:col-span-5 grid grid-cols-2 gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={() => {
              triggerHaptic(6);
              setShowShareModal(true);
            }}
            className="min-h-[34px] sm:min-h-[42px] px-2.5 rounded-xl bg-white border border-[#0F1B18]/[0.07] hover:border-[#0A6650]/35 text-[#0F1B18] text-[11px] sm:text-[12px] font-bold flex items-center justify-center gap-1.5 shadow-[0_2px_10px_-4px_rgba(15,27,24,0.04)] transition-all whitespace-nowrap cursor-pointer"
          >
            <Share2 className="w-3.5 h-3.5 text-[#0A6650] shrink-0" />
            <span>استوری QR و چالش</span>
          </button>

          {onOpenTools && (
            <button
              type="button"
              onClick={() => {
                triggerHaptic(6);
                onOpenTools('stress');
              }}
              className="min-h-[34px] sm:min-h-[42px] px-2.5 rounded-xl bg-[#E4F3EE] border border-[#0A6650]/15 hover:bg-[#D5ECE4] text-[#0A6650] text-[11px] sm:text-[12px] font-bold flex items-center justify-center gap-1 transition-all whitespace-nowrap cursor-pointer"
            >
              <span>تست استرس، تولد و برنامه</span>
              <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
            </button>
          )}
        </div>
      </div>

      {/* Bottom Anchored Direct Consultation Box */}
      <div className="shrink-0">
        <LeadCaptureBox input={input} result={result} compact />
      </div>

      {/* Unified Single 9:16 Vertical Story Studio Modal with Theme Switcher & QR Invite */}
      {showShareModal && (
        <div
          className="fixed inset-0 z-50 bg-[#0F1B18]/45 backdrop-blur-[3px] flex items-center justify-center p-3"
          onClick={() => setShowShareModal(false)}
        >
          <div
            className="w-full max-w-md bg-white rounded-2xl border border-[#0F1B18]/8 shadow-2xl p-3.5 animate-soft-scale-in max-h-[90vh] overflow-y-auto no-scrollbar"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-2 border-b border-[#0F1B18]/6">
              <span className="text-[13px] font-extrabold text-[#0F1B18] flex items-center gap-1.5">
                <Award className="w-4 h-4 text-[#0A6650]" />
                <span>استوری واحد (۹:۱۶) با QR و مقایسه دونفره</span>
              </span>
              <button
                type="button"
                onClick={() => setShowShareModal(false)}
                aria-label="بستن"
                className="w-8 h-8 rounded-lg bg-[#EFF3F1] hover:bg-[#E1ECE8] flex items-center justify-center text-[#0F1B18] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Optional Two-Person Challenge Comparison Strip */}
            {incomingChallenge && (
              <div className="mt-2.5 rounded-xl bg-[#F4F8F6] border border-[#0A6650]/15 p-2 text-[10.5px] flex items-center justify-between gap-2 tabular-nums">
                <span>
                  سن متابولیک دوست/همسر:{' '}
                  <strong>{toPersianDigits(incomingChallenge.friendMetabolicAge)} سال</strong>
                </span>
                <span>
                  شما:{' '}
                  <strong className="text-[#0A6650]">{toPersianDigits(result.metabolicAge)} سال</strong>
                </span>
              </div>
            )}

            {/* Theme Chooser Pills */}
            <div className="mt-2.5 grid grid-cols-3 gap-1 bg-[#EFF3F1] p-1 rounded-xl">
              {THEME_KEYS.map((key) => {
                const cfg = APP_THEMES[key];
                const active = themeKey === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => handleSelectTheme(key)}
                    className={`min-h-[28px] rounded-lg text-[10.5px] font-bold transition-all cursor-pointer flex items-center justify-center gap-1 ${
                      active ? 'bg-white text-[#0F1B18] shadow-xs' : 'text-[#52635E]'
                    }`}
                  >
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: cfg.primary }}
                    />
                    <span>{cfg.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Unified Single 9:16 Vertical Card Preview with Instagram Story Frame */}
            <div className="mt-2.5 flex justify-center">
              <div
                className="w-[188px] aspect-[9/16] rounded-2xl text-white p-2.5 shadow-xl border border-white/15 text-center relative overflow-hidden flex flex-col justify-between"
                style={{
                  background: `linear-gradient(180deg, ${activeTheme.dark} 0%, #091310 100%)`,
                }}
              >
                {/* Instagram Story Top Progress & Handle Frame */}
                <div className="relative z-10 flex flex-col gap-1.5">
                  <div className="grid grid-cols-3 gap-1 px-0.5" dir="ltr">
                    <span className="h-[2px] rounded-full bg-white/90" />
                    <span className="h-[2px] rounded-full bg-white/35" />
                    <span className="h-[2px] rounded-full bg-white/35" />
                  </div>
                  <div className="flex items-center justify-between text-[8px] text-white/75 px-0.5">
                    <span className="font-bold">@barbibash.ir</span>
                    <span>استوری اینستاگرام</span>
                  </div>
                  <div className="flex flex-col items-center gap-0.5 pt-0.5">
                    <span
                      className="text-[11px] font-extrabold tracking-wide"
                      style={{ color: activeTheme.accentLight }}
                    >
                      همیشه باربی‌باش
                    </span>
                    <span className="text-[8.5px] px-2 py-0.5 rounded-md bg-white/10 text-white/90 font-bold">
                      {result.rank.title} · برتر از {toPersianDigits(result.peerPercentile)}٪
                    </span>
                  </div>
                </div>

                <div className="relative z-10 flex flex-col items-center gap-1">
                  <div className="text-[26px] font-extrabold leading-none tabular-nums">
                    {formatPersianDecimal(result.bmi)}
                  </div>
                  <span className="text-[9px] text-white/75 font-semibold">{result.statusLabel}</span>
                  <div className="w-full rounded-xl bg-white/[0.06] border border-white/10 py-1.5 px-2 mt-1 flex items-center justify-around tabular-nums">
                    <div>
                      <span className="block text-[8px] text-white/60">امروز</span>
                      <span className="text-[13px] font-extrabold text-[#FBBF24]">
                        {formatPersianDecimal(input.weightKg)}
                      </span>
                    </div>
                    <span style={{ color: activeTheme.accentLight }} className="text-[12px]">
                      ←
                    </span>
                    <div>
                      <span className="block text-[8px] text-white/60">طلایی</span>
                      <span
                        className="text-[13px] font-extrabold"
                        style={{ color: activeTheme.accentLight }}
                      >
                        {formatPersianDecimal(result.optimalWeightKg)}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="relative z-10 w-full pt-1.5 border-t border-white/10 space-y-1 text-[8.5px] text-white/85 tabular-nums">
                  <div className="flex justify-between">
                    <span>امتیاز: {toPersianDigits(result.bodyScore)}</span>
                    <span>سن متابولیک: {toPersianDigits(result.metabolicAge)}</span>
                  </div>
                  <div className="flex items-center justify-center gap-1 text-white/75">
                    <QrCode className="w-3 h-3" />
                    <span>کیوآرکد دعوت و جمله انگیزشی</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-3 flex flex-col gap-2">
              <button
                type="button"
                onClick={() => void handleDownloadStory()}
                className="min-h-[42px] w-full px-3 rounded-xl text-white text-[12px] font-bold flex items-center justify-center gap-2 transition-all cursor-pointer"
                style={{ backgroundColor: activeTheme.primary }}
              >
                {storyStatus === 'done' ? (
                  <>
                    <Check className="w-4 h-4" />
                    <span>ذخیره شد</span>
                  </>
                ) : (
                  <>
                    <Download className="w-4 h-4" />
                    <span>دانلود تصویر استوری واحد با QR (۹:۱۶)</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => void handleShareChallenge()}
                className="min-h-[38px] w-full px-3 rounded-xl bg-[#EFF3F1] hover:bg-[#E2EAE6] active:scale-[0.985] text-[#0F1B18] text-[11.5px] font-semibold flex items-center justify-center gap-2 transition-all cursor-pointer"
              >
                {challengeCopied ? (
                  <>
                    <Check className="w-4 h-4 text-[#0A6650]" />
                    <span className="text-[#0A6650]">لینک تست دونفره کپی شد</span>
                  </>
                ) : (
                  <>
                    <Share2 className="w-4 h-4 text-[#0A6650]" />
                    <span>ارسال لینک مقایسه دونفره و چالش دوستان</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
