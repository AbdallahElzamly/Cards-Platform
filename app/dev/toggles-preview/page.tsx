import React, { Suspense } from 'react';
import { notFound } from 'next/navigation';
import PreviewClient from './PreviewClient';

export const dynamic = 'force-dynamic';

export default function TogglesPreviewPage() {
  if (process.env.NODE_ENV !== 'development') {
    notFound();
  }

  return (
    <Suspense fallback={<div className="min-h-screen bg-[#0B0B0F]" />}>
      <PreviewClient />
    </Suspense>
  );
}
