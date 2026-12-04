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

  const setTutorCommissionPercent = (value) => {
    const percent = Number(value);
    if (!Number.isFinite(percent) || percent < 0 || percent > 100) {
      throw new RangeError('Tutor commission must be between 0 and 100 percent.');
    }
    return updateOperations((prev) => ({ ...prev, tutorCommissionPercent: percent }));
  };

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
        status: price > 250 ? 'Pending Finance Approval' : 'Active',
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
      (payout) => !prev.staffPayouts.some((existing) =>
        (existing.tutorId === payout.tutorId || existing.staffName === payout.staffName) &&
        (existing.period === payout.period || existing.month === payout.month)
      )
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

  const addTransaction = (transaction) => updateOperations((prev) => ({
    ...prev,
    financeTransactions: [
      {
        ...transaction,
        id: createUniqueId('TX'),
        date: new Date().toISOString().split('T')[0],
      },
      ...prev.financeTransactions,
    ],
  }), `transaction:${transaction.type}:${transaction.category}:${transaction.amount}:${transaction.note}`);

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
    setTutorCommissionPercent,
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
