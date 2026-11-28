import type { Metadata, Viewport } from 'next';
import SiteFooter from '@/components/ui/SiteFooter';
import './globals.css';

export const metadata: Metadata = {
  title: 'KUWI | كروت NFC + QR الذكية للأفراد والشركات والمطاعم',
  description:
    'كارت KUWI الذكي بيحفظ رقمك وحساباتك في ثانية بلمسة NFC أو مسحة QR على آيفون وأندرويد بدون تطبيقات ولا اشتراك سنوي، مع إدارة فرق المبيعات ونظام ولاء المطاعم.',
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#0B0B0F',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="ar" dir="rtl" className="h-full antialiased dark">
      <body className="font-sans min-h-full flex flex-col bg-[#0B0B0F] text-white selection:bg-[#C8FF2E] selection:text-[#0B0B0F] overflow-x-hidden">
        <div className="flex-1 flex flex-col">{children}</div>
        <SiteFooter />
      </body>
    </html>
  );
}
