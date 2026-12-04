export interface OwnershipCardRef {
  id: string;
  owner_id: string | null;
  batch_name: string | null;
  status: string;
  target_locked?: boolean | null;
}

export interface OwnershipActorContext {
  actorUserId: string;
  actorEmail?: string | null;
  isSuperAdmin: boolean;
  isCompanyManager?: boolean;
}

export function canActorViewCard(actor: OwnershipActorContext, card: OwnershipCardRef): boolean {
  if (actor.isSuperAdmin) return true;
  if (card.owner_id && card.owner_id === actor.actorUserId) return true;
  if (actor.isCompanyManager && card.batch_name && card.batch_name !== 'SELF_INDIVIDUAL') {
    return true;
  }
  return false;
}

export function canActorEditCardTarget(
  actor: OwnershipActorContext,
  card: OwnershipCardRef
): { allowed: boolean; reason?: string } {
  if (actor.isSuperAdmin) {
    return { allowed: true };
  }

  if (!canActorViewCard(actor, card)) {
    return { allowed: false, reason: 'غير مصرح لك بتعديل هذا الكارت.' };
  }

  if (card.status === 'suspended') {
    return { allowed: false, reason: 'هذا الكارت موقوف من الإدارة.' };
  }

  if (card.target_locked) {
    return {
      allowed: false,
      reason: 'تم قفل تعديل الوجهة من الإدارة العليا. تواصل مع الدعم لفتح التعديل.',
    };
  }

  return { allowed: true };
}

export function canActorReportBrokenCard(
  actor: OwnershipActorContext,
  card: OwnershipCardRef
): { allowed: boolean; reason?: string } {
  if (actor.isSuperAdmin) return { allowed: true };
  if (!canActorViewCard(actor, card)) {
    return { allowed: false, reason: 'غير مصرح لك بالإبلاغ عن هذا الكارت.' };
  }
  return { allowed: true };
}
