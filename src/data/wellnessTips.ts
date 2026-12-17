import { GoalType } from '../shared/types';

export interface WellnessInsight {
  id: string;
  category: 'انگیزشی' | 'کاهش وزن' | 'کاهش سایز';
  text: string;
  goals?: GoalType[];
}

export const WELLNESS_INSIGHTS: WellnessInsight[] = [
  {
    id: 'm1',
    category: 'انگیزشی',
    text: 'تغییر ماندگار از قدم‌های آرام اما پیوسته ساخته می‌شود، نه از رژیم‌های سخت و مقطعی.',
  },
  {
    id: 'm2',
    category: 'انگیزشی',
    text: 'هر وعده سالم و هر لیوان آب، سرمایه‌گذاری مستقیمی روی سبکی و انرژی فردای شماست.',
  },
  {
    id: 'm3',
    category: 'انگیزشی',
    text: 'پیشرفت را فقط روی ترازو نبینید؛ تن‌خور آزادتر لباس‌ها نشانه واقعی کاهش سایز است.',
  },
  {
    id: 'm4',
    category: 'انگیزشی',
    text: 'بدن شما به ثبات پاداش می‌دهد؛ حتی ۱۵ دقیقه پیاده‌روی امروز از بی‌تحرکی کامل بهتر است.',
  },
  {
    id: 'm5',
    category: 'انگیزشی',
    text: 'قرار نیست از امروز بی‌نقص باشید؛ کافی است همین هفته عادت‌های قبلی را کمی بهتر کنید.',
  },
  {
    id: 'w1',
    category: 'کاهش وزن',
    text: 'شروع غذا با سبزیجات و پروتئین، قند خون را متعادل نگه می‌دارد و ریزه‌خواری عصر را کم می‌کند.',
  },
  {
    id: 'w2',
    category: 'کاهش وزن',
    text: 'نوشیدن یک لیوان آب ۲۰ دقیقه پیش از ناهار و شام، به کنترل حجم طبیعی غذا کمک می‌کند.',
  },
  {
    id: 'w3',
    category: 'کاهش وزن',
    text: 'آرام جویدن هر لقمه به مغز فرصت می‌دهد طی ۲۰ دقیقه پیام سیری واقعی را دریافت کند.',
  },
  {
    id: 'w4',
    category: 'کاهش وزن',
    text: 'صبحانه سرشار از پروتئین مثل تخم‌مرغ یا ماست یونانی، هوس شیرینی تا شب را به‌طور محسوسی کم می‌کند.',
  },
  {
    id: 's1',
    category: 'کاهش سایز',
    text: '۱۰ دقیقه پیاده‌روی آرام بلافاصله بعد از شام، ذخیره چربی دور شکم و پهلو را کاهش می‌دهد.',
    goals: ['belly_waist', 'steady_lifestyle'],
  },
  {
    id: 's2',
    category: 'کاهش سایز',
    text: 'کم‌خوابی شبانه هورمون کورتیزول را بالا می‌برد؛ ۷ ساعت خواب منظم کلید آب شدن چربی شکمی است.',
    goals: ['belly_waist', 'postpartum'],
  },
  {
    id: 's3',
    category: 'کاهش سایز',
    text: 'جایگزینی نوشیدنی‌های شیرین با دمنوش یا آب طعم‌دار، سریع‌ترین راه کاهش نفخ و دور کمر است.',
    goals: ['belly_waist', 'appetite_control'],
  },
  {
    id: 's4',
    category: 'کاهش سایز',
    text: 'تامین پروتئین کافی در وعده‌ها باعث می‌شود هنگام کم شدن وزن، بافت عضلانی و فرم بدن سفت بماند.',
    goals: ['steady_lifestyle', 'postpartum'],
  },
  {
    id: 'w5',
    category: 'کاهش وزن',
    text: 'سرو غذا در بشقاب کوچک‌تر بدون محرومیت، دریافت کالری ناخواسته را به‌سادگی کنترل می‌کند.',
  },
];

export function pickRandomInsight(
  excludeId?: string,
  goal?: GoalType
): WellnessInsight {
  const goalMatched = goal
    ? WELLNESS_INSIGHTS.filter(
        (item) => item.id !== excludeId && (!item.goals || item.goals.includes(goal))
      )
    : [];
  const pool =
    goalMatched.length > 0
      ? goalMatched
      : WELLNESS_INSIGHTS.filter((item) => item.id !== excludeId);
  const finalPool = pool.length > 0 ? pool : WELLNESS_INSIGHTS;
  return finalPool[Math.floor(Math.random() * finalPool.length)];
}
