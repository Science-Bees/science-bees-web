import { useEffect, useMemo, useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import DirectorChart from '../../shared/ui/charts/DirectorChart.jsx';
import { getMonthLabel, getMonthPeriod, getVerifiedTutorMonthlyPayout } from '../../entities/tutor/lib/tutorData.js';
import { createUniqueId } from '../../shared/api/apiClient.js';
import {
  getAnnualFinancialSummary,
  getFinancialSummary,
  closeFinancialMonth,
  adjustCompanyReserve,
} from '../../entities/finance/api/finances.js';
import { getSessionDeliveryLogs } from '../../entities/session-log/api/analytics.js';
import { confirmTutorPayout } from '../../entities/finance/api/tutorPayouts.js';
import {
  getTutorFinancialMetadata,
  getTutorBankConfirmation,
  getTutorBankingDetails,
} from '../../entities/tutor/api/tutorApplications.js';
import {
  createStaffMember,
  deleteStaffMember,
  getStaffMembers,
  toggleStaffMemberStatus,
  updateStaffMember,
} from '../../entities/staff-member/api/staffMembers.js';
import { getPricingManagement } from '../../entities/pricing/api/pricing.js';

const DEPARTMENTS = [
  'Executive',
  'Operations',
  'Academics',
  'Marketing',
  'Wellness & Welfare',
  'Finance',
];

function emptyStaffForm() {
  return {
    fullName: '',
    email: '',
    phone: '',
    roleTitle: '',
    department: 'Operations',
    reportsToRole: '',
    monthlySalaryCap: '',
    bankName: '',
    accountNumber: '',
    branchCode: '',
    status: 'Active',
    teamAccountId: '',
  };
}

function money(value) {
  return `R${Number(value || 0).toLocaleString('en-ZA', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function downloadCsv(filename, rows) {
  const contents = rows
    .map((row) => row.map((value) =>
      `"${String(value ?? '').replace(/^[=+\-@\t\r]/, (prefix) => `'${prefix}`).replaceAll('"', '""')}"`
    ).join(','))
    .join('\r\n');
  const url = URL.createObjectURL(new Blob([contents], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

function periodForPayout(payout) {
  if (payout.period) return payout.period;
  return payout.date?.slice(0, 7) || '';
}

function averageTutorUnitPrice(registrations, tutor) {
  let total = 0;
  let seats = 0;
  registrations
    .filter((registration) => registration.status === 'Enrolled')
    .forEach((registration) => {
      const activeAssignments = registration.enrollmentAssignments?.filter((assignment) =>
        assignment.tutorId === tutor.id && assignment.status === 'Active'
      );
      const assignedCount = activeAssignments?.length || 0;
      const subjectCount = registration.subjects?.length || 0;
      if (assignedCount > 0 && subjectCount > 0) {
        total += Number(registration.totalAmount || 0) / subjectCount * assignedCount;
        seats += assignedCount;
      }
    });
  return seats > 0 ? Number((total / seats).toFixed(2)) : 0;
}

function getTutorPayoutMetrics(registrations, tutor) {
  const activeStudentIds = new Set();
  const groupBreakdown = new Set();
  let grossBilling = 0;
  registrations
    .filter((registration) => registration.status === 'Enrolled')
    .forEach((registration) => {
      const assignments = registration.enrollmentAssignments?.filter((assignment) =>
        assignment.tutorId === tutor.id && assignment.status === 'Active'
      ) || [];
      if (assignments.length === 0) return;
      activeStudentIds.add(registration.id);
      const subjectCount = registration.subjects?.length || 0;
      if (subjectCount > 0) grossBilling += Number(registration.totalAmount || 0) / subjectCount * assignments.length;
      assignments.forEach((assignment) => {
        groupBreakdown.add(`${assignment.subject || tutor.subject} · ${assignment.tutorGroupId}`);
      });
    });
  return {
    activeStudents: activeStudentIds.size,
    grossBilling: Number(grossBilling.toFixed(2)),
    groupBreakdown: [...groupBreakdown],
  };
}

export default function FinancialOfficerView({
  registrations,
  opsData,
  tutors = [],
  onSavePricing,
  onAllocateBudget,
  onAddTransaction,
  onMarkPayoutPaid,
  onReviewTutorPromotion,
  onGenerateTutorPayouts,
  loadOperations,
}) {
  const [tab, setTab] = useState('monthly');
  const [period, setPeriod] = useState(getMonthPeriod);
  const [summary, setSummary] = useState(null);
  const [summaryLoading, setSummaryLoading] = useState(true);
  const [annual, setAnnual] = useState(null);
  const [annualLoading, setAnnualLoading] = useState(false);
  const [annualYear, setAnnualYear] = useState(String(new Date().getFullYear()));
  const [staffMembers, setStaffMembers] = useState([]);
  const [staffLoading, setStaffLoading] = useState(true);
  const [staffForm, setStaffForm] = useState(emptyStaffForm);
  const [editingStaffId, setEditingStaffId] = useState(null);
  const [staffMessage, setStaffMessage] = useState('');
  const [staffError, setStaffError] = useState('');
  const [staffSaving, setStaffSaving] = useState(false);
  const [managementSettings, setManagementSettings] = useState(null);
  const [rateDraft, setRateDraft] = useState({});
  const [deliveryLogs, setDeliveryLogs] = useState([]);
  const [deliveryLogError, setDeliveryLogError] = useState('');
  const [rateMessage, setRateMessage] = useState('');
  const [rateError, setRateError] = useState('');
  const [rateSaving, setRateSaving] = useState(false);
  const [reserveType, setReserveType] = useState('Deposit');
  const [reserveAmount, setReserveAmount] = useState('');
  const [reserveNote, setReserveNote] = useState('');
  const [reserveMessage, setReserveMessage] = useState('');
  const [reserveError, setReserveError] = useState('');
  const [reserveSaving, setReserveSaving] = useState(false);
  const [closeMessage, setCloseMessage] = useState('');
  const [closeError, setCloseError] = useState('');
  const [closeSaving, setCloseSaving] = useState(false);
  const [txType, setTxType] = useState('Income');
  const [txCategory, setTxCategory] = useState('');
  const [txAmount, setTxAmount] = useState('');
  const [txNote, setTxNote] = useState('');
  const [transactionSaving, setTransactionSaving] = useState(false);
  const [transactionMessage, setTransactionMessage] = useState('');
  const [payoutMessage, setPayoutMessage] = useState('');
  const [payoutError, setPayoutError] = useState('');
  const [payoutSaving, setPayoutSaving] = useState(false);
  const [bankingDetailsByApplicationId, setBankingDetailsByApplicationId] = useState({});
  const [financialMetadataByApplicationId, setFinancialMetadataByApplicationId] = useState({});
  const [financialMetadataError, setFinancialMetadataError] = useState('');
  const [openBankingDetails, setOpenBankingDetails] = useState({});
  const [bankingDetailsLoading, setBankingDetailsLoading] = useState({});
  const [bankingDetailsError, setBankingDetailsError] = useState('');
  const [bankingExporting, setBankingExporting] = useState(false);
  const [confirmingPayoutId, setConfirmingPayoutId] = useState('');
  const [paymentReference, setPaymentReference] = useState('');
  const [sendReceiptEmail, setSendReceiptEmail] = useState(false);
  const [confirmedPayouts, setConfirmedPayouts] = useState({});

  const currentMonthLabel = getMonthLabel(period);
  const monthlyTransactions = useMemo(() => opsData.financeTransactions.filter((transaction) =>
    transaction.period === period || transaction.date?.slice(0, 7) === period
  ), [opsData.financeTransactions, period]);
  const monthlyPayouts = useMemo(() => opsData.staffPayouts.filter((payout) =>
    periodForPayout(payout) === period
  ), [opsData.staffPayouts, period]);
  const confirmingPayout = monthlyPayouts.find((payout) => payout.id === confirmingPayoutId);
  const monthlySessionLogs = useMemo(() => deliveryLogs.filter((log) =>
    log.sessionDate?.slice(0, 7) === period
  ), [deliveryLogs, period]);
  const sessionLogsNeedingReview = useMemo(() => monthlySessionLogs.filter((log) =>
    !log.isVerified || log.isLateSubmission
  ), [monthlySessionLogs]);
  const currentSummary = summary?.period === period ? summary : null;
  const companyCommissionPercent = Number(
    currentSummary?.appliedCompanyCommissionPercent ?? managementSettings?.companyCommissionPercent ?? 0
  );
  const monthlyPayrollRows = currentSummary?.staffPayroll || [];
  const yearChartData = useMemo(() => ({
    labels: annual?.months.map((month) => getMonthLabel(month.period).split(' ')[0]) || [],
    datasets: [
      {
        label: 'Gross billing',
        data: annual?.months.map((month) => month.grossActiveBilling) || [],
        borderColor: '#8c50fc',
        backgroundColor: 'rgba(140, 80, 252, 0.16)',
      },
      {
        label: 'Company commission',
        data: annual?.months.map((month) => month.companyCommissionRevenue) || [],
        borderColor: '#047857',
        backgroundColor: 'rgba(4, 120, 87, 0.15)',
      },
      {
        label: 'Staff payroll',
        data: annual?.months.map((month) => month.totalActualStaffDue) || [],
        borderColor: '#9a6700',
        backgroundColor: 'rgba(154, 103, 0, 0.15)',
      },
      {
        label: 'Net profit',
        data: annual?.months.map((month) => month.netMonthlyProfit) || [],
        borderColor: '#2563eb',
        backgroundColor: 'rgba(37, 99, 235, 0.12)',
      },
    ],
  }), [annual]);

  useEffect(() => {
    const controller = new AbortController();
    getPricingManagement(controller.signal)
      .then((settings) => {
        if (controller.signal.aborted) return;
        setManagementSettings(settings);
        setRateDraft({
          ...settings,
          companyCommissionPercent: settings.scheduledCompanyCommissionPercent ?? settings.companyCommissionPercent,
        });
        setRateError('');
      })
      .catch((error) => {
        if (!controller.signal.aborted) setRateError(error.message);
      });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    getSessionDeliveryLogs(controller.signal)
      .then((logs) => {
        if (!controller.signal.aborted) setDeliveryLogs(logs);
      })
      .catch((error) => {
        if (!controller.signal.aborted) setDeliveryLogError(error.message);
      });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    getTutorFinancialMetadata({ signal: controller.signal })
      .then((metadata) => {
        if (controller.signal.aborted) return;
        const byApplicationId = {};
        metadata.forEach((application) => {
          if (application.applicationId) byApplicationId[application.applicationId] = application;
        });
        setFinancialMetadataByApplicationId(byApplicationId);
        setFinancialMetadataError('');
      })
      .catch((error) => {
        if (!controller.signal.aborted) setFinancialMetadataError(error.message);
      });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    getFinancialSummary(period, controller.signal)
      .then((result) => {
        if (!controller.signal.aborted) {
          setSummary(result);
          setCloseError('');
        }
      })
      .catch((error) => {
        if (!controller.signal.aborted) setCloseError(error.message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setSummaryLoading(false);
      });
    return () => controller.abort();
  }, [period]);

  useEffect(() => {
    const controller = new AbortController();
    getStaffMembers(controller.signal)
      .then((members) => {
        if (!controller.signal.aborted) {
          setStaffMembers(members);
          setStaffError('');
        }
      })
      .catch((error) => {
        if (!controller.signal.aborted) setStaffError(error.message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setStaffLoading(false);
      });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (tab !== 'annual') return undefined;
    const controller = new AbortController();
    getAnnualFinancialSummary(annualYear, controller.signal)
      .then((result) => {
        if (!controller.signal.aborted) {
          setAnnual(result);
          setPayoutError('');
        }
      })
      .catch((error) => {
        if (!controller.signal.aborted) setPayoutError(error.message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setAnnualLoading(false);
      });
    return () => controller.abort();
  }, [tab, annualYear]);

  const handleRecordTransaction = async (event) => {
    event.preventDefault();
    if (transactionSaving) return;
    const amount = Number(txAmount);
    if (!Number.isFinite(amount) || amount <= 0) {
      setTransactionMessage('Enter a valid amount greater than zero.');
      return;
    }
    setTransactionSaving(true);
    setTransactionMessage('');
    try {
      const saved = await onAddTransaction({
        type: txType,
        category: txCategory || 'General',
        amount,
        note: txNote,
        period,
      });
      if (saved === false) {
        setTransactionMessage('The entry was not saved. Please try again.');
        return;
      }
      setTxCategory('');
      setTxAmount('');
      setTxNote('');
    } catch (error) {
      setTransactionMessage(error.message);
    } finally {
      setTransactionSaving(false);
    }
  };

  const handleToggleBankingDetails = async (applicationId) => {
    if (openBankingDetails[applicationId]) {
      setOpenBankingDetails((current) => ({ ...current, [applicationId]: false }));
      return;
    }

    setOpenBankingDetails((current) => ({ ...current, [applicationId]: true }));
    if (bankingDetailsByApplicationId[applicationId] || bankingDetailsLoading[applicationId]) return;

    setBankingDetailsLoading((current) => ({ ...current, [applicationId]: true }));
    setBankingDetailsError('');
    try {
      const details = await getTutorBankingDetails(applicationId);
      setBankingDetailsByApplicationId((current) => ({ ...current, [applicationId]: details }));
    } catch (error) {
      setOpenBankingDetails((current) => ({ ...current, [applicationId]: false }));
      setBankingDetailsError(error.status === 404
        ? 'No submitted EFT details are available for this tutor.'
        : error.message);
    } finally {
      setBankingDetailsLoading((current) => ({ ...current, [applicationId]: false }));
    }
  };

  const handleSaveRates = async (event) => {
    event.preventDefault();
    if (rateSaving || !managementSettings) return;
    const companyRate = Number(rateDraft.companyCommissionPercent);
    const valuationMultiple = Number(rateDraft.valuationMultiple);
    const priceFields = [
      'hs1Subject',
      'hs2Subjects',
      'hs3PlusSubjects',
      'hsExtraSubjectPrice',
      'hs2PromotionPrice',
      'hs3PromotionPrice',
      'uniPerModule',
    ];
    if (!Number.isFinite(companyRate) || companyRate < 5 || companyRate > 30) {
      setRateError('Company commission must be between 5% and 30%.');
      return;
    }
    if (!Number.isFinite(valuationMultiple) || valuationMultiple < 0 ||
      priceFields.some((field) => !Number.isFinite(Number(rateDraft[field])) || Number(rateDraft[field]) < 0)) {
      setRateError('Enter valid non-negative prices and valuation multiple.');
      return;
    }

    setRateSaving(true);
    setRateError('');
    setRateMessage('');
    const updatedSettings = {
      ...managementSettings,
      ...rateDraft,
      companyCommissionPercent: companyRate,
      valuationMultiple,
      monthlyFixedOverhead: Number(rateDraft.monthlyFixedOverhead || 0),
      companyReserveBalance: managementSettings.companyReserveBalance,
    };
    try {
      if (!onSavePricing) throw new Error('Pricing updates are unavailable in this workspace.');
      await onSavePricing(updatedSettings);
      const savedSettings = await getPricingManagement();
      setManagementSettings(savedSettings);
      setRateDraft({
        ...savedSettings,
        companyCommissionPercent: savedSettings.scheduledCompanyCommissionPercent ?? savedSettings.companyCommissionPercent,
      });
      setRateMessage(savedSettings.scheduledCompanyCommissionPercent == null
        ? 'Pricing and finance settings saved.'
        : `Commission change scheduled for ${new Date(savedSettings.commissionNoticeEffectiveDateUtc).toLocaleDateString('en-ZA')}. The active rate remains in effect until then.`);
      setSummary(await getFinancialSummary(period));
    } catch (error) {
      setRateError(error.message);
    } finally {
      setRateSaving(false);
    }
  };

  const handleReserveAdjustment = async (event) => {
    event.preventDefault();
    const amount = Number(reserveAmount);
    if (reserveSaving || !Number.isFinite(amount) || amount <= 0 || !reserveNote.trim()) {
      setReserveError('Enter an amount greater than zero and a reference note.');
      return;
    }
    setReserveSaving(true);
    setReserveError('');
    setReserveMessage('');
    try {
      const result = await adjustCompanyReserve({
        period,
        type: reserveType,
        amount,
        note: reserveNote.trim(),
      });
      setSummary(result);
      setManagementSettings((current) => current && ({
        ...current,
        companyReserveBalance: result.companyReserveBalance,
      }));
      setReserveAmount('');
      setReserveNote('');
      setReserveMessage(`${reserveType} recorded for ${currentMonthLabel}.`);
    } catch (error) {
      setReserveError(error.message);
    } finally {
      setReserveSaving(false);
    }
  };

  const handleCloseMonth = async () => {
    if (closeSaving || currentSummary?.isClosed) return;
    if (!window.confirm(`Close ${currentMonthLabel} and roll positive profit into the company reserve? This cannot be undone.`)) {
      return;
    }
    setCloseSaving(true);
    setCloseError('');
    setCloseMessage('');
    try {
      const result = await closeFinancialMonth(period);
      setSummary(result);
      setCloseMessage(`${currentMonthLabel} is closed. Positive profit has been rolled into reserve.`);
    } catch (error) {
      setCloseError(error.message);
    } finally {
      setCloseSaving(false);
    }
  };

  const handleGeneratePayroll = async () => {
    if (payoutSaving || !currentSummary || currentSummary.isClosed) return;
    const generatedAt = new Date().toISOString();
    const tutorPayouts = tutors.map((tutor) => {
      const tutorPayout = getVerifiedTutorMonthlyPayout(
        registrations,
        tutor,
        companyCommissionPercent,
        deliveryLogs,
        period
      );
      const metrics = getTutorPayoutMetrics(registrations, tutor);
      return {
        id: createUniqueId('PAY'),
        tutorId: tutor.id,
        staffName: tutor.name,
        role: `Tutor (${tutor.division} ${tutor.subject})`,
        amount: tutorPayout.amount,
        status: 'Pending',
        month: currentMonthLabel,
        period,
        commissionPercent: 100 - companyCommissionPercent,
        tutorCommissionPercent: 100 - companyCommissionPercent,
        activeStudents: metrics.activeStudents,
        grossBilling: metrics.grossBilling,
        groupBreakdown: metrics.groupBreakdown,
        appliedUnitPrice: averageTutorUnitPrice(registrations, tutor),
        appliedCompanyCommissionPercent: companyCommissionPercent,
        loggedClasses: tutorPayout.loggedClasses,
        payableClasses: tutorPayout.payableClasses,
        classLimit: 8,
        generatedAt,
      };
    }).filter((payout) => payout.amount > 0);
    const staffPayouts = monthlyPayrollRows
      .filter((due) => due.calculatedDue > 0)
      .map((due) => ({
        id: createUniqueId('PAY'),
        staffMemberId: due.staffMemberId,
        staffName: due.fullName,
        role: due.roleTitle,
        amount: Number(due.calculatedDue.toFixed(2)),
        status: 'Pending',
        month: currentMonthLabel,
        period,
        appliedUnitPrice: 0,
        appliedCompanyCommissionPercent: companyCommissionPercent,
        generatedAt,
      }));
    const payouts = [...tutorPayouts, ...staffPayouts].filter((payout) =>
      !monthlyPayouts.some((existing) =>
        payout.tutorId
          ? existing.tutorId === payout.tutorId
          : existing.staffMemberId === payout.staffMemberId
      )
    );
    if (payouts.length === 0) {
      setPayoutError(monthlyPayouts.length
        ? `Payroll for ${currentMonthLabel} has already been generated.`
        : 'No tutor earnings or capped staff due are available for this period.');
      return;
    }
    setPayoutSaving(true);
    setPayoutError('');
    setPayoutMessage('');
    try {
      const saved = await onGenerateTutorPayouts(payouts);
      if (saved === false) throw new Error('Payroll records were not saved. Please try again.');
      setPayoutMessage(`Generated ${payouts.length} pending tutor and staff payout(s) for ${currentMonthLabel}.`);
    } catch (error) {
      setPayoutError(error.message);
    } finally {
      setPayoutSaving(false);
    }
  };

  const handleDownloadBankConfirmation = async (applicationId) => {
    try {
      const file = await getTutorBankConfirmation(applicationId);
      const url = URL.createObjectURL(file);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'tutor-bank-confirmation';
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (error) {
      setPayoutError(error.message);
    }
  };

  const handleConfirmTutorPayment = async (event) => {
    event.preventDefault();
    if (!confirmingPayoutId || !paymentReference.trim()) return;
    setPayoutSaving(true);
    setPayoutError('');
    setPayoutMessage('');
    try {
      const result = await confirmTutorPayout(confirmingPayoutId, {
        paymentReference: paymentReference.trim(),
        sendReceiptEmail,
      });
      setConfirmedPayouts((current) => ({ ...current, [result.id]: result }));
      setPayoutMessage(`Tutor payment confirmed with reference ${result.paymentReference}.`);
      setConfirmingPayoutId('');
      setPaymentReference('');
      setSendReceiptEmail(false);
      if (loadOperations) {
        try {
          await loadOperations();
        } catch {
          setPayoutError('Payment was confirmed, but payout data could not be refreshed. Reload the page to verify the latest status.');
        }
      }
    } catch (error) {
      setPayoutError(error.message);
    } finally {
      setPayoutSaving(false);
    }
  };

  const handleStaffSubmit = async (event) => {
    event.preventDefault();
    if (staffSaving) return;
    setStaffSaving(true);
    setStaffError('');
    setStaffMessage('');
    const payload = {
      ...staffForm,
      monthlySalaryCap: Number(staffForm.monthlySalaryCap),
      teamAccountId: staffForm.teamAccountId || null,
    };
    try {
      const saved = editingStaffId
        ? await updateStaffMember(editingStaffId, payload)
        : await createStaffMember(payload);
      setStaffMembers((current) => editingStaffId
        ? current.map((member) => member.id === saved.id ? saved : member)
        : [...current, saved].sort((a, b) => a.fullName.localeCompare(b.fullName)));
      setStaffForm(emptyStaffForm());
      setEditingStaffId(null);
      setStaffMessage(editingStaffId ? 'Staff member updated.' : 'Staff member added.');
    } catch (error) {
      setStaffError(error.message);
    } finally {
      setStaffSaving(false);
    }
  };

  const handleEditStaff = (member) => {
    setEditingStaffId(member.id);
    setStaffForm({
      ...member,
      monthlySalaryCap: String(member.monthlySalaryCap),
      teamAccountId: member.teamAccountId || '',
    });
    setStaffMessage('');
    setStaffError('');
  };

  const handleStaffStatus = async (member) => {
    try {
      const status = member.status === 'Active' ? 'Inactive' : 'Active';
      const saved = await toggleStaffMemberStatus(member.id, status);
      setStaffMembers((current) => current.map((row) => row.id === saved.id ? saved : row));
    } catch (error) {
      setStaffError(error.message);
    }
  };

  const handleDeleteStaff = async (member) => {
    if (!window.confirm(`Delete ${member.fullName} from the staff directory?`)) return;
    try {
      await deleteStaffMember(member.id);
      setStaffMembers((current) => current.filter((row) => row.id !== member.id));
      setStaffMessage('Staff member deleted.');
    } catch (error) {
      setStaffError(error.message);
    }
  };

  const exportMonthlyPayroll = async () => {
    setBankingExporting(true);
    setPayoutError('');
    try {
      const missingDetails = tutors
        .filter((tutor) => tutor.tutorApplicationId &&
          !bankingDetailsByApplicationId[tutor.tutorApplicationId])
        .map((tutor) => tutor.tutorApplicationId);
      const fetchedDetails = { ...bankingDetailsByApplicationId };
      const results = await Promise.allSettled(missingDetails.map((applicationId) =>
        getTutorBankingDetails(applicationId)
      ));
      results.forEach((result, index) => {
        if (result.status === 'fulfilled') fetchedDetails[missingDetails[index]] = result.value;
      });
      const failed = results.some((result) =>
        result.status === 'rejected' && result.reason?.status !== 404
      );
      if (failed) {
        throw new Error('Some EFT details could not be retrieved. No payroll CSV was exported.');
      }

      const tutorById = new Map(tutors.map((tutor) => [tutor.id, tutor]));
      const rows = [
        ['Period', 'Staff member', 'Role', 'Amount', 'Status', 'Applied unit price', 'Company commission percent', 'EFT status', 'Bank', 'Branch code', 'Account type', 'Account holder', 'Account number', 'City', 'Province'],
        ...monthlyPayouts.map((payout) => {
          const tutor = tutorById.get(payout.tutorId);
          const details = tutor?.tutorApplicationId
            ? fetchedDetails[tutor.tutorApplicationId]
            : null;
          return [
            period,
            payout.staffName,
            payout.role,
            Number(payout.amount || 0).toFixed(2),
            payout.status,
            Number(payout.appliedUnitPrice || 0).toFixed(2),
            Number(payout.appliedCompanyCommissionPercent || 0),
            details?.onboardingStatus || 'Not available',
            details?.bankName || '',
            details?.branchCode || '',
            details?.accountType || '',
            details?.accountHolderName || '',
            details?.accountNumber || '',
            details?.city || '',
            details?.province || '',
          ];
        }),
      ];
      setBankingDetailsByApplicationId(fetchedDetails);
      downloadCsv(`science-bees-payroll-${period}.csv`, rows);
    } catch (error) {
      setPayoutError(error.message);
    } finally {
      setBankingExporting(false);
    }
  };

  const exportAnnualStatement = () => {
    if (!annual) return;
    const rows = [
      ['Period', 'Status', 'Gross billing', 'Tutor pool', 'Company commission', 'Staff payroll', 'Ledger income', 'Expenses', 'Net profit', 'Reserve', 'Valuation'],
      ...annual.months.map((month) => [
        month.period,
        month.isClosed ? 'Closed' : 'Open',
        month.grossActiveBilling,
        month.tutorContractorPool,
        month.companyCommissionRevenue,
        month.totalActualStaffDue,
        month.ledgerIncome,
        month.ledgerExpenses,
        month.netMonthlyProfit,
        month.companyReserveBalance,
        month.estimatedCompanyValuation,
      ]),
      ['Annual total', '', annual.annualGrossBilling, annual.annualTutorPool,
        annual.annualCompanyCommission, annual.annualStaffPayroll, annual.annualLedgerIncome,
        annual.annualExpenses, annual.annualNetProfit, annual.yearEndReserve, annual.yearEndValuation],
    ];
    downloadCsv(`science-bees-annual-statement-${annual.year}.csv`, rows);
  };

  const transactionTotals = monthlyTransactions.reduce((totals, transaction) => {
    if (transaction.type === 'Income') totals.income += Number(transaction.amount || 0);
    if (transaction.type === 'Expense') totals.expenses += Number(transaction.amount || 0);
    return totals;
  }, { income: 0, expenses: 0 });
  const financeChartData = {
    labels: ['Income', 'Expenses'],
    datasets: [{
      label: `${currentMonthLabel} ledger (R)`,
      data: [transactionTotals.income, transactionTotals.expenses],
      backgroundColor: ['#8c50fc', '#9a6700'],
    }],
  };
  const budgetChartData = {
    labels: ['Marketing', 'Academics', 'Wellness & Welfare'],
    datasets: [{
      label: 'Allocated budget (R)',
      data: [
        Number(opsData.budgets.marketing_head || 0),
        Number(opsData.budgets.academic_head || 0),
        Number(opsData.budgets.wellness_welfare || 0),
      ],
      backgroundColor: ['#8c50fc', '#9a6700', '#047857'],
    }],
  };

  return (
    <section>
      <header className="portal-card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'end', gap: '1rem', flexWrap: 'wrap' }}>
        <div>
          <p className="portal-kpi-label">Finance workspace</p>
          <h2 className="portal-section-title">Monthly finance &amp; payroll</h2>
        </div>
        <label className="portal-pricing-field">
          <span>Month period</span>
          <input type="month" value={period} onChange={(event) => setPeriod(event.target.value)} />
        </label>
      </header>

      {closeError && <p className="portal-form-error" role="alert">{closeError}</p>}
      {(summaryLoading || (!currentSummary && !closeError)) && <p className="portal-muted" role="status">Loading financial summary…</p>}
      {currentSummary && (
        <>
          <div className="portal-kpi-grid">
            <article className="portal-card">
              <p className="portal-kpi-label">Gross enrolled billing</p>
              <strong className="portal-kpi-value">{money(currentSummary.grossActiveBilling)}</strong>
            </article>
            <article className="portal-card">
              <p className="portal-kpi-label">Company commission · {currentSummary.appliedCompanyCommissionPercent}%</p>
              <strong className="portal-kpi-value">{money(currentSummary.companyCommissionRevenue)}</strong>
            </article>
            <article className="portal-card">
              <p className="portal-kpi-label">45% staff pool vs capped due</p>
              <strong className="portal-kpi-value">
                {money(currentSummary.staffPool45Percent)} / {money(currentSummary.totalActualStaffDue)}
              </strong>
            </article>
            <article className="portal-card">
              <p className="portal-kpi-label">Net monthly profit</p>
              <strong className="portal-kpi-value">{money(currentSummary.netMonthlyProfit)}</strong>
            </article>
            <article className="portal-card">
              <p className="portal-kpi-label">Company reserve</p>
              <strong className="portal-kpi-value">{money(currentSummary.companyReserveBalance)}</strong>
            </article>
            <article className="portal-card">
              <p className="portal-kpi-label">Estimated company valuation</p>
              <strong className="portal-kpi-value">{money(currentSummary.estimatedCompanyValuation)}</strong>
            </article>
          </div>
          <div className="portal-card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem', flexWrap: 'wrap' }}>
            <p className="portal-muted" style={{ margin: 0 }}>
              {currentSummary.isClosed ? `${currentMonthLabel} is locked.` : `${currentMonthLabel} is open.`}
              {' '}Uncapped staff surplus: {money(currentSummary.uncappedStaffSurplus)}.
            </p>
            {!currentSummary.isClosed && (
              <button type="button" className="btn btn-purple" onClick={handleCloseMonth} disabled={closeSaving}>
                {closeSaving ? 'Closing month…' : 'Close Month & Roll Profit to Reserve'}
              </button>
            )}
            {closeMessage && <p className="portal-form-message" role="status">{closeMessage}</p>}
          </div>
        </>
      )}

      <div className="portal-tabs" role="tablist" aria-label="Finance views">
        {[
          ['monthly', 'Monthly overview'],
          ['ledger', 'Financial ledger'],
          ['payroll', 'Staff & tutor payroll'],
          ['staff', 'Staff members'],
          ['rates', 'Rate & reserve controls'],
          ['annual', 'Annual summary'],
          ['budgets', 'Department budgets'],
          ['promotions', 'Tutor promotions'],
        ].map(([key, label]) => (
          <button key={key} type="button" className="btn portal-tab" aria-pressed={tab === key} onClick={() => setTab(key)}>
            {label}
          </button>
        ))}
      </div>

      {tab === 'monthly' && (
        <div className="portal-chart-grid">
          <DirectorChart
            title={`${currentMonthLabel} ledger`}
            description="Income and expenses from finance transactions assigned to the selected month."
            type="doughnut"
            data={financeChartData}
          />
          <DirectorChart
            title="Department budget allocations"
            description="Current monthly budget allocations by team."
            data={budgetChartData}
          />
        </div>
      )}

      {tab === 'ledger' && (
        <div className="grid-2" style={{ alignItems: 'start' }}>
          <form onSubmit={handleRecordTransaction} className="portal-card" style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
            <h3 className="portal-section-title" style={{ fontSize: '1.1rem', marginBottom: 0 }}>Record entry · {currentMonthLabel}</h3>
            <label className="form-field">
              <span>Type</span>
              <select className="form-control" value={txType} onChange={(event) => setTxType(event.target.value)}>
                <option value="Income">Income</option>
                <option value="Expense">Expense</option>
              </select>
            </label>
            <label className="form-field">
              <span>Category</span>
              <input type="text" required className="form-control" value={txCategory} onChange={(event) => setTxCategory(event.target.value)} />
            </label>
            <label className="form-field">
              <span>Amount (R)</span>
              <input type="number" min="0.01" step="0.01" required className="form-control" value={txAmount} onChange={(event) => setTxAmount(event.target.value)} />
            </label>
            <label className="form-field">
              <span>Reference / note</span>
              <input type="text" className="form-control" value={txNote} onChange={(event) => setTxNote(event.target.value)} />
            </label>
            {transactionMessage && <p className="portal-form-message" role="status">{transactionMessage}</p>}
            <button type="submit" className="btn btn-purple" disabled={transactionSaving || currentSummary?.isClosed || !currentSummary}>
              {transactionSaving ? 'Saving…' : 'Save entry'}
            </button>
          </form>
          <div className="portal-student-list">
            {monthlyTransactions.length ? monthlyTransactions.map((transaction) => (
              <article key={transaction.id} className="portal-card">
                <span className={`badge ${transaction.type === 'Income' ? 'badge-enrolled' : 'badge-registered'}`}>
                  {transaction.type} · {transaction.period || transaction.date?.slice(0, 7)}
                </span>
                <h3>{transaction.category} — {money(transaction.amount)}</h3>
                <p className="portal-muted">{transaction.note}</p>
              </article>
            )) : <p className="portal-muted">No ledger entries for {currentMonthLabel}.</p>}
          </div>
        </div>
      )}

      {tab === 'payroll' && (
        <div className="portal-student-list">
          <article className="portal-card">
            <h3 className="portal-section-title">Session-log payout audit · {currentMonthLabel}</h3>
            {deliveryLogError && <p className="portal-form-error" role="alert">{deliveryLogError}</p>}
            {sessionLogsNeedingReview.length === 0 ? (
              <p className="portal-muted">All session logs for this payout period are verified and on time.</p>
            ) : sessionLogsNeedingReview.map((log) => (
              <div className="portal-file-row" key={log.id}>
                <span>{log.sessionDate} · Group {log.tutorGroupId} · Tutor {log.tutorId} · {log.status} · {log.attendeesCount} attendees</span>
                <span className={`badge ${log.isVerified && !log.isLateSubmission ? 'badge-enrolled' : 'badge-registered'}`}>
                  {!log.isVerified ? 'Awaiting Operations verification' : 'Verified'}
                  {log.isLateSubmission ? ' · Late submission' : ''}
                </span>
              </div>
            ))}
          </article>
          <article className="portal-card">
            <h3 className="portal-section-title">Monthly staff and tutor payroll · {currentMonthLabel}</h3>
            <p className="portal-muted">
              Staff allocations are proportional to salary caps, limited by each cap, and funded by the 45% company-commission payroll pool. Tutor share is calculated as {100 - companyCommissionPercent}% after the {companyCommissionPercent}% company commission, prorated over 8 classes per group, and limited to held logs verified by Operations.
            </p>
            {payoutMessage && <p className="portal-form-message" role="status">{payoutMessage}</p>}
            {payoutError && <p className="portal-form-error" role="alert">{payoutError}</p>}
            <div className="tutor-action-group">
              <button type="button" className="btn btn-purple" onClick={handleGeneratePayroll} disabled={payoutSaving || currentSummary?.isClosed || !currentSummary}>
                {payoutSaving ? 'Generating…' : 'Generate Monthly Staff & Tutor Payroll'}
              </button>
              <button type="button" className="btn portal-quiet-button" onClick={exportMonthlyPayroll} disabled={!monthlyPayouts.length || bankingExporting}>
                {bankingExporting ? 'Loading EFT details…' : 'Export Monthly Payroll & EFT CSV'}
              </button>
            </div>
            {(bankingDetailsError || financialMetadataError) && tutors.some((tutor) => tutor.tutorApplicationId) && (
              <p className="portal-form-error" role="alert">{bankingDetailsError || financialMetadataError}</p>
            )}
          </article>
          {monthlyPayrollRows.map((due) => {
            const payout = monthlyPayouts.find((row) => row.staffMemberId === due.staffMemberId);
            return (
              <article key={due.staffMemberId} className="portal-card portal-student-card">
                <div>
                  <span className={`badge ${payout?.status === 'Paid' ? 'badge-enrolled' : 'badge-registered'}`}>
                    {payout?.status || 'Calculated'}
                  </span>
                  <h3>{due.fullName} · {due.roleTitle}</h3>
                  <p className="portal-muted">
                    Live earned: {money(due.calculatedDue)} / cap {money(due.monthlySalaryCap)}
                  </p>
                </div>
                {payout?.status === 'Pending' && !currentSummary?.isClosed && (
                  <button type="button" className="btn btn-purple" onClick={() => onMarkPayoutPaid(payout.id)}>
                    Process &amp; mark paid
                  </button>
                )}
              </article>
            );
          })}
          {monthlyPayouts.map((payout) => {
            const confirmation = confirmedPayouts[payout.id];
            const payoutStatus = confirmation?.status || payout.status;
            const paymentReferenceValue = confirmation?.paymentReference || payout.paymentReference;
            const paidAt = confirmation?.paidAtUtc || payout.paidAtUtc;
            const tutor = tutors.find((candidate) => candidate.id === payout.tutorId);
            const details = tutor?.tutorApplicationId
              ? bankingDetailsByApplicationId[tutor.tutorApplicationId]
              : null;
            const applicationMetadata = (tutor?.tutorApplicationId &&
              financialMetadataByApplicationId[tutor.tutorApplicationId]) ||
              tutor?.application || tutor?.tutorApplication || {};
            const onboardingStatus = details?.onboardingStatus ||
              tutor?.onboardingStatus || applicationMetadata.onboardingStatus;
            const maskedAccount = details?.accountNumber
              ? `••••${details.accountNumber.slice(-4)}`
              : tutor?.maskedAccountNumber || applicationMetadata.maskedAccountNumber || '';
            const city = details?.city || tutor?.city || applicationMetadata.city || '';
            const province = details?.province || tutor?.province || applicationMetadata.province || '';
            const eftStatus = onboardingStatus === 'Verified'
              ? 'Verified EFT details'
              : onboardingStatus === 'Submitted'
                ? 'Submitted · awaiting final approval'
                : onboardingStatus || 'EFT details unavailable';
            const detailsAreOpen = Boolean(tutor?.tutorApplicationId &&
              openBankingDetails[tutor.tutorApplicationId] && details);
            return (
              <article key={payout.id} className="portal-card portal-student-card">
                <div>
                  <span className={`badge ${payoutStatus === 'Paid' ? 'badge-enrolled' : 'badge-registered'}`}>{payoutStatus}</span>
                  <h3>{payout.staffName} · {payout.role}</h3>
                  <p className="portal-muted">
                    {currentMonthLabel} · Payout: {money(payout.amount)}
                    {payout.appliedCompanyCommissionPercent != null &&
                      ` · Applied company commission: ${payout.appliedCompanyCommissionPercent}%`}
                    {payout.loggedClasses != null && ` · Classes credited: ${payout.payableClasses}/${payout.classLimit}`}
                  </p>
                  {payout.tutorId && (
                    <p className="portal-muted">
                      {eftStatus}
                      {maskedAccount && ` · ${maskedAccount}`}
                      {(city || province) && ` · ${[city, province].filter(Boolean).join(', ')}`}
                    </p>
                  )}
                  {paymentReferenceValue && <p className="portal-muted">EFT reference: {paymentReferenceValue}</p>}
                  {paidAt && <p className="portal-muted">Paid {new Date(paidAt).toISOString().replace('T', ' ').slice(0, 19)} UTC</p>}
                  {payout.tutorId && tutor?.tutorApplicationId && (
                    <div className="tutor-action-group">
                      <button
                        type="button"
                        className="btn portal-quiet-button"
                        onClick={() => handleToggleBankingDetails(tutor.tutorApplicationId)}
                        disabled={bankingDetailsLoading[tutor.tutorApplicationId]}
                      >
                        {bankingDetailsLoading[tutor.tutorApplicationId]
                          ? 'Loading banking details…'
                          : detailsAreOpen ? 'Hide banking details' : 'View banking details'}
                      </button>
                    </div>
                  )}
                  {detailsAreOpen && (
                    <p className="portal-muted">
                      {details.bankName} · {details.accountType} · {details.accountHolderName} · {details.accountNumber} · Branch {details.branchCode}
                    </p>
                  )}
                  {details?.bankConfirmationFilePath && tutor?.tutorApplicationId && (
                    <button
                      type="button"
                      className="btn portal-quiet-button"
                      onClick={() => handleDownloadBankConfirmation(tutor.tutorApplicationId)}
                    >
                      Download bank confirmation
                    </button>
                  )}
                </div>
                {payoutStatus === 'Pending' && payout.tutorId ? (
                  <button
                    type="button"
                    className="btn btn-purple"
                    onClick={() => {
                      setConfirmingPayoutId(payout.id);
                      setPaymentReference('');
                      setSendReceiptEmail(false);
                      setPayoutError('');
                    }}
                  >
                    Confirm EFT payment
                  </button>
                ) : payoutStatus === 'Pending' && !currentSummary?.isClosed ? (
                  <button type="button" className="btn btn-purple" onClick={() => onMarkPayoutPaid(payout.id)}>
                    Process &amp; mark paid
                  </button>
                ) : payoutStatus === 'Paid' ? (
                  <span className="portal-paid-status"><CheckCircle2 size={16} /> Paid</span>
                ) : null}
              </article>
            );
          })}
          {confirmingPayout && (
            <form className="portal-card tutor-form" onSubmit={handleConfirmTutorPayment}>
              <h3 className="portal-section-title">Confirm tutor EFT payment</h3>
              <p className="portal-muted">{confirmingPayout.staffName} · {currentMonthLabel} · {money(confirmingPayout.amount)}</p>
              <label className="form-field">
                <span>Payment reference</span>
                <input required maxLength={120} value={paymentReference} onChange={(event) => setPaymentReference(event.target.value)} />
              </label>
              <label className="course-group-active">
                <input type="checkbox" checked={sendReceiptEmail} onChange={(event) => setSendReceiptEmail(event.target.checked)} />
                Send payment confirmation email to tutor
              </label>
              <div className="tutor-action-group">
                <button type="submit" className="btn btn-purple" disabled={payoutSaving}>{payoutSaving ? 'Confirming…' : 'Confirm payment'}</button>
                <button type="button" className="btn portal-quiet-button" disabled={payoutSaving} onClick={() => setConfirmingPayoutId('')}>Cancel</button>
              </div>
            </form>
          )}
        </div>
      )}

      {tab === 'staff' && (
        <div className="grid-2" style={{ alignItems: 'start' }}>
          <form onSubmit={handleStaffSubmit} className="portal-card tutor-form">
            <h3 className="portal-section-title">{editingStaffId ? 'Edit staff member' : 'Add staff member'}</h3>
            <div className="portal-pricing-grid">
              <label className="portal-pricing-field"><span>Full name</span><input required value={staffForm.fullName} onChange={(event) => setStaffForm({ ...staffForm, fullName: event.target.value })} /></label>
              <label className="portal-pricing-field"><span>Email</span><input required type="email" value={staffForm.email} onChange={(event) => setStaffForm({ ...staffForm, email: event.target.value })} /></label>
              <label className="portal-pricing-field"><span>Phone</span><input required value={staffForm.phone} onChange={(event) => setStaffForm({ ...staffForm, phone: event.target.value })} /></label>
              <label className="portal-pricing-field"><span>Role title</span><input required value={staffForm.roleTitle} onChange={(event) => setStaffForm({ ...staffForm, roleTitle: event.target.value })} /></label>
              <label className="portal-pricing-field"><span>Department</span><select value={staffForm.department} onChange={(event) => setStaffForm({ ...staffForm, department: event.target.value })}>{DEPARTMENTS.map((department) => <option key={department}>{department}</option>)}</select></label>
              <label className="portal-pricing-field"><span>Reports to role</span><input required value={staffForm.reportsToRole} onChange={(event) => setStaffForm({ ...staffForm, reportsToRole: event.target.value })} /></label>
              <label className="portal-pricing-field"><span>Monthly salary cap (R)</span><input required min="0" step="0.01" type="number" value={staffForm.monthlySalaryCap} onChange={(event) => setStaffForm({ ...staffForm, monthlySalaryCap: event.target.value })} /></label>
              <label className="portal-pricing-field"><span>Bank name</span><input required value={staffForm.bankName} onChange={(event) => setStaffForm({ ...staffForm, bankName: event.target.value })} /></label>
              <label className="portal-pricing-field"><span>Account number</span><input required value={staffForm.accountNumber} onChange={(event) => setStaffForm({ ...staffForm, accountNumber: event.target.value })} /></label>
              <label className="portal-pricing-field"><span>Branch code</span><input required value={staffForm.branchCode} onChange={(event) => setStaffForm({ ...staffForm, branchCode: event.target.value })} /></label>
              <label className="portal-pricing-field"><span>Status</span><select value={staffForm.status} onChange={(event) => setStaffForm({ ...staffForm, status: event.target.value })}><option>Active</option><option>Inactive</option></select></label>
              <label className="portal-pricing-field"><span>Team account ID (optional)</span><input value={staffForm.teamAccountId} onChange={(event) => setStaffForm({ ...staffForm, teamAccountId: event.target.value })} /></label>
            </div>
            {staffMessage && <p className="portal-form-message" role="status">{staffMessage}</p>}
            {staffError && <p className="portal-form-error" role="alert">{staffError}</p>}
            <div className="tutor-action-group">
              <button type="submit" className="btn btn-purple" disabled={staffSaving}>
                {staffSaving ? 'Saving…' : editingStaffId ? 'Save changes' : 'Add staff member'}
              </button>
              {editingStaffId && <button type="button" className="btn portal-quiet-button" onClick={() => { setEditingStaffId(null); setStaffForm(emptyStaffForm()); }}>Cancel edit</button>}
            </div>
          </form>
          <div className="portal-card">
            <h3 className="portal-section-title">Staff Members directory</h3>
            {staffLoading && <p className="portal-muted">Loading staff directory…</p>}
            {staffError && <p className="portal-form-error" role="alert">{staffError}</p>}
            <div className="portal-table-scroll">
              <table className="portal-table">
                <thead><tr><th>Name &amp; role</th><th>Department</th><th>Monthly cap</th><th>Bank details</th><th>Status</th><th>Actions</th></tr></thead>
                <tbody>
                  {staffMembers.map((member) => {
                    const due = monthlyPayrollRows.find((row) => row.staffMemberId === member.id);
                    return (
                      <tr key={member.id}>
                        <td>{member.fullName}<br /><small>{member.roleTitle} · reports to {member.reportsToRole}</small><br /><small>{member.email} · {member.phone}</small></td>
                        <td>{member.department}</td>
                        <td>{money(member.monthlySalaryCap)}<br /><small>Earned {money(due?.calculatedDue)}</small></td>
                        <td>{member.bankName}<br /><small>{member.accountNumber} · {member.branchCode}</small></td>
                        <td>{member.status}</td>
                        <td><div className="tutor-action-group"><button type="button" className="btn portal-quiet-button" onClick={() => handleEditStaff(member)}>Edit</button><button type="button" className="btn portal-quiet-button" onClick={() => handleStaffStatus(member)}>{member.status === 'Active' ? 'Deactivate' : 'Activate'}</button><button type="button" className="btn portal-quiet-button" onClick={() => handleDeleteStaff(member)}>Delete</button></div></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            {!staffLoading && staffMembers.length === 0 && <p className="portal-muted">No staff members are in the directory.</p>}
          </div>
        </div>
      )}

      {tab === 'rates' && (
        <div className="grid-2" style={{ alignItems: 'start' }}>
          <form className="portal-card tutor-form" onSubmit={handleSaveRates}>
            <h3 className="portal-section-title">Rate controls</h3>
            <p className="portal-muted">Public pages show only student prices. Commission, payroll, reserve, and valuation remain in the authenticated finance workspace.</p>
            <p className="portal-muted">
              Active commission: {managementSettings?.companyCommissionPercent ?? '—'}%.
              {managementSettings?.commissionUpdatedAtUtc && ` Notice recorded ${new Date(managementSettings.commissionUpdatedAtUtc).toLocaleDateString('en-ZA')}.`}
              {managementSettings?.scheduledCompanyCommissionPercent != null && ` Scheduled rate: ${managementSettings.scheduledCompanyCommissionPercent}% from ${new Date(managementSettings.commissionNoticeEffectiveDateUtc).toLocaleDateString('en-ZA')}.`}
            </p>
            <div className="portal-pricing-grid">
              {[
                ['companyCommissionPercent', 'Company commission (%)', 5, 30, 0.1],
                ['hs1Subject', 'High School · 1 subject (R)', 0, undefined, 0.01],
                ['hs2Subjects', 'High School · 2 subjects (R)', 0, undefined, 0.01],
                ['hs3PlusSubjects', 'High School · first 3 (R)', 0, undefined, 0.01],
                ['hsExtraSubjectPrice', 'High School · extra subject (R)', 0, undefined, 0.01],
                ['hs2PromotionPrice', 'High School · 2-subject promo (R)', 0, undefined, 0.01],
                ['hs3PromotionPrice', 'High School · first-3 promo (R)', 0, undefined, 0.01],
                ['uniPerModule', 'University · per module (R)', 0, undefined, 0.01],
                ['valuationMultiple', 'Valuation multiple', 0, undefined, 0.1],
              ].map(([key, label, min, max, step]) => (
                <label key={key} className="portal-pricing-field">
                  <span>{label}</span>
                  <input
                    type="number"
                    min={min}
                    max={max}
                    step={step}
                    value={rateDraft[key] ?? ''}
                    disabled={rateSaving || !managementSettings}
                    onChange={(event) => setRateDraft((current) => ({ ...current, [key]: event.target.value }))}
                  />
                </label>
              ))}
            </div>
            {rateError && <p className="portal-form-error" role="alert">{rateError}</p>}
            {rateMessage && <p className="portal-form-message" role="status">{rateMessage}</p>}
            <button type="submit" className="btn btn-purple" disabled={rateSaving || !managementSettings}>
              {rateSaving ? 'Saving…' : 'Save rates'}
            </button>
          </form>
          <form className="portal-card tutor-form" onSubmit={handleReserveAdjustment}>
            <h3 className="portal-section-title">Company reserve</h3>
            <p className="portal-muted">Current reserve: {money(currentSummary?.companyReserveBalance)}. Adjustments are logged against the selected month.</p>
            <label className="portal-pricing-field"><span>Adjustment type</span><select value={reserveType} onChange={(event) => setReserveType(event.target.value)}><option>Deposit</option><option>Withdrawal</option></select></label>
            <label className="portal-pricing-field"><span>Amount (R)</span><input required min="0.01" step="0.01" type="number" value={reserveAmount} onChange={(event) => setReserveAmount(event.target.value)} /></label>
            <label className="portal-pricing-field"><span>Reference / note</span><input required maxLength="500" value={reserveNote} onChange={(event) => setReserveNote(event.target.value)} /></label>
            {reserveError && <p className="portal-form-error" role="alert">{reserveError}</p>}
            {reserveMessage && <p className="portal-form-message" role="status">{reserveMessage}</p>}
            <button type="submit" className="btn btn-purple" disabled={reserveSaving || currentSummary?.isClosed || !currentSummary}>
              {reserveSaving ? 'Saving…' : 'Record reserve adjustment'}
            </button>
          </form>
        </div>
      )}

      {tab === 'annual' && (
        <section>
          <header className="portal-card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'end', gap: '1rem', flexWrap: 'wrap' }}>
            <div><h3 className="portal-section-title">Annual Summary · {annualYear}</h3><p className="portal-muted">Closed months use immutable snapshots; open months show current calculations.</p></div>
            <label className="portal-pricing-field"><span>Year</span><input type="number" min="2000" max="9999" value={annualYear} onChange={(event) => setAnnualYear(event.target.value)} /></label>
            <button type="button" className="btn portal-quiet-button" onClick={exportAnnualStatement} disabled={!annual}>Export Annual Financial Statement CSV</button>
          </header>
          {!payoutError && (annualLoading || annual?.year !== Number(annualYear)) && <p className="portal-muted" role="status">Loading annual financial summary…</p>}
          {payoutError && <p className="portal-form-error" role="alert">{payoutError}</p>}
          {annual?.year === Number(annualYear) && (
            <>
              <div className="portal-kpi-grid">
                <article className="portal-card"><p className="portal-kpi-label">Annual gross billing</p><strong className="portal-kpi-value">{money(annual.annualGrossBilling)}</strong></article>
                <article className="portal-card"><p className="portal-kpi-label">Tutor contractor pool</p><strong className="portal-kpi-value">{money(annual.annualTutorPool)}</strong></article>
                <article className="portal-card"><p className="portal-kpi-label">Company commission</p><strong className="portal-kpi-value">{money(annual.annualCompanyCommission)}</strong></article>
                <article className="portal-card"><p className="portal-kpi-label">Staff payroll</p><strong className="portal-kpi-value">{money(annual.annualStaffPayroll)}</strong></article>
                <article className="portal-card"><p className="portal-kpi-label">Annual expenses</p><strong className="portal-kpi-value">{money(annual.annualExpenses)}</strong></article>
                <article className="portal-card"><p className="portal-kpi-label">Annual net profit</p><strong className="portal-kpi-value">{money(annual.annualNetProfit)}</strong></article>
                <article className="portal-card"><p className="portal-kpi-label">Year start reserve</p><strong className="portal-kpi-value">{money(annual.yearStartReserve)}</strong></article>
                <article className="portal-card"><p className="portal-kpi-label">Year end reserve</p><strong className="portal-kpi-value">{money(annual.yearEndReserve)}</strong></article>
                <article className="portal-card"><p className="portal-kpi-label">Year end valuation</p><strong className="portal-kpi-value">{money(annual.yearEndValuation)}</strong></article>
              </div>
              <DirectorChart
                title={`${annualYear} monthly finance comparison`}
                description="Gross billing, company commission, capped staff payroll, and net profit by month."
                type="line"
                data={yearChartData}
              />
              <div className="portal-card portal-table-scroll">
                <table className="portal-table">
                  <thead><tr><th>Month</th><th>Status</th><th>Gross billing</th><th>Tutor pool</th><th>Company commission</th><th>Staff payroll</th><th>Ledger income</th><th>Expenses</th><th>Net profit</th><th>Reserve</th><th>Valuation</th></tr></thead>
                  <tbody>{annual.months.map((month) => (
                    <tr key={month.period}>
                      <td>{getMonthLabel(month.period)}</td>
                      <td>{month.isClosed ? 'Closed' : 'Open'}</td>
                      <td>{money(month.grossActiveBilling)}</td>
                      <td>{money(month.tutorContractorPool)}</td>
                      <td>{money(month.companyCommissionRevenue)}</td>
                      <td>{money(month.totalActualStaffDue)}</td>
                      <td>{money(month.ledgerIncome)}</td>
                      <td>{money(month.ledgerExpenses)}</td>
                      <td>{money(month.netMonthlyProfit)}</td>
                      <td>{money(month.companyReserveBalance)}</td>
                      <td>{money(month.estimatedCompanyValuation)}</td>
                    </tr>
                  ))}</tbody>
                </table>
              </div>
            </>
          )}
        </section>
      )}

      {tab === 'budgets' && (
        <div className="portal-card">
          <h3 className="portal-section-title">Department budget allocations (monthly)</h3>
          <div className="portal-pricing-grid">
            <label className="portal-pricing-field"><span>Marketing team budget (R)</span><input type="number" min="0" value={opsData.budgets.marketing_head} onChange={(event) => onAllocateBudget('marketing_head', event.target.value)} /></label>
            <label className="portal-pricing-field"><span>Academic head budget (R)</span><input type="number" min="0" value={opsData.budgets.academic_head} onChange={(event) => onAllocateBudget('academic_head', event.target.value)} /></label>
            <label className="portal-pricing-field"><span>Wellness &amp; welfare budget (R)</span><input type="number" min="0" value={opsData.budgets.wellness_welfare} onChange={(event) => onAllocateBudget('wellness_welfare', event.target.value)} /></label>
          </div>
        </div>
      )}

      {tab === 'promotions' && (
        <article className="portal-card">
          <h3 className="portal-section-title">University tutor promotions</h3>
          {opsData.tutorPromotions.filter((promotion) => promotion.status === 'Pending Finance Approval').length === 0
            ? <p className="portal-muted">No tutor promotions are waiting for finance approval.</p>
            : opsData.tutorPromotions.filter((promotion) => promotion.status === 'Pending Finance Approval').map((promotion) => (
              <div className="portal-student-card tutor-promo-review" key={promotion.id}>
                <div>
                  <span className="badge badge-registered">{promotion.status}</span>
                  <h3>{promotion.tutorName} · {promotion.subject}</h3>
                  <p className="portal-muted">Requested class price: {money(promotion.price)}</p>
                </div>
                <div className="tutor-action-group">
                  <button type="button" className="btn btn-purple" onClick={() => onReviewTutorPromotion(promotion.id, true)}>Approve</button>
                  <button type="button" className="btn portal-quiet-button" onClick={() => onReviewTutorPromotion(promotion.id, false)}>Reject</button>
                </div>
              </div>
            ))}
        </article>
      )}
    </section>
  );
}
