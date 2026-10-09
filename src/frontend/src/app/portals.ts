import {
  Activity, AlertTriangle, BarChart3, Briefcase, Building2, Columns3, Cpu, CreditCard, Download,
  FileText, Home, Layers, ListChecks, Lock, ScrollText, Settings, Shield, SquareCheck, UserCog, Users,
  type LucideIcon,
} from 'lucide-react';

export type PortalId = 'platform' | 'admin' | 'recruiter' | 'evaluator' | 'candidate';

export interface NavItem { label: string; path: string; icon: LucideIcon }
export interface NavGroup { heading: string; items: NavItem[] }

/** Menus only shape navigation. Real permission checks happen on the API (THREAT_MODEL TB2). */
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
        { label: 'Blueprints', path: 'blueprints', icon: Layers },
        { label: 'Decision briefs', path: 'briefs', icon: FileText },
        { label: 'Signal health', path: 'signal-health', icon: BarChart3 },
      ],
    },
  ],
  evaluator: [
    {
      heading: 'Workspace',
      items: [
        { label: 'Review queue', path: 'queue', icon: SquareCheck },
        { label: 'My decisions', path: 'decisions', icon: ListChecks },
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
