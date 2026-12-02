'use client';

import React, { useEffect, useState, useSyncExternalStore } from 'react';
import { CloseIcon, DownloadIcon } from '@/components/ui/Icons';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

function subscribeNoop(): () => void {
  return () => {};
}

export default function PwaInstallBanner() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [dismissed, setDismissed] = useState(false);

  const isStandalone = useSyncExternalStore(
    subscribeNoop,
    () =>
      window.matchMedia('(display-mode: standalone)').matches ||
      Boolean((navigator as Navigator & { standalone?: boolean }).standalone),
    () => false
  );

  const isIOS = useSyncExternalStore(
    subscribeNoop,
    () => /iPad|iPhone|iPod/.test(navigator.userAgent) && !('MSStream' in window),
    () => false
  );

  useEffect(() => {
    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    const onInstalled = () => {
      setDeferredPrompt(null);
      setDismissed(true);
    };

    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  if (isStandalone || dismissed) return null;
  if (!deferredPrompt && !isIOS) return null;

  const handleInstall = async () => {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    const res = await deferredPrompt.userChoice;
    if (res.outcome === 'accepted') {
      setDeferredPrompt(null);
      setDismissed(true);
    }
  };

  return (
    <div className="kuwi-glass rounded-2xl p-3.5 sm:px-5 flex flex-wrap items-center justify-between gap-3 border-[#7C3AED]/45">
      <div className="min-w-0 flex-1">
        <div className="text-xs font-black text-white">تثبيت تطبيق KUWI على موبايلك (PWA)</div>
        <div className="text-[11px] text-[#C8C8D6] mt-0.5 leading-relaxed">
          {deferredPrompt
            ? 'افتح لوحة تحكمك وبطاقتك بلمسة واحدة من الشاشة الرئيسية وحتى بدون نت.'
            : 'على iPhone: اضغط زر المشاركة في Safari ثم «إضافة إلى الشاشة الرئيسية» لتثبيت KUWI كتطبيق.'}
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        {deferredPrompt && (
          <button
            type="button"
            onClick={handleInstall}
            className="min-h-[40px] px-3.5 py-1.5 kuwi-cta-lime rounded-xl text-xs inline-flex items-center gap-1.5 cursor-pointer"
          >
            <DownloadIcon size={14} />
            <span>تثبيت التطبيق</span>
          </button>
        )}
        <button
          type="button"
          onClick={() => setDismissed(true)}
          aria-label="إخفاء إشعار التثبيت"
          className="w-10 h-10 rounded-xl bg-white/5 border border-white/10 text-[#C8C8D6] flex items-center justify-center cursor-pointer"
        >
          <CloseIcon size={14} />
        </button>
      </div>
    </div>
  );
}
