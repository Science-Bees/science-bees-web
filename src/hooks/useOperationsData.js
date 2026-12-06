import { useCallback, useRef, useState } from 'react';
import { EMPTY_OPERATIONS } from '../data/operationsDefaults';
import { createUniqueId } from '../services/apiClient';
import { getOperations, saveOperations } from '../services/operations';

const operationArrays = [
  'sessionLogs',
  'studentFeedback',
  'financeTransactions',
  'staffPayouts',
  'tutorAvailability',
  'tutorPromotions',
  'approvedPromoDates',
  'marketingPromoDays',
  'resourceFiles',
  'issueReports',
  'academicResources',
  'tutorAssignments',
];

function normalizeOperations(data) {
  const source = data && typeof data === 'object' ? data : {};
  const normalized = { ...EMPTY_OPERATIONS, ...source };
  operationArrays.forEach((key) => {
    normalized[key] = Array.isArray(source[key]) ? source[key] : [];
  });
  normalized.budgets = { ...EMPTY_OPERATIONS.budgets, ...source.budgets };
  const commissionPercent = source.tutorCommissionPercent;
  const hasCommissionPercent =
    commissionPercent !== null &&
    commissionPercent !== undefined &&
    commissionPercent !== '' &&
    Number.isFinite(Number(commissionPercent));
  normalized.tutorCommissionPercent = hasCommissionPercent
    ? Number(commissionPercent)
    : EMPTY_OPERATIONS.tutorCommissionPercent;
  const companyCommissionPercent = source.companyCommissionPercent;
  normalized.companyCommissionPercent =
    companyCommissionPercent !== null &&
    companyCommissionPercent !== undefined &&
    companyCommissionPercent !== '' &&
    Number.isFinite(Number(companyCommissionPercent))
      ? Number(companyCommissionPercent)
      : EMPTY_OPERATIONS.companyCommissionPercent;
  const universityModulePrice = source.uniPerModule;
  normalized.uniPerModule =
    universityModulePrice !== null &&
    universityModulePrice !== undefined &&
    universityModulePrice !== '' &&
    Number.isFinite(Number(universityModulePrice))
      ? Number(universityModulePrice)
      : EMPTY_OPERATIONS.uniPerModule;
  return normalized;
}

function serializableOperations(data) {
  return {
    ...data,
    offline: undefined,
    resourceFiles: data.resourceFiles.map((resourceFile) => {
      const metadata = { ...resourceFile };
      delete metadata.file;
      return metadata;
    }),
  };
}

export function useOperationsData() {
  const [opsData, setOpsData] = useState(EMPTY_OPERATIONS);
  const [persistenceError, setPersistenceError] = useState('');
  const dataRef = useRef(EMPTY_OPERATIONS);
  const writeQueue = useRef(Promise.resolve());
  const activeActions = useRef(new Set());

  const loadOperations = useCallback(async (signal) => {
    const data = normalizeOperations(await getOperations(signal));
    dataRef.current = data;
    setOpsData(data);
    setPersistenceError('');
    return data;
  }, []);

  const updateOperations = useCallback((updater, actionKey = null) => {
    if (actionKey && activeActions.current.has(actionKey)) return Promise.resolve(false);
    if (actionKey) activeActions.current.add(actionKey);
    const next = normalizeOperations(updater(dataRef.current));
    dataRef.current = next;
    setOpsData(next);

    writeQueue.current = writeQueue.current
      .then(() => saveOperations(serializableOperations(next)))
      .then(() => {
        setPersistenceError('');
        return true;
      })
      .catch((error) => {
        setPersistenceError(error.message);
        return false;
      })
      .finally(() => {
        if (actionKey) activeActions.current.delete(actionKey);
      });
    return writeQueue.current;
  }, []);

  const signSessionLog = (logId) => updateOperations((prev) => ({
    ...prev,
    sessionLogs: prev.sessionLogs.map((log) =>
      log.id === logId ? { ...log, signedByOps: true, signedAt: new Date().toISOString() } : log
    ),
  }), `session-sign:${logId}`);

  const addSessionLog = (log) => updateOperations((prev) => ({
    ...prev,
    sessionLogs: [
      { ...log, id: createUniqueId('LOG'), signedByOps: false },
      ...prev.sessionLogs,
    ],
  }), `session-add:${log.tutorId}:${log.date}:${log.sessionEndTime}`);

  const addStudentFeedback = (feedback) => updateOperations((prev) => ({
    ...prev,
    studentFeedback: [
      { ...feedback, id: createUniqueId('FB'), reviewed: false },
      ...prev.studentFeedback,
    ],
  }), `feedback-add:${feedback.studentId || feedback.studentName}:${feedback.subject}`);

  const toggleTutorAvailability = (slot) => updateOperations((prev) => {
    const exists = prev.tutorAvailability.some(
      (item) => item.tutorId === slot.tutorId && item.day === slot.day && item.startTime === slot.startTime
    );
    return {
      ...prev,
      tutorAvailability: exists
        ? prev.tutorAvailability.filter(
            (item) => !(item.tutorId === slot.tutorId && item.day === slot.day && item.startTime === slot.startTime)
          )
        : [...prev.tutorAvailability, slot],
    };
  }, `availability:${slot.tutorId}:${slot.day}:${slot.startTime}`);

  const setTutorPromotion = (promotion) => {
    const price = Number(promotion.price);
    if (!Number.isFinite(price) || price < 0) {
      throw new RangeError('Promotion price must be zero or more.');
    }
    return updateOperations((prev) => {
      const existing = prev.tutorPromotions.find((item) => item.tutorId === promotion.tutorId);
      const next = {
        ...promotion,
        id: existing?.id || createUniqueId('PROMO'),
        price,
        status: price > Number(prev.uniPerModule) ? 'Pending Finance Approval' : 'Active',
        updatedAt: new Date().toISOString(),
      };
      return {
        ...prev,
        tutorPromotions: existing
          ? prev.tutorPromotions.map((item) => (item.tutorId === promotion.tutorId ? next : item))
          : [next, ...prev.tutorPromotions],
      };
    }, `promotion:${promotion.tutorId}`);
  };

  const reviewTutorPromotion = (promotionId, approved) => updateOperations((prev) => ({
    ...prev,
    tutorPromotions: prev.tutorPromotions.map((promotion) =>
      promotion.id === promotionId
        ? {
            ...promotion,
            status: approved ? 'Active' : 'Rejected',
            reviewedAt: new Date().toISOString(),
          }
        : promotion
    ),
  }), `promotion-review:${promotionId}`);

  const addApprovedPromoDate = (date) => updateOperations((prev) => ({
    ...prev,
    approvedPromoDates: prev.approvedPromoDates.includes(date)
      ? prev.approvedPromoDates
      : [...prev.approvedPromoDates, date].sort(),
  }), `promo-date-add:${date}`);

  const removeApprovedPromoDate = (date) => updateOperations((prev) => ({
    ...prev,
    approvedPromoDates: prev.approvedPromoDates.filter((item) => item !== date),
  }), `promo-date-remove:${date}`);

  const addMarketingPromoDay = (promoDay) => updateOperations((prev) => ({
    ...prev,
    marketingPromoDays: [
      { ...promoDay, id: createUniqueId('PROMO-DAY') },
      ...prev.marketingPromoDays,
    ],
  }), `marketing-promo:${promoDay.tutorId}:${promoDay.date}:${promoDay.startTime}`);

  const addResourceFile = (resourceFile) => updateOperations((prev) => ({
    ...prev,
    resourceFiles: [
      { ...resourceFile, id: createUniqueId('FILE') },
      ...prev.resourceFiles,
    ],
  }), `resource-add:${resourceFile.tutorId}:${resourceFile.fileName}`);

  const addIssueReport = (issue) => updateOperations((prev) => ({
    ...prev,
    issueReports: [
      { ...issue, id: createUniqueId('ISSUE'), reportedAt: new Date().toISOString() },
      ...prev.issueReports,
    ],
  }), `issue-add:${issue.tutorId}:${issue.title}`);

  const generateTutorPayouts = (payouts) => updateOperations((prev) => {
    const newPayouts = payouts.filter(
      (payout) => !prev.staffPayouts.some((existing) => {
        const samePayee = payout.tutorId
          ? existing.tutorId === payout.tutorId
          : payout.staffMemberId
            ? existing.staffMemberId === payout.staffMemberId
            : existing.staffName === payout.staffName;
        const samePeriod = payout.period
          ? existing.period === payout.period
          : existing.month === payout.month;
        return samePayee && samePeriod;
      })
    );
    return { ...prev, staffPayouts: [...newPayouts, ...prev.staffPayouts] };
  }, `payouts-generate:${payouts.map((payout) => payout.period).join(',')}`);

  const toggleFeedbackReviewed = (fbId) => updateOperations((prev) => ({
    ...prev,
    studentFeedback: prev.studentFeedback.map((fb) =>
      fb.id === fbId ? { ...fb, reviewed: !fb.reviewed } : fb
    ),
  }), `feedback-review:${fbId}`);

  const allocateBudget = (deptKey, amount) => updateOperations((prev) => ({
    ...prev,
    budgets: { ...prev.budgets, [deptKey]: Number(amount) },
  }), `budget:${deptKey}`);

  const addTransaction = (transaction) => updateOperations((prev) => {
    const now = new Date();
    const today = [
      now.getFullYear(),
      String(now.getMonth() + 1).padStart(2, '0'),
      String(now.getDate()).padStart(2, '0'),
    ].join('-');
    const period = transaction.period || today.slice(0, 7);
    const date = period === today.slice(0, 7) ? today : `${period}-01`;
    return {
      ...prev,
      financeTransactions: [
        {
          ...transaction,
          id: createUniqueId('TX'),
          date,
          period,
        },
        ...prev.financeTransactions,
      ],
    };
  }, `transaction:${transaction.type}:${transaction.category}:${transaction.amount}:${transaction.note}`);

  const markPayoutPaid = (payId) => updateOperations((prev) => ({
    ...prev,
    staffPayouts: prev.staffPayouts.map((payout) =>
      payout.id === payId ? { ...payout, status: 'Paid', paidAt: new Date().toISOString() } : payout
    ),
  }), `payout-paid:${payId}`);

  const toggleScheduleClash = (resourceId) => updateOperations((prev) => ({
    ...prev,
    academicResources: prev.academicResources.map((resource) =>
      resource.id === resourceId ? { ...resource, clashFlag: !resource.clashFlag } : resource
    ),
  }), `schedule-clash:${resourceId}`);

  const setTutorAssignment = (assignment) => updateOperations((prev) => {
    const current = prev.tutorAssignments.find((item) =>
      item.division === assignment.division &&
      item.gradeOrYear === assignment.gradeOrYear &&
      item.subject === assignment.subject
    );
    const withoutCurrent = prev.tutorAssignments.filter((item) => item.id !== current?.id);
    if (!assignment.tutorId) {
      return { ...prev, tutorAssignments: withoutCurrent };
    }

    return {
      ...prev,
      tutorAssignments: [
        ...withoutCurrent,
        {
          id: current?.id || createUniqueId('ASSIGN'),
          division: assignment.division,
          gradeOrYear: assignment.gradeOrYear,
          subject: assignment.subject,
          tutorId: assignment.tutorId,
          tutorName: assignment.tutorName,
        },
      ],
    };
  }, `assignment:${assignment.division}:${assignment.gradeOrYear}:${assignment.subject}`);

  return {
    opsData,
    persistenceError,
    loadOperations,
    signSessionLog,
    addSessionLog,
    addStudentFeedback,
    toggleTutorAvailability,
    setTutorPromotion,
    reviewTutorPromotion,
    addApprovedPromoDate,
    removeApprovedPromoDate,
    addMarketingPromoDay,
    addResourceFile,
    addIssueReport,
    generateTutorPayouts,
    toggleFeedbackReviewed,
    allocateBudget,
    addTransaction,
    markPayoutPaid,
    toggleScheduleClash,
    setTutorAssignment,
  };
}
