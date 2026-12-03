import { useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import DirectorChart from '../DirectorChart';
import { getMonthLabel, getMonthPeriod, getTutorMonthlyShare } from '../tutorData';

export default function FinancialOfficerView({
  registrations,
  opsData,
  tutors = [],
  onAllocateBudget,
  onAddTransaction,
  onMarkPayoutPaid,
  onSetTutorCommissionPercent,
  onReviewTutorPromotion,
  onGenerateTutorPayouts,
}) {
  const [tab, setTab] = useState('ledger');
  const [txType, setTxType] = useState('Income');
  const [txCategory, setTxCategory] = useState('');
  const [txAmount, setTxAmount] = useState('');
  const [txNote, setTxNote] = useState('');
  const [transactionSaving, setTransactionSaving] = useState(false);
  const [transactionMessage, setTransactionMessage] = useState('');
  const [commissionDraft, setCommissionDraft] = useState(String(opsData.tutorCommissionPercent ?? 85));
  const [commissionMessage, setCommissionMessage] = useState('');
  const [commissionSaving, setCommissionSaving] = useState(false);
  const [payoutMessage, setPayoutMessage] = useState('');
  const [payoutSaving, setPayoutSaving] = useState(false);

  const currentPeriod = getMonthPeriod();
  const currentMonthLabel = getMonthLabel(currentPeriod);

  const enrolledRevenue = registrations
    .filter((r) => r.status === 'Enrolled')
    .reduce((sum, r) => sum + Number(r.totalAmount || 0), 0);
  const transactionTotals = opsData.financeTransactions.reduce((totals, transaction) => {
    const type = transaction.type === 'Income' ? 'income' : 'expenses';
    totals[type] += Number(transaction.amount || 0);
    return totals;
  }, { income: 0, expenses: 0 });
  const financeChartData = {
    labels: ['Income', 'Expenses'],
    datasets: [
      {
        label: 'Amount (R)',
        data: [transactionTotals.income, transactionTotals.expenses],
        backgroundColor: ['#8c52ff', '#e6c976'],
      },
    ],
  };
  const budgetChartData = {
    labels: ['Marketing', 'Academics', 'Wellness & Welfare'],
    datasets: [
      {
        label: 'Allocated budget (R)',
        data: [
          Number(opsData.budgets.marketing_head || 0),
          Number(opsData.budgets.academic_head || 0),
          Number(opsData.budgets.wellness_welfare || 0),
        ],
        backgroundColor: ['#8c52ff', '#e6c976', '#68c6a5'],
      },
    ],
  };

  const handleRecordTx = async (e) => {
    e.preventDefault();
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

  const handleCommissionSubmit = async (event) => {
    event.preventDefault();
    if (commissionSaving) return;
    const percent = Number(commissionDraft);
    if (!Number.isFinite(percent) || percent < 0 || percent > 100) {
      setCommissionMessage('Enter a commission from 0% to 100%.');
      return;
    }
    setCommissionSaving(true);
    try {
      const saved = await onSetTutorCommissionPercent(percent);
      setCommissionMessage(saved === false
        ? 'The commission rate was not saved. Please try again.'
        : `Tutor commission is now ${percent}% for new payout calculations.`);
    } catch (error) {
      setCommissionMessage(error.message);
    } finally {
      setCommissionSaving(false);
    }
  };

  const handleGeneratePayouts = async () => {
    if (payoutSaving) return;
    const payouts = tutors
      .map((tutor) => {
        const amount = getTutorMonthlyShare(registrations, tutor, opsData.tutorCommissionPercent ?? 85);
        const sessionCount = opsData.sessionLogs.filter(
          (log) => (log.tutorId === tutor.id || log.tutorName === tutor.name) &&
            log.date?.slice(0, 7) === currentPeriod
        ).length;
        return {
          id: `PAY-${tutor.id}-${currentPeriod}`,
          tutorId: tutor.id,
          staffName: tutor.name,
          role: `Tutor (${tutor.division} ${tutor.subject})`,
          amount: Number(amount.toFixed(2)),
          status: 'Pending',
          month: currentMonthLabel,
          period: currentPeriod,
          commissionPercent: Number(opsData.tutorCommissionPercent ?? 85),
          loggedClasses: sessionCount,
          payableClasses: Math.min(sessionCount, 8),
          classLimit: 8,
        };
      })
      .filter((payout) => payout.amount > 0 && !opsData.staffPayouts.some((existing) =>
        (existing.tutorId === payout.tutorId || existing.staffName === payout.staffName) &&
        (existing.period === payout.period || existing.month === payout.month)
      ));

    if (payouts.length === 0) {
      const alreadyGenerated = tutors.some((tutor) => opsData.staffPayouts.some((existing) =>
        (existing.tutorId === tutor.id || existing.staffName === tutor.name) &&
        (existing.period === currentPeriod || existing.month === currentMonthLabel)
      ));
      setPayoutMessage(alreadyGenerated
        ? `Tutor payouts for ${currentMonthLabel} have already been generated.`
        : "No enrolled tutor students are available for this month's payout calculation.");
      return;
    }
    setPayoutSaving(true);
    try {
      const saved = await onGenerateTutorPayouts(payouts);
      setPayoutMessage(saved === false
        ? 'Payout records were not saved. Please try again.'
        : `Generated ${payouts.length} pending tutor payout(s) for ${currentMonthLabel}.`);
    } catch (error) {
      setPayoutMessage(error.message);
    } finally {
      setPayoutSaving(false);
    }
  };

  return (
    <section>
      <div className="portal-kpi-grid">
        <div className="portal-card">
          <p className="portal-kpi-label">Active Enrolled Monthly Billing</p>
          <strong className="portal-kpi-value">R{enrolledRevenue}</strong>
        </div>
        <div className="portal-card">
          <p className="portal-kpi-label">Total Allocated Dept Budgets</p>
          <strong className="portal-kpi-value">
            R{Number(opsData.budgets.marketing_head) + Number(opsData.budgets.academic_head) + Number(opsData.budgets.wellness_welfare)}
          </strong>
        </div>
        <div className="portal-card">
          <p className="portal-kpi-label">Pending Staff Payouts</p>
          <strong className="portal-kpi-value">
            R{opsData.staffPayouts.filter((p) => p.status === 'Pending').reduce((s, p) => s + p.amount, 0)}
          </strong>
        </div>
      </div>

      <div className="portal-chart-grid">
        <DirectorChart
          title="Recorded income and expenses"
          description="Compare totals from the entries currently recorded in the financial ledger."
          type="doughnut"
          data={financeChartData}
        />
        <DirectorChart
          title="Department budget allocations"
          description="Review how the current monthly budget is distributed across departments."
          data={budgetChartData}
        />
      </div>

      <div className="portal-tabs">
        <button type="button" className="btn portal-tab" aria-pressed={tab === 'ledger'} onClick={() => setTab('ledger')}>
          Financial Ledger
        </button>
        <button type="button" className="btn portal-tab" aria-pressed={tab === 'budgets'} onClick={() => setTab('budgets')}>
          Allocate Department Budgets
        </button>
        <button type="button" className="btn portal-tab" aria-pressed={tab === 'staff_payments'} onClick={() => setTab('staff_payments')}>
          Staff &amp; Tutor Payments
        </button>
        <button type="button" className="btn portal-tab" aria-pressed={tab === 'tutor_commission'} onClick={() => setTab('tutor_commission')}>
          Tutor commission &amp; promotions
        </button>
        <button type="button" className="btn portal-tab" aria-pressed={tab === 'upcoming'} onClick={() => setTab('upcoming')}>
          + Future Finance Pages
        </button>
      </div>

      {tab === 'ledger' && (
        <div className="grid-2" style={{ alignItems: 'start' }}>
          <form onSubmit={handleRecordTx} className="portal-card" style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
            <h3 className="portal-section-title" style={{ fontSize: '1.1rem', marginBottom: 0 }}>Record Financial Entry</h3>
            <label className="form-field">
              <span>Type</span>
              <select className="form-control" value={txType} onChange={(e) => setTxType(e.target.value)}>
                <option value="Income">Income</option>
                <option value="Expense">Expense</option>
              </select>
            </label>
            <label className="form-field">
              <span>Category</span>
              <input type="text" required className="form-control" placeholder="e.g. Student EFT / Software / Ads" value={txCategory} onChange={(e) => setTxCategory(e.target.value)} />
            </label>
            <label className="form-field">
              <span>Amount (R)</span>
              <input type="number" min="1" required className="form-control" value={txAmount} onChange={(e) => setTxAmount(e.target.value)} />
            </label>
            <label className="form-field">
              <span>Reference / Note</span>
              <input type="text" className="form-control" value={txNote} onChange={(e) => setTxNote(e.target.value)} />
            </label>
            {transactionMessage && <p className="portal-form-message" role="status">{transactionMessage}</p>}
            <button type="submit" className="btn btn-purple" disabled={transactionSaving}>
              {transactionSaving ? 'Saving...' : 'Save Entry'}
            </button>
          </form>

          <div className="portal-student-list">
            {opsData.financeTransactions.map((tx) => (
              <article key={tx.id} className="portal-card">
                <span className={`badge ${tx.type === 'Income' ? 'badge-enrolled' : 'badge-registered'}`}>{tx.type} · {tx.date}</span>
                <h3 style={{ marginTop: '0.4rem' }}>{tx.category} — R{tx.amount}</h3>
                <p className="portal-muted">{tx.note}</p>
              </article>
            ))}
          </div>
        </div>
      )}

      {tab === 'budgets' && (
        <div className="portal-card">
          <h3 className="portal-section-title" style={{ fontSize: '1.15rem' }}>Department Budget Allocations (Monthly)</h3>
          <div className="portal-pricing-grid">
            <label className="portal-pricing-field">
              <span>Marketing Team Budget (R)</span>
              <input type="number" min="0" value={opsData.budgets.marketing_head} onChange={(e) => onAllocateBudget('marketing_head', e.target.value)} />
            </label>
            <label className="portal-pricing-field">
              <span>Academic Head Budget (R)</span>
              <input type="number" min="0" value={opsData.budgets.academic_head} onChange={(e) => onAllocateBudget('academic_head', e.target.value)} />
            </label>
            <label className="portal-pricing-field">
              <span>Wellness &amp; Social Welfare Budget (R)</span>
              <input type="number" min="0" value={opsData.budgets.wellness_welfare} onChange={(e) => onAllocateBudget('wellness_welfare', e.target.value)} />
            </label>
          </div>
        </div>
      )}

      {tab === 'staff_payments' && (
        <div className="portal-student-list">
          <article className="portal-card">
            <h3 className="portal-section-title">Monthly tutor payouts</h3>
            <p className="portal-muted">
              Calculates the configured percentage of each enrolled student's monthly subject fee. The amount does not increase for more than 8 classes in a month.
            </p>
            {payoutMessage && <p className="portal-form-message" role="status">{payoutMessage}</p>}
            <button type="button" className="btn btn-purple" onClick={handleGeneratePayouts} disabled={payoutSaving}>
              {payoutSaving ? 'Generating...' : `Generate ${currentMonthLabel} tutor payouts`}
            </button>
          </article>
          {opsData.staffPayouts.map((pay) => (
            <article key={pay.id} className="portal-card portal-student-card">
              <div>
                <span className={`badge ${pay.status === 'Paid' ? 'badge-enrolled' : 'badge-registered'}`}>{pay.status}</span>
                <h3>{pay.staffName} · {pay.role}</h3>
                <p className="portal-muted">
                  {pay.month} · Payout: R{Number(pay.amount).toFixed(2)}
                  {pay.commissionPercent != null && ` · Commission: ${pay.commissionPercent}%`}
                  {pay.loggedClasses != null && ` · Classes credited: ${pay.payableClasses}/${pay.classLimit}`}
                </p>
              </div>
              {pay.status === 'Pending' ? (
                <button type="button" className="btn btn-purple" onClick={() => onMarkPayoutPaid(pay.id)}>
                  Process &amp; Mark Paid
                </button>
              ) : (
                <span className="portal-paid-status">
                  <CheckCircle2 size={16} /> Paid
                </span>
              )}
            </article>
          ))}
        </div>
      )}

      {tab === 'tutor_commission' && (
        <div className="portal-student-list">
          <form className="portal-card tutor-form" onSubmit={handleCommissionSubmit}>
            <h3 className="portal-section-title">Set tutor commission</h3>
            <p className="portal-muted">
              The configured percentage applies to each enrolled student's monthly fee for the tutor's subject. Current rate: {opsData.tutorCommissionPercent ?? 85}%.
            </p>
            <div className="tutor-date-form">
              <label className="portal-pricing-field">
                <span>Commission percentage</span>
                <input
                  type="number"
                  min="0"
                  max="100"
                  step="0.1"
                  required
                  value={commissionDraft}
                  onChange={(event) => setCommissionDraft(event.target.value)}
                />
              </label>
              <button type="submit" className="btn btn-purple" disabled={commissionSaving}>
                {commissionSaving ? 'Saving...' : 'Save commission rate'}
              </button>
            </div>
            {commissionMessage && <p className="portal-form-message" role="status">{commissionMessage}</p>}
          </form>

          <article className="portal-card">
            <h3 className="portal-section-title">University promotion approvals</h3>
            {opsData.tutorPromotions.filter((promotion) => promotion.price > 250 || promotion.status === 'Pending Finance Approval').length === 0 ? (
              <p className="portal-muted">No tutor promotions are waiting for Finance approval.</p>
            ) : opsData.tutorPromotions
              .filter((promotion) => promotion.price > 250 || promotion.status === 'Pending Finance Approval')
              .map((promotion) => (
                <div className="portal-student-card tutor-promo-review" key={promotion.id}>
                  <div>
                    <span className={`badge ${promotion.status === 'Active' ? 'badge-enrolled' : 'badge-registered'}`}>{promotion.status}</span>
                    <h3>{promotion.tutorName} · {promotion.subject}</h3>
                    <p className="portal-muted">Requested class price: R{Number(promotion.price).toFixed(2)}</p>
                  </div>
                  {promotion.status === 'Pending Finance Approval' && (
                    <div className="tutor-action-group">
                      <button type="button" className="btn btn-purple" onClick={() => onReviewTutorPromotion(promotion.id, true)}>Approve</button>
                      <button type="button" className="btn portal-quiet-button" onClick={() => onReviewTutorPromotion(promotion.id, false)}>Reject</button>
                    </div>
                  )}
                </div>
              ))}
          </article>
        </div>
      )}

      {tab === 'upcoming' && (
        <div className="portal-card">
          <h3 className="portal-section-title" style={{ fontSize: '1.1rem' }}>Reserved Space — Tax Invoices &amp; Payslip Exports</h3>
          <p className="portal-muted">Space reserved for automated 85%/15% monthly payroll calculation and downloadable financial statements.</p>
        </div>
      )}
    </section>
  );
}