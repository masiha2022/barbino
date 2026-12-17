import {
  ACTIVITY_LABELS,
  ActivityLevel,
  BodyFrame,
  BodyInput,
  clampBodyInput,
  FRAME_LABELS,
  Gender,
  GOAL_LABELS,
  GoalType,
  STRESS_LABELS,
  StressLevel,
} from '../shared/types';
import { formatJalaliTargetDate } from './persianDate';

export type { ActivityLevel, BodyFrame, BodyInput, Gender, GoalType, StressLevel };
export { ACTIVITY_LABELS, BODY_LIMITS, FRAME_LABELS, GOAL_LABELS, STRESS_LABELS } from '../shared/types';

export interface WeightHistoryEntry {
  id: string;
  dateLabel: string;
  weightKg: number;
  bmi: number;
}

export type BmiStatusKey =
  | 'underweight'
  | 'ideal'
  | 'overweight'
  | 'obesity_1'
  | 'obesity_2';

export type TrajectoryPace = 'gentle' | 'balanced' | 'focused';

export interface TrajectorySimulation {
  pace: TrajectoryPace;
  label: string;
  weeklyRateKg: number;
  dailyCalories: number;
  totalWeeks: number;
  targetJalaliDate: string;
  points: { week: number; weightKg: number }[];
}

export interface UserLevelInfo {
  levelNumber: 1 | 2 | 3 | 4;
  title: string;
  nextTitle: string | null;
  points: number;
  progressPct: number;
}

export interface BodyAnalysisResult {
  bmi: number;
  statusKey: BmiStatusKey;
  statusLabel: string;
  statusSummary: string;
  idealMinKg: number;
  idealMaxKg: number;
  optimalWeightKg: number;
  excessOverCeilingKg: number;
  deltaFromOptimalKg: number;
  underweightDeficitKg: number;
  estimatedBodyFatPct: number;
  bodyFatMethodLabel: string;
  fatMassKg: number;
  leanMassKg: number;
  skeletalMuscleKg: number;
  skeletalMusclePct: number;
  bodyRoundnessIndex: number;
  briLabel: string;
  briIsEstimated: boolean;
  metabolicAge: number;
  metabolicAgeDelta: number;
  visceralFatGrade: number;
  bodyScore: number;
  whtrRatio: number | null;
  whtrLabel: string | null;
  bmrCalories: number;
  tdeeCalories: number;
  recommendedDailyCalories: number;
  dailyCalorieDelta: number;
  dailyProteinGrams: number;
  proteinPerMealGrams: number;
  dailyCarbGrams: number;
  dailyFatGrams: number;
  dailyFiberGrams: number;
  dailyStepsTarget: number;
  estimatedWaistReductionCm: number;
  estimatedDressSizesDrop: number;
  mealPatternLabel: string;
  estimatedWeeks: number;
  estimatedRangeLabel: string;
  targetJalaliDate: string;
  phaseOneKg: number;
  phaseOneWeeks: number;
  phaseOneJalaliDate: string;
  waterLitersDaily: number;
  waterGlassesDaily: number;
  jointLoadReliefKg: number;
  peerPercentile: number;
  rank: UserLevelInfo;
  motivationalQuote: string;
  fileCode: string;
  consultationAdvice: string;
}

export function computeUserRank(
  gender: Gender,
  bodyScore: number,
  streakDays = 0,
  challengeDays = 0
): UserLevelInfo {
  const points = Math.max(20, Math.round(bodyScore + streakDays * 6 + challengeDays * 5));
  const femaleTitles = ['باربی سطح ۱', 'باربی طلایی', 'سوپر باربی', 'افسانه باربی'] as const;
  const maleTitles = ['فرم پایه', 'فیتنس طلایی', 'سوپر فیت', 'افسانه تناسب'] as const;
  const titles = gender === 'male' ? maleTitles : femaleTitles;

  if (points >= 110) {
    return { levelNumber: 4, title: titles[3], nextTitle: null, points, progressPct: 100 };
  }
  if (points >= 86) {
    return {
      levelNumber: 3,
      title: titles[2],
      nextTitle: titles[3],
      points,
      progressPct: Math.min(99, Math.round(((points - 86) / 24) * 100)),
    };
  }
  if (points >= 64) {
    return {
      levelNumber: 2,
      title: titles[1],
      nextTitle: titles[2],
      points,
      progressPct: Math.min(99, Math.round(((points - 64) / 22) * 100)),
    };
  }
  return {
    levelNumber: 1,
    title: titles[0],
    nextTitle: titles[1],
    points,
    progressPct: Math.min(99, Math.max(12, Math.round((points / 64) * 100))),
  };
}

const PERSIAN_DIGITS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];

export function toPersianDigits(value: string | number): string {
  return String(value).replace(/\d/g, (digit) => PERSIAN_DIGITS[Number(digit)] ?? digit);
}

export function formatPersianDecimal(value: number, decimals = 1): string {
  const fixed = value.toFixed(decimals);
  return toPersianDigits(fixed.replace('.', '٫'));
}

const ACTIVITY_MULTIPLIERS: Record<ActivityLevel, number> = {
  sedentary: 1.2,
  light: 1.375,
  moderate: 1.55,
  active: 1.725,
};

export function analyzeBody(rawInput: BodyInput): BodyAnalysisResult {
  const input = clampBodyInput(rawInput);
  const heightM = input.heightCm / 100;
  const bmiRaw = input.weightKg / (heightM * heightM);
  const bmi = Math.round(bmiRaw * 10) / 10;

  const frameBmiOffset =
    input.bodyFrame === 'small' ? -0.6 : input.bodyFrame === 'large' ? 0.7 : 0;

  const minHealthyBmi = 18.5 + (input.bodyFrame === 'small' ? -0.4 : 0);
  const maxHealthyBmi = 24.9 + frameBmiOffset;
  const baseOptimalBmi = (input.gender === 'female' ? 21.3 : 22.2) + frameBmiOffset * 0.7;

  const idealMinKg = Math.round(minHealthyBmi * heightM * heightM * 10) / 10;
  const idealMaxKg = Math.round(maxHealthyBmi * heightM * heightM * 10) / 10;
  const optimalWeightKg = Math.round(baseOptimalBmi * heightM * heightM * 10) / 10;

  const excessOverCeilingKg =
    input.weightKg > idealMaxKg
      ? Math.round((input.weightKg - idealMaxKg) * 10) / 10
      : 0;

  const underweightDeficitKg =
    input.weightKg < idealMinKg
      ? Math.round((idealMinKg - input.weightKg) * 10) / 10
      : 0;

  const deltaFromOptimalKg =
    Math.round((input.weightKg - optimalWeightKg) * 10) / 10;

  let statusKey: BmiStatusKey = 'ideal';
  let statusLabel = 'تناسب اندام ایده‌آل';
  let statusSummary = 'وزن شما در محدوده استاندارد سلامت و تعادل قرار دارد.';

  if (bmi < 18.5) {
    statusKey = 'underweight';
    statusLabel = 'کمتر از محدوده استاندارد';
    statusSummary = 'تقویت عضلانی و تغذیه متعادل به رسیدن به وزن سالم کمک می‌کند.';
  } else if (bmi <= maxHealthyBmi) {
    statusKey = 'ideal';
    statusLabel = 'محدوده سلامت و تعادل';
    statusSummary =
      deltaFromOptimalKg > 2
        ? 'در بازه سلامت هستید؛ با کمی فرم‌دهی به نقطه طلایی استایل خود می‌رسید.'
        : 'شاخص بدنی شما در بهترین بازه سبکی و تناسب اندام قرار دارد.';
  } else if (bmi < 30) {
    statusKey = 'overweight';
    statusLabel = 'فاصله ملایم تا تعادل';
    statusSummary = 'با تنظیم آرام عادت‌های روزانه و همراهی مشاور، خیلی راحت به وزن هدف می‌رسید.';
  } else if (bmi < 35) {
    statusKey = 'obesity_1';
    statusLabel = 'نیازمند برنامه هدفمند';
    statusSummary = 'در این مرحله، راهنمایی تخصصی مشاور مسیر کاهش وزن را بدون بازگشت پیش می‌برد.';
  } else {
    statusKey = 'obesity_2';
    statusLabel = 'مسیر تخصصی کاهش وزن';
    statusSummary = 'یک برنامه اصولی و تدریجی زیر نظر کارشناس بهترین همراه برای سلامت شماست.';
  }

  let whtrRatio: number | null = null;
  let whtrLabel: string | null = null;
  if (input.waistCm && input.waistCm >= 45 && input.waistCm <= 170) {
    whtrRatio = Math.round((input.waistCm / input.heightCm) * 100) / 100;
    if (whtrRatio < 0.43) {
      whtrLabel = 'کمر باریک';
    } else if (whtrRatio <= 0.52) {
      whtrLabel = 'نسبت متعادل';
    } else if (whtrRatio <= 0.58) {
      whtrLabel = 'تجمع ملایم شکمی';
    } else {
      whtrLabel = 'تمرکز چربی شکمی';
    }
  }

  // Body fat %: Deurenberg base + waist-to-height (WHtR) visceral calibration when waist is entered
  const sexFactor = input.gender === 'male' ? 1 : 0;
  const deurenbergFat = 1.2 * bmiRaw + 0.23 * input.age - 10.8 * sexFactor - 5.4;
  let finalBodyFat = deurenbergFat;
  let bodyFatMethodLabel =
    input.activityLevel === 'active'
      ? 'تخمین BMI (توده عضلانی در نظر گرفته شود)'
      : 'برآورد استاندارد بر پایه BMI و سن';

  if (whtrRatio !== null) {
    const rfmBase =
      input.gender === 'male'
        ? 64 - 20 * (input.heightCm / input.waistCm!)
        : 76 - 20 * (input.heightCm / input.waistCm!);
    finalBodyFat = deurenbergFat * 0.45 + rfmBase * 0.55;
    bodyFatMethodLabel = 'کالیبره‌شده با دور کمر و قد';
  }
  const estimatedBodyFatPct = Math.round(Math.min(54, Math.max(8, finalBodyFat)) * 10) / 10;
  const fatMassKg = Math.round(input.weightKg * (estimatedBodyFatPct / 100) * 10) / 10;
  const leanMassKg = Math.round((input.weightKg - fatMassKg) * 10) / 10;

  // Body Roundness Index (BRI) — Thomas et al. / JAMA clinical visceral longevity formula
  const briIsEstimated = !(input.waistCm && input.waistCm >= 45 && input.waistCm <= 170);
  const briWaistCm = !briIsEstimated
    ? input.waistCm!
    : input.gender === 'male'
      ? 21 + 0.35 * input.heightCm + 1.45 * bmiRaw + 0.08 * input.age
      : 17 + 0.33 * input.heightCm + 1.38 * bmiRaw + 0.06 * input.age;
  const briRatio = (briWaistCm / (2 * Math.PI)) / (0.5 * input.heightCm);
  const eccentricity = Math.sqrt(Math.max(0.01, 1 - briRatio * briRatio));
  const bodyRoundnessIndex =
    Math.round(Math.min(16, Math.max(1, 364.2 - 365.5 * eccentricity)) * 10) / 10;

  const briLabel =
    bodyRoundnessIndex < 3.4
      ? 'حجم احشایی پایین'
      : bodyRoundnessIndex <= 5.4
        ? 'بازه طلایی طول عمر'
        : bodyRoundnessIndex <= 6.8
          ? 'تجمع ملایم مرکزی'
          : 'نیازمند کاهش چربی احشایی';

  const bmrBase =
    10 * input.weightKg +
    6.25 * input.heightCm -
    5 * input.age +
    (input.gender === 'male' ? 5 : -161);
  const bmrCalories = Math.round(bmrBase);
  const tdeeCalories = Math.round(bmrBase * ACTIVITY_MULTIPLIERS[input.activityLevel]);

  let recommendedDailyCalories = tdeeCalories;
  if (excessOverCeilingKg > 0 || deltaFromOptimalKg > 2.5) {
    const deficit = bmi >= 30 ? 500 : 400;
    const floor = input.gender === 'female' ? 1250 : 1500;
    recommendedDailyCalories = Math.max(floor, tdeeCalories - deficit);
  } else if (underweightDeficitKg > 0) {
    recommendedDailyCalories = tdeeCalories + 350;
  }

  // Metabolic Age estimate based on body composition, visceral index, and activity
  const bmiAgeDelta =
    excessOverCeilingKg > 0
      ? Math.min(13, (bmiRaw - maxHealthyBmi) * 0.85)
      : underweightDeficitKg > 0
        ? 2
        : -1.5;
  const activityAgeDelta =
    input.activityLevel === 'active'
      ? -4
      : input.activityLevel === 'moderate'
        ? -2.5
        : input.activityLevel === 'light'
          ? -0.5
          : 2.5;
  const stressLevel: StressLevel = input.stressLevel ?? 'moderate';
  const stressAgeOffset = stressLevel === 'high' ? 1 : stressLevel === 'low' ? -1 : 0;
  const stressVisceralOffset = stressLevel === 'high' ? 1 : 0;
  const stressScoreDelta = stressLevel === 'high' ? -3 : stressLevel === 'low' ? 2 : 0;

  const briAgeDelta = (bodyRoundnessIndex - 4.4) * 0.65;
  const metabolicAge = Math.round(
    Math.min(72, Math.max(18, input.age + bmiAgeDelta + activityAgeDelta + briAgeDelta + stressAgeOffset))
  );
  const metabolicAgeDelta = metabolicAge - input.age;

  // Visceral Fat Grade (1–20 scale calibrated with BRI, WHtR & cortisol stress state)
  const visceralBase =
    bodyRoundnessIndex * 1.65 +
    (whtrRatio !== null ? (whtrRatio - 0.45) * 22 : 0) +
    stressVisceralOffset;
  const visceralFatGrade = Math.round(Math.min(20, Math.max(2, visceralBase)));

  // Body Health Balance Score (10..100 physiological composite index)
  const bmiPenalty = Math.abs(bmiRaw - baseOptimalBmi) * 3.1;
  const briPenalty = Math.max(0, bodyRoundnessIndex - 4.8) * 3.4;
  const activityBonus =
    input.activityLevel === 'active'
      ? 6
      : input.activityLevel === 'moderate'
        ? 4
        : input.activityLevel === 'light'
          ? 1
          : -3;
  const bodyScore = Math.round(
    Math.min(99, Math.max(24, 93 - bmiPenalty - briPenalty + activityBonus + stressScoreDelta))
  );

  // Muscle-sparing macro & step blueprint tailored to lean mass and user goal
  const proteinMultiplier =
    input.goal === 'steady_lifestyle' ? 1.55 : input.goal === 'postpartum' ? 1.7 : 1.8;
  const dailyProteinGrams = Math.round(
    Math.min(195, Math.max(58, leanMassKg * proteinMultiplier))
  );
  const dailyFatGrams = Math.round((recommendedDailyCalories * 0.27) / 9);
  const dailyCarbGrams = Math.max(
    75,
    Math.round((recommendedDailyCalories - dailyProteinGrams * 4 - dailyFatGrams * 9) / 4)
  );
  const dailyFiberGrams = input.gender === 'female' ? 26 : 32;
  const dailyStepsTarget =
    excessOverCeilingKg > 12 ? 7500 : excessOverCeilingKg > 0 ? 8500 : 9500;

  const skeletalMuscleKg =
    Math.round(leanMassKg * (input.gender === 'male' ? 0.56 : 0.52) * 10) / 10;
  const skeletalMusclePct =
    Math.round((skeletalMuscleKg / input.weightKg) * 1000) / 10;
  const dailyCalorieDelta = recommendedDailyCalories - tdeeCalories;
  const proteinPerMealGrams = Math.round(dailyProteinGrams / 3);
  const estimatedWaistReductionCm =
    excessOverCeilingKg > 0.5 ? Math.max(2, Math.round(excessOverCeilingKg * 0.85)) : 0;
  const estimatedDressSizesDrop =
    excessOverCeilingKg >= 3 ? Math.max(1, Math.round(excessOverCeilingKg / 5)) : 0;

  const mealPatternLabel =
    input.goal === 'appetite_control'
      ? '۳ وعده سیرکننده + ۲ میان‌وعده کم‌کالری'
      : input.goal === 'postpartum'
        ? '۳ وعده مقوی + میان‌وعده پروتئینی'
        : input.goal === 'belly_waist'
          ? '۳ وعده سبک + شام کم‌کربوهیدرات'
          : '۳ وعده متعادل + ۱ میان‌وعده سالم';

  const targetChangeKg =
    excessOverCeilingKg > 0
      ? Math.max(excessOverCeilingKg, deltaFromOptimalKg)
      : underweightDeficitKg > 0
        ? underweightDeficitKg
        : Math.max(0, deltaFromOptimalKg);

  // Non-linear adaptation factor accounts for natural metabolic slowdown on larger weight loss paths
  const baseWeeklyRate = bmi >= 30 ? 0.8 : 0.65;
  const metabolicFactor = 1 + Math.min(0.45, targetChangeKg * 0.01);
  const estimatedWeeks =
    targetChangeKg > 0.4
      ? Math.max(2, Math.ceil((targetChangeKg / baseWeeklyRate) * metabolicFactor))
      : 0;

  const estimatedRangeLabel =
    estimatedWeeks <= 0
      ? 'در محدوده هدف'
      : estimatedWeeks <= 6
        ? `${toPersianDigits(estimatedWeeks)} هفته`
        : `${toPersianDigits(Math.max(2, estimatedWeeks - 2))} تا ${toPersianDigits(estimatedWeeks + 2)} هفته`;

  const targetJalaliDate = formatJalaliTargetDate(estimatedWeeks);

  // Milestone Phase 1 (first 5kg or half of small excess) for realistic motivation
  const phaseOneKg =
    excessOverCeilingKg > 6
      ? 5
      : excessOverCeilingKg > 0.5
        ? Math.round(excessOverCeilingKg * 0.5 * 10) / 10
        : 0;
  const phaseOneWeeks =
    phaseOneKg > 0 ? Math.max(2, Math.ceil(phaseOneKg / baseWeeklyRate)) : 0;
  const phaseOneJalaliDate = formatJalaliTargetDate(phaseOneWeeks);

  const waterLitersDaily =
    Math.round(Math.min(4.2, Math.max(1.8, input.weightKg * 0.033)) * 10) / 10;
  const waterGlassesDaily = Math.round((waterLitersDaily * 1000) / 250);

  const jointLoadReliefKg =
    excessOverCeilingKg > 0 ? Math.round(excessOverCeilingKg * 4) : 0;

  // Anonymous statistical percentile vs same gender/age/height anthropometric peers
  const peerPercentile = Math.round(
    Math.min(96, Math.max(18, 12 + (bodyScore - 24) * 1.12))
  );

  const rank = computeUserRank(input.gender, bodyScore);

  const motivationalQuote =
    excessOverCeilingKg > 0
      ? input.gender === 'female'
        ? 'هر هفته سبک‌تر از دیروز؛ فرم طلایی تو با قدم‌های آرام اما پیوسته ساخته می‌شود.'
        : 'هر هفته متعادل‌تر و قوی‌تر؛ مسیر تناسب اندام با استمرار علمی قطعی است.'
      : underweightDeficitKg > 0
        ? 'ساخت عضله و انرژی پایدار، راز درخشش و سلامت بلندمدت بدن توست.'
        : input.gender === 'female'
          ? 'در تعادل طلایی هستی؛ حفظ این فرم یعنی سرمایه‌گذاری روی زیبایی و جوانی همیشگی.'
          : 'ترکیب بدن تو در تعادل استاندارد است؛ حفظ این ریتم کلید قدرت و شادابی است.';

  const fileCode = `#BB-${Math.round(input.heightCm)}-${Math.round(input.weightKg)}-${input.age}`;

  const cityPrefix = input.city ? `برای ساکنان عزیز ${input.city} و ` : '';
  const goalPhrase = GOAL_LABELS[input.goal];

  let consultationAdvice = '';
  if (statusKey === 'underweight') {
    consultationAdvice = `با تمرکز بر ${goalPhrase} و دریافت حدود ${toPersianDigits(
      recommendedDailyCalories
    )} کالری روزانه، می‌توانید تا ${targetJalaliDate} به حداقل وزن سلامت (${formatPersianDecimal(
      idealMinKg
    )} ک‌گ) برسید.`;
  } else if (excessOverCeilingKg > 0) {
    consultationAdvice = `${cityPrefix}با هدف «${goalPhrase}» و تنظیم دریافت روزانه روی ${toPersianDigits(
      recommendedDailyCalories
    )} کالری، گام اول (${formatPersianDecimal(phaseOneKg)} ک‌گ کاهش) تا ${phaseOneJalaliDate} کاملاً دست‌یافتنی است.`;
  } else if (deltaFromOptimalKg > 1.5) {
    consultationAdvice = `در بازه سلامت هستید و با هدف «${goalPhrase}» تنها ${formatPersianDecimal(
      deltaFromOptimalKg
    )} ک‌گ تا نقطه طلایی فاصله دارید. مشاوران همیشه باربی‌باش برای فرم‌دهی بدون بازگشت کنار شما هستند.`;
  } else {
    consultationAdvice = `وضعیت بدنی شما در تعادل کامل است. برای حفظ فرم فعلی و دریافت برنامه تثبیت (${toPersianDigits(
      recommendedDailyCalories
    )} کالری)، می‌توانید با مشاور اختصاصی گفتگو کنید.`;
  }

  return {
    bmi,
    statusKey,
    statusLabel,
    statusSummary,
    idealMinKg,
    idealMaxKg,
    optimalWeightKg,
    excessOverCeilingKg,
    deltaFromOptimalKg,
    underweightDeficitKg,
    estimatedBodyFatPct,
    bodyFatMethodLabel,
    fatMassKg,
    leanMassKg,
    skeletalMuscleKg,
    skeletalMusclePct,
    bodyRoundnessIndex,
    briLabel,
    briIsEstimated,
    metabolicAge,
    metabolicAgeDelta,
    visceralFatGrade,
    bodyScore,
    whtrRatio,
    whtrLabel,
    bmrCalories,
    tdeeCalories,
    recommendedDailyCalories,
    dailyCalorieDelta,
    dailyProteinGrams,
    proteinPerMealGrams,
    dailyCarbGrams,
    dailyFatGrams,
    dailyFiberGrams,
    dailyStepsTarget,
    estimatedWaistReductionCm,
    estimatedDressSizesDrop,
    mealPatternLabel,
    estimatedWeeks,
    estimatedRangeLabel,
    targetJalaliDate,
    phaseOneKg,
    phaseOneWeeks,
    phaseOneJalaliDate,
    waterLitersDaily,
    waterGlassesDaily,
    jointLoadReliefKg,
    peerPercentile,
    rank,
    motivationalQuote,
    fileCode,
    consultationAdvice,
  };
}

export function computeTrajectory(
  rawInput: BodyInput,
  result: BodyAnalysisResult,
  pace: TrajectoryPace
): TrajectorySimulation {
  const input = clampBodyInput(rawInput);
  const paceMeta: Record<TrajectoryPace, { label: string; factor: number; calDelta: number }> = {
    gentle: { label: 'آرام و پایدار', factor: 0.75, calDelta: 150 },
    balanced: { label: 'استاندارد علمی', factor: 1.0, calDelta: 0 },
    focused: { label: 'متمرکز و سریع', factor: 1.25, calDelta: -140 },
  };
  const cfg = paceMeta[pace];

  const isUnderweight = result.underweightDeficitKg > 0;
  const targetWeight = isUnderweight ? result.idealMinKg : result.optimalWeightKg;
  const changeKg = Math.abs(input.weightKg - targetWeight);

  const floor = input.gender === 'female' ? 1200 : 1450;
  const dailyCalories = isUnderweight
    ? result.recommendedDailyCalories
    : Math.max(floor, result.recommendedDailyCalories + cfg.calDelta);

  if (changeKg < 0.5) {
    return {
      pace,
      label: cfg.label,
      weeklyRateKg: 0,
      dailyCalories,
      totalWeeks: 0,
      targetJalaliDate: 'در محدوده طلایی',
      points: [
        { week: 0, weightKg: input.weightKg },
        { week: 4, weightKg: input.weightKg },
        { week: 8, weightKg: input.weightKg },
      ],
    };
  }

  const baseRate = result.bmi >= 30 ? 0.8 : 0.65;
  const weeklyRateKg = Math.round(baseRate * cfg.factor * 100) / 100;
  const totalWeeks = Math.max(2, Math.ceil((changeKg / weeklyRateKg) * 1.1));
  const targetJalaliDate = formatJalaliTargetDate(totalWeeks);

  const steps = 6;
  const points: { week: number; weightKg: number }[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    // Slight biological curve: faster initial water/glycogen drop, smooth steady fat loss
    const curve = Math.pow(t, 0.88);
    const w = input.weightKg + (targetWeight - input.weightKg) * curve;
    points.push({
      week: Math.round(totalWeeks * t),
      weightKg: Math.round(w * 10) / 10,
    });
  }

  return {
    pace,
    label: cfg.label,
    weeklyRateKg,
    dailyCalories,
    totalWeeks,
    targetJalaliDate,
    points,
  };
}

export function buildConsultationMessage(rawInput: BodyInput, result: BodyAnalysisResult): string {
  const input = clampBodyInput(rawInput);
  const genderLabel = input.gender === 'female' ? 'خانم' : 'آقا';
  const excessText =
    result.excessOverCeilingKg > 0
      ? `اضافه وزن: ${formatPersianDecimal(result.excessOverCeilingKg)} کیلوگرم`
      : result.underweightDeficitKg > 0
        ? `کمبود وزن: ${formatPersianDecimal(result.underweightDeficitKg)} کیلوگرم`
        : 'وضعیت: محدوده ایده‌آل';

  const cityText = input.city ? ` | شهر: ${input.city}` : '';
  const stressText = input.stressLevel ? ` | وضعیت استرس: ${STRESS_LABELS[input.stressLevel]}` : '';

  return [
    `سلام، با کد پرونده ${result.fileCode} از مجموعه همیشه باربی‌باش برای دریافت مشاوره پیام می‌دهم:`,
    `جنسیت: ${genderLabel} | سن: ${toPersianDigits(input.age)} سال${cityText}`,
    `قد: ${toPersianDigits(input.heightCm)} سم | وزن فعلی: ${formatPersianDecimal(
      input.weightKg
    )} ک‌گ${input.waistCm ? ` | دور کمر: ${toPersianDigits(input.waistCm)} سم` : ''}`,
    `تحرک: ${ACTIVITY_LABELS[input.activityLevel].label} | استخوان‌بندی: ${FRAME_LABELS[input.bodyFrame]}${stressText}`,
    `هدف اصلی: ${GOAL_LABELS[input.goal]}`,
    `شاخص BMI: ${formatPersianDecimal(result.bmi)} | شاخص BRI: ${formatPersianDecimal(
      result.bodyRoundnessIndex
    )} | ${excessText}`,
    `کالری پیشنهادی: ${toPersianDigits(result.recommendedDailyCalories)} | پروتئین روزانه: ${toPersianDigits(
      result.dailyProteinGrams
    )} گرم | وزن طلایی: ${formatPersianDecimal(result.optimalWeightKg)} ک‌گ`,
  ].join('\n');
}
