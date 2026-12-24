const LIVE_PRICE_FIELDS = Object.freeze({
  highSchoolSubject: 'hs1Subject',
  universityModule: 'uniPerModule',
});

export const BUSINESS_PLAN_2027 = Object.freeze({
  currency: 'ZAR',
  unitPrice: 250,
  billingPeriod: 'month',
  discountPolicy: 'No bundle discounts',
  tutorSharePercent: 85,
  tutorSharePerUnit: 212.5,
  companyPoolPercent: 15,
  companyPoolPerUnit: 37.5,
  poolAllocations: Object.freeze([
    Object.freeze({ id: 'internal-staff', label: 'Internal Staff', percent: 45, perUnit: 16.88 }),
    Object.freeze({ id: 'marketing-growth', label: 'Marketing & Growth', percent: 25, perUnit: 9.38 }),
    Object.freeze({ id: 'operations-welfare', label: 'Ops & Welfare', percent: 20, perUnit: 7.5 }),
    Object.freeze({ id: 'cash-reserve', label: 'Cash Reserve', percent: 10, perUnit: 3.75 }),
  ]),
  monthlyPoolThresholds: Object.freeze([
    Object.freeze({ subscriptions: 67, pool: 2500 }),
    Object.freeze({ subscriptions: 134, pool: 5000 }),
    Object.freeze({ subscriptions: 267, pool: 10000 }),
  ]),
  scenarios: Object.freeze({
    conservative: Object.freeze({
      capacityPercent: 60,
      revenue: 119700,
      tutorPayout: 101745,
      companyPool: 17955,
    }),
    base: Object.freeze({
      capacityPercent: 100,
      subscriptionMonths: 798,
      highSchoolSubjectMonths: 378,
      universityModuleMonths: 420,
      octoberPeak: Object.freeze({ subscriptions: 110, revenue: 27500 }),
      revenue: 199500,
      tutorPayout: 169575,
      companyPool: 29925,
    }),
    optimistic: Object.freeze({
      capacityPercent: 150,
      revenue: 299250,
      tutorPayout: 254363,
      companyPool: 44888,
    }),
  }),
  serviceLevels: Object.freeze({
    liveSessionsPerWeek: 2,
    sessionMinutes: 60,
    sessionsPerMonth: 8,
    sessionLogDeadlineHours: 24,
    payoutDayOfMonth: 5,
    renewalReminderDaysBefore: Object.freeze([8, 2]),
    minimumPastPaperQuestionsPerSession: 3,
  }),
});

const zarFormatter = new Intl.NumberFormat('en-ZA', {
  style: 'currency',
  currency: 'ZAR',
});

const SAST_TIME_ZONE = 'Africa/Johannesburg';

function toValidDate(value) {
  if (value === null || value === undefined || value === '') return null;
  const date = value instanceof Date ? value : new Date(value);
  if (!Number.isFinite(date.getTime())) {
    throw new RangeError('A valid date value is required.');
  }
  return date;
}

function getLiveAmount(pricing, field) {
  if (!pricing || !Object.prototype.hasOwnProperty.call(pricing, field)) return null;
  const amount = Number(pricing[field]);
  return Number.isFinite(amount) && amount >= 0 ? amount : null;
}

export function getBusinessPlanUnitPrices(livePricing, loaded = false) {
  if (!loaded) {
    return {
      highSchoolSubject: BUSINESS_PLAN_2027.unitPrice,
      universityModule: BUSINESS_PLAN_2027.unitPrice,
      highSchoolSource: 'target-default',
      universitySource: 'target-default',
    };
  }

  const highSchoolLive = getLiveAmount(livePricing, LIVE_PRICE_FIELDS.highSchoolSubject);
  const universityLive = getLiveAmount(livePricing, LIVE_PRICE_FIELDS.universityModule);
  const source = livePricing?.offline ? 'offline-cache' : 'pricing-api';

  return {
    highSchoolSubject: highSchoolLive ?? BUSINESS_PLAN_2027.unitPrice,
    universityModule: universityLive ?? BUSINESS_PLAN_2027.unitPrice,
    highSchoolSource: highSchoolLive === null ? 'target-default' : source,
    universitySource: universityLive === null ? 'target-default' : source,
  };
}

export function formatZar(amount) {
  const numericAmount = Number(amount);
  if (amount === null || amount === undefined || amount === '' || !Number.isFinite(numericAmount)) {
    throw new TypeError('A finite amount is required to format ZAR.');
  }
  return zarFormatter.format(numericAmount);
}

export function formatSastDate(value, options = {}) {
  const date = toValidDate(value);
  if (!date) return '';
  return new Intl.DateTimeFormat('en-ZA', {
    ...options,
    timeZone: SAST_TIME_ZONE,
    dateStyle: 'medium',
  }).format(date);
}

export function formatSastDateTime(value, options = {}) {
  const date = toValidDate(value);
  if (!date) return '';
  return new Intl.DateTimeFormat('en-ZA', {
    ...options,
    timeZone: SAST_TIME_ZONE,
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
}

export function canExportDashboardCsv(role, allowedRoles) {
  return typeof role === 'string' &&
    Array.isArray(allowedRoles) &&
    allowedRoles.includes(role);
}

function escapeCsvCell(value) {
  let text = value === null || value === undefined ? '' : String(value);
  if ('=+-@'.includes(text.trimStart()[0])) text = `'${text}`;
  return `"${text.replaceAll('"', '""')}"`;
}

export function formatDashboardCsv({
  rows,
  columns,
  role,
  allowedRoles,
  piiRoles = [],
}) {
  if (!canExportDashboardCsv(role, allowedRoles)) {
    throw new Error('This role is not authorized to export this dashboard data.');
  }
  if (!Array.isArray(rows) || !Array.isArray(columns) || columns.length === 0) {
    throw new TypeError('CSV export requires rows and at least one column.');
  }

  const mayExportPii = Array.isArray(piiRoles) && piiRoles.includes(role);
  const visibleColumns = columns.filter((column) =>
    column && typeof column.key === 'string' && (!column.pii || mayExportPii)
  );
  if (visibleColumns.length === 0) {
    throw new TypeError('CSV export has no columns available for this role.');
  }

  const header = visibleColumns.map((column) => escapeCsvCell(column.header ?? column.key));
  const body = rows.map((row) => visibleColumns.map((column) => {
    const value = typeof column.value === 'function'
      ? column.value(row)
      : row?.[column.key];
    return escapeCsvCell(value);
  }));
  return [header, ...body].map((record) => record.join(',')).join('\r\n');
}

export function downloadDashboardCsv(options) {
  const csv = formatDashboardCsv(options);
  const filename = String(options.filename || 'dashboard.csv')
    .replace(/[\\/:*?"<>|]+/g, '-')
    .replace(/\.csv$/i, '') || 'dashboard';
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `${filename}.csv`;
  anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
