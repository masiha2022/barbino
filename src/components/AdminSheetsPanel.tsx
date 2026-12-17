import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  FileSpreadsheet,
  Link2,
  LogOut,
  MessageCircle,
  RefreshCw,
  Search,
  Trash2,
  Webhook,
} from 'lucide-react';
import { User } from 'firebase/auth';
import {
  getCachedAccessToken,
  initGoogleSheetsAuth,
  signInWithGoogleSheets,
  signOutGoogleSheets,
} from '../services/googleAuth';
import {
  ACTIVITY_LABELS,
  CustomerLead,
  FRAME_LABELS,
  FunnelAnalytics,
  GOAL_LABELS,
  LEAD_STATUS_LABELS,
  LeadStatus,
  SheetsConfigState,
} from '../shared/types';
import { formatPersianDecimal, toPersianDigits } from '../utils/bodyAnalysis';

interface AdminSheetsPanelProps {
  onBack: () => void;
}

const APPS_SCRIPT_SNIPPET = `function doPost(e) {
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheets()[0];
  var data = JSON.parse(e.postData.contents);
  if (data && data.row) sheet.appendRow(data.row);
  return ContentService.createTextOutput("OK");
}`;

const STATUS_ORDER: LeadStatus[] = ['pending', 'contacted', 'converted'];

export function AdminSheetsPanel({ onBack }: AdminSheetsPanelProps) {
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [needsAuth, setNeedsAuth] = useState(true);
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [tokenIssuedAt, setTokenIssuedAt] = useState<number | null>(null);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [leads, setLeads] = useState<CustomerLead[]>([]);
  const [analytics, setAnalytics] = useState<FunnelAnalytics>({
    calculations: 0,
    whatsappClicks: 0,
    telegramClicks: 0,
    leadSubmissions: 0,
    storyDownloads: 0,
  });
  const [config, setConfig] = useState<SheetsConfigState>({
    spreadsheetId: '',
    spreadsheetTitle: '',
    sheetTabName: '',
    hasWebhook: false,
  });
  const [loadingLeads, setLoadingLeads] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [busyAction, setBusyAction] = useState<'create' | 'connect' | 'sync' | 'webhook' | null>(null);

  // Filter, Search & Confirm States
  const [searchQuery, setSearchQuery] = useState('');
  const [filterMode, setFilterMode] = useState<'all' | 'unsynced' | 'pending'>('all');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [sheetInput, setSheetInput] = useState('');
  const [confirmAction, setConfirmAction] = useState<'create' | 'sync' | null>(null);
  const [showWebhookBox, setShowWebhookBox] = useState(false);
  const [webhookInput, setWebhookInput] = useState('');
  const [copiedScript, setCopiedScript] = useState(false);

  const fetchLeads = useCallback(async (accessToken: string) => {
    setLoadingLeads(true);
    setActionError(null);
    try {
      const res = await fetch('/api/leads', {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      if (res.status === 401 || res.status === 403) {
        const errData = (await res.json()) as { error?: string };
        setAuthError(errData.error || 'نیاز به ورود مجدد با حساب مدیر است.');
        setNeedsAuth(true);
        setToken(null);
        return;
      }
      const data = (await res.json()) as {
        leads: CustomerLead[];
        analytics?: FunnelAnalytics;
        config: SheetsConfigState;
      };
      setLeads(data.leads || []);
      if (data.analytics) setAnalytics(data.analytics);
      if (data.config) setConfig(data.config);
    } catch {
      setActionError('خطا در دریافت لیست مشتریان.');
    } finally {
      setLoadingLeads(false);
    }
  }, []);

  useEffect(() => {
    const existingToken = getCachedAccessToken();
    const unsub = initGoogleSheetsAuth(
      (signedUser, accessToken) => {
        setUser(signedUser);
        setToken(accessToken);
        setTokenIssuedAt(Date.now());
        setNeedsAuth(false);
        setIsCheckingAuth(false);
        fetchLeads(accessToken);
      },
      () => {
        setUser(null);
        setToken(null);
        setNeedsAuth(true);
        setIsCheckingAuth(false);
      }
    );

    if (existingToken) {
      setToken(existingToken);
      setTokenIssuedAt(Date.now());
      setNeedsAuth(false);
      setIsCheckingAuth(false);
      fetchLeads(existingToken);
    }
    return unsub;
  }, [fetchLeads]);

  const handleGoogleSignIn = async () => {
    setIsSigningIn(true);
    setAuthError(null);
    try {
      const { user: signedUser, accessToken } = await signInWithGoogleSheets();
      setUser(signedUser);
      setToken(accessToken);
      setTokenIssuedAt(Date.now());
      setNeedsAuth(false);
      await fetchLeads(accessToken);
    } catch {
      setAuthError('ورود با گوگل تکمیل نشد. لطفاً پنجره بازشو (Popup) را مجاز کنید.');
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleLogout = async () => {
    await signOutGoogleSheets();
    setUser(null);
    setToken(null);
    setTokenIssuedAt(null);
    setNeedsAuth(true);
    setLeads([]);
  };

  const isSessionNearExpiry =
    tokenIssuedAt !== null && Date.now() - tokenIssuedAt > 48 * 60 * 1000;

  const handleCycleStatus = async (lead: CustomerLead) => {
    if (!token) return;
    const currentIdx = STATUS_ORDER.indexOf(lead.followUpStatus || 'pending');
    const nextStatus = STATUS_ORDER[(currentIdx + 1) % STATUS_ORDER.length];

    try {
      const res = await fetch(`/api/leads/${lead.id}`, {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ followUpStatus: nextStatus }),
      });
      if (res.ok) {
        setLeads((prev) =>
          prev.map((l) => (l.id === lead.id ? { ...l, followUpStatus: nextStatus } : l))
        );
      }
    } catch {
      setActionError('تغییر وضعیت انجام نشد.');
    }
  };

  const handleDeleteLead = async (id: string) => {
    if (!token) return;
    try {
      const res = await fetch(`/api/leads/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        setLeads((prev) => prev.filter((l) => l.id !== id));
        setConfirmDeleteId(null);
      }
    } catch {
      setActionError('حذف رکورد انجام نشد.');
    }
  };

  const executeCreateSheet = async () => {
    if (!token) return;
    setConfirmAction(null);
    setBusyAction('create');
    setActionError(null);
    setStatusMessage(null);

    try {
      const res = await fetch('/api/sheets/create', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ title: 'بانک مشتریان همیشه باربی‌باش' }),
      });
      const data = (await res.json()) as {
        spreadsheetId?: string;
        spreadsheetTitle?: string;
        sheetTabName?: string;
        error?: string;
      };
      if (!res.ok) {
        setActionError(data.error || 'خطا در ساخت گوگل‌شیت.');
        return;
      }
      setConfig((prev) => ({
        ...prev,
        spreadsheetId: data.spreadsheetId || '',
        spreadsheetTitle: data.spreadsheetTitle || '',
        sheetTabName: data.sheetTabName || '',
      }));
      setStatusMessage('گوگل‌شیت «بانک مشتریان همیشه باربی‌باش» با ۱۸ ستون فارسی ساخته شد.');
    } catch {
      setActionError('ارتباط با Google Sheets برقرار نشد.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleConnectExisting = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !sheetInput.trim()) return;
    setBusyAction('connect');
    setActionError(null);
    setStatusMessage(null);

    try {
      const res = await fetch('/api/sheets/connect', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ spreadsheetInput: sheetInput.trim() }),
      });
      const data = (await res.json()) as {
        spreadsheetId?: string;
        spreadsheetTitle?: string;
        sheetTabName?: string;
        error?: string;
      };
      if (!res.ok) {
        setActionError(data.error || 'اتصال به فایل گوگل‌شیت انجام نشد.');
        return;
      }
      setConfig((prev) => ({
        ...prev,
        spreadsheetId: data.spreadsheetId || '',
        spreadsheetTitle: data.spreadsheetTitle || '',
        sheetTabName: data.sheetTabName || '',
      }));
      setSheetInput('');
      setStatusMessage(`به فایل «${data.spreadsheetTitle}» (برگه ${data.sheetTabName}) متصل شد.`);
    } catch {
      setActionError('خطا در اتصال به گوگل‌شیت.');
    } finally {
      setBusyAction(null);
    }
  };

  const executeSyncToSheet = async () => {
    if (!token) return;
    setConfirmAction(null);
    setBusyAction('sync');
    setActionError(null);
    setStatusMessage(null);

    try {
      const res = await fetch('/api/sheets/sync', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = (await res.json()) as {
        syncedCount?: number;
        leads?: CustomerLead[];
        message?: string;
        error?: string;
      };
      if (!res.ok) {
        setActionError(data.error || 'همگام‌سازی انجام نشد.');
        return;
      }
      if (data.leads) setLeads(data.leads);
      setStatusMessage(
        data.syncedCount
          ? `${toPersianDigits(data.syncedCount)} مشتری جدید با موفقیت به گوگل‌شیت اضافه شد.`
          : data.message || 'همه اطلاعات به‌روز است.'
      );
    } catch {
      setActionError('خطا در ارسال ردیف‌ها به گوگل‌شیت.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleSaveWebhook = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setBusyAction('webhook');
    setActionError(null);
    try {
      const res = await fetch('/api/sheets/webhook', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ webhookUrl: webhookInput.trim() }),
      });
      const data = (await res.json()) as { hasWebhook?: boolean; error?: string };
      if (!res.ok) {
        setActionError(data.error || 'ذخیره وب‌هوک ناموفق بود.');
        return;
      }
      setConfig((prev) => ({ ...prev, hasWebhook: Boolean(data.hasWebhook) }));
      setStatusMessage(
        data.hasWebhook
          ? 'همگام‌سازی خودکار لحظه‌ای فعال شد.'
          : 'وب‌هوک خودکار غیرفعال شد.'
      );
    } catch {
      setActionError('خطا در ذخیره تنظیمات.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleDownloadCsv = () => {
    const header = [
      'تاریخ',
      'نام',
      'شهر',
      'شماره تماس',
      'جنسیت',
      'سن',
      'قد',
      'وزن',
      'اضافه وزن',
      'BMI',
      'وزن طلایی',
      'دور کمر',
      'تحرک',
      'استخوان‌بندی',
      'هدف اصلی',
      'کالری هدف',
      'کد پرونده',
      'وضعیت پیگیری',
    ];
    const rows = leads.map((l) => [
      l.jalaliDate,
      l.name || '-',
      l.city || '-',
      l.phone,
      l.gender === 'female' ? 'خانم' : 'آقا',
      l.age,
      l.heightCm,
      l.weightKg,
      l.excessKg,
      l.bmi,
      l.optimalWeightKg,
      l.waistCm ?? '-',
      l.activityLevel ? ACTIVITY_LABELS[l.activityLevel]?.label : '-',
      l.bodyFrame ? FRAME_LABELS[l.bodyFrame] : '-',
      l.goal ? GOAL_LABELS[l.goal] : '-',
      l.recommendedDailyCalories || '-',
      l.fileCode,
      LEAD_STATUS_LABELS[l.followUpStatus || 'pending'],
    ]);
    const csvContent =
      '\uFEFF' +
      [header, ...rows]
        .map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(','))
        .join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `barbibash-leads-${Date.now()}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const filteredLeads = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return leads.filter((l) => {
      if (filterMode === 'unsynced' && l.syncedToSheet) return false;
      if (filterMode === 'pending' && (l.followUpStatus || 'pending') !== 'pending') return false;
      if (!q) return true;
      return (
        l.phone.includes(q) ||
        (l.city || '').toLowerCase().includes(q) ||
        (l.name || '').toLowerCase().includes(q)
      );
    });
  }, [leads, filterMode, searchQuery]);

  const unsyncedCount = leads.filter((l) => !l.syncedToSheet).length;

  return (
    <div className="flex flex-col gap-3 pb-2 animate-fade-slide-up">
      {/* Header Row */}
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={onBack}
          className="min-h-[38px] px-3 rounded-xl bg-white border border-[#141917]/8 text-[12px] font-semibold text-[#141917] flex items-center gap-1.5 hover:bg-[#F4F2ED] transition-colors cursor-pointer"
        >
          <ArrowRight className="w-4 h-4" />
          <span>بازگشت</span>
        </button>

        <span className="text-[12px] font-bold text-[#141917]">
          بانک مشتریان و گوگل‌شیت
        </span>
      </div>

      {isCheckingAuth ? (
        <div className="bg-white rounded-2xl border border-[#141917]/8 p-8 text-center text-[13px] text-[#5F6662]">
          در حال بررسی وضعیت اتصال...
        </div>
      ) : needsAuth ? (
        <div className="bg-white rounded-2xl border border-[#141917]/8 shadow-[0_4px_18px_rgba(20,25,23,0.04)] p-5 text-center">
          <div className="w-12 h-12 rounded-2xl bg-[#E9F3EF] text-[#0E6B52] mx-auto flex items-center justify-center">
            <FileSpreadsheet className="w-6 h-6" />
          </div>
          <h2 className="mt-3 text-[16px] font-bold text-[#141917]">
            اتصال به Google Sheets
          </h2>
          <p className="mt-1.5 text-[12.5px] leading-relaxed text-[#5F6662]">
            با ورود حساب گوگل مدیریت، به بانک شماره‌ها، آمار تبدیل و همگام‌سازی خودکار با Google Sheets دسترسی دارید.
          </p>

          {authError && (
            <div className="mt-3 p-2.5 rounded-xl bg-[#F9EAEA] text-[#8C2F2F] text-[12px]">
              {authError}
            </div>
          )}

          <div className="mt-4">
            <button
              type="button"
              onClick={handleGoogleSignIn}
              disabled={isSigningIn}
              className="gsi-material-button"
            >
              <div className="gsi-material-button-content-wrapper">
                <div className="gsi-material-button-icon">
                  <svg
                    version="1.1"
                    xmlns="http://www.w3.org/2000/svg"
                    viewBox="0 0 48 48"
                    style={{ display: 'block' }}
                  >
                    <path
                      fill="#EA4335"
                      d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                    />
                    <path
                      fill="#4285F4"
                      d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                    />
                    <path
                      fill="#34A853"
                      d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                    />
                  </svg>
                </div>
                <span>{isSigningIn ? 'در حال اتصال...' : 'Sign in with Google'}</span>
              </div>
            </button>
          </div>
        </div>
      ) : (
        <>
          {/* Funnel KPI Strip */}
          <div className="bg-white rounded-2xl border border-[#141917]/8 grid grid-cols-4 divide-x divide-[#141917]/6 text-center py-2.5">
            <div>
              <span className="block text-[10px] text-[#5F6662]">محاسبه</span>
              <span className="text-[15px] font-extrabold text-[#141917] tabular-nums">
                {toPersianDigits(analytics.calculations)}
              </span>
            </div>
            <div>
              <span className="block text-[10px] text-[#5F6662]">واتساپ</span>
              <span className="text-[15px] font-extrabold text-[#0E6B52] tabular-nums">
                {toPersianDigits(analytics.whatsappClicks)}
              </span>
            </div>
            <div>
              <span className="block text-[10px] text-[#5F6662]">تلگرام</span>
              <span className="text-[15px] font-extrabold text-[#35638A] tabular-nums">
                {toPersianDigits(analytics.telegramClicks)}
              </span>
            </div>
            <div>
              <span className="block text-[10px] text-[#5F6662]">ثبت شماره</span>
              <span className="text-[15px] font-extrabold text-[#9A6334] tabular-nums">
                {toPersianDigits(analytics.leadSubmissions)}
              </span>
            </div>
          </div>

          {isSessionNearExpiry && (
            <div className="px-3.5 py-2 rounded-xl bg-[#F8F1E9] border border-[#9A6334]/25 flex items-center justify-between gap-2 text-[11px] text-[#9A6334]">
              <span>نشست گوگل نزدیک انقضاست</span>
              <button
                type="button"
                onClick={handleGoogleSignIn}
                className="font-bold underline cursor-pointer"
              >
                تمدید سریع
              </button>
            </div>
          )}

          {/* Account & Sheet Status Card */}
          <div className="bg-white rounded-2xl border border-[#141917]/8 p-3.5 divide-y divide-[#141917]/6">
            <div className="pb-2.5 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-[11.5px] font-bold text-[#0E6B52]">حساب متصل</div>
                <div className="text-[11px] text-[#5F6662] truncate" dir="ltr">
                  {user?.email}
                </div>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                className="min-h-[36px] px-2.5 rounded-xl bg-[#F4F2ED] hover:bg-[#EAE7DF] text-[11px] font-semibold text-[#141917] flex items-center gap-1 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>خروج</span>
              </button>
            </div>

            <div className="py-2.5">
              {config.spreadsheetId ? (
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-[12px] font-bold text-[#141917] truncate">
                      {config.spreadsheetTitle || 'گوگل‌شیت متصل'}
                    </div>
                    <div className="text-[10.5px] text-[#5F6662]">
                      برگه: {config.sheetTabName}
                    </div>
                  </div>
                  <a
                    href={`https://docs.google.com/spreadsheets/d/${config.spreadsheetId}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[36px] px-2.5 rounded-xl bg-[#E9F3EF] text-[#0E6B52] text-[11px] font-semibold flex items-center gap-1 shrink-0"
                  >
                    <span>باز کردن شیت</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
              ) : (
                <p className="text-[11.5px] text-[#5F6662]">
                  هنوز فایل گوگل‌شیتی متصل نشده است.
                </p>
              )}

              <div className="mt-2.5 flex flex-col gap-1.5">
                {config.spreadsheetId && (
                  <button
                    type="button"
                    disabled={busyAction !== null || unsyncedCount === 0}
                    onClick={() => setConfirmAction('sync')}
                    className="min-h-[42px] w-full px-3.5 rounded-xl bg-[#0E6B52] hover:bg-[#09523E] disabled:opacity-55 text-white text-[12.5px] font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer"
                  >
                    <RefreshCw className={`w-4 h-4 ${busyAction === 'sync' ? 'animate-spin' : ''}`} />
                    <span>
                      {unsyncedCount > 0
                        ? `ارسال ${toPersianDigits(unsyncedCount)} مشتری جدید به گوگل‌شیت`
                        : 'همه مشتریان در گوگل‌شیت ثبت شده‌اند'}
                    </span>
                  </button>
                )}

                <button
                  type="button"
                  disabled={busyAction !== null}
                  onClick={() => setConfirmAction('create')}
                  className="min-h-[40px] w-full px-3.5 rounded-xl bg-[#141917] hover:bg-[#262E2A] text-white text-[12px] font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <FileSpreadsheet className="w-4 h-4" />
                  <span>ساخت گوگل‌شیت جدید «بانک مشتریان»</span>
                </button>
              </div>

              {confirmAction && (
                <div className="mt-2.5 p-3 rounded-xl bg-[#FAF9F6] border border-[#141917]/12 animate-soft-scale-in">
                  <p className="text-[11.5px] font-semibold text-[#141917] leading-relaxed">
                    {confirmAction === 'create'
                      ? 'یک فایل گوگل‌شیت جدید با نام «بانک مشتریان همیشه باربی‌باش» در حساب گوگل شما ساخته شود؟'
                      : `${toPersianDigits(unsyncedCount)} ردیف جدید به فایل «${config.spreadsheetTitle}» اضافه شود؟`}
                  </p>
                  <div className="mt-2 grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={confirmAction === 'create' ? executeCreateSheet : executeSyncToSheet}
                      className="min-h-[36px] rounded-lg bg-[#0E6B52] text-white text-[11.5px] font-semibold cursor-pointer"
                    >
                      تأیید و انجام
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmAction(null)}
                      className="min-h-[36px] rounded-lg bg-[#EFECE6] text-[#141917] text-[11.5px] font-medium cursor-pointer"
                    >
                      انصراف
                    </button>
                  </div>
                </div>
              )}

              <form onSubmit={handleConnectExisting} className="mt-2.5 flex gap-1.5">
                <input
                  type="text"
                  value={sheetInput}
                  onChange={(e) => setSheetInput(e.target.value)}
                  placeholder="لینک یا ID گوگل‌شیت قبلی..."
                  dir="ltr"
                  className="min-h-[38px] flex-1 px-3 rounded-xl bg-[#FAF9F6] border border-[#141917]/10 text-[11.5px] text-[#141917] focus:outline-none focus:border-[#0E6B52]"
                />
                <button
                  type="submit"
                  disabled={busyAction !== null || !sheetInput.trim()}
                  className="min-h-[38px] px-3 rounded-xl bg-[#F4F2ED] hover:bg-[#EAE7DF] disabled:opacity-50 text-[11.5px] font-semibold text-[#141917] flex items-center gap-1 cursor-pointer"
                >
                  <Link2 className="w-3.5 h-3.5" />
                  <span>اتصال</span>
                </button>
              </form>
            </div>

            <div className="pt-2.5">
              <button
                type="button"
                onClick={() => setShowWebhookBox((p) => !p)}
                className="w-full flex items-center justify-between text-[11.5px] font-semibold text-[#5F6662] hover:text-[#141917] cursor-pointer"
              >
                <span className="flex items-center gap-1.5">
                  <Webhook className="w-3.5 h-3.5 text-[#0E6B52]" />
                  <span>ثبت آنی خودکار در پس‌زمینه (Apps Script)</span>
                </span>
                <span className="text-[11px] text-[#0E6B52]">
                  {config.hasWebhook ? 'فعال' : 'تنظیم'}
                </span>
              </button>

              {showWebhookBox && (
                <div className="mt-2 flex flex-col gap-1.5 animate-soft-scale-in">
                  <p className="text-[10.5px] text-[#5F6662] leading-relaxed">
                    کد زیر را در Extensions → Apps Script شیت قرار داده و لینک Web App را وارد کنید:
                  </p>
                  <button
                    type="button"
                    onClick={async () => {
                      await navigator.clipboard.writeText(APPS_SCRIPT_SNIPPET);
                      setCopiedScript(true);
                      setTimeout(() => setCopiedScript(false), 1800);
                    }}
                    className="min-h-[34px] px-3 rounded-lg bg-[#F4F2ED] text-[11px] font-semibold text-[#141917] flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    {copiedScript ? <Check className="w-3.5 h-3.5 text-[#0E6B52]" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedScript ? 'کپی شد' : 'کپی کد Apps Script'}</span>
                  </button>
                  <form onSubmit={handleSaveWebhook} className="flex gap-1.5">
                    <input
                      type="url"
                      dir="ltr"
                      value={webhookInput}
                      onChange={(e) => setWebhookInput(e.target.value)}
                      placeholder="https://script.google.com/macros/s/.../exec"
                      className="min-h-[38px] flex-1 px-2.5 rounded-lg bg-[#FAF9F6] border border-[#141917]/10 text-[11px]"
                    />
                    <button
                      type="submit"
                      disabled={busyAction === 'webhook'}
                      className="min-h-[38px] px-3 rounded-lg bg-[#141917] text-white text-[11px] font-semibold cursor-pointer"
                    >
                      ذخیره
                    </button>
                  </form>
                </div>
              )}
            </div>

            {statusMessage && (
              <div className="pt-2 text-[11.5px] text-[#0E6B52] font-medium flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{statusMessage}</span>
              </div>
            )}

            {actionError && (
              <div className="pt-2 text-[11.5px] text-[#A33E3E] font-medium">
                {actionError}
              </div>
            )}
          </div>

          {/* Leads Search, Filter & List Card */}
          <div className="bg-white rounded-2xl border border-[#141917]/8 overflow-hidden">
            <div className="px-3.5 py-2.5 border-b border-[#141917]/6 flex items-center justify-between gap-2">
              <h3 className="text-[13px] font-bold text-[#141917]">
                مشتریان ({toPersianDigits(filteredLeads.length)})
              </h3>
              {leads.length > 0 && (
                <button
                  type="button"
                  onClick={handleDownloadCsv}
                  className="min-h-[34px] px-2.5 rounded-lg bg-[#F4F2ED] hover:bg-[#EAE7DF] text-[11px] font-semibold text-[#141917] flex items-center gap-1 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>خروجی CSV</span>
                </button>
              )}
            </div>

            {leads.length > 0 && (
              <div className="px-3.5 py-2 border-b border-[#141917]/6 flex flex-col gap-1.5 bg-[#FAF9F6]/60">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-[#7A827E] absolute right-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="جستجو بر اساس شهر، نام یا شماره..."
                    className="min-h-[34px] w-full pr-8 pl-3 rounded-lg bg-white border border-[#141917]/10 text-[11.5px] focus:outline-none focus:border-[#0E6B52]"
                  />
                </div>
                <div className="grid grid-cols-3 gap-1">
                  {([
                    { key: 'all', label: 'همه' },
                    { key: 'unsynced', label: 'در انتظار شیت' },
                    { key: 'pending', label: 'تماس نگرفته' },
                  ] as const).map((tab) => (
                    <button
                      key={tab.key}
                      type="button"
                      onClick={() => setFilterMode(tab.key)}
                      className={`min-h-[30px] rounded-lg text-[10.5px] font-semibold cursor-pointer ${
                        filterMode === tab.key
                          ? 'bg-[#0E6B52] text-white'
                          : 'bg-white text-[#5F6662] border border-[#141917]/8'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {loadingLeads ? (
              <div className="p-6 text-center text-[12px] text-[#5F6662]">
                در حال بارگذاری...
              </div>
            ) : filteredLeads.length === 0 ? (
              <div className="p-6 text-center text-[12px] text-[#5F6662]">
                موردی مطابق فیلتر یافت نشد.
              </div>
            ) : (
              <div className="divide-y divide-[#141917]/6 max-h-[320px] overflow-y-auto no-scrollbar">
                {filteredLeads.map((lead) => {
                  const status = lead.followUpStatus || 'pending';
                  return (
                    <div key={lead.id} className="px-3.5 py-2.5 flex items-center justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-[13px] font-bold text-[#141917] tabular-nums" dir="ltr">
                            {toPersianDigits(lead.phone)}
                          </span>
                          <span className="text-[11px] text-[#5F6662] truncate">
                            {lead.name || 'بدون نام'} · {lead.city || '-'}
                          </span>
                          {lead.repeatCount > 1 && (
                            <span className="text-[10px] font-bold text-[#9A6334]">
                              (×{toPersianDigits(lead.repeatCount)})
                            </span>
                          )}
                        </div>
                        <div className="mt-0.5 text-[10.5px] text-[#5F6662] tabular-nums">
                          {lead.gender === 'female' ? 'خانم' : 'آقا'} · {toPersianDigits(lead.heightCm)} سم ·{' '}
                          {formatPersianDecimal(lead.weightKg)} ک‌گ ·{' '}
                          {lead.excessKg > 0 ? `+${formatPersianDecimal(lead.excessKg)} ک‌گ` : 'سالم'}
                        </div>
                        <div className="mt-1 flex items-center gap-2 text-[10px]">
                          <button
                            type="button"
                            onClick={() => handleCycleStatus(lead)}
                            className={`px-2 py-0.5 rounded-md font-semibold cursor-pointer ${
                              status === 'converted'
                                ? 'bg-[#E9F3EF] text-[#0E6B52]'
                                : status === 'contacted'
                                  ? 'bg-[#EEF3F7] text-[#35638A]'
                                  : 'bg-[#F8F1E9] text-[#9A6334]'
                            }`}
                          >
                            {LEAD_STATUS_LABELS[status]}
                          </button>
                          <span className={lead.syncedToSheet ? 'text-[#0E6B52]' : 'text-[#7A827E]'}>
                            {lead.syncedToSheet ? 'در شیت ثبت شد' : 'در صف شیت'}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <a
                          href={`https://wa.me/98${lead.phone.slice(1)}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={`ارسال پیام واتساپ به ${lead.phone}`}
                          className="min-h-[36px] min-w-[36px] rounded-xl bg-[#E9F3EF] text-[#0E6B52] flex items-center justify-center hover:bg-[#D8EBE3] transition-colors"
                        >
                          <MessageCircle className="w-4 h-4" />
                        </a>

                        {confirmDeleteId === lead.id ? (
                          <button
                            type="button"
                            onClick={() => handleDeleteLead(lead.id)}
                            className="min-h-[36px] px-2 rounded-xl bg-[#A33E3E] text-white text-[10.5px] font-bold cursor-pointer"
                          >
                            حذف؟
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(lead.id)}
                            aria-label="حذف رکورد"
                            className="min-h-[36px] min-w-[36px] rounded-xl bg-[#F4F2ED] text-[#7A827E] hover:text-[#A33E3E] flex items-center justify-center cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
