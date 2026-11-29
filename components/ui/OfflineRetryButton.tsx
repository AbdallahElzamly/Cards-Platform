'use client';

import React from 'react';

export default function OfflineRetryButton() {
  return (
    <button
      type="button"
      onClick={() => window.location.reload()}
      className="w-full min-h-[48px] px-5 py-3 kuwi-cta-lime rounded-2xl text-sm cursor-pointer"
    >
      إعادة المحاولة الآن
    </button>
  );
}
