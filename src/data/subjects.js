import demoPricing from '../../Data/pricing.json';
import demoTeamAccounts from '../../Data/teamAccounts.json';

export const DEFAULT_PRICING = {
  ...demoPricing,
};

export const HS_EXTRA_SUBJECT_PRICE = 250;
export const HS_PROMOTION_PRICES = {
  twoSubjects: 450,
  firstThreeSubjects: 600,
};
export const TUTOR_COMMISSION_RATE = 0.85;
export const ADMIN_WHATSAPP = '27613703836'; // +27 61 370 3836

export const HS_GRADES = ['Grade 10', 'Grade 11', 'Grade 12'];

export const HS_FREQUENCIES = [
  'Once a week',
  'Twice a week',
  'Three or more times a week',
  'Ad hoc (when needed)',
];

export const HS_GOALS = [
  'Catching up on missed work',
  'Exam/Test preparation',
  'Improving my overall grade',
  'General homework assistance',
];

export const HS_AVAILABILITY = [
  'Weekday Mornings',
  'Weekday Afternoons',
  'Weekday Evenings',
  'Weekends',
];

export const SUBJECTS = {
  HS: [
    'Mathematics',
    'Physical Sciences',
    'Life Sciences',
    'Geography',
    'Accounting',
    'Business Studies',
  ],
  UNI: [
    'Informatics',
    'Computer Science',
    'Mathematics',
    'Chemistry',
  ],
};

export const TEAM_ACCOUNTS = demoTeamAccounts;