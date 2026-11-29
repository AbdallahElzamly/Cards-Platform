'use client';

import React, { useState } from 'react';
import { CardWithDetails } from '@/types/smart-cards';
import { evaluateAchievements } from '@/lib/achievements';
import { SparklesIcon } from '@/components/ui/Icons';

interface AchievementsStripProps {
  cards: CardWithDetails[];
  totalScans: number;
  totalLeads: number;
}

export default function AchievementsStrip({
  cards,
  totalScans,
  totalLeads,
}: AchievementsStripProps) {
  const [expanded, setExpanded] = useState(false);

  const items = evaluateAchievements({ cards, totalScans, totalLeads });
  const unlockedCount = items.filter((i) => i.unlocked).length;

  return (
    <section className="kuwi-glass rounded-3xl p-4 sm:p-5 flex flex-col gap-3">
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        className="w-full min-h-[44px] flex items-center justify-between gap-3 text-right cursor-pointer"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="w-9 h-9 rounded-xl bg-[#7C3AED]/20 border border-[#7C3AED]/40 text-[#C8FF2E] flex items-center justify-center shrink-0">
            <SparklesIcon size={16} />
          </span>
          <div className="min-w-0">
            <div className="text-xs sm:text-sm font-black text-white">
              إنجازات بطاقتك ({unlockedCount}/{items.length})
            </div>
            <div className="text-[11px] text-[#9A9AB0] truncate">
              محطات بسيطة تعكس نشاط بروفايلك الرقمي.
            </div>
          </div>
        </div>

        <span className="px-3 py-1 rounded-full bg-white/5 border border-white/10 text-[11px] font-bold text-[#C8FF2E] shrink-0">
          {expanded ? 'إخفاء' : 'عرض'}
        </span>
      </button>

      {expanded && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 pt-2 border-t border-white/10">
          {items.map((item) => (
            <div
              key={item.key}
              className={`p-3 rounded-2xl border flex items-center justify-between gap-2 text-xs ${
                item.unlocked
                  ? 'bg-[#C8FF2E]/10 border-[#C8FF2E]/35 text-white'
                  : 'bg-white/[0.03] border-white/10 text-[#9A9AB0]'
              }`}
            >
              <div className="min-w-0">
                <div className="font-black truncate">{item.titleAr}</div>
                <div className="text-[11px] opacity-85 truncate">{item.descriptionAr}</div>
              </div>
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-bold shrink-0 ${
                  item.unlocked ? 'bg-[#C8FF2E] text-[#0B0B0F]' : 'bg-white/10 text-[#C8C8D6]'
                }`}
              >
                {item.progressText}
              </span>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
