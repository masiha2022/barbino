import { StressLevel } from '../shared/types';

export interface StressQuestion {
  id: string;
  category: 'eating' | 'sleep' | 'somatic';
  prompt: string;
  options: { label: string; score: 0 | 1 | 2 }[];
}

export const STRESS_QUESTIONS: StressQuestion[] = [
  {
    id: 'craving',
    category: 'eating',
    prompt: 'در فشار کاری، میل به شیرینی یا ریزه‌خواری عصبی دارید؟',
    options: [
      { label: 'به ندرت', score: 0 },
      { label: 'گاهی', score: 1 },
      { label: 'زیاد', score: 2 },
    ],
  },
  {
    id: 'sleep',
    category: 'sleep',
    prompt: 'کیفیت خواب شبانه و سرحالی صبح شما چطور است؟',
    options: [
      { label: 'عمیق و سرحال', score: 0 },
      { label: 'معمولی', score: 1 },
      { label: 'سبک و خسته', score: 2 },
    ],
  },
  {
    id: 'tension',
    category: 'somatic',
    prompt: 'تنش ذهنی یا گرفتگی شانه و گردن در روز چقدر است؟',
    options: [
      { label: 'آرام هستم', score: 0 },
      { label: 'متوسط', score: 1 },
      { label: 'همیشگی', score: 2 },
    ],
  },
  {
    id: 'belly_reaction',
    category: 'somatic',
    prompt: 'واکنش بدن به بی‌نظمی غذا یا نگرانی چیست؟',
    options: [
      { label: 'ثابت می‌ماند', score: 0 },
      { label: 'کمی پف شکمی', score: 1 },
      { label: 'تجمع دور شکم', score: 2 },
    ],
  },
  {
    id: 'fatigue',
    category: 'eating',
    prompt: 'عصرها افت انرژی و نیاز شدید به قند یا قهوه دارید؟',
    options: [
      { label: 'به‌ندرت', score: 0 },
      { label: 'برخی روزها', score: 1 },
      { label: 'تقریباً هر روز', score: 2 },
    ],
  },
  {
    id: 'focus',
    category: 'somatic',
    prompt: 'در فشار فکری، تمرکز و آرامش درونی شما چطور است؟',
    options: [
      { label: 'مسلط و آرام', score: 0 },
      { label: 'کمی حواس‌پرت', score: 1 },
      { label: 'بسیار مضطرب', score: 2 },
    ],
  },
  {
    id: 'emotional_eating',
    category: 'eating',
    prompt: 'هنگام نگرانی، کنترل مقدار غذا و سیری چطور است؟',
    options: [
      { label: 'کاملاً متعادل', score: 0 },
      { label: 'کمی دشوار', score: 1 },
      { label: 'پرخوری سریع', score: 2 },
    ],
  },
  {
    id: 'recovery',
    category: 'sleep',
    prompt: 'شب‌ها چقدر سریع افکار را رها و ریکاوری می‌شوید؟',
    options: [
      { label: 'خیلی سریع', score: 0 },
      { label: 'با کمی زمان', score: 1 },
      { label: 'به‌سختی', score: 2 },
    ],
  },
];

export interface StressProfileInfo {
  level: StressLevel;
  title: string;
  badgeCls: string;
  cortisolEffect: string;
  detailedMechanism: string;
  actionTip: string;
  dailyProtocol: [string, string, string];
}

export const STRESS_PROFILES: Record<StressLevel, StressProfileInfo> = {
  low: {
    level: 'low',
    title: 'استرس پایین و متابولیسم متعادل',
    badgeCls: 'bg-[#E4F3EE] text-[#0A6650]',
    cortisolEffect: 'هورمون کورتیزول در تعادل است و بدن به‌راحتی به چربی‌سوزی پاسخ می‌دهد.',
    detailedMechanism:
      'ریتم طبیعی خواب و آرامش عصبی شما مانع ترشح بی‌موقع انسولین و ذخیره چربی احشایی می‌شود؛ بنابراین بدن انرژی دریافتی را به جای ذخیره شکمی صرف عضله و تحرک روزانه می‌کند.',
    actionTip: 'تداوم خواب منظم و پیاده‌روی سبک، راندمان متابولیسم شما را در اوج نگه می‌دارد.',
    dailyProtocol: [
      'صبح: آب ولرم و پروتئین متعادل ظرف یک ساعت پس از بیداری',
      'عصر: ۲۰ دقیقه پیاده‌روی هوازی سبک برای حفظ حساسیت انسولین',
      'شب: خواب ثابت پیش از نیمه‌شب برای ریکاوری کامل هورمونی',
    ],
  },
  moderate: {
    level: 'moderate',
    title: 'استرس متوسط (نوسان کورتیزول)',
    badgeCls: 'bg-[#FEF3C7] text-[#B45309]',
    cortisolEffect: 'فشارهای مقطعی می‌تواند میل به کربوهیدرات عصرگاهی و احتباس آب را بیشتر کند.',
    detailedMechanism:
      'نوسان کورتیزول در ساعات کاری قند خون را دچار افت‌وخیز می‌کند؛ این موضوع در عصر به هوس شیرینی، احساس خستگی کاذب و ورم یا پف خفیف در ناحیه میانی بدن منجر می‌شود.',
    actionTip: '۱۰ دقیقه تنفس آرام بعد از کار، میان‌وعده پروتئینی عصر و منیزیم طبیعی عالی است.',
    dailyProtocol: [
      'صبح: صبحانه غنی از پروتئین برای مهار پرش کورتیزول صبحگاهی',
      'عصر: میان‌وعده آجیل خام یا ماست یونانی قبل از شروع هوس شیرینی',
      'شب: ۱۰ دقیقه تنفس عمیق شکمی و قطع کافئین پس از ساعت ۱۶',
    ],
  },
  high: {
    level: 'high',
    title: 'استرس بالا (کورتیزول مقاوم شکمی)',
    badgeCls: 'bg-[#FEE2E2] text-[#B91C1C]',
    cortisolEffect:
      'کورتیزول بالا سرعت متابولیسم را کند کرده و ذخیره چربی در ناحیه شکم و پهلو را تشدید می‌کند.',
    detailedMechanism:
      'بالاماندن مزمن کورتیزول به بدن پیام «ذخیره‌سازی بقا» می‌دهد؛ در این وضعیت حتی با کم‌خوری، بدن چربی دور شکم را حفظ کرده، عضله‌سوزی می‌کند و میل شدیدی به قند سریع می‌سازد.',
    actionTip:
      'پروتئین صبحانه، حذف کافئین عصر، شام سبک و رژیم بدون گرسنگی کلید آرام‌سازی بدن شماست.',
    dailyProtocol: [
      'صبح: بدون گرسنگی؛ تخم‌مرغ یا پنیر و گردو برای آرام‌کردن محور استرس',
      'عصر: حذف قهوه/قند عصرگاهی و جایگزینی با دمنوش به‌لیمو یا بابونه',
      'شب: شام سبک ۳ ساعت قبل خواب و دوری از موبایل برای کاهش کورتیزول شبانه',
    ],
  },
};

export interface StressEvaluationResult {
  score: number;
  maxScore: number;
  percent: number;
  level: StressLevel;
  profile: StressProfileInfo;
  dimensions: {
    eatingPct: number;
    sleepPct: number;
    somaticPct: number;
  };
}

export function evaluateStressAnswers(
  answers: Record<string, 0 | 1 | 2>
): StressEvaluationResult {
  const maxScore = STRESS_QUESTIONS.length * 2;
  const total = STRESS_QUESTIONS.reduce((sum, q) => sum + (answers[q.id] ?? 1), 0);
  const level: StressLevel = total <= 5 ? 'low' : total <= 10 ? 'moderate' : 'high';

  const calcDim = (category: StressQuestion['category']) => {
    const items = STRESS_QUESTIONS.filter((q) => q.category === category);
    const dimMax = Math.max(1, items.length * 2);
    const dimSum = items.reduce((sum, q) => sum + (answers[q.id] ?? 1), 0);
    return Math.round((dimSum / dimMax) * 100);
  };

  return {
    score: total,
    maxScore,
    percent: Math.round((total / maxScore) * 100),
    level,
    profile: STRESS_PROFILES[level],
    dimensions: {
      eatingPct: calcDim('eating'),
      sleepPct: calcDim('sleep'),
      somaticPct: calcDim('somatic'),
    },
  };
}
