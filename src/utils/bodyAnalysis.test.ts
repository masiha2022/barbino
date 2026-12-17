import { describe, expect, it } from 'vitest';
import { getBirthProfile } from '../data/birthInsights';
import { evaluateStressAnswers, STRESS_QUESTIONS } from '../data/stressQuiz';
import { clampBodyInput, normalizeDigits, normalizeIranPhone } from '../shared/types';
import {
  analyzeBody,
  buildConsultationMessage,
  computeTrajectory,
  computeUserRank,
  toPersianDigits,
} from './bodyAnalysis';
import { getJalaliWeekdayIndex, jalaliToGregorian } from './persianDate';
import { APP_THEMES } from './theme';

describe('Shared validation & Persian digit conversion', () => {
  it('normalizes Persian and Arabic digits to ASCII', () => {
    expect(normalizeDigits('۰۹۱۲۳۴۵۶۷۸۹')).toBe('09123456789');
    expect(normalizeDigits('٠٩٣٠٧١٦٧٧٤٨')).toBe('09307167748');
  });

  it('validates Iranian mobile formats accurately', () => {
    expect(normalizeIranPhone('0912 345 6789')).toBe('09123456789');
    expect(normalizeIranPhone('۰۹۳۰۷۱۶۷۷۴۸')).toBe('09307167748');
    expect(normalizeIranPhone('+989123456789')).toBe('09123456789');
    expect(normalizeIranPhone('9123456789')).toBe('09123456789');
    expect(normalizeIranPhone('12345')).toBeNull();
    expect(normalizeIranPhone('02188776655')).toBeNull();
  });

  it('enforces age 20-60 and weight 60-180 limits', () => {
    const low = clampBodyInput({ age: 12, weightKg: 40, heightCm: 110 });
    expect(low.age).toBe(20);
    expect(low.weightKg).toBe(60);
    expect(low.heightCm).toBe(130);

    const high = clampBodyInput({ age: 88, weightKg: 230, heightCm: 250 });
    expect(high.age).toBe(60);
    expect(high.weightKg).toBe(180);
    expect(high.heightCm).toBe(220);
  });

  it('formats numbers in Persian digits cleanly', () => {
    expect(toPersianDigits(175)).toBe('۱۷۵');
  });
});

describe('Scientific body analysis calculations', () => {
  it('computes zero jointLoadReliefKg when user has no excess weight over healthy ceiling', () => {
    const res = analyzeBody({
      gender: 'female',
      age: 28,
      heightCm: 170,
      weightKg: 66,
      city: 'تهران',
      waistCm: null,
      activityLevel: 'light',
      bodyFrame: 'medium',
      goal: 'steady_lifestyle',
    });
    expect(res.excessOverCeilingKg).toBe(0);
    expect(res.jointLoadReliefKg).toBe(0);
    expect(res.leanMassKg + res.fatMassKg).toBeCloseTo(66, 0);
  });

  it('calibrates body fat method when waist circumference is provided and computes BRI & Phase 1 target', () => {
    const res = analyzeBody({
      gender: 'male',
      age: 35,
      heightCm: 175,
      weightKg: 98,
      city: 'اصفهان',
      waistCm: 106,
      activityLevel: 'sedentary',
      bodyFrame: 'medium',
      goal: 'belly_waist',
    });
    expect(res.excessOverCeilingKg).toBeGreaterThan(15);
    expect(res.jointLoadReliefKg).toBe(Math.round(res.excessOverCeilingKg * 4));
    expect(res.phaseOneKg).toBe(5);
    expect(res.whtrRatio).toBeCloseTo(0.61, 2);
    expect(res.briIsEstimated).toBe(false);
    expect(res.bodyRoundnessIndex).toBeGreaterThan(4);
    expect(res.metabolicAge).toBeGreaterThanOrEqual(35);
    expect(res.bodyScore).toBeGreaterThanOrEqual(24);
    expect(res.bodyScore).toBeLessThanOrEqual(99);
    expect(res.visceralFatGrade).toBeGreaterThanOrEqual(6);
    expect(res.estimatedDressSizesDrop).toBeGreaterThanOrEqual(2);
    expect(res.waterGlassesDaily).toBeGreaterThanOrEqual(8);
    expect(res.dailyProteinGrams).toBeGreaterThan(80);
    expect(res.skeletalMuscleKg).toBeGreaterThan(25);
    expect(res.dailyCalorieDelta).toBeLessThan(0);
    expect(res.proteinPerMealGrams).toBeGreaterThan(20);
    expect(res.estimatedWaistReductionCm).toBeGreaterThanOrEqual(10);
    expect(res.bodyFatMethodLabel).toContain('دور کمر');
  });

  it('simulates faster arrival on focused pace than gentle pace', () => {
    const input = clampBodyInput({
      gender: 'female',
      age: 32,
      heightCm: 164,
      weightKg: 82,
      city: 'شیراز',
      waistCm: 92,
      activityLevel: 'light',
      bodyFrame: 'medium',
      goal: 'belly_waist',
    });
    const res = analyzeBody(input);
    const gentle = computeTrajectory(input, res, 'gentle');
    const focused = computeTrajectory(input, res, 'focused');
    expect(focused.totalWeeks).toBeLessThan(gentle.totalWeeks);
    expect(focused.points.length).toBeGreaterThan(2);
  });

  it('includes city, goal, BMI, BRI, and protein target in consultation message', () => {
    const input = clampBodyInput({
      gender: 'female',
      age: 32,
      heightCm: 164,
      weightKg: 78,
      city: 'شیراز',
      waistCm: 88,
      activityLevel: 'moderate',
      bodyFrame: 'medium',
      goal: 'postpartum',
    });
    const result = analyzeBody(input);
    const msg = buildConsultationMessage(input, result);
    expect(msg).toContain('شیراز');
    expect(msg).toContain('تناسب اندام پس از زایمان');
    expect(msg).toContain(result.fileCode);
    expect(msg).toContain('BRI');
  });
});

describe('Jalali weekday & detailed birth profile insights', () => {
  it('converts Jalali dates to accurate Gregorian dates and weekdays', () => {
    const greg = jalaliToGregorian(1405, 9, 26);
    expect(greg).toEqual({ gy: 2026, gm: 12, gd: 17 });
    // 2026-12-17 is Thursday (JS UTC day index 4)
    expect(getJalaliWeekdayIndex({ year: 1405, month: 9, day: 26 })).toBe(4);
  });

  it('returns detailed weekday name, stone, lucky numbers, and month compatibility', () => {
    const profile = getBirthProfile(9, 26, { year: 1405, month: 9, day: 26 });
    expect(profile.weekday.name).toBe('پنج‌شنبه');
    expect(profile.weekday.description.length).toBeGreaterThan(40);
    expect(profile.stone.length).toBeGreaterThan(0);
    expect(profile.compatibility.bestLove.length).toBeGreaterThan(0);
    expect(profile.compatibility.greatFriends.length).toBeGreaterThan(0);
    expect(profile.compatibility.needsPatience.length).toBeGreaterThan(0);
    expect(profile.compatibility.summary.length).toBeGreaterThan(30);
  });

  it('evaluates expanded 8-question stress & cortisol quiz with dimensional scores', () => {
    expect(STRESS_QUESTIONS).toHaveLength(8);
    const highAnswers: Record<string, 0 | 1 | 2> = {};
    for (const q of STRESS_QUESTIONS) highAnswers[q.id] = 2;
    const highRes = evaluateStressAnswers(highAnswers);
    expect(highRes.maxScore).toBe(16);
    expect(highRes.score).toBe(16);
    expect(highRes.level).toBe('high');
    expect(highRes.dimensions.eatingPct).toBe(100);
    expect(highRes.profile.dailyProtocol).toHaveLength(3);

    const lowAnswers: Record<string, 0 | 1 | 2> = {};
    for (const q of STRESS_QUESTIONS) lowAnswers[q.id] = 0;
    const lowRes = evaluateStressAnswers(lowAnswers);
    expect(lowRes.score).toBe(0);
    expect(lowRes.level).toBe('low');
  });

  it('computes gender-aware Barbie/Fit ranks, peer percentile, motivational quote, and themes', () => {
    const femaleRankTop = computeUserRank('female', 90, 2, 4);
    expect(femaleRankTop.levelNumber).toBe(4);
    expect(femaleRankTop.title).toBe('افسانه باربی');

    const maleRankMid = computeUserRank('male', 72, 1, 1);
    expect(maleRankMid.levelNumber).toBe(2);
    expect(maleRankMid.title).toBe('فیتنس طلایی');

    const analyzed = analyzeBody({
      gender: 'female',
      age: 29,
      heightCm: 165,
      weightKg: 74,
      city: 'تهران',
      waistCm: null,
      activityLevel: 'light',
      bodyFrame: 'medium',
      goal: 'belly_waist',
    });
    expect(analyzed.peerPercentile).toBeGreaterThanOrEqual(18);
    expect(analyzed.peerPercentile).toBeLessThanOrEqual(96);
    expect(analyzed.motivationalQuote.length).toBeGreaterThan(15);
    expect(Object.keys(APP_THEMES)).toEqual(['mineral', 'barbie', 'athletic']);
  });
});
