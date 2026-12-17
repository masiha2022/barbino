export type FunnelEventType =
  | 'calculation'
  | 'whatsapp_click'
  | 'telegram_click'
  | 'story_download';

export function trackFunnelEvent(event: FunnelEventType): void {
  try {
    const body = JSON.stringify({ event });
    if (typeof navigator !== 'undefined' && navigator.sendBeacon) {
      const blob = new Blob([body], { type: 'application/json' });
      navigator.sendBeacon('/api/analytics', blob);
      return;
    }
    fetch('/api/analytics', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body,
      keepalive: true,
    }).catch(() => {});
  } catch {
    // Never block UX for analytics
  }
}
