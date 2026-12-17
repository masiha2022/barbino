import { WifiOff } from 'lucide-react';
import { useEffect, useState } from 'react';
import { flushOfflineLeads } from '../utils/offlineLeadQueue';

export function OfflineIndicator() {
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [flushedBanner, setFlushedBanner] = useState<string | null>(null);

  useEffect(() => {
    const handleOnline = async () => {
      setIsOnline(true);
      const count = await flushOfflineLeads();
      if (count > 0) {
        setFlushedBanner('درخواست‌های ذخیره شده در زمان قطع اینترنت با موفقیت ارسال شد.');
        setTimeout(() => setFlushedBanner(null), 4000);
      }
    };
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    if (navigator.onLine) {
      flushOfflineLeads().catch(() => {});
    }

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  if (flushedBanner) {
    return (
      <div className="mx-3.5 mt-2 px-3 py-1.5 rounded-xl bg-[#E9F3EF] border border-[#0E6B52]/20 text-[11px] font-semibold text-[#0E6B52] text-center">
        {flushedBanner}
      </div>
    );
  }

  if (isOnline) return null;

  return (
    <div className="mx-3.5 mt-2 px-3 py-1.5 rounded-xl bg-[#F8F1E9] border border-[#9A6334]/20 flex items-center justify-center gap-1.5 text-[11px] font-medium text-[#9A6334]">
      <WifiOff className="w-3.5 h-3.5 shrink-0" />
      <span>حالت آفلاین · محاسبه فعال است و شماره‌ها در صف ارسال می‌مانند</span>
    </div>
  );
}
