import { useCallback, useEffect, useRef, useState } from 'react';
import { Gender } from '../utils/bodyAnalysis';
import { triggerHaptic } from '../utils/haptics';

interface AnatomicalHalfBodyProps {
  gender: Gender;
  heightCm: number;
  bmi: number;
  excessKg: number;
  whtrRatio: number | null;
  optimalWeightKg?: number;
  statusLabel?: string;
  estimatedWaistReductionCm?: number;
}

type ScanLayer = 'adipose' | 'structural' | 'compare';

/**
 * Interactive 3D-style anatomical half-body silhouette.
 * - Soft morphing on BMI / WHtR / height changes
 * - Calm breathing animation
 * - Drag or buttons for Y-axis rotation (3D illusion with perspective)
 * - Optional auto-rotate
 * - Layer toggle: adipose / structural / compare (current vs ideal)
 */
export function AnatomicalHalfBody({
  gender,
  heightCm,
  bmi,
  excessKg,
  whtrRatio,
}: AnatomicalHalfBodyProps) {
  const [layer, setLayer] = useState<ScanLayer>('adipose');
  const [rotY, setRotY] = useState(0);
  const [autoRotate, setAutoRotate] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const dragStartX = useRef(0);
  const dragStartRot = useRef(0);
  const containerRef = useRef<HTMLDivElement>(null);

  const isFemale = gender === 'female';
  const isStructural = layer === 'structural';
  const isCompare = layer === 'compare';

  const clampedBmi = Math.min(42, Math.max(16, bmi));
  const bmiExp = (clampedBmi - 21.5) / 14;
  const whtrBonus =
    whtrRatio !== null ? Math.max(-0.08, Math.min(0.45, (whtrRatio - 0.48) * 1.4)) : 0;
  const exp = Math.max(-0.14, Math.min(1.1, bmiExp));

  const mx = 114;

  const baseNeck = isFemale ? 7.4 : 9.4;
  const baseShoulder = isFemale ? 27.0 : 33.2;
  const baseChest = isFemale ? 20.6 : 24.4;
  const baseWaist = isFemale ? 14.0 : 18.8;
  const baseHip = isFemale ? 25.4 : 22.8;
  const baseThigh = isFemale ? 16.4 : 15.8;
  const baseKnee = isFemale ? 9.2 : 9.8;
  const baseCalf = isFemale ? 11.2 : 11.8;

  const neckW = baseNeck + Math.max(0, exp) * 2.1;
  const shoulderW = baseShoulder + Math.max(0, exp) * 4.4;
  const chestW = baseChest + Math.max(0, exp) * 7.2;
  const waistW = Math.max(11.5, baseWaist + exp * 14.2 + whtrBonus * 9.5);
  const hipW = Math.max(17.5, baseHip + exp * 11.2 + whtrBonus * 3.5);
  const thighW = Math.max(12.2, baseThigh + exp * 8.0);
  const kneeW = Math.max(8.0, baseKnee + exp * 3.1);
  const calfW = Math.max(8.8, baseCalf + exp * 3.8);

  const heightScale = 0.94 + ((heightCm - 130) / 90) * 0.08;

  const buildHalfSilhouette = (
    nW: number,
    shW: number,
    chW: number,
    waW: number,
    hiW: number,
    thW: number,
    knW: number,
    caW: number
  ) => {
    return [
      `M ${mx} 14`,
      `C ${mx - 9.8} 14, ${mx - 15.2} 21, ${mx - 15.0} 29.5`,
      `C ${mx - 14.8} 36.8, ${mx - 11.5} 42.8, ${mx - 7.8} 46.8`,
      `L ${mx} 49`,
      `L ${mx} 296`,
      `C ${mx - 5} 296, ${mx - 12.5} 295.8, ${mx - 14.2} 293.5`,
      `C ${mx - 15.2} 290.5, ${mx - 11.5} 287, ${mx - 8.5} 282`,
      `C ${mx - 9.0} 273, ${mx - caW - 3.2} 263, ${mx - caW - 3.2} 253`,
      `C ${mx - caW - 2.6} 243, ${mx - knW - 3.2} 235, ${mx - knW - 2.8} 227`,
      `C ${mx - knW - 3.2} 213, ${mx - thW - 4.6} 194, ${mx - hiW} 166`,
      `C ${mx - hiW - 0.8} 152, ${mx - waW} 141, ${mx - waW} 131`,
      `C ${mx - waW} 120, ${mx - chW} 108, ${mx - chW - 0.8} 92`,
      `C ${mx - shW * 0.72} 76, ${mx - nW - 1.5} 67, ${mx - nW} 56`,
      `C ${mx - nW} 50.5, ${mx - 10.5} 46.5, ${mx - 13.6} 39`,
      `C ${mx - 15.0} 34, ${mx - 15.4} 22, ${mx - 9.5} 14.5`,
      `Z`,
    ].join(' ');
  };

  const armOuterShift = Math.max(0, exp) * 3.0;
  const armPath = [
    `M ${mx - shoulderW * 0.72} 70`,
    `C ${mx - shoulderW - 3.8} 70, ${mx - shoulderW - 6.8} 79, ${mx - shoulderW - 5.8} 90`,
    `C ${mx - shoulderW - 4.8 - armOuterShift} 105, ${mx - shoulderW - 5.8 - armOuterShift} 120, ${mx - shoulderW - 5.2} 132`,
    `C ${mx - shoulderW - 5.8 - armOuterShift * 0.7} 145, ${mx - shoulderW - 4.2} 160, ${mx - shoulderW - 2.4} 172`,
    `C ${mx - shoulderW - 3.8} 180, ${mx - shoulderW - 2.6} 189.5, ${mx - shoulderW + 0.5} 192`,
    `C ${mx - shoulderW + 3.4} 191, ${mx - shoulderW + 4.2} 181, ${mx - shoulderW + 2.8} 172`,
    `C ${mx - shoulderW + 2.4} 158, ${mx - shoulderW + 2} 142, ${mx - shoulderW + 2.4} 130`,
    `C ${mx - shoulderW + 2.8} 116, ${mx - chestW - 3.2} 100, ${mx - chestW - 1.2} 88`,
    `Z`,
  ].join(' ');

  const innerLegCutout = [
    `M ${mx - 2.4} 176`,
    `C ${mx - 7.4} 188, ${mx - 7.8} 206, ${mx - 5.4} 226`,
    `C ${mx - 4.0} 236, ${mx - 6.4} 248, ${mx - 5.8} 260`,
    `C ${mx - 5.2} 272, ${mx - 3.4} 282, ${mx - 2.4} 296`,
    `L ${mx} 296`,
    `L ${mx} 176 Z`,
  ].join(' ');

  const currentBodyPath = buildHalfSilhouette(
    neckW,
    shoulderW,
    chestW,
    waistW,
    hipW,
    thighW,
    kneeW,
    calfW
  );

  const idealBodyPath = buildHalfSilhouette(
    baseNeck,
    baseShoulder,
    baseChest,
    baseWaist,
    baseHip,
    baseThigh,
    baseKnee,
    baseCalf
  );

  const idealContourPath = [
    `M ${mx - baseChest} 92`,
    `C ${mx - baseChest} 108, ${mx - baseWaist} 120, ${mx - baseWaist} 131`,
    `C ${mx - baseWaist} 142, ${mx - baseHip} 152, ${mx - baseHip} 166`,
    `C ${mx - baseThigh - 2.8} 195, ${mx - baseKnee - 2.8} 216, ${mx - baseKnee - 2.8} 228`,
  ].join(' ');

  const isExcess = excessKg > 0;
  const isHealthy = Math.abs(exp) < 0.2 && excessKg === 0;

  const primaryStroke =
    isStructural || isCompare
      ? '#0A6650'
      : isExcess
        ? '#D97706'
        : isHealthy
          ? '#0A6650'
          : '#39628E';

  const cycleLayer = () => {
    triggerHaptic(6);
    setLayer((prev) =>
      prev === 'adipose' ? 'structural' : prev === 'structural' ? 'compare' : 'adipose'
    );
  };

  // Auto-rotate
  useEffect(() => {
    if (!autoRotate || isDragging) return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;
      setRotY((r) => r + dt * 18); // ~18 deg/sec
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [autoRotate, isDragging]);

  const onPointerDown = useCallback((e: React.PointerEvent) => {
    if ((e.target as HTMLElement).closest('[data-control]')) return;
    setIsDragging(true);
    setAutoRotate(false);
    dragStartX.current = e.clientX;
    dragStartRot.current = rotY;
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
  }, [rotY]);

  const onPointerMove = useCallback((e: React.PointerEvent) => {
    if (!isDragging) return;
    const dx = e.clientX - dragStartX.current;
    // Drag left/right → rotate around Y (inverted for natural feel on mirrored body)
    setRotY(dragStartRot.current - dx * 0.45);
  }, [isDragging]);

  const onPointerUp = useCallback(() => {
    setIsDragging(false);
  }, []);

  const nudgeRotate = (delta: number) => {
    triggerHaptic(4);
    setAutoRotate(false);
    setRotY((r) => r + delta);
  };

  // Keep rotation in a friendly visual range for half-body (prevent extreme flip)
  const visualRotY = ((rotY % 360) + 360) % 360;
  const clampedVisual = visualRotY > 180 ? visualRotY - 360 : visualRotY;
  // Soft limit so silhouette doesn't look broken — wider range for clearer 3D feel
  const displayRot = Math.max(-62, Math.min(62, clampedVisual));
  // Secondary depth cues that make even small Y rotations readable
  const depthScale = 1 - Math.abs(displayRot) * 0.0018;
  const tiltX = displayRot * -0.12; // slight counter-tilt for parallax feel
  const shadowX = displayRot * 0.14;

  return (
    <div
      ref={containerRef}
      data-anatomy-white="true"
      className="h-full rounded-2xl bg-white border border-[#0F1B18]/[0.07] shadow-[0_2px_12px_-4px_rgba(15,27,24,0.05)] p-1 sm:p-2.5 flex flex-col items-center justify-center overflow-hidden select-none relative"
      style={{ perspective: '900px' }}
    >
      {/* 3D controls */}
      <div
        data-control
        className="absolute top-2 left-2 right-2 z-10 flex items-center justify-between gap-1 pointer-events-none"
      >
        <div className="flex gap-1 pointer-events-auto">
          <button
            type="button"
            data-control
            onClick={() => nudgeRotate(-18)}
            className="w-8 h-8 rounded-full bg-white/90 border border-[#0F1B18]/10 shadow-sm flex items-center justify-center text-[#0F1B18] text-sm font-bold active:scale-95 transition-transform"
            aria-label="چرخش به چپ"
          >
            ‹
          </button>
          <button
            type="button"
            data-control
            onClick={() => nudgeRotate(18)}
            className="w-8 h-8 rounded-full bg-white/90 border border-[#0F1B18]/10 shadow-sm flex items-center justify-center text-[#0F1B18] text-sm font-bold active:scale-95 transition-transform"
            aria-label="چرخش به راست"
          >
            ›
          </button>
        </div>
        <div className="flex gap-1 pointer-events-auto">
          <button
            type="button"
            data-control
            onClick={() => {
              triggerHaptic(5);
              setAutoRotate((v) => !v);
            }}
            className={`px-2.5 h-8 rounded-full text-[11px] font-semibold border shadow-sm active:scale-95 transition-all ${
              autoRotate
                ? 'bg-[var(--accent)] text-white border-transparent'
                : 'bg-white/90 text-[#0F1B18] border-[#0F1B18]/10'
            }`}
            aria-label="چرخش خودکار"
          >
            ۳۶۰°
          </button>
          <button
            type="button"
            data-control
            onClick={cycleLayer}
            className="px-2.5 h-8 rounded-full bg-white/90 border border-[#0F1B18]/10 shadow-sm text-[11px] font-semibold text-[#0F1B18] active:scale-95 transition-transform"
            aria-label="تغییر لایه"
          >
            {layer === 'adipose' ? 'چربی' : layer === 'structural' ? 'اسکلت' : 'مقایسه'}
          </button>
        </div>
      </div>

      <div
        role="img"
        aria-label="نمایه آناتومی سه‌بعدی نیمه‌چپ بدن — بکشید برای چرخش"
        className="w-full h-full min-h-0 flex items-center justify-center cursor-grab active:cursor-grabbing touch-none"
        style={{
          transformStyle: 'preserve-3d',
          transform: `rotateY(${displayRot}deg) rotateX(${tiltX}deg) scale(${depthScale})`,
          transition: isDragging ? 'none' : 'transform 340ms cubic-bezier(0.16, 1, 0.3, 1)',
        }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        dir="ltr"
      >
        <svg
          viewBox="0 6 76 296"
          preserveAspectRatio="xMidYMid meet"
          className="h-full w-full overflow-visible"
          style={{
            filter: `drop-shadow(${shadowX}px 6px 14px rgba(15,27,24,0.16))`,
            transition: isDragging ? 'none' : 'filter 280ms ease',
          }}
        >
          <defs>
            <linearGradient id="whiteStudioBodyFill" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor={primaryStroke} stopOpacity={isStructural ? 0.1 : 0.22} />
              <stop offset="100%" stopColor={primaryStroke} stopOpacity="0.05" />
            </linearGradient>
            <linearGradient id="whiteCompareTargetFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#0A6650" stopOpacity="0.28" />
              <stop offset="100%" stopColor="#0A6650" stopOpacity="0.08" />
            </linearGradient>
            <radialGradient id="whiteVisceralHalo" cx="65%" cy="44%" r="42%">
              <stop
                offset="0%"
                stopColor="#D97706"
                stopOpacity={isExcess && !isStructural && !isCompare ? 0.26 : 0}
              />
              <stop offset="100%" stopColor="#D97706" stopOpacity="0" />
            </radialGradient>
            {/* Subtle depth shading for 3D feel */}
            <linearGradient id="depthShade" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#000" stopOpacity="0.06" />
              <stop offset="55%" stopColor="#000" stopOpacity="0" />
              <stop offset="100%" stopColor="#000" stopOpacity="0.04" />
            </linearGradient>
          </defs>

          {(isStructural || isCompare) && (
            <g stroke="#0F1B18" strokeOpacity="0.16" strokeWidth="0.65">
              <line x1="65" y1="14" x2="73" y2="14" />
              <line x1="67" y1="70" x2="73" y2="70" />
              <line x1="63" y1="131" x2="73" y2="131" />
              <line x1="67" y1="166" x2="73" y2="166" />
              <line x1="67" y1="228" x2="73" y2="228" />
              <line x1="63" y1="296" x2="73" y2="296" />
            </g>
          )}

          <g transform="translate(122, 0) scale(-1, 1)">
            <g className="animate-gentle-breath" style={{ transformOrigin: `${mx}px 160px` }}>
              <g
                style={{
                  transform: `scaleY(${heightScale})`,
                  transformOrigin: `${mx}px 296px`,
                  transition: 'transform 480ms cubic-bezier(0.16, 1, 0.3, 1)',
                }}
              >
                {/* Arm */}
                <path
                  d={armPath}
                  fill="url(#whiteStudioBodyFill)"
                  stroke={isCompare ? '#D97706' : primaryStroke}
                  strokeOpacity={isCompare ? 0.55 : 0.92}
                  strokeWidth="1.35"
                  strokeLinejoin="round"
                  className="transition-all duration-500 ease-[cubic-bezier(0.16,1,0.3,1)]"
                />

                {/* Current Body Contour */}
                <path
                  d={currentBodyPath}
                  fill={isCompare ? 'rgba(217, 119, 6, 0.08)' : 'url(#whiteStudioBodyFill)'}
                  stroke={isCompare ? '#D97706' : primaryStroke}
                  strokeOpacity={isCompare ? 0.72 : 0.95}
                  strokeDasharray={isCompare ? '2.5 2' : undefined}
                  strokeWidth="1.45"
                  strokeLinejoin="round"
                  className="transition-all duration-500 ease-[cubic-bezier(0.16,1,0.3,1)]"
                />

                {/* Depth shade overlay for 3D volume */}
                <path
                  d={currentBodyPath}
                  fill="url(#depthShade)"
                  stroke="none"
                  className="pointer-events-none transition-all duration-500"
                  style={{ opacity: 0.85 }}
                />

                {/* Ideal Goal Overlay Silhouette in Compare Mode */}
                {isCompare && (
                  <path
                    d={idealBodyPath}
                    fill="url(#whiteCompareTargetFill)"
                    stroke="#0A6650"
                    strokeWidth="1.75"
                    strokeLinejoin="round"
                    className="transition-all duration-500 ease-[cubic-bezier(0.16,1,0.3,1)]"
                  />
                )}

                {/* Warm Visceral Zone Glow */}
                {isExcess && !isStructural && !isCompare && (
                  <ellipse
                    cx={mx - waistW * 0.45}
                    cy="132"
                    rx={waistW * 0.46}
                    ry="18"
                    fill="url(#whiteVisceralHalo)"
                    className="transition-all duration-500"
                  />
                )}

                {/* Inner Leg Separation Cutout */}
                <path
                  d={innerLegCutout}
                  fill="#FFFFFF"
                  stroke={isCompare ? '#0A6650' : primaryStroke}
                  strokeOpacity="0.88"
                  strokeWidth="1.1"
                  strokeLinejoin="round"
                  className="transition-all duration-500"
                />
                <line x1={mx} y1="176.5" x2={mx} y2="296.5" stroke="#FFFFFF" strokeWidth="2.4" />

                {/* Anatomical Landmarks & Fascia Lines */}
                <g
                  stroke="#0A6650"
                  strokeOpacity={isStructural ? 0.75 : 0.28}
                  fill="none"
                  strokeWidth={isStructural ? 1.05 : 0.8}
                  className="transition-opacity duration-300"
                >
                  <path d={`M ${mx - 2} 66 Q ${mx - shoulderW * 0.45} 62, ${mx - shoulderW * 0.72} 69`} />
                  <path
                    d={
                      isFemale
                        ? `M ${mx - 2.5} 98 Q ${mx - chestW * 0.55} 102, ${mx - chestW * 0.8} 92`
                        : `M ${mx - 2.5} 95 Q ${mx - chestW * 0.55} 99, ${mx - chestW * 0.82} 90`
                    }
                  />
                  {isStructural && (
                    <>
                      <path d={`M ${mx - 2.5} 107 Q ${mx - chestW * 0.5} 111, ${mx - chestW * 0.72} 102`} />
                      <path d={`M ${mx - 2.5} 116 Q ${mx - waistW * 0.45} 119, ${mx - waistW * 0.65} 112`} />
                      <path d={`M ${mx - 2} 150 Q ${mx - hipW * 0.52} 148, ${mx - hipW * 0.76} 162`} />
                      <line x1={mx - hipW * 0.54} y1="164" x2={mx - kneeW * 0.58} y2="226" />
                      <line x1={mx - kneeW * 0.58} y1="229" x2={mx - 8.5} y2="287" />
                      <line x1={mx - shoulderW * 0.75} y1="73" x2={mx - shoulderW - 1.5} y2="128" />
                      <line x1={mx - shoulderW - 1.5} y1="128" x2={mx - shoulderW} y2="172" />
                      {[62, 74, 86, 98, 110, 122, 134, 146].map((yPos) => (
                        <circle key={yPos} cx={mx - 1.5} cy={yPos} r="1.15" fill="#0A6650" stroke="none" />
                      ))}
                    </>
                  )}
                  <line x1={mx - waistW} y1="131" x2={mx} y2="131" strokeDasharray="2 2" />
                </g>

                {/* Dashed Ideal Contour Reference */}
                {!isCompare && (isExcess || whtrBonus > 0.08) && (
                  <path
                    d={idealContourPath}
                    fill="none"
                    stroke="#0A6650"
                    strokeOpacity="0.65"
                    strokeWidth="1.25"
                    strokeDasharray="3.2 2.6"
                    className="transition-all duration-500"
                  />
                )}

                {/* Symmetry Axis */}
                <line
                  x1={mx}
                  y1="10"
                  x2={mx}
                  y2="298"
                  stroke="#0F1B18"
                  strokeOpacity="0.16"
                  strokeWidth="0.9"
                  strokeDasharray="4 3"
                />
              </g>
            </g>
          </g>
        </svg>
      </div>

      {/* Hint text */}
      <p className="absolute bottom-1.5 left-0 right-0 text-center text-[10px] text-[#647570] opacity-70 pointer-events-none">
        بکشید برای چرخش · ضربه برای لایه
      </p>
    </div>
  );
}
