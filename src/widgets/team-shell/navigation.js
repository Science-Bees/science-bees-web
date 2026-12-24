import {
  BookOpen,
  Building2,
  CalendarDays,
  ClipboardCheck,
  ClipboardList,
  CreditCard,
  FileSearch,
  HeartPulse,
  LayoutDashboard,
  Link2,
  Megaphone,
  PiggyBank,
  Settings2,
  ShieldCheck,
  Users,
} from 'lucide-react';

function withProfileSettings(groups) {
  return [
    ...groups,
    {
      id: 'account',
      label: 'Account',
      items: [
        { id: 'profile-settings', label: 'Profile settings', icon: Settings2 },
      ],
    },
  ];
}

const TUTOR_APPLICATION_NAV = {
  id: 'tutor-application-group',
  label: 'Tutor Application',
  icon: Users,
  children: [
    { id: 'tutor-applications', label: 'Applications', icon: ClipboardList },
    { id: 'tutor-assessments', label: 'Assessments', icon: ClipboardCheck },
    { id: 'tutor-interview-scheduling', label: 'Interview scheduling', icon: CalendarDays },
    { id: 'tutor-interview-rooms', label: 'Shared meeting rooms', icon: CalendarDays },
    { id: 'tutor-groups', label: 'Groups', icon: BookOpen },
  ],
};

const SUPA_ADMIN_NAV = [
  {
    id: 'overview',
    label: 'Overview',
    items: [
      { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    ],
  },
  {
    id: 'team',
    label: 'Team',
    items: [
      { id: 'team', label: 'Team Members', icon: Users },
      TUTOR_APPLICATION_NAV,
      { id: 'tutor-whatsapp-groups', label: 'Class links', icon: Link2 },
      { id: 'tutor-availability-overview', label: 'Tutor schedules', icon: CalendarDays },
      { id: 'course-offerings', label: 'Course Offerings', icon: BookOpen },
      { id: 'payment-verification', label: 'Payment verification', icon: CreditCard },
    ],
  },
  {
    id: 'organization',
    label: 'Organization',
    items: [
      { id: 'company-info', label: 'Company Info', icon: Building2 },
      { id: 'price-settings', label: 'Price settings', icon: CreditCard },
    ],
  },
  {
    id: 'system',
    label: 'System',
    items: [
      { id: 'workflow-experiments', label: 'Workflow experiments', icon: ClipboardList },
      { id: 'audit-logs', label: 'System Audit Logs', icon: FileSearch },
    ],
  },
];

const OPERATIONS_NAV = [
  {
    id: 'overview',
    label: 'Operations',
    items: [
      { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
      { id: 'team', label: 'Team Members', icon: Users },
      { id: 'course-offerings', label: 'Course Offerings', icon: BookOpen },
      { id: 'payment-verification', label: 'Payment verification', icon: CreditCard },
      { id: 'tutor-whatsapp-groups', label: 'Class links', icon: Link2 },
      { id: 'tutor-groups', label: 'Tutor groups', icon: BookOpen },
      { id: 'tutor-availability-overview', label: 'Tutor schedules', icon: CalendarDays },
    ],
  },
  {
    id: 'system',
    label: 'System',
    items: [
      { id: 'session-delivery-logs', label: 'Session-delivery logs', icon: ClipboardCheck },
      { id: 'audit-logs', label: 'System Audit Logs', icon: FileSearch },
    ],
  },
];

const ROLE_NAV = {
  tutor: [
    { id: 'dashboard', label: 'Tutor Dashboard', icon: LayoutDashboard },
    { id: 'tutor-sessions', label: 'My Sessions', icon: BookOpen },
    { id: 'tutor-availability', label: 'Availability', icon: CalendarDays },
  ],
  academics: [
    { id: 'dashboard', label: 'Academic Dashboard', icon: LayoutDashboard },
    { id: 'registrations', label: 'Registrations', icon: ClipboardList },
    TUTOR_APPLICATION_NAV,
    { id: 'tutor-availability-overview', label: 'Tutor schedules', icon: CalendarDays },
    { id: 'course-offerings', label: 'Course Offerings', icon: BookOpen },
  ],
  finance: [
    {
      id: 'overview',
      label: 'Overview',
      items: [
        { id: 'dashboard', label: 'Finance Dashboard', icon: LayoutDashboard },
      ],
    },
    {
      id: 'finance',
      label: 'Finance',
      items: [
        { id: 'finances', label: 'Finances', icon: CreditCard },
        { id: 'payment-verification', label: 'Payment verification', icon: CreditCard },
        { id: 'payouts', label: 'Payouts', icon: Users },
        { id: 'budgets', label: 'Department Budgets', icon: PiggyBank },
        { id: 'snapshots', label: 'Monthly Snapshots', icon: FileSearch },
      ],
    },
    {
      id: 'administration',
      label: 'Administration',
      items: [
        { id: 'team', label: 'Team Members', icon: Users },
        { id: 'bank-change-requests', label: 'Bank change requests', icon: ShieldCheck },
      ],
    },
  ],
  marketing: [
    { id: 'dashboard', label: 'Marketing Dashboard', icon: LayoutDashboard },
    { id: 'marketing', label: 'Marketing', icon: Megaphone },
  ],
  wellness: [
    { id: 'dashboard', label: 'Wellness Dashboard', icon: LayoutDashboard },
    { id: 'welfare', label: 'Welfare', icon: HeartPulse },
  ],
};

export function getTeamNavigation(portalScope, role, department) {
  if (portalScope === 'supa_admin') return withProfileSettings(SUPA_ADMIN_NAV);
  if (portalScope === 'operations') return withProfileSettings(OPERATIONS_NAV);
  if (role === 'supporting_role') {
    const items = [{ id: 'dashboard', label: 'Department Dashboard', icon: LayoutDashboard }];
    if (department?.trim().toLowerCase() === 'finance') {
      items.push({ id: 'team', label: 'Team Members', icon: Users });
    }
    return withProfileSettings([{
      id: 'department',
      label: 'Department',
      items,
    }]);
  }
  const items = ROLE_NAV[portalScope] || [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  ];
  if (portalScope === 'finance') return withProfileSettings(items);
  return withProfileSettings([{ id: 'workspace', label: 'Workspace', items }]);
}
