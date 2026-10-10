import {
  Activity, AlertTriangle, BarChart3, Briefcase, Building2, Columns3, Cpu, CreditCard, Download, FileText, Gauge, History,
  Home, ListChecks, Lock, ScrollText, Settings, Shield, SquareCheck, UserCog, Users,
  type LucideIcon,
} from 'lucide-react';

export type PortalId = 'platform' | 'admin' | 'recruiter' | 'evaluator' | 'candidate';

export interface NavItem { label: string; path: string; icon: LucideIcon }
export interface NavGroup { heading: string; items: NavItem[] }

/** Menus only shape navigation. Real permission checks happen on the API (THREAT_MODEL TB2). Order follows the approved designs (V3). */
export const staffNav: Record<Exclude<PortalId, 'candidate'>, NavGroup[]> = {
  recruiter: [
    {
      heading: 'Workspace',
      items: [
        { label: 'Overview', path: 'overview', icon: Home },
        { label: 'Jobs', path: 'jobs', icon: Briefcase },
        { label: 'Candidates', path: 'candidates', icon: Users },
        { label: 'Sessions', path: 'sessions', icon: Activity },
        { label: 'Flow board', path: 'flow', icon: Columns3 },
        { label: 'Reviews', path: 'reviews', icon: SquareCheck },
        { label: 'Decision briefs', path: 'briefs', icon: FileText },
        { label: 'Signal health', path: 'signal-health', icon: BarChart3 },
      ],
    },
    {
      heading: 'Setup',
      items: [{ label: 'Settings', path: 'settings', icon: Settings }],
    },
  ],
  evaluator: [
    {
      heading: 'Workspace',
      items: [
        { label: 'Review queue', path: 'queue', icon: ListChecks },
        { label: 'My history', path: 'history', icon: History },
      ],
    },
  ],
  admin: [
    {
      heading: 'Admin',
      items: [
        { label: 'Team', path: 'team', icon: UserCog },
        { label: 'Policies', path: 'policies', icon: Shield },
        { label: 'Audit log', path: 'audit', icon: ScrollText },
        { label: 'Billing', path: 'billing', icon: CreditCard },
        { label: 'Settings', path: 'settings', icon: Settings },
      ],
    },
  ],
  platform: [
    {
      heading: 'Platform',
      items: [
        { label: 'Companies', path: 'companies', icon: Building2 },
        { label: 'AI models', path: 'models', icon: Cpu },
        { label: 'Security', path: 'security', icon: Lock },
        { label: 'Incidents', path: 'incidents', icon: AlertTriangle },
        { label: 'Audit exports', path: 'audit-exports', icon: Download },
        { label: 'Status page', path: 'status', icon: Gauge },
      ],
    },
  ],
};

export const candidateNav: NavItem[] = [
  { label: 'My invitations', path: 'invitations', icon: Home },
  { label: 'Status', path: 'status', icon: Activity },
  { label: 'Privacy', path: 'privacy', icon: Shield },
  { label: 'Profile', path: 'profile', icon: UserCog },
];

export const portalLabel: Record<Exclude<PortalId, 'candidate'>, string> = {
  recruiter: 'Recruiter',
  evaluator: 'Evaluator',
  admin: 'Owner',
  platform: 'Platform admin',
};
