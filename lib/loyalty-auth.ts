import 'server-only';
import { isSuperAdminEmail } from '@/lib/admin-auth';

export const LOYALTY_MERCHANT_ROLES = new Set([
  'restaurant',
  'merchant',
  'business',
  'loyalty_merchant',
  'admin',
]);

export interface LoyaltyRoleUserLike {
  email?: string | null;
  app_metadata?: Record<string, unknown> | null;
  user_metadata?: Record<string, unknown> | null;
}

/**
 * Strict server-side authorization gate for Restaurant / Cafe / Business Loyalty tools.
 * Never grants access to individual signups (even if a legacy loyalty row carries their owner_id).
 */
export function hasMerchantLoyaltyRole(
  user: LoyaltyRoleUserLike | null | undefined
): boolean {
  if (!user) return false;
  if (isSuperAdminEmail(user.email)) return true;

  const appRole =
    typeof user.app_metadata?.role === 'string'
      ? user.app_metadata.role.trim().toLowerCase()
      : '';
  const userRole =
    typeof user.user_metadata?.role === 'string'
      ? user.user_metadata.role.trim().toLowerCase()
      : '';
  const accountKind =
    typeof user.user_metadata?.account_kind === 'string'
      ? user.user_metadata.account_kind.trim().toLowerCase()
      : '';

  if (appRole === 'individual' || accountKind === 'individual') {
    return false;
  }

  return (
    LOYALTY_MERCHANT_ROLES.has(appRole) ||
    LOYALTY_MERCHANT_ROLES.has(userRole) ||
    LOYALTY_MERCHANT_ROLES.has(accountKind)
  );
}
