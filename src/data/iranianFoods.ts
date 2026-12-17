import { GoalType } from '../shared/types';

export interface IranianFoodItem {
  id: string;
  name: string;
  portionLabel: string;
  calories: number;
  proteinGrams: number;
  category: 'اصلی' | 'پروتئین' | 'جایگزین هوشمند';
}

export interface SmartSwapIdea {
  id: string;
  removeLabel: string;
  replaceLabel: string;
  savedCalories: number;
}

export interface DailyHabitTemplate {
  id: string;
  label: string;
  goals?: GoalType[];
}

export const IRANIAN_FOOD_REFERENCE: IranianFoodItem[] = [
  {
    id: 'rice',
    name: 'برنج پخته (کته یا آبکش)',
    portionLabel: 'هر ۵ قاشق غذاخوری',
    calories: 165,
    proteinGrams: 3,
    category: 'اصلی',
  },
  {
    id: 'sangak',
    name: 'نان سنگک سبوس‌دار',
    portionLabel: '۱ کف دست (۳۰ گرم)',
    calories: 80,
    proteinGrams: 3,
    category: 'اصلی',
  },
  {
    id: 'ghormeh',
    name: 'خورشت قورمه‌سبزی کم‌روغن',
    portionLabel: '۱ پیاله متوسط',
    calories: 245,
    proteinGrams: 16,
    category: 'اصلی',
  },
  {
    id: 'kabab',
    name: 'کباب کوبیده',
    portionLabel: '۱ سیخ (۱۰۰ گرم)',
    calories: 270,
    proteinGrams: 19,
    category: 'پروتئین',
  },
  {
    id: 'joojeh',
    name: 'جوجه‌کباب سینه مرغ',
    portionLabel: '۱۰۰ گرم گریل‌شده',
    calories: 165,
    proteinGrams: 29,
    category: 'پروتئین',
  },
  {
    id: 'egg',
    name: 'تخم‌مرغ آب‌پز یا املت کم‌روغن',
    portionLabel: '۲ عدد متوسط',
    calories: 155,
    proteinGrams: 13,
    category: 'پروتئین',
  },
];

export const SMART_SWAP_IDEAS: Record<GoalType, SmartSwapIdea[]> = {
  belly_waist: [
    {
      id: 'bw1',
      removeLabel: '۱ لیوان نوشابه و ۴ قاشق برنج اضافی',
      replaceLabel: 'دوغ کفیر + سالاد شیرازی پرلیمو',
      savedCalories: 260,
    },
    {
      id: 'bw2',
      removeLabel: 'شیرینی و بیسکویت عصرانه',
      replaceLabel: 'چای دارچین + ۵ بادام خام',
      savedCalories: 210,
    },
  ],
  appetite_control: [
    {
      id: 'ac1',
      removeLabel: 'نان سفید و پنیر پرچرب صبحانه',
      replaceLabel: '۲ تخم‌مرغ + ۱ کف دست سنگک',
      savedCalories: 185,
    },
    {
      id: 'ac2',
      removeLabel: 'بستنی یا دسر بعد از شام',
      replaceLabel: 'ماست کم‌چرب + تخم شربتی و دارچین',
      savedCalories: 230,
    },
  ],
  postpartum: [
    {
      id: 'pp1',
      removeLabel: 'کاچی یا شربت‌های پرشکر',
      replaceLabel: 'شیر گرم + خرما + کنجد بو داده',
      savedCalories: 220,
    },
    {
      id: 'pp2',
      removeLabel: 'سیب‌زمینی سرخ‌کرده کنار غذا',
      replaceLabel: 'فیله مرغ گریل + سبزیجات بخارپز',
      savedCalories: 240,
    },
  ],
  steady_lifestyle: [
    {
      id: 'sl1',
      removeLabel: 'سس مایونز و روغن زیاد سالاد',
      replaceLabel: 'روغن زیتون بکر + آب‌نارنج طبیعی',
      savedCalories: 170,
    },
    {
      id: 'sl2',
      removeLabel: 'میان‌پرهیزهای نامنظم و فست‌فود',
      replaceLabel: 'جوجه‌کباب خانگی + سبزی خوردن',
      savedCalories: 310,
    },
  ],
};

export const HABIT_TEMPLATES: DailyHabitTemplate[] = [
  { id: 'water', label: 'تکمیل لیوان‌های آب روزانه' },
  { id: 'walk', label: '۱۰ دقیقه پیاده‌روی بعد از وعده اصلی' },
  { id: 'protein', label: 'پروتئین کافی در صبحانه یا ناهار' },
  { id: 'sugar', label: 'حذف قند مصنوعی و نوشیدنی شیرین' },
];

export function computePracticalPortionSummary(dailyCalories: number): {
  riceSpoonsPerMeal: number;
  sangakPalmsPerDay: number;
  proteinUnitsPerDay: number;
} {
  const riceSpoonsPerMeal = dailyCalories >= 2000 ? 8 : dailyCalories >= 1600 ? 6 : 4;
  const sangakPalmsPerDay = dailyCalories >= 1900 ? 4 : dailyCalories >= 1500 ? 3 : 2;
  const proteinUnitsPerDay = dailyCalories >= 1900 ? 3 : 2;
  return { riceSpoonsPerMeal, sangakPalmsPerDay, proteinUnitsPerDay };
}

export interface MealPlanSlot {
  meal: string;
  suggestion: string;
  kcalHint: string;
}

export function buildPersonalizedMealPlan(
  dailyCalories: number,
  goal: GoalType
): MealPlanSlot[] {
  const { riceSpoonsPerMeal } = computePracticalPortionSummary(dailyCalories);
  const lunchProtein =
    goal === 'postpartum'
      ? '۱۰۰ گرم ماهیچه یا مرغ + خورشت کم‌روغن'
      : '۱۲۰ گرم سینه مرغ گریل یا کباب کوبیده خانگی';
  const breakfast =
    goal === 'appetite_control'
      ? '۲ تخم‌مرغ آب‌پز + ۱ کف دست سنگک + گوجه و خیار'
      : 'نان سنگک سبوس‌دار + پنیر کم‌نمک + ۳ گردو و سبزی';
  const snack =
    goal === 'belly_waist'
      ? 'چای سبز دارچینی + ۵ بادام خام یا ۱ سیب'
      : '۱ پیاله ماست یونانی + ۳ عدد خرما یا تخم‌شربتی';
  const dinner =
    goal === 'belly_waist'
      ? 'خوراک عدس یا سوپ جو سبک + سالاد شیرازی بدون سس'
      : 'فیله مرغ یا تخم‌مرغ سبزیجات + ۱ کف دست نان سنگک';

  return [
    {
      meal: 'صبحانه',
      suggestion: breakfast,
      kcalHint: `${Math.round(dailyCalories * 0.24)} کالری`,
    },
    {
      meal: 'ناهار',
      suggestion: `${riceSpoonsPerMeal} قاشق برنج کته + ${lunchProtein}`,
      kcalHint: `${Math.round(dailyCalories * 0.38)} کالری`,
    },
    {
      meal: 'میان‌وعده',
      suggestion: snack,
      kcalHint: `${Math.round(dailyCalories * 0.14)} کالری`,
    },
    {
      meal: 'شام',
      suggestion: dinner,
      kcalHint: `${Math.round(dailyCalories * 0.24)} کالری`,
    },
  ];
}
