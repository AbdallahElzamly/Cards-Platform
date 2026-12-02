'use client';

import React, { useEffect, useState, useTransition } from 'react';
import Link from 'next/link';
import { BlogPostRecord } from '@/types/smart-cards';
import {
  generateShopArticleDraftAction,
  listOwnerArticlesAction,
  publishOwnerArticleAction,
  unpublishOrDeleteArticleAction,
} from '@/app/actions/ai-articles';
import { ArrowUpLeftIcon, CheckIcon, SparklesIcon } from '@/components/ui/Icons';

interface AiArticleStudioPanelProps {
  cardId: string;
  defaultShopName: string;
}

export default function AiArticleStudioPanel({
  cardId,
  defaultShopName,
}: AiArticleStudioPanelProps) {
  const [articles, setArticles] = useState<BlogPostRecord[]>([]);
  const [topic, setTopic] = useState('');
  const [audience, setAudience] = useState('');

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editExcerpt, setEditExcerpt] = useState('');
  const [editBody, setEditBody] = useState('');

  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errMsg, setErrMsg] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    let active = true;
    listOwnerArticlesAction(cardId).then((res) => {
      if (!active || !res.success) return;
      setArticles(res.articles);
    });
    return () => {
      active = false;
    };
  }, [cardId]);

  const handleGenerate = (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMsg(null);
    setErrMsg(null);

    startTransition(async () => {
      const res = await generateShopArticleDraftAction(cardId, {
        topic,
        shopName: defaultShopName,
        audience,
      });
      if (!res.success || !res.article) {
        setErrMsg(res.error || 'تعذر توليد مسودة المقال.');
        return;
      }

      setArticles((prev) => [res.article!, ...prev]);
      setEditingId(res.article.id);
      setEditTitle(res.article.title);
      setEditExcerpt(res.article.excerpt);
      setEditBody(res.article.content_markdown);
      setTopic('');
      setStatusMsg('تم إنشاء مسودة مقال بالعامية المصرية — راجعها وعدّلها قبل النشر.');
    });
  };

  const handlePublish = () => {
    if (!editingId) return;
    setStatusMsg(null);
    setErrMsg(null);

    startTransition(async () => {
      const res = await publishOwnerArticleAction(editingId, {
        title: editTitle,
        excerpt: editExcerpt,
        contentMarkdown: editBody,
      });

      if (!res.success || !res.article) {
        setErrMsg(res.error || 'تعذر نشر المقال.');
        return;
      }

      setArticles((prev) =>
        prev.map((a) => (a.id === editingId ? res.article! : a))
      );
      setEditingId(null);
      setStatusMsg('تم اعتماد ونشر المقال! ظهر الآن في المدونة وبروفايلك العام.');
    });
  };

  const handleDelete = (id: string) => {
    startTransition(async () => {
      const res = await unpublishOrDeleteArticleAction(id, 'delete');
      if (res.success) {
        setArticles((prev) => prev.filter((a) => a.id !== id));
        if (editingId === id) setEditingId(null);
      }
    });
  };

  return (
    <section className="kuwi-glass rounded-3xl p-5 sm:p-6 flex flex-col gap-5">
      <div className="flex items-start gap-3">
        <span className="w-10 h-10 rounded-2xl bg-[#C8FF2E]/15 border border-[#C8FF2E]/40 text-[#C8FF2E] flex items-center justify-center shrink-0">
          <SparklesIcon size={18} />
        </span>
        <div>
          <h3 className="text-base font-black text-white">
            مولّد مقالات البروفايل والمدونة بالعامية المصرية (AI)
          </h3>
          <p className="text-xs text-[#C8C8D6] mt-0.5 leading-relaxed">
            اكتب فكرة المقال والنظام يجهز لك مسودة احترافية بالعامية المصرية — لا يُنشر أي مقال تلقائياً إلا بعد مراجعتك وموافقتك.
          </p>
        </div>
      </div>

      <form onSubmit={handleGenerate} className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <input
          type="text"
          required
          maxLength={160}
          value={topic}
          onChange={(e) => setTopic(e.target.value)}
          placeholder="موضوع المقال (مثال: نصائح العناية بالبشرة قبل الصيف)"
          className="sm:col-span-2 min-h-[44px] px-3.5 text-xs kuwi-input"
        />
        <input
          type="text"
          maxLength={100}
          value={audience}
          onChange={(e) => setAudience(e.target.value)}
          placeholder="الجمهور المستهدف (اختياري)"
          className="min-h-[44px] px-3.5 text-xs kuwi-input"
        />
        <div className="sm:col-span-3">
          <button
            type="submit"
            disabled={isPending}
            className="min-h-[46px] px-5 py-2 kuwi-cta-violet rounded-xl text-xs cursor-pointer"
          >
            {isPending ? 'جاري كتابة المسودة...' : 'توليد مسودة مقال'}
          </button>
        </div>
      </form>

      {editingId && (
        <div className="p-4 rounded-2xl bg-white/[0.04] border border-[#C8FF2E]/40 flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <span className="px-2.5 py-1 rounded-full bg-amber-400/20 text-amber-200 text-[11px] font-bold">
              مسودة — لن تُنشر قبل موافقتك
            </span>
            <button
              type="button"
              onClick={() => setEditingId(null)}
              className="text-xs font-bold text-[#9A9AB0] cursor-pointer"
            >
              إلغاء المحرر
            </button>
          </div>

          <input
            type="text"
            value={editTitle}
            onChange={(e) => setEditTitle(e.target.value)}
            placeholder="عنوان المقال"
            className="w-full min-h-[44px] px-3.5 text-xs font-bold kuwi-input"
          />
          <input
            type="text"
            value={editExcerpt}
            onChange={(e) => setEditExcerpt(e.target.value)}
            placeholder="ملخص قصير للمقال"
            className="w-full min-h-[44px] px-3.5 text-xs kuwi-input"
          />
          <textarea
            rows={6}
            value={editBody}
            onChange={(e) => setEditBody(e.target.value)}
            className="w-full px-3.5 py-2.5 text-xs kuwi-input leading-relaxed"
          />
          <button
            type="button"
            disabled={isPending}
            onClick={handlePublish}
            className="min-h-[46px] px-5 py-2 kuwi-cta-lime rounded-xl text-xs inline-flex items-center gap-2 self-start cursor-pointer"
          >
            <CheckIcon size={15} />
            <span>اعتماد ونشر المقال</span>
          </button>
        </div>
      )}

      {statusMsg && (
        <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-400/35 text-xs font-bold text-emerald-200">
          {statusMsg}
        </div>
      )}
      {errMsg && (
        <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-400/35 text-xs font-bold text-rose-200">
          {errMsg}
        </div>
      )}

      {articles.length > 0 && (
        <div className="flex flex-col gap-2 pt-2 border-t border-white/10">
          <span className="text-xs font-bold text-[#9A9AB0]">مقالات البروفايل ({articles.length})</span>
          {articles.map((art) => (
            <div
              key={art.id}
              className="p-3 rounded-2xl bg-white/[0.03] border border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs"
            >
              <div className="min-w-0 flex-1">
                <div className="font-bold text-white truncate">{art.title}</div>
                <div className="text-[11px] text-[#9A9AB0] mt-0.5">
                  {art.status === 'published' ? 'منشور للجميع' : 'مسودة في انتظار موافقتك'}
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                {art.status === 'published' && (
                  <Link
                    href={`/blog/${encodeURIComponent(art.slug)}`}
                    target="_blank"
                    className="min-h-[36px] px-3 py-1 rounded-lg bg-white/10 text-[#C8FF2E] font-bold inline-flex items-center gap-1"
                  >
                    <span>عرض</span>
                    <ArrowUpLeftIcon size={13} />
                  </Link>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setEditingId(art.id);
                    setEditTitle(art.title);
                    setEditExcerpt(art.excerpt);
                    setEditBody(art.content_markdown);
                  }}
                  className="min-h-[36px] px-3 py-1 rounded-lg bg-[#7C3AED]/20 text-white font-bold cursor-pointer"
                >
                  مراجعة / تعديل
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(art.id)}
                  className="min-h-[36px] px-3 py-1 rounded-lg bg-rose-500/15 text-rose-200 font-bold cursor-pointer"
                >
                  حذف
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
