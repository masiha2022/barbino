import { GoalType } from '../shared/types';
import { formatPersianDecimal, toPersianDigits } from './bodyAnalysis';

export interface IncomingChallenge {
  friendMetabolicAge: number;
  friendRealAge: number;
  friendBodyScore: number | null;
  goal: GoalType | null;
}

export function buildChallengeShareUrl(
  metabolicAge: number,
  realAge: number,
  bodyScore: number,
  goal: GoalType
): string {
  if (typeof window === 'undefined') return 'https://barbibash.ir';
  const url = new URL(window.location.origin + window.location.pathname);
  url.searchParams.set('ma', String(Math.round(metabolicAge)));
  url.searchParams.set('ra', String(Math.round(realAge)));
  url.searchParams.set('bs', String(Math.round(bodyScore)));
  url.searchParams.set('g', goal);
  return url.toString();
}

export function buildChallengeCaption(
  metabolicAge: number,
  realAge: number,
  bodyScore: number,
  goal: GoalType,
  rankTitle?: string
): string {
  const shareUrl = buildChallengeShareUrl(metabolicAge, realAge, bodyScore, goal);
  const diff = realAge - metabolicAge;
  const diffText =
    diff > 0
      ? `(${toPersianDigits(diff)} سال جوان‌تر از سن شناسنامه‌ای!)`
      : '';

  return [
    `سن متابولیک من در تست علمی «همیشه باربی‌باش» شد ${toPersianDigits(metabolicAge)} سال ${diffText}`,
    rankTitle ? `رتبه من: ${rankTitle}` : null,
    `امتیاز تعادل بدن: ${formatPersianDecimal(bodyScore, 0)} از ۱۰۰`,
    `تست دونفره و مقایسه سن متابولیک شما و من 👇 #همیشه‌باربی‌باش #باربی‌باش`,
    shareUrl,
  ]
    .filter(Boolean)
    .join('\n');
}

export function parseIncomingChallenge(): IncomingChallenge | null {
  if (typeof window === 'undefined') return null;
  const params = new URLSearchParams(window.location.search);
  const ma = Number(params.get('ma'));
  const ra = Number(params.get('ra'));
  const bsRaw = params.get('bs');
  const bs = bsRaw !== null ? Number(bsRaw) : null;
  const g = params.get('g') as GoalType | null;

  if (!Number.isFinite(ma) || !Number.isFinite(ra) || ma < 15 || ma > 80 || ra < 18 || ra > 80) {
    return null;
  }

  return {
    friendMetabolicAge: Math.round(ma),
    friendRealAge: Math.round(ra),
    friendBodyScore: bs !== null && Number.isFinite(bs) && bs >= 10 && bs <= 100 ? Math.round(bs) : null,
    goal: g,
  };
}
