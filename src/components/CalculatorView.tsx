import { useRef, useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  Check,
  Heart,
  Minus,
  Phone,
  Plus,
  Scale,
  Sparkles,
  Target,
  Utensils,
  X,
} from 'lucide-react';
import { getBirthProfile, PERSIAN_MONTHS_INSIGHTS } from '../data/birthInsights';
import { JalaliBirthDate, normalizeDigits, normalizeIranPhone } from '../shared/types';
import { computeAgeFromJalaliBirth } from '../utils/persianDate';
import {
  ACTIVITY_LABELS,
  ActivityLevel,
  BODY_LIMITS,
  BodyAnalysisResult,
  BodyFrame,
  BodyInput,
  FRAME_LABELS,
  formatPersianDecimal,
  Gender,
  GoalType,
  toPersianDigits,
} from '../utils/bodyAnalysis';
import { triggerHaptic } from '../utils/haptics';
import { AnatomicalHalfBody } from './AnatomicalHalfBody';
import { CityPicker } from './CityPicker';

interface CalculatorViewProps {
  input: BodyInput;
  phone: string;
  honeypot: string;
  liveResult: BodyAnalysisResult;
  submitting?: boolean;
  submitError?: string | null;
  onChange: (next: BodyInput) => void;
  onPhoneChange: (phone: string) => void;
  onHoneypotChange: (val: string) => void;
  onClearError?: () => void;
  onSubmit: () => void;
}

type EditableField = 'heightCm' | 'weightKg' | 'age' | null;

const GOAL_META: Record<GoalType, { label: string; icon: typeof Target }> = {
  belly_waist: { label: 'شکم و پهلو', icon: Target },
  appetite_control: { label: 'کنترل اشتها', icon: Utensils },
  postpartum: { label: 'بعد از زایمان', icon: Heart },
  steady_lifestyle: { label: 'تثبیت وزن', icon: Scale },
};

export function CalculatorView({
  input,
  phone,
  honeypot,
  liveResult,
  submitting = false,
  submitError = null,
  onChange,
  onPhoneChange,
  onHoneypotChange,
  onClearError,
  onSubmit,
}: CalculatorViewProps) {
  const [editingField, setEditingField] = useState<EditableField>(null);
  const [draftVal, setDraftVal] = useState('');
  const [activeDrag, setActiveDrag] = useState<'heightCm' | 'weightKg' | 'age' | null>(null);
  const [showInches, setShowInches] = useState(false);
  const [showPounds, setShowPounds] = useState(false);
  const [showBirthModal, setShowBirthModal] = useState(false);
  const [draftBirth, setDraftBirth] = useState<JalaliBirthDate>(() =>
    input.birthDate ?? { year: 1376, month: 1, day: 15 }
  );
  const phoneInputRef = useRef<HTMLInputElement>(null);

  const openBirthModal = () => {
    triggerHaptic(6);
    setDraftBirth(
      input.birthDate ?? {
        year: Math.min(1385, Math.max(1344, 1405 - input.age)),
        month: 1,
        day: 15,
      }
    );
    setShowBirthModal(true);
  };

  const applyBirthDate = () => {
    triggerHaptic(8);
    const maxDays = draftBirth.month <= 6 ? 31 : draftBirth.month <= 11 ? 30 : 29;
    const cleanBirth: JalaliBirthDate = {
      year: draftBirth.year,
      month: draftBirth.month,
      day: Math.min(maxDays, draftBirth.day),
    };
    const exactAge = computeAgeFromJalaliBirth(cleanBirth);
    onChange({
      ...input,
      birthDate: cleanBirth,
      age: Math.min(BODY_LIMITS.age.max, Math.max(BODY_LIMITS.age.min, exactAge)),
    });
    setShowBirthModal(false);
  };

  const draftBirthPreview = getBirthProfile(draftBirth.month, draftBirth.day, draftBirth);

  const updateField = <K extends keyof BodyInput>(key: K, val: BodyInput[K]) => {
    onChange({ ...input, [key]: val });
  };

  const adjustHeight = (delta: number) => {
    triggerHaptic(6);
    updateField(
      'heightCm',
      Math.min(BODY_LIMITS.heightCm.max, Math.max(BODY_LIMITS.heightCm.min, input.heightCm + delta))
    );
  };

  const adjustWeight = (delta: number) => {
    triggerHaptic(6);
    updateField(
      'weightKg',
      Math.min(
        BODY_LIMITS.weightKg.max,
        Math.max(BODY_LIMITS.weightKg.min, Math.round((input.weightKg + delta) * 10) / 10)
      )
    );
  };

  const adjustWaist = (delta: number) => {
    triggerHaptic(6);
    const current = input.waistCm ?? (input.gender === 'female' ? 82 : 90);
    updateField(
      'waistCm',
      Math.min(BODY_LIMITS.waistCm.max, Math.max(BODY_LIMITS.waistCm.min, current + delta))
    );
  };

  const startInlineEdit = (field: Exclude<EditableField, null>, currentValue: number) => {
    setEditingField(field);
    setDraftVal(String(currentValue));
  };

  const commitInlineEdit = (field: Exclude<EditableField, null>) => {
    const normalized = normalizeDigits(draftVal).replace(',', '.');
    const num = Number(normalized);
    if (Number.isFinite(num)) {
      if (field === 'heightCm') {
        updateField(
          'heightCm',
          Math.min(BODY_LIMITS.heightCm.max, Math.max(BODY_LIMITS.heightCm.min, Math.round(num)))
        );
      } else if (field === 'weightKg') {
        updateField(
          'weightKg',
          Math.min(
            BODY_LIMITS.weightKg.max,
            Math.max(BODY_LIMITS.weightKg.min, Math.round(num * 10) / 10)
          )
        );
      } else if (field === 'age') {
        updateField(
          'age',
          Math.min(BODY_LIMITS.age.max, Math.max(BODY_LIMITS.age.min, Math.round(num)))
        );
      }
    }
    setEditingField(null);
  };

  const heightPct =
    ((input.heightCm - BODY_LIMITS.heightCm.min) /
      (BODY_LIMITS.heightCm.max - BODY_LIMITS.heightCm.min)) *
    100;
  const weightPct =
    ((input.weightKg - BODY_LIMITS.weightKg.min) /
      (BODY_LIMITS.weightKg.max - BODY_LIMITS.weightKg.min)) *
    100;
  const agePct =
    ((input.age - BODY_LIMITS.age.min) / (BODY_LIMITS.age.max - BODY_LIMITS.age.min)) * 100;

  const sliderTrackBg = (pct: number) =>
    `linear-gradient(to left, var(--accent) 0%, var(--accent) ${pct}%, #E2EAE6 ${pct}%, #E2EAE6 100%)`;

  const validNormalizedPhone = normalizeIranPhone(phone);

  return (
    <div className="relative h-full min-h-0 grid grid-cols-[2fr_1fr] sm:grid-cols-[1.65fr_1fr] gap-1.5 sm:gap-5 items-stretch animate-fade-slide-up select-none overflow-hidden sm:overflow-visible">
      {/* Right 2/3 Column: Precision Controls */}
      <div className="h-full min-h-0 flex flex-col justify-between gap-1 sm:gap-2.5 min-w-0">
        {/* Gender Segmented Switch */}
        <div
          className="bg-[#E3EBE7] rounded-xl p-0.5 sm:p-1 grid grid-cols-2 gap-1 shrink-0"
          role="group"
          aria-label="انتخاب جنسیت"
        >
          {(['female', 'male'] as Gender[]).map((g) => {
            const active = input.gender === g;
            return (
              <button
                key={g}
                type="button"
                onClick={() => {
                  triggerHaptic(8);
                  updateField('gender', g);
                }}
                className={`min-h-[26px] sm:min-h-[38px] rounded-[9px] sm:rounded-[10px] text-[11.5px] sm:text-[13px] font-bold transition-all duration-150 cursor-pointer ${
                  active
                    ? 'bg-white text-[#0A6650] shadow-[0_1px_4px_rgba(15,27,24,0.08)]'
                    : 'text-[#52635E] hover:text-[#0F1B18]'
                }`}
              >
                {g === 'female' ? 'خانم' : 'آقا'}
              </button>
            );
          })}
        </div>

        {/* Unified Clinical Measurements Panel */}
        <div className="bg-white rounded-2xl border border-[#0F1B18]/[0.07] shadow-[0_2px_12px_-4px_rgba(15,27,24,0.05)] flex flex-col divide-y divide-[#0F1B18]/[0.05] shrink-0">
          {/* Height */}
          <div className="px-2 sm:px-4 py-1 sm:py-2.5">
            <div className="flex items-center justify-between gap-1">
              <div className="flex items-baseline gap-1 min-w-0">
                <span className="text-[10.5px] sm:text-[12px] font-semibold text-[#52635E]">قد</span>
                {editingField === 'heightCm' ? (
                  <input
                    type="text"
                    inputMode="numeric"
                    autoFocus
                    value={draftVal}
                    onChange={(e) => setDraftVal(e.target.value)}
                    onBlur={() => commitInlineEdit('heightCm')}
                    onKeyDown={(e) => e.key === 'Enter' && commitInlineEdit('heightCm')}
                    className="w-11 px-1 py-0.5 text-[14px] font-extrabold text-[#0A6650] bg-[#E4F3EE] rounded-lg text-center focus:outline-none select-text"
                  />
                ) : (
                  <button
                    type="button"
                    onClick={() => startInlineEdit('heightCm', input.heightCm)}
                    title="لمس برای تایپ"
                    className={`text-[14.5px] sm:text-[19px] font-extrabold text-[#0F1B18] hover:text-[#0A6650] tabular-nums leading-none cursor-text transition-transform duration-150 ${
                      activeDrag === 'heightCm' ? 'scale-110 text-[#0A6650]' : ''
                    }`}
                  >
                    {showInches
                      ? formatPersianDecimal(input.heightCm / 2.54, 1)
                      : toPersianDigits(input.heightCm)}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic(5);
                    setShowInches((prev) => !prev);
                  }}
                  title="تغییر واحد سانتی‌متر / اینچ"
                  className="text-[9.5px] sm:text-[11px] text-[#647570] hover:text-[#0A6650] underline decoration-dotted underline-offset-2 cursor-pointer"
                >
                  {showInches ? 'اینچ' : 'سانتی‌متر'}
                </button>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => adjustHeight(-1)}
                  aria-label="کاهش قد"
                  className="w-[22px] h-[22px] sm:w-7 sm:h-7 rounded-md sm:rounded-lg bg-[#F1F5F3] hover:bg-[#E1ECE8] active:scale-90 transition-transform flex items-center justify-center text-[#0F1B18] cursor-pointer"
                >
                  <Minus className="w-3 h-3" />
                </button>
                <button
                  type="button"
                  onClick={() => adjustHeight(1)}
                  aria-label="افزایش قد"
                  className="w-[22px] h-[22px] sm:w-7 sm:h-7 rounded-md sm:rounded-lg bg-[#F1F5F3] hover:bg-[#E1ECE8] active:scale-90 transition-transform flex items-center justify-center text-[#0F1B18] cursor-pointer"
                >
                  <Plus className="w-3 h-3" />
                </button>
              </div>
            </div>
            <div className="mt-0.5 sm:mt-1.5">
              <input
                type="range"
                min={BODY_LIMITS.heightCm.min}
                max={BODY_LIMITS.heightCm.max}
                step={1}
                value={input.heightCm}
                onPointerDown={() => setActiveDrag('heightCm')}
                onPointerUp={() => setActiveDrag(null)}
                onPointerCancel={() => setActiveDrag(null)}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  if (val % 5 === 0) triggerHaptic(4);
                  updateField('heightCm', val);
                }}
                style={{ background: sliderTrackBg(heightPct) }}
                className="barbi-slider"
                aria-label="اسلایدر قد"
              />
            </div>
          </div>

          {/* Weight */}
          <div className="px-2 sm:px-4 py-1 sm:py-2.5">
            <div className="flex items-center justify-between gap-1">
              <div className="flex items-baseline gap-1 min-w-0">
                <span className="text-[10.5px] sm:text-[12px] font-semibold text-[#52635E]">وزن</span>
                {editingField === 'weightKg' ? (
                  <input
                    type="text"
                    inputMode="decimal"
                    autoFocus
                    value={draftVal}
                    onChange={(e) => setDraftVal(e.target.value)}
                    onBlur={() => commitInlineEdit('weightKg')}
                    onKeyDown={(e) => e.key === 'Enter' && commitInlineEdit('weightKg')}
                    className="w-11 px-1 py-0.5 text-[14px] font-extrabold text-[#0A6650] bg-[#E4F3EE] rounded-lg text-center focus:outline-none select-text"
                  />
                ) : (
                  <button
                    type="button"
                    onClick={() => startInlineEdit('weightKg', input.weightKg)}
                    title="لمس برای تایپ"
                    className={`text-[14.5px] sm:text-[19px] font-extrabold text-[#0F1B18] hover:text-[#0A6650] tabular-nums leading-none cursor-text transition-transform duration-150 ${
                      activeDrag === 'weightKg' ? 'scale-110 text-[#0A6650]' : ''
                    }`}
                  >
                    {showPounds
                      ? formatPersianDecimal(input.weightKg * 2.20462, 1)
                      : formatPersianDecimal(input.weightKg, input.weightKg % 1 === 0 ? 0 : 1)}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic(5);
                    setShowPounds((prev) => !prev);
                  }}
                  title="تغییر واحد کیلوگرم / پوند"
                  className="text-[9.5px] sm:text-[11px] text-[#647570] hover:text-[#0A6650] underline decoration-dotted underline-offset-2 cursor-pointer"
                >
                  {showPounds ? 'پوند' : 'کیلوگرم'}
                </button>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => adjustWeight(-0.5)}
                  aria-label="کاهش وزن"
                  className="w-[22px] h-[22px] sm:w-7 sm:h-7 rounded-md sm:rounded-lg bg-[#F1F5F3] hover:bg-[#E1ECE8] active:scale-90 transition-transform flex items-center justify-center text-[#0F1B18] cursor-pointer"
                >
                  <Minus className="w-3 h-3" />
                </button>
                <button
                  type="button"
                  onClick={() => adjustWeight(0.5)}
                  aria-label="افزایش وزن"
                  className="w-[22px] h-[22px] sm:w-7 sm:h-7 rounded-md sm:rounded-lg bg-[#F1F5F3] hover:bg-[#E1ECE8] active:scale-90 transition-transform flex items-center justify-center text-[#0F1B18] cursor-pointer"
                >
                  <Plus className="w-3 h-3" />
                </button>
              </div>
            </div>
            <div className="mt-0.5 sm:mt-1.5">
              <input
                type="range"
                min={BODY_LIMITS.weightKg.min}
                max={BODY_LIMITS.weightKg.max}
                step={0.5}
                value={input.weightKg}
                onPointerDown={() => setActiveDrag('weightKg')}
                onPointerUp={() => setActiveDrag(null)}
                onPointerCancel={() => setActiveDrag(null)}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  if (val % 5 === 0) triggerHaptic(4);
                  updateField('weightKg', val);
                }}
                style={{ background: sliderTrackBg(weightPct) }}
                className="barbi-slider"
                aria-label="اسلایدر وزن"
              />
            </div>
          </div>

          {/* Age & Optional Exact Jalali Birthdate Trigger */}
          <div className="px-2 sm:px-4 py-1 sm:py-2.5">
            <div className="flex items-center justify-between gap-1">
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="text-[10.5px] sm:text-[12px] font-semibold text-[#52635E]">سن</span>
                <button
                  type="button"
                  onClick={openBirthModal}
                  className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-[#F1F5F3] hover:bg-[#E4F3EE] text-[9.5px] sm:text-[10.5px] font-semibold text-[#0A6650] transition-colors cursor-pointer truncate"
                >
                  <Calendar className="w-2.5 h-2.5 shrink-0" />
                  <span className="truncate">
                    {input.birthDate
                      ? `${toPersianDigits(input.birthDate.day)} ${
                          PERSIAN_MONTHS_INSIGHTS[input.birthDate.month - 1]?.name ?? ''
                        }`
                      : 'تاریخ دقیق تولد'}
                  </span>
                </button>
              </div>
              <div className="flex items-baseline gap-1 shrink-0">
                {editingField === 'age' ? (
                  <input
                    type="text"
                    inputMode="numeric"
                    autoFocus
                    value={draftVal}
                    onChange={(e) => setDraftVal(e.target.value)}
                    onBlur={() => commitInlineEdit('age')}
                    onKeyDown={(e) => e.key === 'Enter' && commitInlineEdit('age')}
                    className="w-10 px-1 py-0.5 text-[14px] font-extrabold text-[#0A6650] bg-[#E4F3EE] rounded-lg text-center focus:outline-none select-text"
                  />
                ) : (
                  <button
                    type="button"
                    onClick={() => startInlineEdit('age', input.age)}
                    title="لمس برای تایپ"
                    className={`text-[14.5px] sm:text-[18px] font-extrabold text-[#0F1B18] hover:text-[#0A6650] tabular-nums leading-none cursor-text transition-transform duration-150 ${
                      activeDrag === 'age' ? 'scale-110 text-[#0A6650]' : ''
                    }`}
                  >
                    {toPersianDigits(input.age)}
                  </button>
                )}
                <span className="text-[9.5px] sm:text-[11px] text-[#647570]">سال</span>
              </div>
            </div>
            <div className="mt-0.5 sm:mt-1.5">
              <input
                type="range"
                min={BODY_LIMITS.age.min}
                max={BODY_LIMITS.age.max}
                step={1}
                value={input.age}
                onPointerDown={() => setActiveDrag('age')}
                onPointerUp={() => setActiveDrag(null)}
                onPointerCancel={() => setActiveDrag(null)}
                onChange={(e) => updateField('age', Number(e.target.value))}
                style={{ background: sliderTrackBg(agePct) }}
                className="barbi-slider"
                aria-label="اسلایدر سن"
              />
            </div>
          </div>

          {/* Waist Stepper */}
          <div className="px-2 sm:px-4 py-1 sm:py-2 flex items-center justify-between gap-1">
            <div className="flex items-baseline gap-1 min-w-0">
              <span className="text-[10.5px] sm:text-[12px] font-semibold text-[#52635E]">دور کمر</span>
              <span className="text-[10.5px] sm:text-[12px] font-bold text-[#0A6650] tabular-nums truncate">
                {input.waistCm ? `${toPersianDigits(input.waistCm)} سم` : 'اختیاری'}
              </span>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              {input.waistCm !== null && (
                <button
                  type="button"
                  onClick={() => updateField('waistCm', null)}
                  aria-label="حذف دور کمر"
                  className="w-[22px] h-[22px] sm:w-7 sm:h-7 rounded-md sm:rounded-lg bg-[#F6F9F8] hover:bg-[#E1ECE8] flex items-center justify-center text-[#52635E] cursor-pointer"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
              <button
                type="button"
                onClick={() => adjustWaist(-1)}
                aria-label="کاهش دور کمر"
                className="w-[22px] h-[22px] sm:w-7 sm:h-7 rounded-md sm:rounded-lg bg-[#F1F5F3] hover:bg-[#E1ECE8] active:scale-95 flex items-center justify-center text-[#0F1B18] cursor-pointer"
              >
                <Minus className="w-3 h-3" />
              </button>
              <button
                type="button"
                onClick={() => adjustWaist(1)}
                aria-label="افزایش دور کمر"
                className="w-[22px] h-[22px] sm:w-7 sm:h-7 rounded-md sm:rounded-lg bg-[#F1F5F3] hover:bg-[#E1ECE8] active:scale-95 flex items-center justify-center text-[#0F1B18] cursor-pointer"
              >
                <Plus className="w-3 h-3" />
              </button>
            </div>
          </div>

          {/* Body Frame */}
          <div className="px-2 sm:px-4 py-1 sm:py-2 flex items-center justify-between gap-1.5">
            <span className="text-[10.5px] sm:text-[12px] font-semibold text-[#52635E] shrink-0">
              استخوان‌بندی
            </span>
            <div className="flex-1 max-w-[240px] grid grid-cols-3 gap-0.5 bg-[#EFF3F1] p-0.5 rounded-lg">
              {(['small', 'medium', 'large'] as BodyFrame[]).map((frame) => {
                const active = input.bodyFrame === frame;
                return (
                  <button
                    key={frame}
                    type="button"
                    onClick={() => {
                      triggerHaptic(6);
                      updateField('bodyFrame', frame);
                    }}
                    className={`min-h-[22px] sm:min-h-[28px] rounded-md text-[10px] sm:text-[11.5px] font-semibold transition-all cursor-pointer ${
                      active
                        ? 'bg-white text-[#0A6650] shadow-xs'
                        : 'text-[#52635E] hover:text-[#0F1B18]'
                    }`}
                  >
                    {FRAME_LABELS[frame]}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Activity Level with Explicit Section Title */}
        <div className="shrink-0 flex flex-col gap-0.5 sm:gap-1">
          <span className="text-[10px] sm:text-[12px] font-semibold text-[#52635E] px-0.5 leading-tight">
            میزان تحرک روزانه
          </span>
          <div className="bg-white rounded-xl border border-[#0F1B18]/[0.07] p-0.5 sm:p-1 grid grid-cols-4 gap-0.5 sm:gap-1">
            {(Object.keys(ACTIVITY_LABELS) as ActivityLevel[]).map((level) => {
              const active = input.activityLevel === level;
              return (
                <button
                  key={level}
                  type="button"
                  onClick={() => {
                    triggerHaptic(6);
                    updateField('activityLevel', level);
                  }}
                  className={`min-h-[24px] sm:min-h-[34px] rounded-lg text-[10px] sm:text-[12px] font-semibold transition-all whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-[#0A6650] text-white shadow-xs'
                      : 'text-[#52635E] hover:bg-[#EFF3F1] hover:text-[#0F1B18]'
                  }`}
                >
                  {ACTIVITY_LABELS[level].label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Primary Goal 2x2 Grid with Explicit Section Title */}
        <div className="shrink-0 flex flex-col gap-0.5 sm:gap-1">
          <span className="text-[10px] sm:text-[12px] font-semibold text-[#52635E] px-0.5 leading-tight">
            هدف اصلی شما
          </span>
          <div className="grid grid-cols-2 gap-1 sm:gap-1.5">
            {(Object.keys(GOAL_META) as GoalType[]).map((goalKey) => {
              const active = input.goal === goalKey;
              const Icon = GOAL_META[goalKey].icon;
              return (
                <button
                  key={goalKey}
                  type="button"
                  onClick={() => {
                    triggerHaptic(6);
                    updateField('goal', goalKey);
                  }}
                  className={`min-h-[25px] sm:min-h-[36px] px-1.5 sm:px-3 rounded-xl text-[10px] sm:text-[12px] font-semibold flex items-center justify-center gap-1 transition-all truncate cursor-pointer ${
                    active
                      ? 'bg-[#0A6650] text-white shadow-xs'
                      : 'bg-white border border-[#0F1B18]/[0.07] text-[#52635E] hover:text-[#0F1B18] hover:border-[#0F1B18]/15'
                  }`}
                >
                  <Icon className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
                  <span className="truncate">{GOAL_META[goalKey].label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Optional City & Mobile Phone - lead capture is no longer required to view results */}
        <div className="shrink-0 flex flex-col gap-0.5 sm:gap-1">
          <span className="text-[10px] sm:text-[12px] font-semibold text-[#52635E] px-0.5 leading-tight">
            شهر و شماره موبایل <span className="font-normal text-[#7A8A85]">(اختیاری – برای دریافت مشاوره)</span>
          </span>
          <input
            type="text"
            name="website"
            tabIndex={-1}
            autoComplete="off"
            aria-hidden="true"
            value={honeypot}
            onChange={(e) => onHoneypotChange(e.target.value)}
            className="sr-only"
          />
          <div
            className={`bg-white rounded-xl border flex flex-col divide-y divide-[#0F1B18]/[0.06] transition-colors shadow-[0_2px_8px_-4px_rgba(15,27,24,0.04)] ${
              submitError
                ? 'border-[#C84337]/65'
                : 'border-[#0F1B18]/[0.08] focus-within:border-[#0A6650]'
            }`}
          >
            <CityPicker
              value={input.city}
              onChange={(nextCity) => {
                updateField('city', nextCity);
                onClearError?.();
              }}
              onSelectComplete={() => phoneInputRef.current?.focus()}
              placeholder="نام شهر (اختیاری)"
              compact
              dropUp
              borderless
            />
            <div className="flex items-center px-2 sm:px-2.5">
              <Phone className="w-3.5 h-3.5 text-[#0A6650] shrink-0 ml-1.5" />
              <input
                ref={phoneInputRef}
                type="tel"
                inputMode="numeric"
                dir="ltr"
                value={phone}
                onChange={(e) => {
                  const cleaned = e.target.value.replace(/[\s\-()]/g, '');
                  onPhoneChange(cleaned);
                  onClearError?.();
                }}
                placeholder="09123456789 (اختیاری)"
                aria-label="شماره موبایل"
                className="w-full min-h-[28px] sm:min-h-[38px] bg-transparent text-[#0F1B18] placeholder:text-[#647570] text-[11.5px] sm:text-[13px] font-semibold text-center tracking-wide tabular-nums focus:outline-none select-text"
              />
              {validNormalizedPhone && (
                <Check className="w-4 h-4 text-[#0A6650] shrink-0 mr-1 pointer-events-none" />
              )}
            </div>
          </div>
          {submitError && (
            <p className="text-[9.5px] sm:text-[11px] font-semibold text-[#C84337] text-center leading-none pt-0.5">
              {submitError}
            </p>
          )}
          <p className="text-[9px] sm:text-[10.5px] text-[#7A8A85] text-center leading-tight pt-0.5">
            می‌توانید بدون وارد کردن اطلاعات تماس، کارنامه را مشاهده کنید
          </p>
        </div>

        {/* Architectural Animated Gradient Primary CTA */}
        <button
          type="button"
          disabled={submitting}
          onClick={() => {
            triggerHaptic(12);
            onSubmit();
          }}
          style={{
            backgroundImage:
              'linear-gradient(115deg, var(--accent) 0%, #108468 50%, var(--accent-hover) 100%)',
          }}
          className="animate-gradient-cta shrink-0 w-full min-h-[36px] sm:min-h-[48px] px-3 sm:px-4 rounded-xl disabled:opacity-70 active:scale-[0.975] sm:hover:-translate-y-0.5 text-white font-bold text-[12px] sm:text-[14px] flex items-center justify-center gap-2 shadow-[0_8px_22px_-6px_rgba(10,102,80,0.42)] transition-all duration-150 cursor-pointer"
        >
          <span>{submitting ? 'در حال آماده‌سازی کارنامه...' : 'مشاهده کارنامه تحلیل اندام'}</span>
          <ArrowLeft className="w-4 h-4 shrink-0" />
        </button>
      </div>

      {/* Left 1/3 Column: Pure White Anatomical Studio Viewport */}
      <AnatomicalHalfBody
        gender={input.gender}
        heightCm={input.heightCm}
        bmi={liveResult.bmi}
        excessKg={liveResult.excessOverCeilingKg}
        whtrRatio={liveResult.whtrRatio}
      />

      {/* Exact Jalali Birth Date Modal */}
      {showBirthModal && (
        <div
          className="fixed inset-0 z-50 bg-[#0F1B18]/45 backdrop-blur-[2px] flex items-center justify-center p-3"
          onClick={() => setShowBirthModal(false)}
        >
          <div
            className="w-full max-w-sm bg-white rounded-2xl border border-[#0F1B18]/8 shadow-2xl p-3.5 animate-soft-scale-in"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-2 border-b border-[#0F1B18]/6">
              <span className="text-[13px] font-extrabold text-[#0F1B18] flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-[#0A6650]" />
                <span>تاریخ دقیق تولد و طالع ماه</span>
              </span>
              <button
                type="button"
                onClick={() => setShowBirthModal(false)}
                aria-label="بستن"
                className="w-7 h-7 rounded-lg bg-[#EFF3F1] hover:bg-[#E1ECE8] flex items-center justify-center text-[#0F1B18] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="mt-3 grid grid-cols-3 gap-2 text-[12px]">
              <div>
                <label className="block text-[10.5px] font-semibold text-[#52635E] mb-1">روز</label>
                <select
                  value={draftBirth.day}
                  onChange={(e) =>
                    setDraftBirth((prev) => ({ ...prev, day: Number(e.target.value) }))
                  }
                  className="w-full h-9 rounded-xl border border-[#0F1B18]/12 bg-[#F6F9F8] px-2 font-bold text-[#0F1B18] focus:outline-none focus:border-[#0A6650]"
                >
                  {Array.from(
                    { length: draftBirth.month <= 6 ? 31 : draftBirth.month <= 11 ? 30 : 29 },
                    (_, idx) => idx + 1
                  ).map((d) => (
                    <option key={d} value={d}>
                      {toPersianDigits(d)}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[10.5px] font-semibold text-[#52635E] mb-1">ماه</label>
                <select
                  value={draftBirth.month}
                  onChange={(e) =>
                    setDraftBirth((prev) => ({ ...prev, month: Number(e.target.value) }))
                  }
                  className="w-full h-9 rounded-xl border border-[#0F1B18]/12 bg-[#F6F9F8] px-1.5 font-bold text-[#0F1B18] focus:outline-none focus:border-[#0A6650]"
                >
                  {PERSIAN_MONTHS_INSIGHTS.map((m) => (
                    <option key={m.month} value={m.month}>
                      {m.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[10.5px] font-semibold text-[#52635E] mb-1">سال</label>
                <select
                  value={draftBirth.year}
                  onChange={(e) =>
                    setDraftBirth((prev) => ({ ...prev, year: Number(e.target.value) }))
                  }
                  className="w-full h-9 rounded-xl border border-[#0F1B18]/12 bg-[#F6F9F8] px-2 font-bold text-[#0F1B18] focus:outline-none focus:border-[#0A6650]"
                >
                  {Array.from({ length: 41 }, (_, idx) => 1345 + idx).map((y) => (
                    <option key={y} value={y}>
                      {toPersianDigits(y)}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Live Instant Weekday, Stone & Lucky Number Preview */}
            <div className="mt-3 rounded-xl bg-[#F4F8F6] border border-[#0F1B18]/[0.06] p-2.5 text-[11px] space-y-1">
              <div className="flex items-center justify-between">
                <span className="text-[#52635E]">روز هفته تولد:</span>
                <strong className="text-[#0F1B18]">
                  {draftBirthPreview.weekday.name} ({draftBirthPreview.weekday.symbolTitle})
                </strong>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#52635E]">سنگ ماه {draftBirthPreview.name}:</span>
                <strong className="text-[#0A6650]">{draftBirthPreview.stone}</strong>
              </div>
              <div className="flex items-center justify-between tabular-nums">
                <span className="text-[#52635E]">عدد شانس اختصاصی:</span>
                <strong className="text-[#0F1B18]">
                  {toPersianDigits(draftBirthPreview.personalLuckyNumber)} (اعداد شانس:{' '}
                  {draftBirthPreview.luckyNumbers.map((n) => toPersianDigits(n)).join(' و ')})
                </strong>
              </div>
            </div>

            <button
              type="button"
              onClick={applyBirthDate}
              className="mt-3 w-full min-h-[40px] rounded-xl bg-[#0A6650] hover:bg-[#085341] text-white text-[12.5px] font-bold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Check className="w-4 h-4" />
              <span>تأیید تاریخ و همگام‌سازی سن</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
