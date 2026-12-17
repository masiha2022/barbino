import { JalaliBirthDate } from '../shared/types';

export function formatJalaliTargetDate(weeksFromNow: number): string {
  if (weeksFromNow <= 0) return 'هم‌اکنون در هدف';
  const target = new Date();
  target.setDate(target.getDate() + weeksFromNow * 7);

  try {
    return new Intl.DateTimeFormat('fa-IR-u-ca-persian', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }).format(target);
  } catch {
    return `${weeksFromNow} هفته دیگر`;
  }
}

export function formatJalaliShortToday(): string {
  try {
    return new Intl.DateTimeFormat('fa-IR-u-ca-persian', {
      day: 'numeric',
      month: 'short',
    }).format(new Date());
  } catch {
    return 'امروز';
  }
}

export function getTodayJalaliParts(): { year: number; month: number; day: number } {
  try {
    const parts = new Intl.DateTimeFormat('en-US-u-ca-persian', {
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
    }).formatToParts(new Date());
    const year = Number(parts.find((p) => p.type === 'year')?.value ?? 1405);
    const month = Number(parts.find((p) => p.type === 'month')?.value ?? 9);
    const day = Number(parts.find((p) => p.type === 'day')?.value ?? 26);
    if (Number.isFinite(year) && Number.isFinite(month) && Number.isFinite(day)) {
      return { year, month, day };
    }
  } catch {
    // Fallback
  }
  return { year: 1405, month: 9, day: 26 };
}

export function computeAgeFromJalaliBirth(birth: JalaliBirthDate): number {
  const today = getTodayJalaliParts();
  let age = today.year - birth.year;
  if (today.month < birth.month || (today.month === birth.month && today.day < birth.day)) {
    age -= 1;
  }
  return Math.max(15, Math.min(80, age));
}

export function jalaliToGregorian(
  jy: number,
  jm: number,
  jd: number
): { gy: number; gm: number; gd: number } {
  const gyOffset = jy <= 979 ? 621 : 1600;
  const jyAdj = jy <= 979 ? jy : jy - 979;
  let days =
    365 * jyAdj +
    Math.floor(jyAdj / 33) * 8 +
    Math.floor(((jyAdj % 33) + 3) / 4) +
    78 +
    jd +
    (jm < 7 ? (jm - 1) * 31 : (jm - 7) * 30 + 186);

  let gy = gyOffset + 400 * Math.floor(days / 146097);
  days %= 146097;
  if (days > 36524) {
    gy += 100 * Math.floor(--days / 36524);
    days %= 36524;
    if (days >= 365) days++;
  }
  gy += 4 * Math.floor(days / 1461);
  days %= 1461;
  if (days > 365) {
    gy += Math.floor((days - 1) / 365);
    days = (days - 1) % 365;
  }
  let gd = days + 1;
  const isLeap = (gy % 4 === 0 && gy % 100 !== 0) || gy % 400 === 0;
  const monthDays = [0, 31, isLeap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  let gm = 1;
  for (gm = 1; gm <= 12; gm++) {
    const v = monthDays[gm];
    if (gd <= v) break;
    gd -= v;
  }
  return { gy, gm, gd };
}

/**
 * Returns JS UTC day index (0 = Sunday .. 6 = Saturday) for a Jalali date.
 */
export function getJalaliWeekdayIndex(birth: JalaliBirthDate): number {
  const { gy, gm, gd } = jalaliToGregorian(birth.year, birth.month, birth.day);
  return new Date(Date.UTC(gy, gm - 1, gd)).getUTCDay();
}
