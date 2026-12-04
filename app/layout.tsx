import type { Metadata, Viewport } from 'next';
import SiteFooter from '@/components/ui/SiteFooter';
import './globals.css';

export const metadata: Metadata = {
  metadataBase: new URL('https://kuwi.eg'),
  title: 'KUWI | كروت NFC + QR الذكية للأفراد والشركات وتقييمات جوجل',
  description:
    'كارت KUWI الذكي بيفتح صفحة تقييم جوجل لمكانك أو يحفظ رقمك بلمسة NFC أو مسحة QR — بدون تطبيقات، بدون اشتراك سنوي، ومصمم للأفراد والشركات والكافيهات والعيادات في مصر.',
  openGraph: {
    type: 'website',
    locale: 'ar_EG',
    siteName: 'KUWI',
    title: 'KUWI | كروت NFC + QR الذكية في مصر',
    description:
      'افتح صفحة تقييم جوجل لمكانك أو شارك رقمك في 3 ثواني بلمسة NFC أو مسحة QR — دفعة واحدة بدون اشتراك سنوي وبضمان 365 يوم.',
  },
  twitter: {
    card: 'summary',
    title: 'KUWI | كروت NFC + QR الذكية في مصر',
    description:
      'كروت ذكية تشتغل بلمسة NFC أو مسحة QR للأفراد والشركات والكافيهات والمطاعم والعيادات في مصر.',
  },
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
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Rubik:wght@400;500;700;900&display=swap"
        />
        <link
          rel="preload"
          href="/fonts/thmanyahsans-Regular.woff2"
          as="font"
          type="font/woff2"
          crossOrigin="anonymous"
        />
        <link
          rel="preload"
          href="/fonts/thmanyahsans-Bold.woff2"
          as="font"
          type="font/woff2"
          crossOrigin="anonymous"
        />
        <link
          rel="preload"
          href="/fonts/thmanyahsans-Black.woff2"
          as="font"
          type="font/woff2"
          crossOrigin="anonymous"
        />
      </head>
      <body className="font-sans min-h-full flex flex-col bg-[#0B0B0F] text-white selection:bg-[#C8FF2E] selection:text-[#0B0B0F] overflow-x-hidden">
        <div className="flex-1 flex flex-col">{children}</div>
        <SiteFooter />
      </body>
    </html>
  );
}
