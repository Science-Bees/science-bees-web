import { useState } from 'react';
import demoOperations from '../../Data/operations.json';

export function useOperationsData() {
  const [opsData, setOpsData] = useState(demoOperations);

  const signSessionLog = (logId) => {
    setOpsData((prev) => ({
      ...prev,
      sessionLogs: prev.sessionLogs.map((log) =>
        log.id === logId ? { ...log, signedByOps: true, signedAt: new Date().toISOString() } : log
      ),
    }));
  };

  const addSessionLog = (log) => {
    setOpsData((prev) => ({
      ...prev,
      sessionLogs: [
        { ...log, id: `LOG-${Date.now()}`, signedByOps: false },
        ...prev.sessionLogs,
      ],
    }));
  };

  const toggleTutorAvailability = (slot) => {
    setOpsData((prev) => {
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
    });
  };

  const setTutorCommissionPercent = (value) => {
    const percent = Number(value);
    if (!Number.isFinite(percent) || percent < 0 || percent > 100) {
      throw new RangeError('Tutor commission must be between 0 and 100 percent.');
    }
    setOpsData((prev) => ({ ...prev, tutorCommissionPercent: percent }));
  };

  const setTutorPromotion = (promotion) => {
    const price = Number(promotion.price);
    if (!Number.isFinite(price) || price < 0) {
      throw new RangeError('Promotion price must be zero or more.');
    }
    const status = price > 250 ? 'Pending Finance Approval' : 'Active';
    setOpsData((prev) => {
      const existing = prev.tutorPromotions.find((item) => item.tutorId === promotion.tutorId);
      const next = {
        ...promotion,
        id: existing?.id || `PROMO-${Date.now()}`,
        price,
        status,
        updatedAt: new Date().toISOString(),
      };
      return {
        ...prev,
        tutorPromotions: existing
          ? prev.tutorPromotions.map((item) => (item.tutorId === promotion.tutorId ? next : item))
          : [next, ...prev.tutorPromotions],
      };
    });
  };

  const reviewTutorPromotion = (promotionId, approved) => {
    setOpsData((prev) => ({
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
    }));
  };

  const addApprovedPromoDate = (date) => {
    setOpsData((prev) => ({
      ...prev,
      approvedPromoDates: prev.approvedPromoDates.includes(date)
        ? prev.approvedPromoDates
        : [...prev.approvedPromoDates, date].sort(),
    }));
  };

  const removeApprovedPromoDate = (date) => {
    setOpsData((prev) => ({
      ...prev,
      approvedPromoDates: prev.approvedPromoDates.filter((item) => item !== date),
    }));
  };

  const addMarketingPromoDay = (promoDay) => {
    setOpsData((prev) => ({
      ...prev,
      marketingPromoDays: [
        { ...promoDay, id: `PROMO-DAY-${Date.now()}` },
        ...prev.marketingPromoDays,
      ],
    }));
  };

  const addResourceFile = (resourceFile) => {
    setOpsData((prev) => ({
      ...prev,
      resourceFiles: [
        { ...resourceFile, id: `FILE-${Date.now()}` },
        ...prev.resourceFiles,
      ],
    }));
  };

  const addIssueReport = (issue) => {
    setOpsData((prev) => ({
      ...prev,
      issueReports: [
        { ...issue, id: `ISSUE-${Date.now()}`, reportedAt: new Date().toISOString() },
        ...prev.issueReports,
      ],
    }));
  };

  const generateTutorPayouts = (payouts) => {
    setOpsData((prev) => {
      const newPayouts = payouts.filter(
        (payout) => !prev.staffPayouts.some((existing) =>
          (existing.tutorId === payout.tutorId || existing.staffName === payout.staffName) &&
          (existing.period === payout.period || existing.month === payout.month)
        )
      );
      return { ...prev, staffPayouts: [...newPayouts, ...prev.staffPayouts] };
    });
  };

  const toggleFeedbackReviewed = (fbId) => {
    setOpsData((prev) => ({
      ...prev,
      studentFeedback: prev.studentFeedback.map((fb) =>
        fb.id === fbId ? { ...fb, reviewed: !fb.reviewed } : fb
      ),
    }));
  };

  const allocateBudget = (deptKey, amount) => {
    setOpsData((prev) => ({
      ...prev,
      budgets: { ...prev.budgets, [deptKey]: Number(amount) },
    }));
  };

  const addTransaction = (tx) => {
    setOpsData((prev) => ({
      ...prev,
      financeTransactions: [
        { ...tx, id: `TX-${Date.now().toString().slice(-4)}`, date: new Date().toISOString().split('T')[0] },
        ...prev.financeTransactions,
      ],
    }));
  };

  const markPayoutPaid = (payId) => {
    setOpsData((prev) => ({
      ...prev,
      staffPayouts: prev.staffPayouts.map((p) =>
        p.id === payId ? { ...p, status: 'Paid', paidAt: new Date().toISOString() } : p
      ),
    }));
  };

  const toggleScheduleClash = (resId) => {
    setOpsData((prev) => ({
      ...prev,
      academicResources: prev.academicResources.map((r) =>
        r.id === resId ? { ...r, clashFlag: !r.clashFlag } : r
      ),
    }));
  };

  const setTutorAssignment = (assignment) => {
    setOpsData((prev) => {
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
            id: current?.id || `ASSIGN-${Date.now()}`,
            division: assignment.division,
            gradeOrYear: assignment.gradeOrYear,
            subject: assignment.subject,
            tutorId: assignment.tutorId,
            tutorName: assignment.tutorName,
          },
        ],
      };
    });
  };

  return {
    opsData,
    signSessionLog,
    addSessionLog,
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