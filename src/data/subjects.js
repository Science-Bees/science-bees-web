import demoPricing from '../../Data/pricing.json';

export const DEFAULT_PRICING = {
  ...demoPricing,
};

export const HS_EXTRA_SUBJECT_PRICE = 250;
export const HS_PROMOTION_PRICES = {
  twoSubjects: 450,
  firstThreeSubjects: 600,
};
export const TUTOR_COMMISSION_RATE = 0.85;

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

export const SUBJECT_COLORS = {
  HS: {
    Mathematics: '220 167 72',
    'Physical Sciences': '77 139 194',
    'Life Sciences': '82 153 112',
    Geography: '60 145 151',
    Accounting: '132 107 177',
    'Business Studies': '208 128 76',
  },
  UNI: {
    Informatics: '215 160 68',
    'Computer Science': '82 132 191',
    Mathematics: '220 167 72',
    Chemistry: '68 151 126',
  },
};
