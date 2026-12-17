const QUEUE_KEY = 'barbibash_offline_lead_queue_v1';

export interface QueuedLeadPayload {
  id: string;
  queuedAt: number;
  payload: Record<string, unknown>;
}

export function getQueuedLeads(): QueuedLeadPayload[] {
  try {
    const raw = localStorage.getItem(QUEUE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function enqueueOfflineLead(payload: Record<string, unknown>): QueuedLeadPayload[] {
  const current = getQueuedLeads();
  const next: QueuedLeadPayload[] = [
    ...current.slice(-9),
    {
      id: `q_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      queuedAt: Date.now(),
      payload,
    },
  ];
  try {
    localStorage.setItem(QUEUE_KEY, JSON.stringify(next));
  } catch {
    // Ignore quota errors
  }
  return next;
}

export async function flushOfflineLeads(): Promise<number> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) return 0;
  const queue = getQueuedLeads();
  if (queue.length === 0) return 0;

  const remaining: QueuedLeadPayload[] = [];
  let flushedCount = 0;

  for (const item of queue) {
    try {
      const res = await fetch('/api/leads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(item.payload),
      });
      if (res.ok || res.status === 400) {
        if (res.ok) flushedCount++;
      } else {
        remaining.push(item);
      }
    } catch {
      remaining.push(item);
    }
  }

  try {
    if (remaining.length === 0) {
      localStorage.removeItem(QUEUE_KEY);
    } else {
      localStorage.setItem(QUEUE_KEY, JSON.stringify(remaining));
    }
  } catch {
    // Ignore storage errors
  }

  return flushedCount;
}
