export interface MeetingSummaryResult {
  summaryText: string;
  actionItems: string[];
  provider: 'gemini' | 'template';
}

/**
 * Strictly OFF by default (`false`). Enabled ONLY when the operator explicitly
 * sets FEATURE_AI_MEETING_NOTES=true (server) or NEXT_PUBLIC_FEATURE_AI_MEETING_NOTES=true (client).
 */
export function isMeetingNotesFeatureEnabled(): boolean {
  return (
    process.env.FEATURE_AI_MEETING_NOTES === 'true' ||
    process.env.NEXT_PUBLIC_FEATURE_AI_MEETING_NOTES === 'true'
  );
}

export function buildDeterministicMeetingSummary(transcriptText: string): MeetingSummaryResult {
  const clean = (transcriptText || '').trim();
  const sentences = clean
    .split(/[\n.!؟]+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 6);

  const summaryText =
    sentences.slice(0, 3).join(' — ').slice(0, 400) ||
    clean.slice(0, 300) ||
    'ملخص نصي للاجتماع.';

  const actionItems = sentences
    .filter((s) => /(محتاج|لازم|سوف|هن|تأكيد|إرسال|متابعة|موعد|todo|follow|send|call|next)/i.test(s))
    .slice(0, 5);

  if (actionItems.length === 0 && sentences.length > 0) {
    actionItems.push(`متابعة النقاط المذكورة في الاجتماع (${sentences[0].slice(0, 60)}...)`);
  }

  return {
    summaryText,
    actionItems,
    provider: 'template',
  };
}

/**
 * Text-only summarization helper. Accepts NO audio buffers and persists NO audio.
 */
export async function summarizeMeetingTranscript(
  transcriptText: string
): Promise<MeetingSummaryResult> {
  const fallback = buildDeterministicMeetingSummary(transcriptText);
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return fallback;

  const prompt = [
    'Summarize the following meeting/call text transcript into clean Arabic JSON with keys:',
    'summaryText (string, <= 90 words) and actionItems (array of 1 to 5 short strings).',
    'Transcript:',
    transcriptText.slice(0, 3500),
  ].join('\n');

  try {
    const resp = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0.3,
            maxOutputTokens: 320,
            responseMimeType: 'application/json',
          },
        }),
      }
    );

    if (!resp.ok) return fallback;
    const json = (await resp.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const rawText = json.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
    if (!rawText) return fallback;
    const parsed = JSON.parse(rawText) as { summaryText?: string; actionItems?: string[] };
    if (!parsed.summaryText) return fallback;

    return {
      summaryText: String(parsed.summaryText).trim().slice(0, 600),
      actionItems: Array.isArray(parsed.actionItems)
        ? parsed.actionItems.map((i) => String(i).trim()).filter(Boolean).slice(0, 5)
        : fallback.actionItems,
      provider: 'gemini',
    };
  } catch {
    return fallback;
  }
}
