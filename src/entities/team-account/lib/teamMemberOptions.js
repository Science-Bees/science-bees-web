export const TEAM_HONORIFIC_TITLES = ['Mr', 'Mrs', 'Ms', 'Miss', 'Dr', 'Prof'];

export const STAFF_ROLE_OPTIONS = [
  {
    value: 'SupaDirector',
    label: 'Director',
    defaultDepartment: 'Executive',
  },
  {
    value: 'AcademicHead',
    label: 'Head of Academics',
    defaultDepartment: 'Academics',
  },
  {
    value: 'OperationsManager',
    label: 'Operations Manager',
    defaultDepartment: 'Operations',
  },
  {
    value: 'WellnessWelfare',
    label: 'Head of Social and Welfare',
    defaultDepartment: 'Social and Welfare',
  },
  {
    value: 'FinancialOfficer',
    label: 'Financial Officer',
    defaultDepartment: 'Finance',
  },
  {
    value: 'MarketingHead',
    label: 'Head of Marketing',
    defaultDepartment: 'Marketing',
  },
  {
    value: 'SupportingRole',
    label: 'Supporting Role',
    defaultDepartment: '',
  },
];

export const TEAM_DEPARTMENT_OPTIONS = [
  'Social and Welfare',
  'Marketing',
  'Academics',
  'Finance',
  'Operations',
  'Executive',
];

const SUPPORTING_ROLE_DEPARTMENTS = [
  'Social and Welfare',
  'Marketing',
  'Academics',
  'Finance',
];

const DEPARTMENT_BY_ROLE = Object.fromEntries(
  STAFF_ROLE_OPTIONS
    .filter((option) => option.value !== 'SupportingRole')
    .map((option) => [option.value, option.defaultDepartment]),
);

const JOB_TITLE_BY_ASSIGNMENT = {
  'SupaDirector|Executive': 'Director',
  'OperationsManager|Operations': 'Operations Manager',
  'FinancialOfficer|Finance': 'Financial Officer',
  'WellnessWelfare|Social and Welfare': 'Head of Social and Welfare',
  'MarketingHead|Marketing': 'Head of Marketing',
  'AcademicHead|Academics': 'Head of Academics',
  'SupportingRole|Social and Welfare': 'Tutor Welfare Coordinator',
  'SupportingRole|Marketing': 'Marketing & Outreach Coordinator',
  'SupportingRole|Academics': 'Academic Coordinator / Assessment Lead',
  'SupportingRole|Finance': 'Finance & Bookkeeping Assistant',
};

export const TEAM_MEMBER_STATUS_OPTIONS = ['Active', 'Inactive'];
export const TUTOR_PROFILE_STATUS_OPTIONS = ['Active', 'Inactive'];

export const SOUTH_AFRICAN_PROVINCE_OPTIONS = [
  'Eastern Cape',
  'Free State',
  'Gauteng',
  'KwaZulu-Natal',
  'Limpopo',
  'Mpumalanga',
  'North West',
  'Northern Cape',
  'Western Cape',
];

export function normalizeTeamDepartment(value) {
  const normalized = value?.trim().toLowerCase();
  if (normalized === 'social & welfare' || normalized === 'wellness & welfare') {
    return 'Social and Welfare';
  }

  return TEAM_DEPARTMENT_OPTIONS.find(
    (department) => department.toLowerCase() === normalized,
  ) || '';
}

export function normalizeTeamRole(value) {
  const normalized = value?.replace(/[-_\s]/g, '').toLowerCase();
  const aliases = {
    supaadmin: 'SupaDirector',
    director: 'SupaDirector',
    generalstaff: 'SupportingRole',
    generalstaffmember: 'SupportingRole',
  };
  return aliases[normalized] || STAFF_ROLE_OPTIONS.find(
    (option) => option.value.toLowerCase() === normalized,
  )?.value || '';
}

export function getAllowedDepartments(role) {
  const normalizedRole = normalizeTeamRole(role);
  if (normalizedRole === 'SupportingRole') return SUPPORTING_ROLE_DEPARTMENTS;
  const department = DEPARTMENT_BY_ROLE[normalizedRole];
  return department ? [department] : [];
}

export function getAllowedJobTitles(role, department) {
  const normalizedRole = normalizeTeamRole(role);
  const normalizedDepartment = normalizeTeamDepartment(department);
  const title = JOB_TITLE_BY_ASSIGNMENT[`${normalizedRole}|${normalizedDepartment}`];
  return title ? [title] : [];
}
