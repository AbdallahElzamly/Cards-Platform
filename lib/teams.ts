import {
  CardWithDetails,
  TeamRole,
  parseSocialLinks,
} from '@/types/smart-cards';

export type TeamPermissionAction =
  | 'manage_members'
  | 'edit_templates'
  | 'assign_cards'
  | 'view_analytics'
  | 'edit_own_card';

const ROLE_PERMISSIONS: Record<TeamRole, Record<TeamPermissionAction, boolean>> = {
  owner: {
    manage_members: true,
    edit_templates: true,
    assign_cards: true,
    view_analytics: true,
    edit_own_card: true,
  },
  admin: {
    manage_members: true,
    edit_templates: true,
    assign_cards: true,
    view_analytics: true,
    edit_own_card: true,
  },
  member: {
    manage_members: false,
    edit_templates: false,
    assign_cards: false,
    view_analytics: true,
    edit_own_card: true,
  },
  viewer: {
    manage_members: false,
    edit_templates: false,
    assign_cards: false,
    view_analytics: true,
    edit_own_card: false,
  },
};

export function canPerformTeamAction(role: TeamRole | null | undefined, action: TeamPermissionAction): boolean {
  if (!role || !(role in ROLE_PERMISSIONS)) return false;
  return Boolean(ROLE_PERMISSIONS[role][action]);
}

export function getTeamRoleLabelAr(role: TeamRole): string {
  if (role === 'owner') return 'مالك الفريق';
  if (role === 'admin') return 'مدير';
  if (role === 'member') return 'عضو';
  return 'مشاهد فقط';
}

export interface TeamMemberPerf {
  cardId: string;
  code: string;
  slug: string | null;
  memberName: string;
  jobTitle: string | null;
  scans: number;
  nfcTaps: number;
  qrScans: number;
  leads: number;
}

export interface TeamAnalyticsSummary {
  totalMembersCards: number;
  totalScans: number;
  totalNfcTaps: number;
  totalQrScans: number;
  totalLeads: number;
  conversionRate: number;
  leaderboard: TeamMemberPerf[];
}

export function aggregateTeamAnalytics(cards: CardWithDetails[]): TeamAnalyticsSummary {
  let totalScans = 0;
  let totalNfcTaps = 0;
  let totalQrScans = 0;
  let totalLeads = 0;

  const leaderboard: TeamMemberPerf[] = cards.map((c) => {
    const scans = c.scan_count || 0;
    const rawScans = c.rawAnalytics?.scans || [];
    let nfcTaps = 0;
    let qrScans = 0;
    for (const s of rawScans) {
      if (s.source === 'nfc') nfcTaps++;
      else if (s.source === 'qr') qrScans++;
    }
    const leads = c.leads?.length || 0;

    totalScans += scans;
    totalNfcTaps += nfcTaps;
    totalQrScans += qrScans;
    totalLeads += leads;

    const socials = parseSocialLinks(c.business_card?.social_links);
    const memberName =
      c.business_card?.full_name ||
      socials.profile_label ||
      `كارت ${c.code}`;

    return {
      cardId: c.id,
      code: c.code,
      slug: c.business_card?.slug || null,
      memberName,
      jobTitle: c.business_card?.job_title || null,
      scans,
      nfcTaps,
      qrScans,
      leads,
    };
  });

  leaderboard.sort((a, b) => b.scans - a.scans || b.leads - a.leads);

  const conversionRate =
    totalScans > 0 ? Math.round((totalLeads / totalScans) * 1000) / 10 : 0;

  return {
    totalMembersCards: cards.length,
    totalScans,
    totalNfcTaps,
    totalQrScans,
    totalLeads,
    conversionRate,
    leaderboard,
  };
}
