import express, { NextFunction, Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';
import { createServer as createViteServer } from 'vite';
import {
  ACTIVITY_LABELS,
  clampBodyInput,
  CustomerLead,
  FRAME_LABELS,
  FunnelAnalytics,
  GOAL_LABELS,
  LeadStatus,
  normalizeIranPhone,
} from './src/shared/types.ts';
import { analyzeBody } from './src/utils/bodyAnalysis.ts';

dotenv.config();

const PORT = 3000;
const DATA_DIR = path.resolve(process.cwd(), 'data');
const LEADS_FILE = path.resolve(DATA_DIR, 'leads.json');
const LEADS_BACKUP_FILE = path.resolve(DATA_DIR, 'leads.backup.json');
const CONFIG_FILE = path.resolve(DATA_DIR, 'sheets-config.json');
const ANALYTICS_FILE = path.resolve(DATA_DIR, 'analytics.json');

const ADMIN_EMAIL = (process.env.ADMIN_EMAIL || 'ekarimiaflak@gmail.com').trim().toLowerCase();

const SHEET_HEADERS = [
  'تاریخ ثبت',
  'نام',
  'شماره تماس',
  'شهر',
  'جنسیت',
  'سن',
  'قد (سم)',
  'وزن فعلی (ک‌گ)',
  'اضافه وزن (ک‌گ)',
  'شاخص BMI',
  'وزن طلایی (ک‌گ)',
  'دور کمر (سم)',
  'تحرک روزانه',
  'استخوان‌بندی',
  'هدف اصلی',
  'کالری هدف',
  'کد پرونده',
  'منبع',
];

interface SheetsConfig {
  spreadsheetId: string;
  spreadsheetTitle: string;
  sheetTabName: string;
  webhookUrl: string;
}

// Sequential async lock to prevent concurrent file write race conditions
let writeQueue: Promise<unknown> = Promise.resolve();
function withWriteLock<T>(fn: () => Promise<T> | T): Promise<T> {
  const run = writeQueue.then(fn, fn);
  writeQueue = run.catch(() => {});
  return run;
}

function ensureDataDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function atomicWriteJson(targetFile: string, data: unknown, backupFile?: string) {
  ensureDataDir();
  if (backupFile && fs.existsSync(targetFile)) {
    try {
      fs.copyFileSync(targetFile, backupFile);
    } catch {
      // Non-fatal backup warning
    }
  }
  const tmpFile = `${targetFile}.${Date.now()}.${Math.random().toString(36).slice(2, 6)}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(data, null, 2), 'utf-8');
  fs.renameSync(tmpFile, targetFile);
}

function readLeads(): CustomerLead[] {
  ensureDataDir();
  const tryParse = (filePath: string): CustomerLead[] | null => {
    if (!fs.existsSync(filePath)) return null;
    try {
      const raw = fs.readFileSync(filePath, 'utf-8');
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as CustomerLead[]) : null;
    } catch {
      return null;
    }
  };
  return tryParse(LEADS_FILE) ?? tryParse(LEADS_BACKUP_FILE) ?? [];
}

function writeLeads(leads: CustomerLead[]) {
  atomicWriteJson(LEADS_FILE, leads, LEADS_BACKUP_FILE);
}

function readConfig(): SheetsConfig {
  ensureDataDir();
  const defaults: SheetsConfig = {
    spreadsheetId: '',
    spreadsheetTitle: '',
    sheetTabName: '',
    webhookUrl: (process.env.GOOGLE_SHEETS_WEBHOOK_URL || '').trim(),
  };
  if (!fs.existsSync(CONFIG_FILE)) return defaults;
  try {
    const raw = fs.readFileSync(CONFIG_FILE, 'utf-8');
    const parsed = JSON.parse(raw) as Partial<SheetsConfig>;
    return {
      spreadsheetId: typeof parsed.spreadsheetId === 'string' ? parsed.spreadsheetId : '',
      spreadsheetTitle: typeof parsed.spreadsheetTitle === 'string' ? parsed.spreadsheetTitle : '',
      sheetTabName: typeof parsed.sheetTabName === 'string' ? parsed.sheetTabName : '',
      webhookUrl:
        typeof parsed.webhookUrl === 'string' && parsed.webhookUrl
          ? parsed.webhookUrl
          : defaults.webhookUrl,
    };
  } catch {
    return defaults;
  }
}

function writeConfig(config: SheetsConfig) {
  atomicWriteJson(CONFIG_FILE, config);
}

function readAnalytics(): FunnelAnalytics {
  ensureDataDir();
  const defaults: FunnelAnalytics = {
    calculations: 0,
    whatsappClicks: 0,
    telegramClicks: 0,
    leadSubmissions: 0,
    storyDownloads: 0,
  };
  if (!fs.existsSync(ANALYTICS_FILE)) return defaults;
  try {
    const raw = fs.readFileSync(ANALYTICS_FILE, 'utf-8');
    const parsed = JSON.parse(raw) as Partial<FunnelAnalytics>;
    return {
      calculations: Number(parsed.calculations) || 0,
      whatsappClicks: Number(parsed.whatsappClicks) || 0,
      telegramClicks: Number(parsed.telegramClicks) || 0,
      leadSubmissions: Number(parsed.leadSubmissions) || 0,
      storyDownloads: Number(parsed.storyDownloads) || 0,
    };
  } catch {
    return defaults;
  }
}

function writeAnalytics(data: FunnelAnalytics) {
  atomicWriteJson(ANALYTICS_FILE, data);
}

// Simple in-memory IP sliding-window rate limiter
const rateBuckets = new Map<string, number[]>();
function isRateLimited(key: string, maxRequests: number, windowMs: number): boolean {
  const now = Date.now();
  const timestamps = (rateBuckets.get(key) || []).filter((t) => now - t < windowMs);
  if (timestamps.length >= maxRequests) {
    rateBuckets.set(key, timestamps);
    return true;
  }
  timestamps.push(now);
  rateBuckets.set(key, timestamps);
  if (rateBuckets.size > 5000) {
    rateBuckets.clear();
  }
  return false;
}

function sanitizeCellText(value: string, maxLen = 80): string {
  const clean = value.replace(/[\r\n\t]+/g, ' ').trim().slice(0, maxLen);
  if (/^[=+\-@]/.test(clean)) {
    return `'${clean}`;
  }
  return clean;
}

function isValidAppsScriptWebhook(urlStr: string): boolean {
  if (!urlStr) return true;
  try {
    const parsed = new URL(urlStr);
    return (
      parsed.protocol === 'https:' &&
      parsed.hostname === 'script.google.com' &&
      parsed.pathname.startsWith('/macros/')
    );
  } catch {
    return false;
  }
}

function isValidSpreadsheetId(id: string): boolean {
  return /^[a-zA-Z0-9-_]{15,80}$/.test(id);
}

interface AuthenticatedRequest extends Request {
  googleToken?: string;
  adminEmail?: string;
}

async function requireOwnerAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'احراز هویت گوگل الزامی است.' });
    return;
  }
  const token = authHeader.slice(7).trim();
  if (!token) {
    res.status(401).json({ error: 'توکن دسترسی معتبر نیست.' });
    return;
  }

  try {
    const userInfoRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
      headers: { Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(5000),
    });
    if (!userInfoRes.ok) {
      res.status(401).json({ error: 'نشست گوگل منقضی شده است. لطفاً دوباره وارد شوید.' });
      return;
    }
    const info = (await userInfoRes.json()) as { email?: string; email_verified?: boolean };
    if (!info.email || !info.email_verified) {
      res.status(403).json({ error: 'حساب گوگل تأییدشده یافت نشد.' });
      return;
    }
    if (info.email.toLowerCase() !== ADMIN_EMAIL) {
      res.status(403).json({ error: 'این حساب مجوز دسترسی به بانک مشتریان را ندارد.' });
      return;
    }
    req.googleToken = token;
    req.adminEmail = info.email;
    next();
  } catch {
    res.status(502).json({ error: 'خطا در بررسی اعتبار حساب گوگل.' });
  }
}

function formatJalaliNow(): string {
  try {
    return new Intl.DateTimeFormat('fa-IR-u-ca-persian', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date());
  } catch {
    return new Date().toISOString();
  }
}

function leadToSheetRow(lead: CustomerLead): (string | number)[] {
  const activityLabel =
    lead.activityLevel && ACTIVITY_LABELS[lead.activityLevel]
      ? ACTIVITY_LABELS[lead.activityLevel].label
      : 'سبک';
  const frameLabel =
    lead.bodyFrame && FRAME_LABELS[lead.bodyFrame]
      ? FRAME_LABELS[lead.bodyFrame]
      : 'متوسط';
  const goalLabel =
    lead.goal && GOAL_LABELS[lead.goal]
      ? GOAL_LABELS[lead.goal]
      : GOAL_LABELS.belly_waist;

  return [
    lead.jalaliDate,
    sanitizeCellText(lead.name || 'ثبت بدون نام'),
    `'${lead.phone}`,
    sanitizeCellText(lead.city || '-'),
    lead.gender === 'female' ? 'خانم' : 'آقا',
    lead.age,
    lead.heightCm,
    lead.weightKg,
    lead.excessKg,
    lead.bmi,
    lead.optimalWeightKg,
    lead.waistCm ?? '-',
    activityLabel,
    frameLabel,
    goalLabel,
    lead.recommendedDailyCalories || '-',
    sanitizeCellText(lead.fileCode, 30),
    sanitizeCellText(
      lead.repeatCount > 1 ? `${lead.source} (مراجع ${lead.repeatCount})` : lead.source,
      60
    ),
  ];
}

async function pushLeadToWebhook(lead: CustomerLead, webhookUrl: string): Promise<boolean> {
  if (!webhookUrl || !isValidAppsScriptWebhook(webhookUrl)) return false;
  try {
    const hookRes = await fetch(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        row: leadToSheetRow(lead),
        lead,
      }),
      signal: AbortSignal.timeout(5000),
    });
    if (!hookRes.ok) return false;
    const reply = await hookRes.text();
    return reply.trim().toUpperCase().includes('OK');
  } catch {
    return false;
  }
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '64kb' }));

  // Public lightweight funnel analytics endpoint (no PII)
  app.post('/api/analytics', async (req: Request, res: Response) => {
    const ip = req.ip || 'unknown';
    if (isRateLimited(`analytics:${ip}`, 60, 60_000)) {
      res.status(429).json({ ok: false });
      return;
    }
    const ev = typeof req.body?.event === 'string' ? req.body.event : '';
    await withWriteLock(() => {
      const stats = readAnalytics();
      if (ev === 'calculation') stats.calculations += 1;
      else if (ev === 'whatsapp_click') stats.whatsappClicks += 1;
      else if (ev === 'telegram_click') stats.telegramClicks += 1;
      else if (ev === 'story_download') stats.storyDownloads += 1;
      writeAnalytics(stats);
    });
    res.json({ ok: true });
  });

  // Public endpoint: submit a customer phone lead for consultation follow-up
  app.post('/api/leads', async (req: Request, res: Response) => {
    const ip = req.ip || 'unknown';
    if (isRateLimited(`lead:${ip}`, 10, 10 * 60_000)) {
      res.status(429).json({
        error: 'تعداد درخواست‌های شما زیاد بوده است. لطفاً چند دقیقه دیگر تلاش کنید.',
      });
      return;
    }

    const body = req.body as Record<string, unknown>;

    // Hidden honeypot trap to reject automated bots silently
    if (typeof body.website === 'string' && body.website.trim().length > 0) {
      res.status(201).json({ ok: true, id: 'accepted', syncedToSheet: false });
      return;
    }

    const rawPhone = typeof body.phone === 'string' ? body.phone : '';
    const phone = normalizeIranPhone(rawPhone);

    if (!phone) {
      res.status(400).json({
        error: 'لطفاً شماره موبایل معتبر ۱۱ رقمی (مانند ۰۹۱۲۳۴۵۶۷۸۹) وارد کنید.',
      });
      return;
    }

    const rawCity = typeof body.city === 'string' ? sanitizeCellText(body.city, 40) : '';
    if (rawCity.length < 2) {
      res.status(400).json({
        error: 'لطفاً نام شهر خود را وارد کنید (مثلاً تهران).',
      });
      return;
    }

    // Server-side biometric clamping & recalculation (zero trust in client calculated fields)
    const clampedInput = clampBodyInput({
      gender: body.gender === 'male' ? 'male' : 'female',
      age: Number(body.age),
      heightCm: Number(body.heightCm),
      weightKg: Number(body.weightKg),
      city: rawCity,
      waistCm: body.waistCm !== null && body.waistCm !== undefined ? Number(body.waistCm) : null,
      activityLevel:
        typeof body.activityLevel === 'string'
          ? (body.activityLevel as CustomerLead['activityLevel'])
          : 'light',
      bodyFrame:
        typeof body.bodyFrame === 'string'
          ? (body.bodyFrame as CustomerLead['bodyFrame'])
          : 'medium',
      goal:
        typeof body.goal === 'string'
          ? (body.goal as CustomerLead['goal'])
          : 'belly_waist',
    });

    const computed = analyzeBody(clampedInput);
    const name = typeof body.name === 'string' ? sanitizeCellText(body.name, 60) : '';
    const source =
      typeof body.source === 'string'
        ? sanitizeCellText(body.source, 40)
        : 'محاسبه‌گر هوشمند';

    const config = readConfig();
    let savedLead!: CustomerLead;
    let isDuplicate = false;

    await withWriteLock(() => {
      const leads = readLeads();
      const existingIndex = leads.findIndex((l) => l.phone === phone);

      if (existingIndex >= 0) {
        const prev = leads[existingIndex];
        isDuplicate = true;
        savedLead = {
          ...prev,
          createdAt: new Date().toISOString(),
          jalaliDate: formatJalaliNow(),
          name: name || prev.name,
          city: clampedInput.city || prev.city,
          gender: clampedInput.gender,
          age: clampedInput.age,
          heightCm: clampedInput.heightCm,
          weightKg: clampedInput.weightKg,
          waistCm: clampedInput.waistCm,
          activityLevel: clampedInput.activityLevel,
          bodyFrame: clampedInput.bodyFrame,
          goal: clampedInput.goal,
          bmi: computed.bmi,
          excessKg: computed.excessOverCeilingKg,
          optimalWeightKg: computed.optimalWeightKg,
          recommendedDailyCalories: computed.recommendedDailyCalories,
          fileCode: computed.fileCode,
          source,
          syncedToSheet: false,
          repeatCount: (prev.repeatCount || 1) + 1,
        };
        leads.splice(existingIndex, 1);
        leads.unshift(savedLead);
      } else {
        savedLead = {
          id: `lead_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          createdAt: new Date().toISOString(),
          jalaliDate: formatJalaliNow(),
          name,
          phone,
          city: clampedInput.city,
          gender: clampedInput.gender,
          age: clampedInput.age,
          heightCm: clampedInput.heightCm,
          weightKg: clampedInput.weightKg,
          waistCm: clampedInput.waistCm,
          activityLevel: clampedInput.activityLevel,
          bodyFrame: clampedInput.bodyFrame,
          goal: clampedInput.goal,
          bmi: computed.bmi,
          excessKg: computed.excessOverCeilingKg,
          optimalWeightKg: computed.optimalWeightKg,
          recommendedDailyCalories: computed.recommendedDailyCalories,
          fileCode: computed.fileCode,
          source,
          syncedToSheet: false,
          followUpStatus: 'pending',
          repeatCount: 1,
        };
        leads.unshift(savedLead);
      }

      writeLeads(leads);

      const stats = readAnalytics();
      stats.leadSubmissions += 1;
      writeAnalytics(stats);
    });

    // Trigger optional webhook without ever risking lead loss
    if (config.webhookUrl) {
      const okHook = await pushLeadToWebhook(savedLead, config.webhookUrl);
      if (okHook) {
        await withWriteLock(() => {
          const leads = readLeads();
          const updated = leads.map((l) =>
            l.id === savedLead.id ? { ...l, syncedToSheet: true } : l
          );
          writeLeads(updated);
          savedLead.syncedToSheet = true;
        });
      }
    }

    res.status(201).json({
      ok: true,
      id: savedLead.id,
      updated: isDuplicate,
      syncedToSheet: savedLead.syncedToSheet,
    });
  });

  // Protected Admin endpoint: read leads, analytics & active sheet configuration
  app.get('/api/leads', requireOwnerAuth, (_req: AuthenticatedRequest, res: Response) => {
    const leads = readLeads();
    const config = readConfig();
    const analytics = readAnalytics();
    res.json({
      leads,
      analytics,
      config: {
        spreadsheetId: config.spreadsheetId,
        spreadsheetTitle: config.spreadsheetTitle,
        sheetTabName: config.sheetTabName,
        hasWebhook: Boolean(config.webhookUrl),
      },
    });
  });

  // Protected Admin endpoint: update lead follow-up status
  app.patch('/api/leads/:id', requireOwnerAuth, async (req: AuthenticatedRequest, res: Response) => {
    const id = req.params.id;
    const status = req.body?.followUpStatus as LeadStatus;
    if (!['pending', 'contacted', 'converted'].includes(status)) {
      res.status(400).json({ error: 'وضعیت پیگیری نامعتبر است.' });
      return;
    }

    let found = false;
    await withWriteLock(() => {
      const leads = readLeads();
      const next = leads.map((l) => {
        if (l.id === id) {
          found = true;
          return { ...l, followUpStatus: status };
        }
        return l;
      });
      if (found) writeLeads(next);
    });

    if (!found) {
      res.status(404).json({ error: 'رکورد مورد نظر یافت نشد.' });
      return;
    }
    res.json({ ok: true, id, followUpStatus: status });
  });

  // Protected Admin endpoint: delete lead record
  app.delete('/api/leads/:id', requireOwnerAuth, async (req: AuthenticatedRequest, res: Response) => {
    const id = req.params.id;
    let deleted = false;
    await withWriteLock(() => {
      const leads = readLeads();
      const next = leads.filter((l) => {
        if (l.id === id) {
          deleted = true;
          return false;
        }
        return true;
      });
      if (deleted) writeLeads(next);
    });

    if (!deleted) {
      res.status(404).json({ error: 'رکورد مورد نظر یافت نشد.' });
      return;
    }
    res.json({ ok: true, id });
  });

  // Protected Admin endpoint: create a new Google Sheet with 18 Persian headers
  app.post('/api/sheets/create', requireOwnerAuth, async (req: AuthenticatedRequest, res: Response) => {
    const token = req.googleToken!;
    const titleRaw =
      typeof req.body?.title === 'string' && req.body.title.trim()
        ? req.body.title.trim().slice(0, 80)
        : 'بانک مشتریان همیشه باربی‌باش';

    const createRes = await fetch('https://sheets.googleapis.com/v4/spreadsheets', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        properties: { title: titleRaw, locale: 'fa_IR' },
        sheets: [
          {
            properties: {
              title: 'مشتریان',
              rightToLeft: true,
            },
          },
        ],
      }),
      signal: AbortSignal.timeout(8000),
    });

    if (!createRes.ok) {
      const errText = await createRes.text();
      res.status(createRes.status).json({
        error: 'ایجاد گوگل‌شیت ناموفق بود.',
        details: errText,
      });
      return;
    }

    const created = (await createRes.json()) as {
      spreadsheetId: string;
      spreadsheetUrl: string;
      properties?: { title?: string };
      sheets?: { properties?: { title?: string } }[];
    };

    const spreadsheetId = created.spreadsheetId;
    const sheetTabName = created.sheets?.[0]?.properties?.title || 'مشتریان';
    const spreadsheetTitle = created.properties?.title || titleRaw;

    await fetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${encodeURIComponent(
        `${sheetTabName}!A1:R1`
      )}?valueInputOption=USER_ENTERED`,
      {
        method: 'PUT',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ values: [SHEET_HEADERS] }),
        signal: AbortSignal.timeout(6000),
      }
    );

    const existing = readConfig();
    writeConfig({
      ...existing,
      spreadsheetId,
      spreadsheetTitle,
      sheetTabName,
    });

    res.json({
      spreadsheetId,
      spreadsheetTitle,
      sheetTabName,
      spreadsheetUrl: created.spreadsheetUrl,
    });
  });

  // Protected Admin endpoint: connect an existing Google Sheet, discover tabs, & write headers if row 1 is empty
  app.post('/api/sheets/connect', requireOwnerAuth, async (req: AuthenticatedRequest, res: Response) => {
    const token = req.googleToken!;
    const rawInput = typeof req.body?.spreadsheetInput === 'string' ? req.body.spreadsheetInput.trim() : '';
    const match = rawInput.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
    const spreadsheetId = match ? match[1] : rawInput;

    if (!isValidSpreadsheetId(spreadsheetId)) {
      res.status(400).json({ error: 'شناسه یا لینک گوگل‌شیت معتبر نیست.' });
      return;
    }

    const metaRes = await fetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}?fields=properties.title,sheets.properties.title`,
      {
        headers: { Authorization: `Bearer ${token}` },
        signal: AbortSignal.timeout(6000),
      }
    );

    if (!metaRes.ok) {
      res.status(metaRes.status).json({
        error: 'دسترسی به این گوگل‌شیت امکان‌پذیر نیست. مطمئن شوید با همین حساب ساخته شده یا دسترسی دارید.',
      });
      return;
    }

    const meta = (await metaRes.json()) as {
      properties?: { title?: string };
      sheets?: { properties?: { title?: string } }[];
    };

    const tabs = (meta.sheets || [])
      .map((s) => s.properties?.title)
      .filter((t): t is string => Boolean(t));

    if (tabs.length === 0) {
      res.status(400).json({ error: 'هیچ برگه‌ای (Tab) در این فایل یافت نشد.' });
      return;
    }

    const requestedTab =
      typeof req.body?.sheetTabName === 'string' && tabs.includes(req.body.sheetTabName)
        ? req.body.sheetTabName
        : tabs[0];

    // Inspect Row 1; if empty, auto-populate Persian headers
    try {
      const headerRes = await fetch(
        `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${encodeURIComponent(
          `${requestedTab}!A1:R1`
        )}`,
        {
          headers: { Authorization: `Bearer ${token}` },
          signal: AbortSignal.timeout(5000),
        }
      );
      if (headerRes.ok) {
        const headerData = (await headerRes.json()) as { values?: string[][] };
        if (!headerData.values || headerData.values.length === 0) {
          await fetch(
            `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${encodeURIComponent(
              `${requestedTab}!A1:R1`
            )}?valueInputOption=USER_ENTERED`,
            {
              method: 'PUT',
              headers: {
                Authorization: `Bearer ${token}`,
                'Content-Type': 'application/json',
              },
              body: JSON.stringify({ values: [SHEET_HEADERS] }),
              signal: AbortSignal.timeout(5000),
            }
          );
        }
      }
    } catch {
      // Non-fatal header initialization failure
    }

    const spreadsheetTitle = meta.properties?.title || 'صفحه گوگل‌شیت';
    const existing = readConfig();
    writeConfig({
      ...existing,
      spreadsheetId,
      spreadsheetTitle,
      sheetTabName: requestedTab,
    });

    res.json({
      spreadsheetId,
      spreadsheetTitle,
      sheetTabName: requestedTab,
      tabs,
    });
  });

  // Protected Admin endpoint: sync all unsynced leads into the connected Google Sheet
  app.post('/api/sheets/sync', requireOwnerAuth, async (req: AuthenticatedRequest, res: Response) => {
    const token = req.googleToken!;
    const config = readConfig();

    if (!config.spreadsheetId || !isValidSpreadsheetId(config.spreadsheetId)) {
      res.status(400).json({ error: 'ابتدا یک گوگل‌شیت ایجاد یا متصل کنید.' });
      return;
    }

    const tabName = config.sheetTabName;
    if (!tabName) {
      res.status(400).json({ error: 'نام برگه گوگل‌شیت مشخص نشده است.' });
      return;
    }

    const leads = readLeads();
    const unsynced = leads.filter((l) => !l.syncedToSheet);
    if (unsynced.length === 0) {
      res.json({ syncedCount: 0, message: 'همه شماره‌ها قبلاً همگام‌سازی شده‌اند.' });
      return;
    }

    const rows = [...unsynced].reverse().map(leadToSheetRow);

    const appendRes = await fetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${config.spreadsheetId}/values/${encodeURIComponent(
        `${tabName}!A:R`
      )}:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ values: rows }),
        signal: AbortSignal.timeout(8000),
      }
    );

    if (!appendRes.ok) {
      const errText = await appendRes.text();
      res.status(appendRes.status).json({
        error: 'ارسال اطلاعات به گوگل‌شیت انجام نشد.',
        details: errText,
      });
      return;
    }

    const unsyncedIds = new Set(unsynced.map((l) => l.id));
    let updatedLeads: CustomerLead[] = [];
    await withWriteLock(() => {
      const latest = readLeads();
      updatedLeads = latest.map((l) =>
        unsyncedIds.has(l.id) ? { ...l, syncedToSheet: true } : l
      );
      writeLeads(updatedLeads);
    });

    res.json({
      syncedCount: unsynced.length,
      leads: updatedLeads,
    });
  });

  // Protected Admin endpoint: save optional Google Apps Script webhook URL
  app.post('/api/sheets/webhook', requireOwnerAuth, (req: AuthenticatedRequest, res: Response) => {
    const webhookUrl = typeof req.body?.webhookUrl === 'string' ? req.body.webhookUrl.trim() : '';
    if (!isValidAppsScriptWebhook(webhookUrl)) {
      res.status(400).json({
        error: 'لینک وب‌هوک باید یک آدرس معتبر https://script.google.com/macros/... باشد.',
      });
      return;
    }
    const config = readConfig();
    writeConfig({ ...config, webhookUrl });
    res.json({ ok: true, hasWebhook: Boolean(webhookUrl) });
  });

  // Vite in dev, static dist in production
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
        watch: null,
      },
      appType: 'spa',
    });

    app.get('/@vite/client', async (_req, res, next) => {
      try {
        const result = await vite.transformRequest('/@vite/client');
        if (!result) {
          next();
          return;
        }
        const patched = result.code
          .replace(
            'transport.connect(createHMRHandler(handleMessage));',
            '/* HMR WebSocket disabled */'
          )
          .replace(
            'else throw new SendBeforeConnectError("send was called before connect");',
            'else return;'
          )
          .replace(
            'else throw new SendBeforeConnectError("invoke was called before connect");',
            'else return undefined;'
          );
        res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
        res.send(patched);
      } catch (err) {
        next(err);
      }
    });

    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
