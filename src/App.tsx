import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  Calculator,
  Moon,
  Palette,
  RotateCcw,
  Sun,
  Undo2,
  Utensils,
  X,
} from 'lucide-react';
import { AdminSheetsPanel } from './components/AdminSheetsPanel';
import { CalculatorView } from './components/CalculatorView';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PWAInstallButton } from './components/PWAInstallButton';
import { ResultView } from './components/ResultView';
import { ToolsSubTab, ToolsView } from './components/ToolsView';
import { BRAND_INFO } from './data/brand';
import { clampBodyInput, normalizeIranPhone } from './shared/types';
import { trackFunnelEvent } from './utils/analyticsClient';
import {
  analyzeBody,
  BodyInput,
  toPersianDigits,
  WeightHistoryEntry,
} from './utils/bodyAnalysis';
import { triggerHaptic } from './utils/haptics';
import { enqueueOfflineLead } from './utils/offlineLeadQueue';
import { formatJalaliShortToday } from './utils/persianDate';
import { IncomingChallenge, parseIncomingChallenge } from './utils/shareLink';
import {
  APP_THEMES,
  AppThemeKey,
  applyThemeToDocument,
  loadSavedDarkMode,
  loadSavedTheme,
  saveDarkModePreference,
  saveThemePreference,
} from './utils/theme';

type TabKey = 'calculator' | 'result' | 'tools';

const DEFAULT_INPUT: BodyInput = {
  gender: 'female',
  age: 29,
  heightCm: 165,
  weightKg: 74,
  city: '',
  waistCm: null,
  activityLevel: 'light',
  bodyFrame: 'medium',
  goal: 'belly_waist',
};

const PROFILE_STORAGE_KEY = 'barbibash_last_profile_v4';
const PHONE_STORAGE_KEY = 'barbibash_last_phone_v1';
const HISTORY_STORAGE_KEY = 'barbibash_weight_history_v1';

export default function App() {
  const [input, setInput] = useState<BodyInput>(() => {
    try {
      const saved = localStorage.getItem(PROFILE_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as Partial<BodyInput>;
        return clampBodyInput(parsed);
      }
    } catch {
      // Ignore storage errors
    }
    return DEFAULT_INPUT;
  });

  const [history, setHistory] = useState<WeightHistoryEntry[]>(() => {
    try {
      const saved = localStorage.getItem(HISTORY_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as WeightHistoryEntry[];
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // Ignore storage errors
    }
    return [];
  });

  const [activeTab, setActiveTab] = useState<TabKey>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('admin') === '1' || window.location.hash === '#admin') {
        return 'result';
      }
    }
    return 'calculator';
  });

  const [showAdminSheets, setShowAdminSheets] = useState(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      return params.get('admin') === '1' || window.location.hash === '#admin';
    }
    return false;
  });

  const [phone, setPhone] = useState<string>(() => {
    try {
      return localStorage.getItem(PHONE_STORAGE_KEY) || '';
    } catch {
      return '';
    }
  });
  const [honeypot, setHoneypot] = useState('');
  const [submittingLead, setSubmittingLead] = useState(false);
  const [showSubmittingLabel, setShowSubmittingLabel] = useState(false);
  const [leadSubmitError, setLeadSubmitError] = useState<string | null>(null);
  const [leadStatus, setLeadStatus] = useState<'none' | 'online' | 'offline'>('none');
  const [incomingChallenge, setIncomingChallenge] = useState<IncomingChallenge | null>(() =>
    parseIncomingChallenge()
  );

  const [undoSnapshot, setUndoSnapshot] = useState<{ input: BodyInput; phone: string } | null>(null);
  const [toolsSubTab, setToolsSubTab] = useState<ToolsSubTab>('meals');
  const [themeKey, setThemeKey] = useState<AppThemeKey>(() => loadSavedTheme());
  const [darkMode, setDarkMode] = useState<boolean>(() => loadSavedDarkMode());
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const brandTapTimesRef = useRef<number[]>([]);
  const lastSubmittedSigRef = useRef<string | null>(null);

  const analysisResult = useMemo(() => analyzeBody(input), [input]);

  useEffect(() => {
    applyThemeToDocument(themeKey, darkMode);
  }, [themeKey, darkMode]);

  const cycleTheme = () => {
    triggerHaptic(6);
    const order: AppThemeKey[] = ['mineral', 'barbie', 'athletic'];
    const next = order[(order.indexOf(themeKey) + 1) % order.length];
    setThemeKey(next);
    saveThemePreference(next);
  };

  const toggleDarkMode = () => {
    triggerHaptic(6);
    const next = !darkMode;
    setDarkMode(next);
    saveDarkModePreference(next);
  };

  /** Smooth tab change via View Transition API when supported (Chrome/Edge/Safari 18+) */
  const goToTab = (key: TabKey) => {
    const apply = () => {
      setShowAdminSheets(false);
      setActiveTab(key);
    };
    if (typeof document !== 'undefined' && 'startViewTransition' in document) {
      (document as Document & { startViewTransition: (cb: () => void) => void }).startViewTransition(apply);
    } else {
      apply();
    }
  };

  useEffect(() => {
    try {
      localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(input));
    } catch {
      // Ignore storage errors
    }
  }, [input]);

  useEffect(() => {
    try {
      if (phone) {
        localStorage.setItem(PHONE_STORAGE_KEY, phone);
      } else {
        localStorage.removeItem(PHONE_STORAGE_KEY);
      }
    } catch {
      // Ignore storage errors
    }
  }, [phone]);

  useEffect(() => {
    try {
      localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(history));
    } catch {
      // Ignore storage errors
    }
  }, [history]);

  useEffect(() => {
    scrollContainerRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
  }, [activeTab, showAdminSheets]);

  useEffect(() => {
    if (!undoSnapshot) return;
    const timer = setTimeout(() => setUndoSnapshot(null), 2600);
    return () => clearTimeout(timer);
  }, [undoSnapshot]);

  const handleCalculateSubmit = async () => {
    if (submittingLead) return;

    const cleanCity = input.city.trim();
    const validPhone = normalizeIranPhone(phone);
    const hasLeadData = cleanCity.length >= 2 && !!validPhone;

    setLeadSubmitError(null);
    trackFunnelEvent('calculation');

    // Always allow viewing results. Lead submission is optional.
    // If user provided city + phone, attempt to submit lead in background.
    // If not, just show the result immediately.

    if (!hasLeadData) {
      // No lead data → go straight to results (core fix for forced capture)
      setShowAdminSheets(false);
      setActiveTab('result');
      return;
    }

    const signature = [
      validPhone,
      cleanCity,
      input.gender,
      input.age,
      input.heightCm,
      input.weightKg,
      input.waistCm ?? '',
      input.activityLevel,
      input.bodyFrame,
      input.goal,
    ].join('|');

    if (lastSubmittedSigRef.current === signature) {
      setShowAdminSheets(false);
      setActiveTab('result');
      return;
    }

    const payload = {
      name: '',
      city: cleanCity,
      phone: validPhone,
      website: honeypot,
      gender: input.gender,
      age: input.age,
      heightCm: input.heightCm,
      weightKg: input.weightKg,
      waistCm: input.waistCm,
      activityLevel: input.activityLevel,
      bodyFrame: input.bodyFrame,
      goal: input.goal,
      source: 'محاسبه',
    };

    setSubmittingLead(true);
    const delayTimer = setTimeout(() => setShowSubmittingLabel(true), 250);
    try {
      const res = await fetch('/api/leads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok) {
        // Even if lead submit fails, still show the result
        setLeadSubmitError(data.error || 'خطا در ثبت اطلاعات (نتیجه همچنان نمایش داده می‌شود)');
        setShowAdminSheets(false);
        setActiveTab('result');
        return;
      }
      lastSubmittedSigRef.current = signature;
      setLeadStatus('online');
      setShowAdminSheets(false);
      setActiveTab('result');
    } catch {
      enqueueOfflineLead(payload);
      lastSubmittedSigRef.current = signature;
      setLeadStatus('offline');
      setShowAdminSheets(false);
      setActiveTab('result');
    } finally {
      clearTimeout(delayTimer);
      setShowSubmittingLabel(false);
      setSubmittingLead(false);
    }
  };

  const handleReset = () => {
    triggerHaptic(8);
    setUndoSnapshot({ input, phone });
    setInput(DEFAULT_INPUT);
    setPhone('');
    setLeadSubmitError(null);
    setLeadStatus('none');
    lastSubmittedSigRef.current = null;
    setShowAdminSheets(false);
    setActiveTab('calculator');
  };

  const handleUndoReset = () => {
    if (!undoSnapshot) return;
    triggerHaptic(6);
    setInput(undoSnapshot.input);
    setPhone(undoSnapshot.phone);
    setUndoSnapshot(null);
  };

  const handleBrandTap = () => {
    const now = Date.now();
    const recent = [...brandTapTimesRef.current.filter((t) => now - t < 1100), now];
    brandTapTimesRef.current = recent;

    if (recent.length >= 3) {
      brandTapTimesRef.current = [];
      triggerHaptic(14);
      setShowAdminSheets(true);
      return;
    }

    setShowAdminSheets(false);
    setActiveTab('calculator');
  };

  const handleSaveHistory = () => {
    triggerHaptic(10);
    const entry: WeightHistoryEntry = {
      id: `${Date.now()}`,
      dateLabel: formatJalaliShortToday(),
      weightKg: input.weightKg,
      bmi: analysisResult.bmi,
    };
    setHistory((prev) => [...prev.slice(-11), entry]);
  };

  const handleClearHistory = () => {
    triggerHaptic(6);
    setHistory([]);
  };

  const navItems: { key: TabKey; label: string; icon: typeof Calculator }[] = [
    { key: 'calculator', label: 'محاسبه', icon: Calculator },
    { key: 'result', label: 'گزارش اندام', icon: Activity },
    { key: 'tools', label: 'برنامه و ابزار', icon: Utensils },
  ];

  const isMobileNoScrollLock = !showAdminSheets;

  return (
    <div
      className={`app-shell-surface w-full bg-[#EFF3F1] text-[#0F1B18] flex flex-col ${
        isMobileNoScrollLock
          ? 'h-dvh overflow-hidden sm:min-h-dvh sm:h-auto sm:overflow-visible'
          : 'min-h-dvh'
      }`}
    >
      {/* Studio Top Bar: Single-row 3-zone on Desktop, Compact on Mobile */}
      <header className="app-shell-bar h-[40px] sm:h-[54px] shrink-0 bg-white/90 backdrop-blur-md border-b border-[#0F1B18]/[0.06] sticky top-0 z-30">
        <div className="h-full max-w-5xl mx-auto px-3 sm:px-6 flex items-center justify-between gap-6">
          <button
            type="button"
            onClick={handleBrandTap}
            className="text-[14.5px] sm:text-[17px] font-extrabold tracking-tight text-[#0F1B18] whitespace-nowrap shrink-0 hover:text-[#0A6650] transition-colors cursor-pointer"
          >
            {BRAND_INFO.name}
          </button>

          {/* Desktop 3-Tab Navigation */}
          <nav
            aria-label="ناوبری دسکتاپ"
            className="hidden sm:flex items-center gap-6 text-[13px] font-semibold"
          >
            {navItems.map(({ key, label }) => {
              const isActive = !showAdminSheets && activeTab === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => {
                    triggerHaptic(6);
                    if (key === 'result') {
                      void handleCalculateSubmit();
                      return;
                    }
                    goToTab(key);
                  }}
                  className={`relative py-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isActive
                      ? 'text-[#0A6650]'
                      : 'text-[#52635E] hover:text-[#0F1B18]'
                  }`}
                >
                  {label}
                  {isActive && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-0 -bottom-0.5 h-[2px] rounded-full bg-[#0A6650]"
                    />
                  )}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-1 shrink-0">
            <PWAInstallButton />
            <button
              type="button"
              onClick={cycleTheme}
              aria-label={`تغییر تم (${APP_THEMES[themeKey].label})`}
              title={`تم فعلی: ${APP_THEMES[themeKey].label}`}
              className="w-7 h-7 sm:w-9 sm:h-9 rounded-lg text-[#52635E] hover:text-[#0F1B18] hover:bg-[#EFF3F1] flex items-center justify-center transition-colors cursor-pointer shrink-0 relative"
            >
              <Palette className="w-3.5 h-3.5 sm:w-4 sm:h-4" style={{ color: APP_THEMES[themeKey].primary }} />
            </button>
            <button
              type="button"
              onClick={toggleDarkMode}
              aria-label={darkMode ? 'حالت روشن' : 'حالت تاریک'}
              title={darkMode ? 'حالت روشن' : 'حالت تاریک'}
              className="w-7 h-7 sm:w-9 sm:h-9 rounded-lg text-[#52635E] hover:text-[#0F1B18] hover:bg-[#EFF3F1] flex items-center justify-center transition-colors cursor-pointer shrink-0"
            >
              {darkMode ? (
                <Sun className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#FBBF24]" />
              ) : (
                <Moon className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              )}
            </button>
            <button
              type="button"
              onClick={handleReset}
              aria-label="بازنشانی"
              title="بازنشانی مقادیر"
              className="w-7 h-7 sm:w-9 sm:h-9 rounded-lg text-[#52635E] hover:text-[#0F1B18] hover:bg-[#EFF3F1] flex items-center justify-center transition-colors cursor-pointer shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </button>
          </div>
        </div>
      </header>

      <OfflineIndicator />

      {incomingChallenge && (
        <div className="max-w-5xl mx-auto w-full px-3 sm:px-6 pt-1 shrink-0">
          <div className="px-3 py-1 rounded-xl bg-[#0F1B18] text-white text-[10.5px] flex items-center justify-between gap-2 animate-soft-scale-in">
            <span className="truncate">
              دعوت دوستتان: سن متابولیک{' '}
              <strong className="text-[#5EEAD4]">
                {toPersianDigits(incomingChallenge.friendMetabolicAge)} سال
              </strong>
              {' · '}نوبت تست شماست
            </span>
            <button
              type="button"
              onClick={() => setIncomingChallenge(null)}
              aria-label="بستن"
              className="p-0.5 text-white/60 hover:text-white cursor-pointer shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Non-shifting Floating Undo Toast */}
      {undoSnapshot && (
        <div className="fixed top-[48px] sm:top-[58px] left-1/2 -translate-x-1/2 z-40 w-[calc(100%-1.5rem)] max-w-md px-3.5 py-2 rounded-xl bg-[#0F1B18] text-white text-[11.5px] flex items-center justify-between gap-2 shadow-xl animate-soft-scale-in">
          <span>اطلاعات بازنشانی شد</span>
          <button
            type="button"
            onClick={handleUndoReset}
            className="text-[#5EEAD4] font-bold flex items-center gap-1 cursor-pointer"
          >
            <Undo2 className="w-3.5 h-3.5" />
            <span>بازگردانی</span>
          </button>
        </div>
      )}

      {/* Responsive Workspace Area (Non-scrolling on Mobile across all 3 pages) */}
      <main
        ref={scrollContainerRef}
        className={`flex-1 min-h-0 max-w-5xl w-full mx-auto px-2 py-1.5 sm:px-6 sm:py-5 flex flex-col ${
          isMobileNoScrollLock
            ? 'overflow-hidden sm:overflow-visible'
            : 'overflow-y-auto no-scrollbar'
        }`}
      >
        <div className="flex-1 min-h-0 flex flex-col">
          {showAdminSheets ? (
            <AdminSheetsPanel onBack={() => setShowAdminSheets(false)} />
          ) : activeTab === 'calculator' ? (
            <CalculatorView
              input={input}
              phone={phone}
              honeypot={honeypot}
              liveResult={analysisResult}
              submitting={showSubmittingLabel}
              submitError={leadSubmitError}
              onChange={setInput}
              onPhoneChange={setPhone}
              onHoneypotChange={setHoneypot}
              onClearError={() => setLeadSubmitError(null)}
              onSubmit={() => void handleCalculateSubmit()}
            />
          ) : activeTab === 'result' ? (
            <ResultView
              input={input}
              result={analysisResult}
              phone={normalizeIranPhone(phone) || phone}
              leadStatus={leadStatus}
              history={history}
              incomingChallenge={incomingChallenge}
              onSaveHistory={handleSaveHistory}
              onClearHistory={handleClearHistory}
              onOpenTools={(initialTab) => {
                if (initialTab) setToolsSubTab(initialTab);
                setShowAdminSheets(false);
                setActiveTab('tools');
              }}
            />
          ) : (
            <ToolsView
              input={input}
              result={analysisResult}
              history={history}
              initialTab={toolsSubTab}
              onChangeInput={setInput}
              onSaveHistory={handleSaveHistory}
              onClearHistory={handleClearHistory}
            />
          )}
        </div>
      </main>

      {/* Mobile-Only 3-Tab Bottom Navigation Bar */}
      <nav
        aria-label="منوی اصلی"
        className="app-shell-bar sm:hidden h-[44px] shrink-0 bg-white/95 backdrop-blur-md border-t border-[#0F1B18]/[0.06] grid grid-cols-3 items-center px-1.5 z-20 select-none"
      >
        {navItems.map(({ key, label, icon: Icon }) => {
          const isActive = !showAdminSheets && activeTab === key;
          return (
            <button
              key={key}
              type="button"
              onClick={() => {
                triggerHaptic(6);
                if (key === 'result') {
                  void handleCalculateSubmit();
                  return;
                }
                goToTab(key);
              }}
              className={`relative min-h-[38px] flex flex-col items-center justify-center gap-0.5 rounded-xl transition-colors duration-150 cursor-pointer touch-target ${
                isActive
                  ? 'text-[#0A6650]'
                  : 'text-[#647570] hover:text-[#0F1B18]'
              }`}
            >
              {isActive && (
                <span
                  aria-hidden="true"
                  className="absolute top-0 w-9 h-[2px] rounded-full bg-[#0A6650]"
                />
              )}
              <Icon className="w-[16px] h-[16px]" strokeWidth={isActive ? 2.2 : 1.7} />
              <span className="text-[10px] font-semibold whitespace-nowrap">{label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
