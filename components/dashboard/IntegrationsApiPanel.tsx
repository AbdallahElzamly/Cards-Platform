'use client';

import React, { useEffect, useState, useTransition } from 'react';
import { ApiKeySummary, UserWebhook } from '@/types/smart-cards';
import {
  createApiKeyAction,
  createWebhookAction,
  deleteWebhookAction,
  listIntegrationsAction,
  revokeApiKeyAction,
  testWebhookAction,
} from '@/app/actions/crm-api';
import { CheckIcon, CopyIcon, GlobeIcon } from '@/components/ui/Icons';

export default function IntegrationsApiPanel() {
  const [webhooks, setWebhooks] = useState<UserWebhook[]>([]);
  const [apiKeys, setApiKeys] = useState<ApiKeySummary[]>([]);

  const [hookName, setHookName] = useState('Zapier Catch Hook');
  const [hookUrl, setHookUrl] = useState('');
  const [newHookSecret, setNewHookSecret] = useState<string | null>(null);

  const [keyName, setKeyName] = useState('Zapier Integration');
  const [newPlaintextKey, setNewPlaintextKey] = useState<string | null>(null);

  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errMsg, setErrMsg] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    let active = true;
    listIntegrationsAction().then((res) => {
      if (!active || !res.success) return;
      setWebhooks(res.webhooks);
      setApiKeys(res.apiKeys);
    });
    return () => {
      active = false;
    };
  }, []);

  const copyOnce = async (val: string, label: string) => {
    await navigator.clipboard.writeText(val);
    setCopiedKey(label);
    setTimeout(() => setCopiedKey(null), 2200);
  };

  const handleCreateWebhook = (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMsg(null);
    setErrMsg(null);
    setNewHookSecret(null);

    startTransition(async () => {
      const res = await createWebhookAction({ name: hookName, targetUrl: hookUrl });
      if (!res.success || !res.webhook) {
        setErrMsg(res.error || 'تعذر حفظ الـ Webhook.');
        return;
      }
      setWebhooks((prev) => [res.webhook!, ...prev]);
      setNewHookSecret(res.signingSecret || null);
      setHookUrl('');
      setStatusMsg('تم إنشاء الـ Webhook وحمايته بتوقيع HMAC بنجاح.');
    });
  };

  const handleTestWebhook = (id: string) => {
    setStatusMsg(null);
    setErrMsg(null);
    startTransition(async () => {
      const res = await testWebhookAction(id);
      if (!res.success) {
        setErrMsg(res.error || 'فشل إرسال اختبار الـ Webhook.');
        return;
      }
      setWebhooks((prev) =>
        prev.map((h) =>
          h.id === id
            ? { ...h, last_status_code: res.statusCode ?? 200, last_triggered_at: new Date().toISOString() }
            : h
        )
      );
      setStatusMsg(`تم إرسال إشارة الاختبار بنجاح (HTTP ${res.statusCode ?? 200}).`);
    });
  };

  const handleDeleteWebhook = (id: string) => {
    startTransition(async () => {
      const res = await deleteWebhookAction(id);
      if (res.success) {
        setWebhooks((prev) => prev.filter((h) => h.id !== id));
      }
    });
  };

  const handleCreateApiKey = (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMsg(null);
    setErrMsg(null);
    setNewPlaintextKey(null);

    startTransition(async () => {
      const res = await createApiKeyAction({ name: keyName });
      if (!res.success || !res.apiKey) {
        setErrMsg(res.error || 'تعذر إنشاء مفتاح الـ API.');
        return;
      }
      setApiKeys((prev) => [res.apiKey!, ...prev]);
      setNewPlaintextKey(res.plaintextKey || null);
      setStatusMsg('تم توليد مفتاح الـ API — احفظه الآن لأنه لن يظهر مرة أخرى.');
    });
  };

  const handleRevokeKey = (id: string) => {
    startTransition(async () => {
      const res = await revokeApiKeyAction(id);
      if (res.success) {
        setApiKeys((prev) =>
          prev.map((k) => (k.id === id ? { ...k, revoked_at: new Date().toISOString() } : k))
        );
      }
    });
  };

  return (
    <section className="kuwi-glass rounded-3xl p-5 sm:p-6 flex flex-col gap-5">
      <div className="flex items-start gap-3">
        <span className="w-10 h-10 rounded-2xl bg-[#7C3AED]/25 border border-[#7C3AED]/45 text-[#C8FF2E] flex items-center justify-center shrink-0">
          <GlobeIcon size={18} />
        </span>
        <div>
          <h3 className="text-base font-black text-white">
            الربط البرمجي Webhooks + REST API (جاهز لـ Zapier)
          </h3>
          <p className="text-xs text-[#C8C8D6] mt-0.5 leading-relaxed">
            استقبل العملاء الجدد تلقائياً على Zapier أو Make عبر Webhooks موقّعة بـ HMAC-SHA256، أو اسحب بياناتك من{' '}
            <code className="font-mono text-[#C8FF2E]" dir="ltr">
              /api/v1/leads
            </code>{' '}
            و{' '}
            <code className="font-mono text-[#C8FF2E]" dir="ltr">
              /api/v1/analytics
            </code>
            .
          </p>
        </div>
      </div>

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

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Outbound Webhooks */}
        <div className="p-4 rounded-2xl bg-white/[0.04] border border-white/10 flex flex-col gap-3.5">
          <h4 className="text-sm font-black text-white">1. Webhooks (Zapier Catch Hook)</h4>
          <form onSubmit={handleCreateWebhook} className="flex flex-col gap-2.5">
            <input
              type="text"
              value={hookName}
              onChange={(e) => setHookName(e.target.value)}
              placeholder="اسم الربط"
              className="w-full min-h-[44px] px-3.5 text-xs kuwi-input"
            />
            <input
              type="url"
              required
              dir="ltr"
              value={hookUrl}
              onChange={(e) => setHookUrl(e.target.value)}
              placeholder="https://hooks.zapier.com/hooks/catch/..."
              className="w-full min-h-[44px] px-3.5 text-xs font-mono text-left kuwi-input"
            />
            <button
              type="submit"
              disabled={isPending}
              className="min-h-[44px] px-4 py-2 kuwi-cta-violet rounded-xl text-xs cursor-pointer self-start"
            >
              إضافة Webhook
            </button>
          </form>

          {newHookSecret && (
            <div className="p-3 rounded-xl bg-[#C8FF2E]/10 border border-[#C8FF2E]/45 flex flex-col gap-1.5">
              <span className="text-[11px] font-bold text-[#C8FF2E]">
                مفتاح توقيع HMAC (احفظه الآن):
              </span>
              <div className="flex items-center justify-between gap-2">
                <code className="text-xs font-mono text-white truncate" dir="ltr">
                  {newHookSecret}
                </code>
                <button
                  type="button"
                  onClick={() => copyOnce(newHookSecret, 'secret')}
                  className="min-h-[36px] px-2.5 rounded-lg bg-white/10 text-xs font-bold text-white shrink-0 cursor-pointer"
                >
                  {copiedKey === 'secret' ? 'تم النسخ' : 'نسخ'}
                </button>
              </div>
            </div>
          )}

          {webhooks.map((hook) => (
            <div
              key={hook.id}
              className="p-3 rounded-xl bg-white/[0.03] border border-white/10 flex flex-col gap-2 text-xs"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-white truncate">{hook.name}</span>
                {hook.last_status_code !== null && (
                  <span className="font-mono text-[11px] text-[#C8FF2E]">
                    HTTP {hook.last_status_code}
                  </span>
                )}
              </div>
              <div className="text-[11px] font-mono text-[#9A9AB0] truncate" dir="ltr">
                {hook.target_url}
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleTestWebhook(hook.id)}
                  className="min-h-[36px] px-3 py-1 rounded-lg bg-white/10 text-white font-bold cursor-pointer"
                >
                  اختبار فوري
                </button>
                <button
                  type="button"
                  onClick={() => handleDeleteWebhook(hook.id)}
                  className="min-h-[36px] px-3 py-1 rounded-lg bg-rose-500/15 text-rose-200 font-bold cursor-pointer"
                >
                  حذف
                </button>
              </div>
            </div>
          ))}
        </div>

        {/* Bearer API Keys */}
        <div className="p-4 rounded-2xl bg-white/[0.04] border border-white/10 flex flex-col gap-3.5">
          <h4 className="text-sm font-black text-white">2. مفاتيح REST API (Bearer Token)</h4>
          <form onSubmit={handleCreateApiKey} className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              required
              value={keyName}
              onChange={(e) => setKeyName(e.target.value)}
              placeholder="اسم التطبيق أو التكامل"
              className="flex-1 min-h-[44px] px-3.5 text-xs kuwi-input"
            />
            <button
              type="submit"
              disabled={isPending}
              className="min-h-[44px] px-4 py-2 kuwi-cta-lime rounded-xl text-xs cursor-pointer shrink-0"
            >
              توليد مفتاح جديد
            </button>
          </form>

          {newPlaintextKey && (
            <div className="p-3 rounded-xl bg-[#C8FF2E]/10 border border-[#C8FF2E]/45 flex flex-col gap-2">
              <span className="text-[11px] font-bold text-[#C8FF2E]">
                مفتاحك السري (يُعرض مرة واحدة فقط):
              </span>
              <div className="flex items-center justify-between gap-2">
                <code className="text-xs font-mono text-white truncate" dir="ltr">
                  {newPlaintextKey}
                </code>
                <button
                  type="button"
                  onClick={() => copyOnce(newPlaintextKey, 'apikey')}
                  className="min-h-[36px] px-3 rounded-lg bg-white/15 text-xs font-bold text-white inline-flex items-center gap-1 shrink-0 cursor-pointer"
                >
                  {copiedKey === 'apikey' ? <CheckIcon size={13} /> : <CopyIcon size={13} />}
                  <span>{copiedKey === 'apikey' ? 'تم النسخ' : 'نسخ'}</span>
                </button>
              </div>
            </div>
          )}

          {apiKeys.map((k) => (
            <div
              key={k.id}
              className="p-3 rounded-xl bg-white/[0.03] border border-white/10 flex items-center justify-between gap-2 text-xs"
            >
              <div className="min-w-0">
                <div className="font-bold text-white truncate">{k.name}</div>
                <div className="text-[11px] font-mono text-[#9A9AB0]" dir="ltr">
                  {k.key_prefix}...
                </div>
              </div>
              {k.revoked_at ? (
                <span className="px-2.5 py-1 rounded-full bg-rose-500/15 text-rose-200 text-[11px] font-bold">
                  ملغي
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => handleRevokeKey(k.id)}
                  className="min-h-[36px] px-3 py-1 rounded-lg bg-white/10 hover:bg-rose-500/20 text-white font-bold cursor-pointer"
                >
                  إلغاء المفتاح
                </button>
              )}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
