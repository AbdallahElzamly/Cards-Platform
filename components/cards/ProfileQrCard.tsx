'use client';

import React, { useEffect, useState } from 'react';
import {
  appendQrSourceParam,
  generateQrPngDataUrl,
  generateQrSvg,
} from '@/lib/qr-download';
import { DownloadIcon } from '@/components/ui/Icons';

interface ProfileQrCardProps {
  url: string;
  filenameSlug: string;
  size?: number;
}

export default function ProfileQrCard({
  url,
  filenameSlug,
  size = 210,
}: ProfileQrCardProps) {
  const [pngPreviewUrl, setPngPreviewUrl] = useState<string>('');
  const [downloading, setDownloading] = useState<'png' | 'svg' | null>(null);

  const trackedUrl = appendQrSourceParam(url);

  useEffect(() => {
    let cancelled = false;
    if (!trackedUrl) return;
    generateQrPngDataUrl(trackedUrl, 512)
      .then((dataUrl) => {
        if (!cancelled) setPngPreviewUrl(dataUrl);
      })
      .catch(() => {
        // Non-blocking fallback
      });
    return () => {
      cancelled = true;
    };
  }, [trackedUrl]);

  const safeSlug = (filenameSlug || 'kuwi-card').replace(/[^a-z0-9-_]/gi, '-');

  const handleDownloadPng = async () => {
    if (!trackedUrl) return;
    setDownloading('png');
    try {
      const dataUrl = await generateQrPngDataUrl(trackedUrl, 1024);
      const link = document.createElement('a');
      link.href = dataUrl;
      link.download = `kuwi-${safeSlug}-qr.png`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } finally {
      setDownloading(null);
    }
  };

  const handleDownloadSvg = async () => {
    if (!trackedUrl) return;
    setDownloading('svg');
    try {
      const svg = await generateQrSvg(trackedUrl);
      const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
      const blobUrl = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = blobUrl;
      link.download = `kuwi-${safeSlug}-qr.svg`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(blobUrl);
    } finally {
      setDownloading(null);
    }
  };

  return (
    <div className="flex flex-col items-center gap-3 w-full">
      <div className="p-3 bg-white rounded-2xl inline-flex items-center justify-center shadow-lg">
        {pngPreviewUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={pngPreviewUrl}
            alt={`رمز QR لبطاقة ${safeSlug}`}
            width={size}
            height={size}
            className="rounded-xl block"
          />
        ) : (
          <div
            style={{ width: size, height: size }}
            className="rounded-xl bg-[#EEF0F6] flex items-center justify-center text-xs font-bold text-[#0B0B0F]"
          >
            جاري تجهيز QR...
          </div>
        )}
      </div>

      <div className="grid grid-cols-2 gap-2 w-full">
        <button
          type="button"
          onClick={handleDownloadPng}
          disabled={!trackedUrl || downloading !== null}
          className="min-h-[44px] px-3 py-2 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-bold text-white flex items-center justify-center gap-1.5 cursor-pointer transition disabled:opacity-50"
        >
          <DownloadIcon size={14} className="text-[#C8FF2E]" />
          <span>{downloading === 'png' ? 'جاري التحميل...' : 'تحميل PNG'}</span>
        </button>

        <button
          type="button"
          onClick={handleDownloadSvg}
          disabled={!trackedUrl || downloading !== null}
          className="min-h-[44px] px-3 py-2 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-bold text-white flex items-center justify-center gap-1.5 cursor-pointer transition disabled:opacity-50"
        >
          <DownloadIcon size={14} className="text-[#A78BFA]" />
          <span>{downloading === 'svg' ? 'جاري التحميل...' : 'تحميل SVG'}</span>
        </button>
      </div>
    </div>
  );
}
