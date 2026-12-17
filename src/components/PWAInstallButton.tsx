import { Download, Share, X } from 'lucide-react';
import { useState } from 'react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export function PWAInstallButton() {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        aria-label="نصب اپلیکیشن"
        title="نصب اپلیکیشن همیشه باربی‌باش"
        className="w-8 h-8 rounded-lg text-[#0A6650] hover:bg-[#EFF5F3] active:scale-95 flex items-center justify-center transition-colors cursor-pointer shrink-0"
      >
        <Download className="w-4 h-4" />
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          aria-label="نصب در آیفون"
          title="نصب اپلیکیشن در آیفون"
          className="w-8 h-8 rounded-lg text-[#0A6650] hover:bg-[#EFF5F3] active:scale-95 flex items-center justify-center transition-colors cursor-pointer shrink-0"
        >
          <Share className="w-4 h-4" />
        </button>

        {showIOSGuide && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
            onClick={() => setShowIOSGuide(false)}
          >
            <div
              className="w-full max-w-xs rounded-2xl bg-white p-5 shadow-xl text-right"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between">
                <h3 className="text-[14px] font-bold text-[#0F1B18]">
                  نصب در آیفون و آیپد
                </h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  className="p-1 text-[#52635E] cursor-pointer"
                  aria-label="بستن"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <p className="mt-2.5 text-[12px] leading-relaxed text-[#52635E]">
                ۱. دکمه <strong className="text-[#0F1B18]">Share</strong> را در پایین Safari بزنید.
                <br />
                ۲. گزینه <strong className="text-[#0F1B18]">Add to Home Screen</strong> را انتخاب کنید.
              </p>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-4 min-h-[40px] w-full rounded-xl bg-[#0A6650] text-white text-[12.5px] font-semibold cursor-pointer"
              >
                متوجه شدم
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
}
