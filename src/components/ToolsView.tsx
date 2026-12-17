import {
  Activity,
  Award,
  Brain,
  Calendar,
  Check,
  Droplets,
  Flame,
  Footprints,
  Gem,
  Heart,
  RotateCcw,
  Sparkles,
  Utensils,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { getBirthProfile, PERSIAN_MONTHS_INSIGHTS } from '../data/birthInsights';
import {
  buildPersonalizedMealPlan,
  computePracticalPortionSummary,
  HABIT_TEMPLATES,
  IRANIAN_FOOD_REFERENCE,
  SMART_SWAP_IDEAS,
} from '../data/iranianFoods';
import { evaluateStressAnswers, STRESS_QUESTIONS } from '../data/stressQuiz';
import { BODY_LIMITS, JalaliBirthDate } from '../shared/types';
import {
  BodyAnalysisResult,
  BodyInput,
  computeUserRank,
  formatPersianDecimal,
  toPersianDigits,
  WeightHistoryEntry,
} from '../utils/bodyAnalysis';
import {
  loadChallengeDays,
  loadTodayHabits,
  setTodayWaterGlasses,
  toggleChallengeDay,
  toggleHabitForToday,
} from '../utils/habitsStorage';
import { triggerHaptic } from '../utils/haptics';
import { computeAgeFromJalaliBirth } from '../utils/persianDate';
import { WeightProgressCard } from './WeightProgressCard';

export type ToolsSubTab = 'meals' | 'habits' | 'stress' | 'birthday';

interface ToolsViewProps {
  input: BodyInput;
  result: BodyAnalysisResult;
  history: WeightHistoryEntry[];
  initialTab?: ToolsSubTab;
  onChangeInput: (next: BodyInput) => void;
  onSaveHistory: () => void;
  onClearHistory: () => void;
}

const SUB_TABS: { key: ToolsSubTab; label: string }[] = [
  { key: 'meals', label: 'برنامه غذا' },
  { key: 'habits', label: 'آب و وزن' },
  { key: 'stress', label: 'تست استرس' },
  { key: 'birthday', label: 'تولد و شانس' },
];

export function ToolsView({
  input,
  result,
  history,
  initialTab = 'meals',
  onChangeInput,
  onSaveHistory,
  onClearHistory,
}: ToolsViewProps) {
  const [subTab, setSubTab] = useState<ToolsSubTab>(initialTab);
  const [showFoodModal, setShowFoodModal] = useState(false);
  const [habitsState, setHabitsState] = useState(() => loadTodayHabits());
  const [challengeDays, setChallengeDays] = useState<boolean[]>(() => loadChallengeDays());

  const [stressView, setStressView] = useState<'quiz' | 'result'>('quiz');
  const [stressAnswers, setStressAnswers] = useState<Record<string, 0 | 1 | 2>>(() => {
    const base: 0 | 1 | 2 =
      input.stressLevel === 'low' ? 0 : input.stressLevel === 'high' ? 2 : 1;
    const initial: Record<string, 0 | 1 | 2> = {};
    for (const q of STRESS_QUESTIONS) {
      initial[q.id] = base;
    }
    return initial;
  });

  useEffect(() => {
    setSubTab(initialTab);
  }, [initialTab]);

  const activeBirth: JalaliBirthDate = useMemo(
    () =>
      input.birthDate ?? {
        year: Math.min(1385, Math.max(1345, 1405 - input.age)),
        month: 1,
        day: 15,
      },
    [input.birthDate, input.age]
  );

  const birthProfile = useMemo(
    () => getBirthProfile(activeBirth.month, activeBirth.day, activeBirth),
    [activeBirth]
  );

  const stressEval = useMemo(() => evaluateStressAnswers(stressAnswers), [stressAnswers]);

  const portionSummary = useMemo(
    () => computePracticalPortionSummary(result.recommendedDailyCalories),
    [result.recommendedDailyCalories]
  );

  const mealPlan = useMemo(
    () => buildPersonalizedMealPlan(result.recommendedDailyCalories, input.goal),
    [result.recommendedDailyCalories, input.goal]
  );

  const swaps = SMART_SWAP_IDEAS[input.goal] ?? SMART_SWAP_IDEAS.belly_waist;

  const handleToggleHabit = (id: string) => {
    triggerHaptic(8);
    setHabitsState(toggleHabitForToday(id));
  };

  const handleToggleChallengeDay = (idx: number) => {
    triggerHaptic(8);
    setChallengeDays(toggleChallengeDay(idx));
  };

  const challengeCompletedCount = challengeDays.filter(Boolean).length;
  const userRank = useMemo(
    () =>
      computeUserRank(
        input.gender,
        result.bodyScore,
        habitsState.streakDays,
        challengeCompletedCount
      ),
    [input.gender, result.bodyScore, habitsState.streakDays, challengeCompletedCount]
  );

  const handleWaterSelect = (glassNumber: number) => {
    triggerHaptic(6);
    const next = habitsState.waterGlassesDone === glassNumber ? glassNumber - 1 : glassNumber;
    setHabitsState(setTodayWaterGlasses(next));
  };

  const handleStressAnswer = (questionId: string, score: 0 | 1 | 2) => {
    triggerHaptic(6);
    const nextAnswers = { ...stressAnswers, [questionId]: score };
    setStressAnswers(nextAnswers);
    const evaluated = evaluateStressAnswers(nextAnswers);
    onChangeInput({ ...input, stressLevel: evaluated.level });
  };

  const handleShowStressResult = () => {
    triggerHaptic(10);
    onChangeInput({ ...input, stressLevel: stressEval.level });
    setStressView('result');
  };

  const updateBirthPart = (patch: Partial<JalaliBirthDate>) => {
    triggerHaptic(6);
    const nextMonth = patch.month ?? activeBirth.month;
    const maxDays = nextMonth <= 6 ? 31 : nextMonth <= 11 ? 30 : 29;
    const nextBirth: JalaliBirthDate = {
      year: patch.year ?? activeBirth.year,
      month: nextMonth,
      day: Math.min(maxDays, patch.day ?? activeBirth.day),
    };
    const exactAge = computeAgeFromJalaliBirth(nextBirth);
    onChangeInput({
      ...input,
      birthDate: nextBirth,
      age: Math.min(BODY_LIMITS.age.max, Math.max(BODY_LIMITS.age.min, exactAge)),
    });
  };

  const macroCalTotal = Math.max(
    1,
    result.dailyProteinGrams * 4 + result.dailyCarbGrams * 4 + result.dailyFatGrams * 9
  );
  const proteinPct = Math.round(((result.dailyProteinGrams * 4) / macroCalTotal) * 100);
  const carbPct = Math.round(((result.dailyCarbGrams * 4) / macroCalTotal) * 100);
  const fatPct = Math.max(10, 100 - proteinPct - carbPct);
  const totalWaterSlots = Math.min(10, Math.max(6, result.waterGlassesDaily));

  return (
    <div className="h-full min-h-0 flex flex-col justify-between gap-2 sm:gap-4 pb-0 sm:pb-4 animate-fade-slide-up select-none overflow-hidden sm:overflow-visible">
      {/* Page 3 Top 4-Tab Segmented Switcher */}
      <div className="shrink-0 bg-white rounded-xl border border-[#0F1B18]/[0.07] p-1 grid grid-cols-4 gap-1 shadow-[0_2px_10px_-4px_rgba(15,27,24,0.04)]">
        {SUB_TABS.map((tab) => {
          const active = subTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => {
                triggerHaptic(6);
                setSubTab(tab.key);
              }}
              className={`min-h-[30px] sm:min-h-[36px] px-1 rounded-lg text-[10.5px] sm:text-[12px] font-bold transition-all whitespace-nowrap cursor-pointer ${
                active
                  ? 'bg-[#0A6650] text-white shadow-xs'
                  : 'text-[#52635E] hover:bg-[#EFF3F1] hover:text-[#0F1B18]'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: Personalized Iranian Meal Plan & Food Reference */}
      {subTab === 'meals' && (
        <div className="flex-1 min-h-0 flex flex-col justify-between gap-2 sm:gap-3">
          {/* Calorie & Macro Blueprint */}
          <div className="bg-white rounded-2xl border border-[#0F1B18]/[0.07] p-2.5 sm:p-4 shrink-0">
            <div className="flex items-center justify-between gap-2 mb-1.5 sm:mb-2">
              <div className="flex items-center gap-1.5 min-w-0">
                <Utensils className="w-4 h-4 text-[#0A6650] shrink-0" />
                <span className="text-[11.5px] sm:text-[13px] font-extrabold text-[#0F1B18] truncate">
                  {result.mealPatternLabel}
                </span>
              </div>
              <span className="px-2 py-0.5 rounded-lg bg-[#E4F3EE] text-[#0A6650] text-[11px] sm:text-[12px] font-extrabold tabular-nums shrink-0">
                {toPersianDigits(result.recommendedDailyCalories)} کالری
              </span>
            </div>

            <div className="h-2 rounded-full bg-[#E3EBE7] overflow-hidden flex" dir="ltr">
              <div className="h-full bg-[#0A6650]" style={{ width: `${proteinPct}%` }} />
              <div className="h-full bg-[#2B7A78]" style={{ width: `${carbPct}%` }} />
              <div className="h-full bg-[#D97706]/80" style={{ width: `${fatPct}%` }} />
            </div>

            <div className="mt-1.5 grid grid-cols-3 gap-1 text-[10px] sm:text-[11px] tabular-nums">
              <span>
                <strong className="text-[#0A6650]">
                  {toPersianDigits(result.dailyProteinGrams)} گ
                </strong>{' '}
                پروتئین
              </span>
              <span className="text-center">
                <strong className="text-[#0F1B18]">
                  {toPersianDigits(result.dailyCarbGrams)} گ
                </strong>{' '}
                کربوهیدرات
              </span>
              <span className="text-left">
                <strong className="text-[#B45309]">
                  {toPersianDigits(result.dailyFatGrams)} گ
                </strong>{' '}
                چربی مفید
              </span>
            </div>
          </div>

          {/* 4-Slot Meal Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 sm:gap-2.5 flex-1 min-h-0">
            {mealPlan.map((slot) => (
              <div
                key={slot.meal}
                className="rounded-2xl border border-[#0F1B18]/[0.07] bg-white px-3 py-2 sm:p-3.5 flex flex-col justify-center gap-0.5 sm:gap-1"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] sm:text-[12px] font-extrabold text-[#0A6650]">
                    {slot.meal}
                  </span>
                  <span className="text-[10px] sm:text-[10.5px] font-semibold text-[#647570] tabular-nums">
                    {toPersianDigits(slot.kcalHint)}
                  </span>
                </div>
                <p className="text-[10.5px] sm:text-[11.5px] font-medium text-[#0F1B18] leading-snug line-clamp-2">
                  {slot.suggestion}
                </p>
              </div>
            ))}
          </div>

          {/* Practical Portion Strip + Food Swaps Modal Button */}
          <button
            type="button"
            onClick={() => {
              triggerHaptic(6);
              setShowFoodModal(true);
            }}
            className="shrink-0 w-full min-h-[40px] sm:min-h-[46px] px-3 rounded-xl bg-white border border-[#0A6650]/25 hover:bg-[#F4FAF8] text-[#0A6650] text-[11.5px] sm:text-[12.5px] font-bold flex items-center justify-between gap-2 transition-colors cursor-pointer"
          >
            <span className="tabular-nums truncate">
              سهمیه: {toPersianDigits(portionSummary.riceSpoonsPerMeal)} قاشق برنج ·{' '}
              {toPersianDigits(portionSummary.sangakPalmsPerDay)} سنگک
            </span>
            <span className="shrink-0 font-extrabold">جدول غذا و جایگزین‌ها ←</span>
          </button>
        </div>
      )}

      {/* TAB 2: Hydration, 7-Day Challenge, Rank, Habits & Weight Progress */}
      {subTab === 'habits' && (
        <div className="flex-1 min-h-0 flex flex-col justify-between gap-1 sm:gap-2.5">
          {/* Interactive Water Tracker */}
          <div className="bg-white rounded-2xl border border-[#0F1B18]/[0.07] p-2 sm:p-3 shrink-0">
            <div className="flex items-center justify-between gap-2 mb-1">
              <span className="text-[11px] sm:text-[12.5px] font-extrabold text-[#0F1B18] flex items-center gap-1.5">
                <Droplets className="w-3.5 h-3.5 text-[#0A6650]" />
                <span>آب روزانه ({formatPersianDecimal(result.waterLitersDaily)} لیتر)</span>
              </span>
              <span className="text-[10.5px] font-bold text-[#0A6650] tabular-nums">
                {toPersianDigits(habitsState.waterGlassesDone)} /{' '}
                {toPersianDigits(totalWaterSlots)} لیوان
              </span>
            </div>
            <div className="flex flex-wrap gap-1 sm:gap-1.5">
              {Array.from({ length: totalWaterSlots }, (_, idx) => {
                const glassIdx = idx + 1;
                const filled = glassIdx <= habitsState.waterGlassesDone;
                return (
                  <button
                    key={glassIdx}
                    type="button"
                    onClick={() => handleWaterSelect(glassIdx)}
                    aria-label={`ثبت ${toPersianDigits(glassIdx)} لیوان آب`}
                    className={`w-6 h-6 sm:w-8 sm:h-8 rounded-lg text-[9.5px] sm:text-[10px] font-bold flex items-center justify-center transition-all cursor-pointer tabular-nums ${
                      filled
                        ? 'bg-[#0A6650] text-white shadow-xs'
                        : 'bg-[#F4F8F6] border border-[#0F1B18]/10 text-[#647570]'
                    }`}
                  >
                    {toPersianDigits(glassIdx)}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 7-Day Flat-Belly Challenge + Rank Progress Bar */}
          <div className="bg-white rounded-2xl border border-[#0F1B18]/[0.07] p-2 sm:p-3 shrink-0">
            <div className="flex items-center justify-between gap-2 mb-1">
              <span className="text-[10.5px] sm:text-[12px] font-extrabold text-[#0F1B18] flex items-center gap-1 truncate">
                <Award className="w-3.5 h-3.5 text-[#0A6650] shrink-0" />
                <span className="truncate">چالش ۷ روزه شکم تخت · {userRank.title}</span>
              </span>
              <span className="text-[10px] font-bold text-[#0A6650] tabular-nums shrink-0">
                {toPersianDigits(userRank.points)} امتیاز
              </span>
            </div>
            <div className="grid grid-cols-7 gap-1">
              {challengeDays.map((done, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => handleToggleChallengeDay(idx)}
                  className={`h-6 sm:h-7 rounded-lg text-[9px] sm:text-[10px] font-bold tabular-nums transition-all cursor-pointer ${
                    done
                      ? 'bg-[#0A6650] text-white shadow-xs'
                      : 'bg-[#F4F7F5] text-[#52635E] hover:text-[#0F1B18]'
                  }`}
                >
                  روز {toPersianDigits(idx + 1)}
                </button>
              ))}
            </div>
          </div>

          {/* 4 Daily Micro-Habits */}
          <div className="bg-white rounded-2xl border border-[#0F1B18]/[0.07] p-2 sm:p-3 shrink-0">
            <div className="flex items-center justify-between gap-2 mb-1">
              <span className="text-[11px] sm:text-[12.5px] font-extrabold text-[#0F1B18]">
                عادت‌های کلیدی امروز
              </span>
              {habitsState.streakDays > 0 && (
                <span className="flex items-center gap-1 text-[10px] font-bold text-[#0A6650] tabular-nums">
                  <Flame className="w-3.5 h-3.5" />
                  <span>تداوم: {toPersianDigits(habitsState.streakDays)} روز</span>
                </span>
              )}
            </div>
            <div className="grid grid-cols-2 gap-1">
              {HABIT_TEMPLATES.map((habit) => {
                const checked = habitsState.checkedIds.includes(habit.id);
                return (
                  <button
                    key={habit.id}
                    type="button"
                    onClick={() => handleToggleHabit(habit.id)}
                    className={`min-h-[26px] sm:min-h-[34px] px-2 rounded-xl text-[9.5px] sm:text-[11px] font-semibold flex items-center gap-1.5 text-right transition-colors cursor-pointer ${
                      checked
                        ? 'bg-[#E4F3EE] text-[#0A6650]'
                        : 'bg-[#F4F7F5] text-[#52635E] hover:text-[#0F1B18]'
                    }`}
                  >
                    <span
                      className={`w-3.5 h-3.5 rounded flex items-center justify-center shrink-0 ${
                        checked
                          ? 'bg-[#0A6650] text-white'
                          : 'bg-white border border-[#0F1B18]/15'
                      }`}
                    >
                      {checked && <Check className="w-2.5 h-2.5" strokeWidth={3} />}
                    </span>
                    <span className="truncate">{habit.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Joint Load + Daily Steps + Embedded Weight Progress */}
          <div className="grid grid-cols-2 gap-1.5 sm:gap-2 shrink-0">
            <div className="rounded-xl bg-white border border-[#0F1B18]/[0.07] px-2.5 py-1 sm:p-2.5 flex items-center gap-2">
              <Activity className="w-4 h-4 text-[#0A6650] shrink-0" />
              <div className="min-w-0">
                <span className="block text-[9px] text-[#52635E]">فشار مفاصل</span>
                <span className="block text-[10.5px] sm:text-[12px] font-extrabold text-[#0A6650] tabular-nums truncate">
                  {result.jointLoadReliefKg > 0
                    ? `${toPersianDigits(result.jointLoadReliefKg)} ک‌گ سبک‌تر`
                    : 'متعادل'}
                </span>
              </div>
            </div>
            <div className="rounded-xl bg-white border border-[#0F1B18]/[0.07] px-2.5 py-1 sm:p-2.5 flex items-center gap-2">
              <Footprints className="w-4 h-4 text-[#0A6650] shrink-0" />
              <div className="min-w-0">
                <span className="block text-[9px] text-[#52635E]">تحرک هدف</span>
                <span className="block text-[10.5px] sm:text-[12px] font-extrabold text-[#0F1B18] tabular-nums truncate">
                  {toPersianDigits(result.dailyStepsTarget)} قدم/روز
                </span>
              </div>
            </div>
          </div>

          <div className="flex-1 min-h-0 bg-white rounded-2xl border border-[#0F1B18]/[0.07] p-2 sm:p-3 flex flex-col justify-center">
            <WeightProgressCard
              currentWeightKg={input.weightKg}
              currentBmi={result.bmi}
              optimalWeightKg={result.optimalWeightKg}
              history={history}
              onSaveEntry={onSaveHistory}
              onClearHistory={onClearHistory}
            />
          </div>
        </div>
      )}

      {/* TAB 3: Unified 8-Question Stress & Cortisol Quiz + Result View */}
      {subTab === 'stress' && (
        <div className="flex-1 min-h-0 flex flex-col justify-between gap-1 sm:gap-2.5">
          {stressView === 'quiz' ? (
            <>
              {/* Compact Unified Header */}
              <div className="bg-white rounded-xl border border-[#0F1B18]/[0.07] px-2.5 py-1.5 sm:px-3.5 sm:py-2.5 shrink-0 flex items-center justify-between gap-2">
                <span className="text-[11px] sm:text-[13px] font-extrabold text-[#0F1B18] flex items-center gap-1.5 truncate">
                  <Brain className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#0A6650] shrink-0" />
                  <span className="truncate">تست شخصیت و سطح استرس کورتیزول</span>
                </span>
                <span className="px-2 py-0.5 rounded-md bg-[#E4F3EE] text-[#0A6650] text-[9.5px] sm:text-[11px] font-bold tabular-nums shrink-0">
                  {toPersianDigits(STRESS_QUESTIONS.length)} سؤال
                </span>
              </div>

              {/* All 8 Questions Optimally Spaced in One Unified View */}
              <div className="flex-1 min-h-0 grid grid-cols-1 sm:grid-cols-2 grid-rows-8 sm:grid-rows-4 gap-1 sm:gap-2">
                {STRESS_QUESTIONS.map((q, idx) => {
                  const selectedScore = stressAnswers[q.id] ?? 1;
                  return (
                    <div
                      key={q.id}
                      className="bg-white rounded-xl border border-[#0F1B18]/[0.07] px-2 py-1 sm:p-2.5 flex flex-col justify-center gap-0.5 sm:gap-1.5 min-h-0"
                    >
                      <span className="text-[9.5px] sm:text-[11.5px] font-bold text-[#0F1B18] leading-tight truncate">
                        {toPersianDigits(idx + 1)}. {q.prompt}
                      </span>
                      <div className="grid grid-cols-3 gap-1">
                        {q.options.map((opt) => {
                          const active = selectedScore === opt.score;
                          return (
                            <button
                              key={opt.label}
                              type="button"
                              onClick={() => handleStressAnswer(q.id, opt.score)}
                              className={`h-[20px] sm:h-[28px] rounded-md sm:rounded-lg text-[9.5px] sm:text-[11px] font-semibold transition-all cursor-pointer whitespace-nowrap ${
                                active
                                  ? 'bg-[#0A6650] text-white shadow-xs'
                                  : 'bg-[#F3F7F5] text-[#52635E] hover:text-[#0F1B18]'
                              }`}
                            >
                              {opt.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Primary Result Button */}
              <button
                type="button"
                onClick={handleShowStressResult}
                className="shrink-0 w-full min-h-[36px] sm:min-h-[44px] px-4 rounded-xl bg-[#0A6650] hover:bg-[#085341] text-white text-[11.5px] sm:text-[13px] font-extrabold shadow-sm cursor-pointer transition-colors"
              >
                مشاهده نتیجه تست استرس
              </button>
            </>
          ) : (
            /* Detailed Stress & Cortisol Result Screen */
            <>
              {/* Score & Primary Cortisol Diagnosis */}
              <div className="bg-white rounded-2xl border border-[#0F1B18]/[0.07] p-2.5 sm:p-4 shrink-0 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11.5px] sm:text-[13px] font-extrabold text-[#0F1B18] flex items-center gap-1.5">
                    <Brain className="w-4 h-4 text-[#0A6650]" />
                    <span>نتیجه تحلیل استرس و کورتیزول</span>
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-lg text-[10px] sm:text-[11px] font-bold ${stressEval.profile.badgeCls}`}
                  >
                    {stressEval.profile.title}
                  </span>
                </div>

                <div className="flex items-center justify-between text-[10.5px] sm:text-[11.5px] font-bold text-[#52635E] tabular-nums">
                  <span>
                    امتیاز کل: <strong className="text-[#0F1B18]">{toPersianDigits(stressEval.score)}</strong> از{' '}
                    {toPersianDigits(stressEval.maxScore)}
                  </span>
                  <span>
                    بار کورتیزول: <strong className="text-[#0A6650]">{toPersianDigits(stressEval.percent)}٪</strong>
                  </span>
                </div>

                <div className="h-2 rounded-full bg-[#E5ECE9] overflow-hidden" dir="ltr">
                  <div
                    className={`h-full rounded-full transition-all ${
                      stressEval.level === 'low'
                        ? 'bg-[#0A6650]'
                        : stressEval.level === 'moderate'
                          ? 'bg-[#D97706]'
                          : 'bg-[#DC2626]'
                    }`}
                    style={{ width: `${Math.max(10, stressEval.percent)}%` }}
                  />
                </div>

                <p className="text-[10px] sm:text-[11.5px] text-[#0F1B18] leading-snug">
                  {stressEval.profile.detailedMechanism}
                </p>
              </div>

              {/* 3 Sub-Dimension Bars */}
              <div className="bg-white rounded-2xl border border-[#0F1B18]/[0.07] p-2.5 sm:p-3.5 shrink-0 space-y-1.5">
                <span className="block text-[10.5px] sm:text-[12px] font-extrabold text-[#0A6650]">
                  ریزبین ۳ محور مؤثر بر اضافه وزن
                </span>
                <div className="grid grid-cols-3 gap-2 text-[9.5px] sm:text-[11px] tabular-nums">
                  <div className="rounded-xl bg-[#F4F8F6] p-1.5 sm:p-2 text-center">
                    <span className="block text-[#52635E]">اشتهای عصبی</span>
                    <strong className="text-[#0F1B18] font-extrabold text-[11px] sm:text-[12px]">
                      {toPersianDigits(stressEval.dimensions.eatingPct)}٪
                    </strong>
                  </div>
                  <div className="rounded-xl bg-[#F4F8F6] p-1.5 sm:p-2 text-center">
                    <span className="block text-[#52635E]">افت خواب و ریکاوری</span>
                    <strong className="text-[#0F1B18] font-extrabold text-[11px] sm:text-[12px]">
                      {toPersianDigits(stressEval.dimensions.sleepPct)}٪
                    </strong>
                  </div>
                  <div className="rounded-xl bg-[#F4F8F6] p-1.5 sm:p-2 text-center">
                    <span className="block text-[#52635E]">ذخیره شکمی</span>
                    <strong className="text-[#0F1B18] font-extrabold text-[11px] sm:text-[12px]">
                      {toPersianDigits(stressEval.dimensions.somaticPct)}٪
                    </strong>
                  </div>
                </div>
              </div>

              {/* 3-Step Daily Anti-Cortisol Protocol */}
              <div className="flex-1 min-h-0 bg-[#0F1B18] text-white rounded-2xl p-2.5 sm:p-3.5 flex flex-col justify-center gap-1">
                <span className="text-[10.5px] sm:text-[12px] font-extrabold text-[#7CE8C6]">
                  برنامه ۳مرحله‌ای آرام‌سازی کورتیزول و چربی‌سوزی
                </span>
                <ul className="space-y-1 text-[9.5px] sm:text-[11px] text-white/90 leading-snug">
                  {stressEval.profile.dailyProtocol.map((step) => (
                    <li key={step} className="flex items-start gap-1.5">
                      <span className="text-[#7CE8C6] font-bold">•</span>
                      <span>{step}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Result Action Row */}
              <div className="shrink-0 flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic(6);
                    setStressView('quiz');
                  }}
                  className="min-h-[36px] sm:min-h-[42px] px-3 rounded-xl bg-white border border-[#0A6650]/25 hover:bg-[#F4FAF8] text-[#0A6650] text-[11px] sm:text-[12px] font-extrabold flex items-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>تغییر پاسخ‌ها / تست مجدد</span>
                </button>
                <span className="text-[9.5px] sm:text-[11px] font-bold text-[#0A6650] bg-[#E4F3EE] px-2.5 py-2 rounded-xl truncate">
                  ✓ در گزارش اندام اعمال شد
                </span>
              </div>
            </>
          )}
        </div>
      )}

      {/* TAB 4: Complete Birth Insights Directly on Main View (No Modal / No "مطالعه کامل") */}
      {subTab === 'birthday' && (
        <div className="flex-1 min-h-0 flex flex-col justify-between gap-1.5 sm:gap-2.5 overflow-y-auto sm:overflow-visible no-scrollbar">
          {/* Interactive Exact Birth Date Picker */}
          <div className="bg-white rounded-2xl border border-[#0F1B18]/[0.07] p-2 sm:p-3 shrink-0">
            <div className="flex items-center justify-between gap-2 mb-1">
              <span className="text-[11px] sm:text-[12.5px] font-extrabold text-[#0F1B18] flex items-center gap-1.5 truncate">
                <Sparkles className="w-3.5 h-3.5 text-[#0A6650] shrink-0" />
                <span className="truncate">
                  تاریخ تولد (سن: {toPersianDigits(input.age)} سال)
                </span>
              </span>
              <span className="px-2 py-0.5 rounded-lg bg-[#E4F3EE] text-[#0A6650] text-[10px] sm:text-[11px] font-extrabold shrink-0">
                متولد {birthProfile.weekday.name}
              </span>
            </div>

            <div className="grid grid-cols-3 gap-1.5 text-[10.5px] sm:text-[12px]">
              <select
                aria-label="روز تولد"
                value={activeBirth.day}
                onChange={(e) => updateBirthPart({ day: Number(e.target.value) })}
                className="h-7 sm:h-9 rounded-xl border border-[#0F1B18]/12 bg-[#F6F9F8] px-2 font-bold text-[#0F1B18] focus:outline-none focus:border-[#0A6650]"
              >
                {Array.from(
                  { length: activeBirth.month <= 6 ? 31 : activeBirth.month <= 11 ? 30 : 29 },
                  (_, idx) => idx + 1
                ).map((d) => (
                  <option key={d} value={d}>
                    روز {toPersianDigits(d)}
                  </option>
                ))}
              </select>

              <select
                aria-label="ماه تولد"
                value={activeBirth.month}
                onChange={(e) => updateBirthPart({ month: Number(e.target.value) })}
                className="h-7 sm:h-9 rounded-xl border border-[#0F1B18]/12 bg-[#F6F9F8] px-1.5 font-bold text-[#0F1B18] focus:outline-none focus:border-[#0A6650]"
              >
                {PERSIAN_MONTHS_INSIGHTS.map((m) => (
                  <option key={m.month} value={m.month}>
                    {m.name}
                  </option>
                ))}
              </select>

              <select
                aria-label="سال تولد"
                value={activeBirth.year}
                onChange={(e) => updateBirthPart({ year: Number(e.target.value) })}
                className="h-7 sm:h-9 rounded-xl border border-[#0F1B18]/12 bg-[#F6F9F8] px-2 font-bold text-[#0F1B18] focus:outline-none focus:border-[#0A6650]"
              >
                {Array.from({ length: 41 }, (_, idx) => 1345 + idx).map((y) => (
                  <option key={y} value={y}>
                    {toPersianDigits(y)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* 4-Chip Identity Strip: Weekday, Birthstone, Lucky Numbers & Element */}
          <div className="grid grid-cols-4 gap-1 sm:gap-2 shrink-0">
            <div className="bg-white rounded-xl border border-[#0F1B18]/[0.07] p-1.5 sm:p-2 text-center">
              <span className="flex items-center justify-center gap-0.5 text-[8.5px] sm:text-[10px] text-[#52635E]">
                <Calendar className="w-2.5 h-2.5 text-[#0A6650]" />
                <span>روز هفته</span>
              </span>
              <strong className="mt-0.5 block text-[10px] sm:text-[11.5px] font-extrabold text-[#0A6650] truncate">
                {birthProfile.weekday.name}
              </strong>
            </div>

            <div className="bg-white rounded-xl border border-[#0F1B18]/[0.07] p-1.5 sm:p-2 text-center">
              <span className="flex items-center justify-center gap-0.5 text-[8.5px] sm:text-[10px] text-[#52635E]">
                <Gem className="w-2.5 h-2.5 text-[#0A6650]" />
                <span>سنگ ماه</span>
              </span>
              <strong className="mt-0.5 block text-[9.5px] sm:text-[11.5px] font-extrabold text-[#0F1B18] truncate">
                {birthProfile.stone}
              </strong>
            </div>

            <div className="bg-white rounded-xl border border-[#0F1B18]/[0.07] p-1.5 sm:p-2 text-center tabular-nums">
              <span className="block text-[8.5px] sm:text-[10px] text-[#52635E]">اعداد شانس</span>
              <strong className="mt-0.5 block text-[9.5px] sm:text-[11.5px] font-extrabold text-[#0F1B18] truncate">
                {toPersianDigits(birthProfile.personalLuckyNumber)} ·{' '}
                {birthProfile.luckyNumbers.map((n) => toPersianDigits(n)).join('،')}
              </strong>
            </div>

            <div className="bg-white rounded-xl border border-[#0F1B18]/[0.07] p-1.5 sm:p-2 text-center">
              <span className="block text-[8.5px] sm:text-[10px] text-[#52635E]">عنصر ماه</span>
              <strong className="mt-0.5 block text-[10px] sm:text-[11.5px] font-extrabold text-[#0F1B18] truncate">
                {birthProfile.element}
              </strong>
            </div>
          </div>

          {/* Full Weekday Personality Card */}
          <div className="bg-[#E4F3EE]/85 rounded-2xl border border-[#0A6650]/15 p-2 sm:p-3 shrink-0 space-y-0.5">
            <div className="flex items-center justify-between gap-2">
              <strong className="text-[10px] sm:text-[12px] text-[#0A6650]">
                شخصیت روز تولد ({birthProfile.weekday.name})
              </strong>
              <span className="text-[9px] sm:text-[10.5px] font-bold text-[#0F1B18]">
                {birthProfile.weekday.symbolTitle}
              </span>
            </div>
            <p className="text-[9.5px] sm:text-[11px] text-[#0F1B18] leading-[1.45]">
              {birthProfile.weekday.description}
            </p>
          </div>

          {/* Full Month + Day Traits + Wellness Tip Card */}
          <div className="bg-white rounded-2xl border border-[#0F1B18]/[0.07] p-2 sm:p-3 shrink-0 space-y-1">
            <div className="flex items-center justify-between gap-2">
              <strong className="text-[10px] sm:text-[12px] text-[#0A6650]">
                خصوصیات کامل متولدین {birthProfile.name} (روز {toPersianDigits(birthProfile.day)})
              </strong>
            </div>
            <p className="text-[9.5px] sm:text-[11px] text-[#0F1B18] leading-[1.45]">
              {birthProfile.monthTraits}
            </p>
            <p className="text-[9.5px] sm:text-[10.5px] text-[#52635E] leading-[1.4]">
              <strong className="text-[#0F1B18]">ویژگی روز {toPersianDigits(birthProfile.day)}:</strong>{' '}
              {birthProfile.dayTrait}
            </p>
            <p className="text-[9.5px] sm:text-[10.5px] text-[#0A6650] font-semibold leading-[1.35]">
              نکته تناسب اندام: {birthProfile.wellnessHint}
            </p>
          </div>

          {/* Full Month Compatibility Card */}
          <div className="bg-[#0F1B18] text-white rounded-2xl p-2 sm:p-3 shrink-0 space-y-1">
            <strong className="text-[10px] sm:text-[12px] text-[#7CE8C6] flex items-center gap-1">
              <Heart className="w-3 h-3 shrink-0" />
              <span>رابطه متولدین {birthProfile.name} با دیگر ماه‌های تولد</span>
            </strong>
            <div className="flex flex-wrap gap-x-3 gap-y-0.5 text-[9px] sm:text-[10.5px] text-white/90">
              <span>
                <strong className="text-[#7CE8C6]">عاطفی برتر:</strong>{' '}
                {birthProfile.compatibility.bestLove.join('، ')}
              </span>
              <span>
                <strong className="text-white">رفاقت عالی:</strong>{' '}
                {birthProfile.compatibility.greatFriends.join('، ')}
              </span>
              <span>
                <strong className="text-white/75">نیازمند صبر:</strong>{' '}
                {birthProfile.compatibility.needsPatience.join('، ')}
              </span>
            </div>
            <p className="text-[9.5px] sm:text-[11px] text-white/90 leading-[1.45] pt-0.5 border-t border-white/10">
              {birthProfile.compatibility.summary}
            </p>
          </div>
        </div>
      )}

      {/* Modal: Smart Swaps & Iranian Food Table */}
      {showFoodModal && (
        <div
          className="fixed inset-0 z-50 bg-[#0F1B18]/45 backdrop-blur-[3px] flex items-center justify-center p-3"
          onClick={() => setShowFoodModal(false)}
        >
          <div
            className="w-full max-w-md bg-white rounded-2xl border border-[#0F1B18]/8 shadow-2xl p-3.5 animate-soft-scale-in max-h-[85vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[#0F1B18]/6 shrink-0">
              <span className="text-[13.5px] font-extrabold text-[#0F1B18]">
                جایگزین‌های هوشمند و غذای ایرانی
              </span>
              <button
                type="button"
                onClick={() => setShowFoodModal(false)}
                aria-label="بستن"
                className="w-8 h-8 rounded-lg bg-[#EFF3F1] hover:bg-[#E1ECE8] flex items-center justify-center text-[#0F1B18] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="mt-3 overflow-y-auto no-scrollbar space-y-3">
              <div className="space-y-2">
                {swaps.map((swap) => (
                  <div
                    key={swap.id}
                    className="rounded-xl border border-[#0F1B18]/[0.07] p-2.5 flex items-center justify-between gap-2 text-[11px]"
                  >
                    <div className="min-w-0">
                      <div className="text-[#647570] line-through truncate">
                        {swap.removeLabel}
                      </div>
                      <div className="text-[#0A6650] font-bold truncate">{swap.replaceLabel}</div>
                    </div>
                    <span className="shrink-0 font-extrabold text-[#0A6650] tabular-nums bg-[#E4F3EE] px-2 py-0.5 rounded-md">
                      {toPersianDigits(swap.savedCalories)}− کالری
                    </span>
                  </div>
                ))}
              </div>

              <div className="divide-y divide-[#0F1B18]/[0.06] rounded-xl border border-[#0F1B18]/[0.07]">
                {IRANIAN_FOOD_REFERENCE.map((item) => (
                  <div
                    key={item.id}
                    className="px-3 py-2 flex items-center justify-between gap-2 text-[11px]"
                  >
                    <div className="min-w-0">
                      <span className="font-bold text-[#0F1B18] block truncate">{item.name}</span>
                      <span className="text-[10px] text-[#647570]">{item.portionLabel}</span>
                    </div>
                    <div className="text-left shrink-0 tabular-nums">
                      <span className="font-bold text-[#0F1B18] block">
                        {toPersianDigits(item.calories)} کالری
                      </span>
                      <span className="text-[10px] font-semibold text-[#0A6650]">
                        {toPersianDigits(item.proteinGrams)} گ پروتئین
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
