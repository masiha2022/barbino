import QRCode from 'qrcode';
import { BRAND_INFO } from '../data/brand';
import {
  BodyAnalysisResult,
  BodyInput,
  formatPersianDecimal,
  GOAL_LABELS,
  STRESS_LABELS,
  toPersianDigits,
} from './bodyAnalysis';
import { buildChallengeShareUrl } from './shareLink';
import { APP_THEMES, AppThemeKey } from './theme';

/**
 * Generates a single unified 9:16 vertical story PNG (1080x1920) combining
 * theme styling, BMI gauge, rank badge, dual silhouettes, motivational quote, and scannable QR code.
 */
export async function generateAndDownloadStoryCard(
  input: BodyInput,
  result: BodyAnalysisResult,
  themeKey: AppThemeKey = 'mineral'
): Promise<'shared' | 'downloaded'> {
  const width = 1080;
  const height = 1920;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable');

  if (document.fonts && document.fonts.ready) {
    await Promise.all([
      document.fonts.ready,
      document.fonts.load('700 48px Vazirmatn').catch(() => []),
      document.fonts.load('800 84px Vazirmatn').catch(() => []),
    ]);
  }

  let qrCanvas: HTMLCanvasElement | null = null;
  try {
    const shareUrl = buildChallengeShareUrl(
      result.metabolicAge,
      input.age,
      result.bodyScore,
      input.goal
    );
    qrCanvas = document.createElement('canvas');
    await QRCode.toCanvas(qrCanvas, shareUrl, {
      width: 170,
      margin: 1,
      color: {
        dark: '#0F1B18',
        light: '#FFFFFF',
      },
    });
  } catch {
    qrCanvas = null;
  }

  drawUnifiedVerticalStory(ctx, width, height, input, result, themeKey, qrCanvas);

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, 'image/png', 0.95)
  );
  if (!blob) throw new Error('Failed to create image');

  const fileName = `barbibash-story-${Math.round(input.weightKg)}kg.png`;
  const file = new File([blob], fileName, { type: 'image/png' });

  if (navigator.share && navigator.canShare && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({
        files: [file],
        title: `${BRAND_INFO.name} - کارنامه هوشمند`,
      });
      return 'shared';
    } catch {
      // Fallback to direct download
    }
  }

  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return 'downloaded';
}

function drawUnifiedVerticalStory(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  input: BodyInput,
  result: BodyAnalysisResult,
  themeKey: AppThemeKey,
  qrCanvas: HTMLCanvasElement | null
) {
  const theme = APP_THEMES[themeKey] ?? APP_THEMES.mineral;

  // Subtle mineral/themed background
  const bgGrad = ctx.createLinearGradient(0, 0, width, height);
  bgGrad.addColorStop(0, theme.tint);
  bgGrad.addColorStop(1, '#F8FAF9');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  // Top theme accent ribbon
  ctx.fillStyle = theme.primary;
  ctx.fillRect(0, 0, width, 18);

  const cardX = 64;
  const cardY = 76;
  const cardW = width - 128;
  const cardH = height - 152;

  // Main floating architectural card
  ctx.save();
  ctx.fillStyle = '#FFFFFF';
  ctx.shadowColor = 'rgba(15, 27, 24, 0.1)';
  ctx.shadowBlur = 46;
  ctx.shadowOffsetY = 18;
  roundRect(ctx, cardX, cardY, cardW, cardH, 48);
  ctx.fill();
  ctx.restore();

  ctx.strokeStyle = 'rgba(15, 27, 24, 0.08)';
  ctx.lineWidth = 2;
  roundRect(ctx, cardX, cardY, cardW, cardH, 48);
  ctx.stroke();

  // Brand & Profile Header
  ctx.direction = 'rtl';
  ctx.textAlign = 'center';
  ctx.fillStyle = theme.primary;
  ctx.font = '800 52px Vazirmatn, sans-serif';
  ctx.fillText(BRAND_INFO.name, width / 2, cardY + 86);

  ctx.fillStyle = '#52635E';
  ctx.font = '500 24px Vazirmatn, sans-serif';
  const profileParts = [
    input.gender === 'female' ? 'خانم' : 'آقا',
    `${toPersianDigits(input.age)} ساله`,
    `${toPersianDigits(input.heightCm)} سم`,
    input.city || null,
  ].filter(Boolean);
  ctx.fillText(profileParts.join('  ·  '), width / 2, cardY + 132);

  // Rank & Peer Percentile Pill
  const pillW = 680;
  const pillH = 52;
  ctx.fillStyle = theme.tint;
  roundRect(ctx, width / 2 - pillW / 2, cardY + 154, pillW, pillH, 18);
  ctx.fill();
  ctx.fillStyle = theme.primary;
  ctx.font = '800 23px Vazirmatn, sans-serif';
  ctx.fillText(
    `${result.rank.title}  ·  برتر از ${toPersianDigits(result.peerPercentile)}٪ هم‌سن و هم‌قدها`,
    width / 2,
    cardY + 188
  );

  // Calibrated BMI Gauge
  const gaugeCx = width / 2;
  const gaugeCy = cardY + 372;
  const gaugeR = 134;
  const normalizedBmi = Math.min(40, Math.max(15, result.bmi));
  const bmiProgress = (normalizedBmi - 15) / 25;

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineWidth = 20;
  ctx.strokeStyle = '#E8EEEC';
  ctx.beginPath();
  ctx.arc(gaugeCx, gaugeCy, gaugeR, Math.PI, 0, false);
  ctx.stroke();

  const statusColor =
    result.excessOverCeilingKg > 0
      ? '#D97706'
      : result.underweightDeficitKg > 0
        ? '#39628E'
        : theme.primary;
  ctx.strokeStyle = statusColor;
  ctx.beginPath();
  ctx.arc(gaugeCx, gaugeCy, gaugeR, Math.PI, Math.PI + Math.PI * bmiProgress, false);
  ctx.stroke();
  ctx.restore();

  ctx.fillStyle = '#52635E';
  ctx.font = '500 22px Vazirmatn, sans-serif';
  ctx.fillText('شاخص توده بدنی (BMI)', gaugeCx, gaugeCy - 58);

  ctx.fillStyle = '#0F1B18';
  ctx.font = '800 70px Vazirmatn, sans-serif';
  ctx.fillText(formatPersianDecimal(result.bmi), gaugeCx, gaugeCy);

  ctx.fillStyle = statusColor;
  ctx.font = '700 26px Vazirmatn, sans-serif';
  ctx.fillText(result.statusLabel, gaugeCx, gaugeCy + 44);

  // Primary Weight Status Readout
  const heroTitle =
    result.excessOverCeilingKg > 0
      ? `${formatPersianDecimal(result.excessOverCeilingKg)} کیلوگرم اضافه وزن`
      : result.underweightDeficitKg > 0
        ? `${formatPersianDecimal(result.underweightDeficitKg)} کیلوگرم کمبود وزن`
        : 'تناسب استاندارد اندام';

  ctx.fillStyle = result.excessOverCeilingKg > 0 ? '#B45309' : theme.primary;
  ctx.font = '800 48px Vazirmatn, sans-serif';
  ctx.fillText(heroTitle, width / 2, cardY + 506);

  // Dark Transformation & Silhouette Capsule
  const boxX = cardX + 44;
  const boxY = cardY + 544;
  const boxW = cardW - 88;
  const boxH = 418;

  ctx.fillStyle = theme.dark;
  roundRect(ctx, boxX, boxY, boxW, boxH, 34);
  ctx.fill();

  ctx.fillStyle = theme.accentLight;
  ctx.font = '700 25px Vazirmatn, sans-serif';
  ctx.fillText('مقایسه فرم فعلی تا هدف طلایی', width / 2, boxY + 48);

  const clampedExp = Math.max(-0.15, Math.min(1.0, (result.bmi - 21.5) / 14));
  const rightX = boxX + boxW * 0.72;
  const leftX = boxX + boxW * 0.28;

  ctx.fillStyle = '#FBBF24';
  ctx.font = '800 36px Vazirmatn, sans-serif';
  ctx.fillText(`${formatPersianDecimal(input.weightKg)} ک‌گ`, rightX, boxY + 104);
  ctx.fillStyle = 'rgba(255,255,255,0.68)';
  ctx.font = '500 21px Vazirmatn, sans-serif';
  ctx.fillText('وضعیت امروز', rightX, boxY + 136);
  drawCanvasSilhouette(ctx, rightX, boxY + 154, 0.78, clampedExp, '#FBBF24');

  ctx.fillStyle = theme.accentLight;
  ctx.font = '800 36px Vazirmatn, sans-serif';
  ctx.fillText(`${formatPersianDecimal(result.optimalWeightKg)} ک‌گ`, leftX, boxY + 104);
  ctx.fillStyle = 'rgba(255,255,255,0.68)';
  ctx.font = '500 21px Vazirmatn, sans-serif';
  ctx.fillText('وزن طلایی هدف', leftX, boxY + 136);
  drawCanvasSilhouette(ctx, leftX, boxY + 154, 0.78, 0, theme.accentLight);

  ctx.fillStyle = theme.accentLight;
  ctx.font = '800 42px Vazirmatn, sans-serif';
  ctx.fillText('←', width / 2, boxY + 240);

  const dateText =
    result.phaseOneKg > 0
      ? `گام اول (${formatPersianDecimal(result.phaseOneKg)} ک‌گ): ${result.phaseOneJalaliDate}`
      : result.estimatedWeeks > 0
        ? `تاریخ هدف: ${result.targetJalaliDate}`
        : 'وضعیت فعلی: تثبیت در وزن طلایی';
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.font = '600 25px Vazirmatn, sans-serif';
  ctx.fillText(dateText, width / 2, boxY + boxH - 28);

  // Unified 6-Metric Clinical Grid
  const metricsY1 = cardY + 1044;
  const row1 = [
    { label: 'سن متابولیک', val: `${toPersianDigits(result.metabolicAge)} سال` },
    { label: 'چربی بدن', val: `${formatPersianDecimal(result.estimatedBodyFatPct)}٪` },
    { label: 'امتیاز بدن', val: `${toPersianDigits(result.bodyScore)} / ۱۰۰` },
  ];

  const colW = (cardW - 88) / 3;
  row1.forEach((item, idx) => {
    const cx = cardX + 44 + colW * idx + colW / 2;
    ctx.fillStyle = '#52635E';
    ctx.font = '500 22px Vazirmatn, sans-serif';
    ctx.fillText(item.label, cx, metricsY1);
    ctx.fillStyle = '#0F1B18';
    ctx.font = '800 37px Vazirmatn, sans-serif';
    ctx.fillText(item.val, cx, metricsY1 + 48);
  });

  const metricsY2 = cardY + 1170;
  const row2 = [
    { label: 'کالری هدف', val: `${toPersianDigits(result.recommendedDailyCalories)}` },
    { label: 'پروتئین روزانه', val: `${toPersianDigits(result.dailyProteinGrams)} گ` },
    { label: 'شاخص BRI', val: `${formatPersianDecimal(result.bodyRoundnessIndex)}` },
  ];

  row2.forEach((item, idx) => {
    const cx = cardX + 44 + colW * idx + colW / 2;
    ctx.fillStyle = '#52635E';
    ctx.font = '500 22px Vazirmatn, sans-serif';
    ctx.fillText(item.label, cx, metricsY2);
    ctx.fillStyle = theme.primary;
    ctx.font = '800 36px Vazirmatn, sans-serif';
    ctx.fillText(item.val, cx, metricsY2 + 48);
  });

  // Motivational Quote + Stress/Waist Strip
  const waistOrStress =
    result.estimatedWaistReductionCm > 0
      ? `پیش‌بینی کاهش دور کمر: ${toPersianDigits(result.estimatedWaistReductionCm)}− سم · ${GOAL_LABELS[input.goal]}`
      : `وضعیت استرس: ${STRESS_LABELS[input.stressLevel ?? 'moderate']} · ${GOAL_LABELS[input.goal]}`;
  ctx.fillStyle = theme.primary;
  ctx.font = '700 24px Vazirmatn, sans-serif';
  ctx.fillText(waistOrStress, width / 2, cardY + 1304);

  ctx.fillStyle = '#52635E';
  ctx.font = '600 23px Vazirmatn, sans-serif';
  ctx.fillText(result.motivationalQuote, width / 2, cardY + 1358);

  // QR Code & Viral Invite Footer Capsule
  const footerBoxX = cardX + 44;
  const footerBoxY = cardY + cardH - 256;
  const footerBoxW = cardW - 88;
  const footerBoxH = 208;

  ctx.fillStyle = '#F4F8F6';
  roundRect(ctx, footerBoxX, footerBoxY, footerBoxW, footerBoxH, 28);
  ctx.fill();

  if (qrCanvas) {
    const qrSize = 160;
    const qrX = footerBoxX + 26;
    const qrY = footerBoxY + (footerBoxH - qrSize) / 2;
    ctx.fillStyle = '#FFFFFF';
    roundRect(ctx, qrX - 6, qrY - 6, qrSize + 12, qrSize + 12, 16);
    ctx.fill();
    ctx.drawImage(qrCanvas, qrX, qrY, qrSize, qrSize);
  }

  ctx.textAlign = 'right';
  const textRightX = footerBoxX + footerBoxW - 30;
  ctx.fillStyle = '#0F1B18';
  ctx.font = '800 28px Vazirmatn, sans-serif';
  ctx.fillText('سن متابولیک و وزن طلایی تو چنده؟', textRightX, footerBoxY + 68);

  ctx.fillStyle = '#52635E';
  ctx.font = '600 22px Vazirmatn, sans-serif';
  ctx.fillText('کیوآرکد را اسکن کن و با نتیجه من مقایسه شو!', textRightX, footerBoxY + 112);

  ctx.fillStyle = theme.primary;
  ctx.font = '800 24px Vazirmatn, sans-serif';
  ctx.fillText(`#همیشه‌باربی‌باش  ·  پرونده ${result.fileCode}`, textRightX, footerBoxY + 162);
}

function drawCanvasSilhouette(
  ctx: CanvasRenderingContext2D,
  centerX: number,
  topY: number,
  scale: number,
  exp: number,
  strokeColor: string
) {
  ctx.save();
  ctx.translate(centerX, topY);
  ctx.scale(scale, scale);

  const shoulder = 32 + Math.max(0, exp) * 5;
  const waist = 17 + exp * 15;
  const hip = 27 + exp * 11;

  ctx.fillStyle = strokeColor === '#FBBF24' ? 'rgba(251, 191, 36, 0.2)' : 'rgba(124, 232, 198, 0.2)';
  ctx.strokeStyle = strokeColor;
  ctx.lineWidth = 2.4;

  ctx.beginPath();
  ctx.arc(0, 18, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(-shoulder, 48);
  ctx.bezierCurveTo(-shoulder - 4, 72, -waist - 2, 92, -waist, 114);
  ctx.bezierCurveTo(-waist, 130, -hip, 146, -hip + 2, 174);
  ctx.lineTo(-10, 240);
  ctx.lineTo(-4, 240);
  ctx.lineTo(0, 170);
  ctx.lineTo(4, 240);
  ctx.lineTo(10, 240);
  ctx.lineTo(hip - 2, 174);
  ctx.bezierCurveTo(hip, 146, waist, 130, waist, 114);
  ctx.bezierCurveTo(waist + 2, 92, shoulder + 4, 72, shoulder, 48);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
