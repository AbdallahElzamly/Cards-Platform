'use server';

import { revalidatePath } from 'next/cache';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { consumeRateLimit } from '@/lib/rate-limit';
import { checkAccountLevelFeaturePermission } from '@/lib/permissions-service';
import {
  isMeetingNotesFeatureEnabled,
  summarizeMeetingTranscript,
} from '@/lib/meeting-notes';
import { MeetingNoteRecord } from '@/types/smart-cards';

export async function listMeetingNotesAction(): Promise<{
  success: boolean;
  enabled: boolean;
  notes: MeetingNoteRecord[];
}> {
  if (!isMeetingNotesFeatureEnabled()) {
    return { success: false, enabled: false, notes: [] };
  }

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { success: false, enabled: true, notes: [] };
  }

  try {
    const res = await supabaseAdmin
      .from('meeting_notes')
      .select('*')
      .eq('owner_id', user.id)
      .order('created_at', { ascending: false })
      .limit(15);

    if (!res.error && res.data) {
      return { success: true, enabled: true, notes: res.data as MeetingNoteRecord[] };
    }
  } catch {
    // Graceful fallback before Phase 4 migration
  }

  return { success: true, enabled: true, notes: [] };
}

export async function createMeetingNoteAction(payload: {
  cardId?: string;
  title: string;
  transcriptText: string;
  consentConfirmed: boolean;
}): Promise<{
  success: boolean;
  error?: string;
  note?: MeetingNoteRecord;
}> {
  if (!isMeetingNotesFeatureEnabled()) {
    return {
      success: false,
      error: 'ميزة ملاحظات الاجتماعات معطلة افتراضياً لحماية الخصوصية.',
    };
  }

  if (payload.consentConfirmed !== true) {
    return {
      success: false,
      error: 'يجب تأكيد موافقة جميع أطراف الاجتماع على تلخيص النص قبل المتابعة.',
    };
  }

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { success: false, error: 'يجب تسجيل الدخول أولاً.' };
  }

  const permGate = await checkAccountLevelFeaturePermission({
    userId: user.id,
    userEmail: user.email,
    featureKey: 'meeting_notes',
    cardId: payload.cardId || null,
  });
  if (!permGate.allowed) {
    return {
      success: false,
      error: permGate.reasonAr || 'ملاحظات الاجتماعات السريعة غير مفعّلة في باقتك الحالية.',
    };
  }

  const rate = await consumeRateLimit({
    scope: 'meeting_notes_user',
    targetId: user.id,
    maxRequests: 20,
    windowSeconds: 3600,
  });
  if (!rate.allowed) {
    return { success: false, error: 'تم تسجيل ملاحظات كثيرة مؤخراً. حاول لاحقاً.' };
  }

  const title = (payload.title || '').trim().slice(0, 100);
  const transcriptText = (payload.transcriptText || '').trim().slice(0, 4000);
  if (title.length < 2 || transcriptText.length < 10) {
    return { success: false, error: 'يرجى إدخال عنوان ونص الاجتماع (10 أحرف على الأقل).' };
  }

  const summarized = await summarizeMeetingTranscript(transcriptText);
  const nowIso = new Date().toISOString();

  const fallbackNote: MeetingNoteRecord = {
    id: `note-${Date.now()}`,
    owner_id: user.id,
    card_id: payload.cardId || null,
    title,
    consent_confirmed: true,
    consent_confirmed_at: nowIso,
    transcript_text: transcriptText,
    summary_text: summarized.summaryText,
    action_items: summarized.actionItems,
    created_at: nowIso,
  };

  try {
    const res = await supabaseAdmin
      .from('meeting_notes')
      .insert({
        owner_id: user.id,
        card_id: payload.cardId || null,
        title,
        consent_confirmed: true,
        consent_confirmed_at: nowIso,
        transcript_text: transcriptText,
        summary_text: summarized.summaryText,
        action_items: summarized.actionItems,
      })
      .select('*')
      .single();

    if (!res.error && res.data) {
      revalidatePath('/dashboard');
      return { success: true, note: res.data as MeetingNoteRecord };
    }
  } catch {
    // Graceful fallback before Phase 4 migration
  }

  return { success: true, note: fallbackNote };
}

export async function deleteMeetingNoteAction(noteId: string): Promise<{
  success: boolean;
  error?: string;
}> {
  if (!isMeetingNotesFeatureEnabled()) {
    return { success: false, error: 'هذه الميزة غير مفعّلة.' };
  }

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { success: false, error: 'يجب تسجيل الدخول أولاً.' };
  }

  if (noteId.startsWith('note-')) {
    return { success: true };
  }

  try {
    await supabaseAdmin
      .from('meeting_notes')
      .delete()
      .eq('id', noteId)
      .eq('owner_id', user.id);

    revalidatePath('/dashboard');
    return { success: true };
  } catch {
    return { success: false, error: 'تعذر حذف الملاحظة.' };
  }
}
