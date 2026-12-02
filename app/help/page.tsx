import type { Metadata } from 'next';
import SiteNavbar from '@/components/ui/SiteNavbar';
import SiteFooter from '@/components/ui/SiteFooter';
import HelpCenterClient from '@/components/help/HelpCenterClient';

export const metadata: Metadata = {
  title: 'مركز المساعدة والأسئلة الشائعة | KUWI',
  description:
    'إجابات واضحة بالعامية المصرية عن إنشاء البروفايل الرقمي، تفعيل الكارت، وضع الخصوصية، QR و vCard، والربط مع CRM و Zapier.',
};

export default function HelpCenterPage() {
  return (
    <div className="min-h-screen kuwi-ambient-bg text-white font-sans antialiased flex flex-col" dir="rtl">
      <SiteNavbar />

      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 py-10 sm:py-14 flex flex-col gap-8">
        <header className="flex flex-col gap-3 max-w-3xl">
          <span className="inline-flex items-center gap-2 self-start px-3.5 py-1.5 rounded-full bg-[#7C3AED]/20 border border-[#7C3AED]/45 text-xs font-bold text-[#C8FF2E]">
            مركز المساعدة • KUWI
          </span>
          <h1 className="text-2xl sm:text-4xl font-black tracking-tight text-white">
            كل اللي محتاج تعرفه عن KUWI في مكان واحد
          </h1>
          <p className="text-sm sm:text-base text-[#C8C8D6] leading-relaxed">
            ابحث بسرعة في خطوات التفعيل، الخصوصية، العمل بدون إنترنت، وإدارة العملاء.
          </p>
        </header>

        <HelpCenterClient />
      </main>

      <SiteFooter />
    </div>
  );
}
