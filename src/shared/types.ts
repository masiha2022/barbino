export type Gender = 'female' | 'male';
export type ActivityLevel = 'sedentary' | 'light' | 'moderate' | 'active';
export type BodyFrame = 'small' | 'medium' | 'large';
export type GoalType =
  | 'belly_waist'
  | 'appetite_control'
  | 'postpartum'
  | 'steady_lifestyle';
export type LeadStatus = 'pending' | 'contacted' | 'converted';
export type StressLevel = 'low' | 'moderate' | 'high';

export interface JalaliBirthDate {
  year: number;
  month: number; // 1..12
  day: number; // 1..31
}

export const BODY_LIMITS = {
  age: { min: 20, max: 60 },
  weightKg: { min: 60, max: 180 },
  heightCm: { min: 130, max: 220 },
  waistCm: { min: 50, max: 160 },
} as const;

export const ACTIVITY_LABELS: Record<ActivityLevel, { label: string; hint: string }> = {
  sedentary: { label: 'کم‌تحرک', hint: 'کار پشت‌میز یا تحرک محدود' },
  light: { label: 'سبک', hint: 'پیاده‌روی سبک ۱ تا ۳ روز' },
  moderate: { label: 'متوسط', hint: 'فعالیت منظم ۳ تا ۵ روز' },
  active: { label: 'پرتحرک', hint: 'ورزش سنگین یا شغل پرتحرک' },
};

export const FRAME_LABELS: Record<BodyFrame, string> = {
  small: 'ظریف',
  medium: 'متوسط',
  large: 'درشت',
};

export const GOAL_LABELS: Record<GoalType, string> = {
  belly_waist: 'کاهش سایز شکم و پهلو',
  appetite_control: 'کنترل اشتها و ریزه‌خواری',
  postpartum: 'تناسب اندام پس از زایمان',
  steady_lifestyle: 'تغذیه اصولی و تثبیت وزن',
};

export const STRESS_LABELS: Record<StressLevel, string> = {
  low: 'آرام و کم‌استرس',
  moderate: 'استرس متعادل',
  high: 'استرس بالا (اثر کورتیزولی)',
};

export const LEAD_STATUS_LABELS: Record<LeadStatus, string> = {
  pending: 'در انتظار تماس',
  contacted: 'تماس گرفته شد',
  converted: 'عضو برنامه',
};

export interface BodyInput {
  gender: Gender;
  age: number;
  heightCm: number;
  weightKg: number;
  city: string;
  waistCm: number | null;
  activityLevel: ActivityLevel;
  bodyFrame: BodyFrame;
  goal: GoalType;
  stressLevel?: StressLevel;
  birthDate?: JalaliBirthDate | null;
}

export interface CustomerLead {
  id: string;
  createdAt: string;
  jalaliDate: string;
  name: string;
  phone: string;
  city: string;
  gender: Gender;
  age: number;
  heightCm: number;
  weightKg: number;
  waistCm: number | null;
  activityLevel: ActivityLevel;
  bodyFrame: BodyFrame;
  goal: GoalType;
  bmi: number;
  excessKg: number;
  optimalWeightKg: number;
  recommendedDailyCalories: number;
  fileCode: string;
  source: string;
  syncedToSheet: boolean;
  followUpStatus: LeadStatus;
  repeatCount: number;
}

export interface FunnelAnalytics {
  calculations: number;
  whatsappClicks: number;
  telegramClicks: number;
  leadSubmissions: number;
  storyDownloads: number;
}

export interface SheetsConfigState {
  spreadsheetId: string;
  spreadsheetTitle: string;
  sheetTabName: string;
  hasWebhook: boolean;
}

export function normalizeDigits(input: string): string {
  const persian = '۰۱۲۳۴۵۶۷۸۹';
  const arabic = '٠١٢٣٤٥٦٧٨٩';
  return input
    .replace(/[۰-۹]/g, (c) => String(persian.indexOf(c)))
    .replace(/[٠-٩]/g, (c) => String(arabic.indexOf(c)));
}

export function normalizeIranPhone(raw: string): string | null {
  const cleaned = normalizeDigits(raw).replace(/[\s\-().]/g, '');
  if (/^09\d{9}$/.test(cleaned)) return cleaned;
  if (/^9\d{9}$/.test(cleaned)) return `0${cleaned}`;
  if (/^\+989\d{9}$/.test(cleaned)) return `0${cleaned.slice(3)}`;
  if (/^00989\d{9}$/.test(cleaned)) return `0${cleaned.slice(5)}`;
  if (/^989\d{9}$/.test(cleaned)) return `0${cleaned.slice(2)}`;
  return null;
}

export function clampBodyInput(partial: Partial<BodyInput>): BodyInput {
  const gender: Gender = partial.gender === 'male' ? 'male' : 'female';
  const activityLevel: ActivityLevel =
    partial.activityLevel && partial.activityLevel in ACTIVITY_LABELS
      ? partial.activityLevel
      : 'light';
  const bodyFrame: BodyFrame =
    partial.bodyFrame && partial.bodyFrame in FRAME_LABELS
      ? partial.bodyFrame
      : 'medium';
  const goal: GoalType =
    partial.goal && partial.goal in GOAL_LABELS ? partial.goal : 'belly_waist';
  const stressLevel: StressLevel =
    partial.stressLevel && partial.stressLevel in STRESS_LABELS
      ? partial.stressLevel
      : 'moderate';

  const ageNum = Number(partial.age);
  const heightNum = Number(partial.heightCm);
  const weightNum = Number(partial.weightKg);
  const waistNum = partial.waistCm !== null && partial.waistCm !== undefined ? Number(partial.waistCm) : null;

  let birthDate: JalaliBirthDate | null = null;
  if (partial.birthDate && typeof partial.birthDate === 'object') {
    const y = Math.round(Number(partial.birthDate.year));
    const m = Math.round(Number(partial.birthDate.month));
    const d = Math.round(Number(partial.birthDate.day));
    if (y >= 1335 && y <= 1390 && m >= 1 && m <= 12 && d >= 1 && d <= 31) {
      const maxDays = m <= 6 ? 31 : m <= 11 ? 30 : 29;
      birthDate = { year: y, month: m, day: Math.min(maxDays, d) };
    }
  }

  return {
    gender,
    age: Math.min(BODY_LIMITS.age.max, Math.max(BODY_LIMITS.age.min, Math.round(Number.isFinite(ageNum) ? ageNum : 29))),
    heightCm: Math.min(BODY_LIMITS.heightCm.max, Math.max(BODY_LIMITS.heightCm.min, Math.round(Number.isFinite(heightNum) ? heightNum : 165))),
    weightKg: Math.min(
      BODY_LIMITS.weightKg.max,
      Math.max(BODY_LIMITS.weightKg.min, Math.round((Number.isFinite(weightNum) ? weightNum : 74) * 10) / 10)
    ),
    city: typeof partial.city === 'string' ? partial.city.trim().slice(0, 40) : '',
    waistCm:
      waistNum !== null && Number.isFinite(waistNum) && waistNum > 0
        ? Math.min(BODY_LIMITS.waistCm.max, Math.max(BODY_LIMITS.waistCm.min, Math.round(waistNum)))
        : null,
    activityLevel,
    bodyFrame,
    goal,
    stressLevel,
    birthDate,
  };
}
