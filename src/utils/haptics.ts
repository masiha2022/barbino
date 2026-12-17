export function triggerHaptic(durationMs = 8): void {
  if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
    try {
      navigator.vibrate(durationMs);
    } catch {
      // Ignore if blocked by browser policy
    }
  }
}
