import { useEffect, useState } from 'react';
import { flexRender, getCoreRowModel, getPaginationRowModel, useReactTable } from '@tanstack/react-table';
import {
  adjustCompanyReserve,
  closeFinancialMonth,
  confirmPayout,
  createFinanceTransaction,
  deleteFinanceTransaction,
  FinancePricingDetails,
  getAnnualFinancialSummary,
  getDepartmentBudgets,
  getFinanceTransactions,
  getFinancialSummary,
  generatePayouts,
  getPayouts,
  getReserveAdjustments,
  saveDepartmentBudget,
  updateFinanceTransaction,
} from '@entities/finance';
import styles from './FinanceWorkspace.module.css';

const DEPARTMENTS = [
  'Executive',
  'Operations',
  'Academics',
  'Marketing',
  'Social & Welfare',
  'Wellness & Welfare',
  'Finance',
];
const FINANCE_PAGE_SIZES = [10, 25, 50, 100];
const EMPTY_FINANCE_ROWS = [];

const TRANSACTION_COLUMNS = [
  {
    accessorKey: 'occurredAtUtc',
    header: 'Date',
    cell: ({ getValue }) => new Date(getValue()).toLocaleDateString(),
  },
  { accessorKey: 'type', header: 'Type' },
  { accessorKey: 'category', header: 'Category' },
  {
    accessorKey: 'note',
    header: 'Note',
    cell: ({ getValue }) => getValue() || '—',
  },
  {
    accessorKey: 'amount',
    header: 'Amount',
    cell: ({ getValue }) => money(getValue()),
  },
  {
    id: 'actions',
    header: '',
    cell: ({ row, table }) => !table.options.meta?.isClosed && (
      <>
        <button
          className={styles.textButton}
          type="button"
          disabled={table.options.meta?.saving}
          onClick={() => table.options.meta?.onEditTransaction(row.original)}
        >
          Edit
        </button>
        {' · '}
        <button
          className={styles.textButton}
          type="button"
          disabled={table.options.meta?.saving}
          onClick={() => table.options.meta?.onDeleteTransaction(row.original)}
        >
          Delete
        </button>
      </>
    ),
  },
];

const RESERVE_ADJUSTMENT_COLUMNS = [
  {
    accessorKey: 'createdAtUtc',
    header: 'Date',
    cell: ({ getValue }) => new Date(getValue()).toLocaleDateString(),
  },
  { accessorKey: 'type', header: 'Type' },
  {
    accessorKey: 'note',
    header: 'Note',
    cell: ({ getValue }) => getValue() || '—',
  },
  {
    accessorKey: 'amount',
    header: 'Amount',
    cell: ({ getValue }) => money(getValue()),
  },
  {
    accessorKey: 'balanceAfter',
    header: 'Balance after',
    cell: ({ getValue }) => money(getValue()),
  },
];

const PAYOUT_COLUMNS = [
  { accessorKey: 'staffName', header: 'Recipient' },
  { accessorKey: 'role', header: 'Role' },
  {
    accessorKey: 'amount',
    header: 'Amount',
    cell: ({ getValue }) => money(getValue()),
  },
  { accessorKey: 'status', header: 'Status' },
  {
    id: 'paymentReference',
    header: 'Payment reference',
    cell: ({ row, table }) => row.original.status.toLowerCase() === 'paid'
      ? row.original.paymentReference || '—'
      : (
        <input
          aria-label={`Payment reference for ${row.original.staffName}`}
          maxLength="120"
          value={table.options.meta?.paymentReferences[row.original.id] || ''}
          onChange={(event) => table.options.meta?.setPaymentReferences((items) => ({
            ...items,
            [row.original.id]: event.target.value,
          }))}
        />
      ),
  },
  {
    id: 'actions',
    header: '',
    cell: ({ row, table }) => row.original.status.toLowerCase() !== 'paid' && (
      <button
        className={styles.primaryButton}
        type="button"
        disabled={table.options.meta?.saving}
        onClick={() => table.options.meta?.onConfirmPayout(row.original)}
      >
        Confirm paid
      </button>
    ),
  },
];

const SNAPSHOT_COLUMNS = [
  { accessorKey: 'period', header: 'Period' },
  {
    accessorKey: 'isClosed',
    header: 'Status',
    cell: ({ getValue }) => getValue() ? 'Closed snapshot' : 'Open',
  },
  {
    accessorKey: 'grossActiveBilling',
    header: 'Gross billing',
    cell: ({ getValue }) => money(getValue()),
  },
  {
    accessorKey: 'companyCommissionRevenue',
    header: 'Commission',
    cell: ({ getValue }) => money(getValue()),
  },
  {
    accessorKey: 'totalActualStaffDue',
    header: 'Payroll',
    cell: ({ getValue }) => money(getValue()),
  },
  {
    accessorKey: 'netMonthlyProfit',
    header: 'Net profit',
    cell: ({ getValue }) => money(getValue()),
  },
  {
    accessorKey: 'companyReserveBalance',
    header: 'Reserve',
    cell: ({ getValue }) => money(getValue()),
  },
];

function currentPeriod() {
  return new Date().toISOString().slice(0, 7);
}

function currentDateTime() {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 16);
}

function dateTimeLocalWithOffset(value) {
  const date = new Date(value);
  const offsetMinutes = -date.getTimezoneOffset();
  const sign = offsetMinutes >= 0 ? '+' : '-';
  const absoluteOffset = Math.abs(offsetMinutes);
  const hours = String(Math.floor(absoluteOffset / 60)).padStart(2, '0');
  const minutes = String(absoluteOffset % 60).padStart(2, '0');
  return `${value}:00${sign}${hours}:${minutes}`;
}

function dateTimeLocalFromUtc(value) {
  const date = new Date(value);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 16);
}

function money(value) {
  return `R${Number(value || 0).toLocaleString('en-ZA', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function FinanceMetric({ label, value }) {
  return (
    <article className={styles.metric}>
      <span>{label}</span>
      <strong>{money(value)}</strong>
    </article>
  );
}

function FinanceTable({ table, emptyMessage }) {
  const rows = table.getRowModel().rows;
  const totalRows = table.getCoreRowModel().rows.length;
  const { pageIndex, pageSize } = table.getState().pagination;
  const firstRow = totalRows === 0 ? 0 : pageIndex * pageSize + 1;
  const lastRow = Math.min((pageIndex + 1) * pageSize, totalRows);

  return (
    <div className={styles.dataTable}>
      <div className={styles.tableWrap}>
        <table>
          <thead>
            {table.getHeaderGroups().map((headerGroup) => (
              <tr key={headerGroup.id}>
                {headerGroup.headers.map((header) => (
                  <th key={header.id}>
                    {header.isPlaceholder
                      ? null
                      : flexRender(header.column.columnDef.header, header.getContext())}
                  </th>
                ))}
              </tr>
            ))}
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td colSpan={table.getVisibleLeafColumns().length}>{emptyMessage}</td>
              </tr>
            ) : rows.map((row) => (
              <tr key={row.id}>
                {row.getVisibleCells().map((cell) => (
                  <td key={cell.id}>
                    {flexRender(cell.column.columnDef.cell, cell.getContext())}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className={styles.pagination}>
        <span>Showing {firstRow}–{lastRow} of {totalRows}</span>
        <label>
          Rows per page
          <select
            value={pageSize}
            onChange={(event) => table.setPageSize(Number(event.target.value))}
          >
            {FINANCE_PAGE_SIZES.map((size) => (
              <option key={size} value={size}>{size}</option>
            ))}
          </select>
        </label>
        <div className={styles.pageControls}>
          <button
            type="button"
            onClick={() => table.previousPage()}
            disabled={!table.getCanPreviousPage()}
          >
            Previous
          </button>
          <span>
            Page {pageIndex + 1} of {Math.max(1, table.getPageCount())}
          </span>
          <button
            type="button"
            onClick={() => table.nextPage()}
            disabled={!table.getCanNextPage()}
          >
            Next
          </button>
        </div>
      </div>
    </div>
  );
}

export default function FinanceWorkspace({ currentUser, activeView, pageTitle }) {
  const [period, setPeriod] = useState(currentPeriod);
  const [year, setYear] = useState(String(new Date().getFullYear()));
  const [summary, setSummary] = useState(null);
  const [annual, setAnnual] = useState(null);
  const [transactions, setTransactions] = useState([]);
  const [reserveAdjustments, setReserveAdjustments] = useState([]);
  const [payouts, setPayouts] = useState([]);
  const [budgets, setBudgets] = useState([]);
  const [loadedRequestKey, setLoadedRequestKey] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const [transactionDraft, setTransactionDraft] = useState({
    type: 'Income',
    category: '',
    amount: '',
    occurredAtUtc: currentDateTime(),
    note: '',
  });
  const [editingTransactionId, setEditingTransactionId] = useState(null);
  const [budgetDraft, setBudgetDraft] = useState({
    department: DEPARTMENTS[0],
    amount: '',
    note: '',
  });
  const [reserveDraft, setReserveDraft] = useState({
    type: 'Deposit',
    amount: '',
    note: '',
  });
  const [paymentReferences, setPaymentReferences] = useState({});
  const requestKey = `${activeView}|${period}|${year}|${reloadKey}`;
  const pageKey = `${activeView}|${period}|${year}`;
  const loading = loadedRequestKey !== requestKey;

  useEffect(() => {
    const controller = new AbortController();

    let request;
    if (activeView === 'snapshots') {
      request = getAnnualFinancialSummary(Number(year), controller.signal)
        .then(setAnnual);
    } else if (activeView === 'payouts') {
      request = Promise.all([
        getFinancialSummary(period, controller.signal),
        getPayouts(period, controller.signal),
      ]).then(([nextSummary, nextPayouts]) => {
        setSummary(nextSummary);
        setPayouts(nextPayouts);
      });
    } else if (activeView === 'budgets') {
      request = getDepartmentBudgets(period, controller.signal).then(setBudgets);
    } else if (activeView === 'finances') {
      request = Promise.all([
        getFinancialSummary(period, controller.signal),
        getFinanceTransactions(period, controller.signal),
        getReserveAdjustments(period, controller.signal),
      ]).then(([nextSummary, nextTransactions, nextAdjustments]) => {
        setSummary(nextSummary);
        setTransactions(nextTransactions);
        setReserveAdjustments(nextAdjustments);
      });
    } else {
      request = getFinancialSummary(period, controller.signal).then(setSummary);
    }

    request
    .then(() => {
      if (!controller.signal.aborted) setError(null);
    })
      .catch((requestError) => {
        if (!controller.signal.aborted) {
          setError({ key: requestKey, message: requestError.message });
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoadedRequestKey(requestKey);
      });

    return () => controller.abort();
  }, [activeView, period, year, reloadKey, requestKey]);

  const runAction = async (action, successMessage) => {
    setSaving(true);
    setError(null);
    setMessage(null);
    try {
      await action();
      setMessage({ key: pageKey, text: successMessage });
      setReloadKey((value) => value + 1);
    } catch (actionError) {
      setError({ key: requestKey, message: actionError.message });
    } finally {
      setSaving(false);
    }
  };

  const addTransaction = (event) => {
    event.preventDefault();
    const successMessage = editingTransactionId
      ? 'Transaction updated.'
      : 'Transaction recorded.';
    runAction(async () => {
      const request = {
        ...transactionDraft,
        amount: Number(transactionDraft.amount),
        period,
        occurredAtUtc: dateTimeLocalWithOffset(transactionDraft.occurredAtUtc),
      };
      if (editingTransactionId) {
        await updateFinanceTransaction(editingTransactionId, request);
      } else {
        await createFinanceTransaction(request);
      }
      setEditingTransactionId(null);
      setTransactionDraft({
        type: 'Income',
        category: '',
        amount: '',
        occurredAtUtc: currentDateTime(),
        note: '',
      });
    }, successMessage);
  };

  const startEditingTransaction = (transaction) => {
    setEditingTransactionId(transaction.id);
    setTransactionDraft({
      type: transaction.type,
      category: transaction.category,
      amount: String(transaction.amount),
      occurredAtUtc: dateTimeLocalFromUtc(transaction.occurredAtUtc),
      note: transaction.note || '',
    });
  };

  const saveBudget = (event) => {
    event.preventDefault();
    runAction(() => saveDepartmentBudget({
      ...budgetDraft,
      amount: Number(budgetDraft.amount),
      period,
    }), 'Department budget saved.');
  };

  const adjustReserve = (event) => {
    event.preventDefault();
    runAction(() => adjustCompanyReserve({
      ...reserveDraft,
      amount: Number(reserveDraft.amount),
      period,
    }), 'Reserve adjustment recorded.');
  };

  const handleCloseMonth = () => {
    runAction(() => closeFinancialMonth(period), `${period} snapshot closed.`);
  };

  const handleConfirmPayout = (payout) => {
    const paymentReference = paymentReferences[payout.id]?.trim();
    if (!paymentReference) {
      setError('Enter the EFT reference before confirming payment.');
      return;
    }
    runAction(
      () => confirmPayout(payout.id, paymentReference),
      `Payment confirmed for ${payout.staffName}.`,
    );
  };

  const handleGeneratePayouts = () => {
    runAction(
      () => generatePayouts(period),
      `Payouts generated for ${period}.`,
    );
  };

  const handleDeleteTransaction = (transaction) => {
    if (!window.confirm(`Delete the ${transaction.type.toLowerCase()} record "${transaction.category}"?`)) {
      return;
    }
    runAction(
      () => deleteFinanceTransaction(transaction.id),
      'Transaction deleted.',
    );
  };

  // eslint-disable-next-line react-hooks/incompatible-library -- TanStack table owns pagination.
  const transactionTable = useReactTable({
    data: transactions,
    columns: TRANSACTION_COLUMNS,
    meta: {
      isClosed: summary?.isClosed,
      saving,
      onEditTransaction: startEditingTransaction,
      onDeleteTransaction: handleDeleteTransaction,
    },
    getCoreRowModel: getCoreRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    initialState: { pagination: { pageIndex: 0, pageSize: 50 } },
    getRowId: (transaction) => transaction.id,
  });
  const reserveAdjustmentsTable = useReactTable({
    data: reserveAdjustments,
    columns: RESERVE_ADJUSTMENT_COLUMNS,
    getCoreRowModel: getCoreRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    initialState: { pagination: { pageIndex: 0, pageSize: 50 } },
    getRowId: (adjustment) => adjustment.id,
  });
  const payoutsTable = useReactTable({
    data: payouts,
    columns: PAYOUT_COLUMNS,
    meta: {
      saving,
      paymentReferences,
      setPaymentReferences,
      onConfirmPayout: handleConfirmPayout,
    },
    getCoreRowModel: getCoreRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    initialState: { pagination: { pageIndex: 0, pageSize: 50 } },
    getRowId: (payout) => payout.id,
  });
  const snapshotsTable = useReactTable({
    data: annual?.months ?? EMPTY_FINANCE_ROWS,
    columns: SNAPSHOT_COLUMNS,
    getCoreRowModel: getCoreRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    initialState: { pagination: { pageIndex: 0, pageSize: 50 } },
    getRowId: (month) => month.period,
  });

  return (
    <section className={styles.workspace} aria-labelledby="finance-title">
      <header className={styles.header}>
        <div>
          <p className={styles.kicker}>Finance Portal</p>
          <h2 id="finance-title">{pageTitle}</h2>
          <p className={styles.meta}>
            Signed in as {currentUser?.username}. Values are shown in South African rand.
          </p>
        </div>
        {activeView !== 'snapshots' ? (
          <label className={styles.periodField}>
            <span>Financial period</span>
            <input
              type="month"
              required
              value={period}
              onChange={(event) => setPeriod(event.target.value)}
            />
          </label>
        ) : (
          <label className={styles.periodField}>
            <span>Year</span>
            <input
              type="number"
              min="2000"
              max="9999"
              required
              value={year}
              onChange={(event) => setYear(event.target.value)}
            />
          </label>
        )}
      </header>

      {error?.key === requestKey && <p className={styles.error} role="alert">{error.message}</p>}
      {message?.key === pageKey && <p className={styles.success} role="status">{message.text}</p>}
      {loading && <p className={styles.notice} role="status">Loading financial records…</p>}

      {!loading && ['dashboard', 'finances'].includes(activeView) && (
        <FinancePricingDetails />
      )}

      {!loading && summary && (activeView === 'dashboard' || activeView === 'finances') && (
        <div className={styles.metrics}>
          <FinanceMetric label="Gross active billing" value={summary.grossActiveBilling} />
          <FinanceMetric label="Company commission" value={summary.companyCommissionRevenue} />
          <FinanceMetric label="Staff payroll" value={summary.totalActualStaffDue} />
          <FinanceMetric label="Net monthly profit" value={summary.netMonthlyProfit} />
          <FinanceMetric label="Company reserve" value={summary.companyReserveBalance} />
          <FinanceMetric label="Estimated valuation" value={summary.estimatedCompanyValuation} />
        </div>
      )}

      {!loading && activeView === 'dashboard' && summary && (
        <article className={styles.panel}>
          <h3>Monthly snapshot</h3>
          <p>
            {summary.isClosed
              ? `The ${period} financial period is closed and its values are locked.`
              : `The ${period} period is open. Review transactions, payouts, and budgets before closing it.`}
          </p>
          <div className={styles.payroll}>
            <h4>Calculated staff payroll</h4>
            {summary.staffPayroll.map((item) => (
              <div className={styles.row} key={item.staffMemberId || item.staffName}>
                <span>{item.staffName}{item.roleTitle ? ` · ${item.roleTitle}` : ''}</span>
                <strong>{money(item.amountDue)}</strong>
              </div>
            ))}
            {summary.staffPayroll.length === 0 && <p>No payroll items for this period.</p>}
          </div>
        </article>
      )}

      {!loading && activeView === 'finances' && (
        <>
          <div className={styles.columns}>
            <form className={styles.panel} onSubmit={addTransaction}>
              <h3>{editingTransactionId ? 'Edit transaction' : 'Record transaction'}</h3>
              <div className={styles.formGrid}>
                <label>
                  Type
                  <select
                    value={transactionDraft.type}
                    onChange={(event) => setTransactionDraft((draft) => ({ ...draft, type: event.target.value }))}
                  >
                    <option>Income</option>
                    <option>Expense</option>
                  </select>
                </label>
                <label>
                  Category
                  <input
                    required
                    maxLength="120"
                    value={transactionDraft.category}
                    onChange={(event) => setTransactionDraft((draft) => ({ ...draft, category: event.target.value }))}
                  />
                </label>
                <label>
                  Amount
                  <input
                    required
                    min="0.01"
                    step="0.01"
                    type="number"
                    value={transactionDraft.amount}
                    onChange={(event) => setTransactionDraft((draft) => ({ ...draft, amount: event.target.value }))}
                  />
                </label>
                <label>
                  Date and time
                  <input
                    required
                    type="datetime-local"
                    value={transactionDraft.occurredAtUtc}
                    onChange={(event) => setTransactionDraft((draft) => ({ ...draft, occurredAtUtc: event.target.value }))}
                  />
                </label>
                <label className={styles.fullWidth}>
                  Note
                  <textarea
                    maxLength="1000"
                    value={transactionDraft.note}
                    onChange={(event) => setTransactionDraft((draft) => ({ ...draft, note: event.target.value }))}
                  />
                </label>
              </div>
              <button className={styles.primaryButton} type="submit" disabled={saving || summary?.isClosed}>
                {editingTransactionId ? 'Save transaction' : 'Record transaction'}
              </button>
              {editingTransactionId && (
                <button
                  className={styles.secondaryButton}
                  type="button"
                  disabled={saving}
                  onClick={() => {
                    setEditingTransactionId(null);
                    setTransactionDraft({
                      type: 'Income',
                      category: '',
                      amount: '',
                      occurredAtUtc: currentDateTime(),
                      note: '',
                    });
                  }}
                >
                  Cancel edit
                </button>
              )}
            </form>

            <form className={styles.panel} onSubmit={adjustReserve}>
              <h3>Adjust company reserve</h3>
              <div className={styles.formGrid}>
                <label>
                  Adjustment
                  <select
                    value={reserveDraft.type}
                    onChange={(event) => setReserveDraft((draft) => ({ ...draft, type: event.target.value }))}
                  >
                    <option>Deposit</option>
                    <option>Withdrawal</option>
                  </select>
                </label>
                <label>
                  Amount
                  <input
                    required
                    min="0.01"
                    step="0.01"
                    type="number"
                    value={reserveDraft.amount}
                    onChange={(event) => setReserveDraft((draft) => ({ ...draft, amount: event.target.value }))}
                  />
                </label>
                <label className={styles.fullWidth}>
                  Note
                  <textarea
                    required
                    maxLength="500"
                    value={reserveDraft.note}
                    onChange={(event) => setReserveDraft((draft) => ({ ...draft, note: event.target.value }))}
                  />
                </label>
              </div>
              <button className={styles.primaryButton} type="submit" disabled={saving || summary?.isClosed}>
                Save reserve adjustment
              </button>
              <button
                className={styles.secondaryButton}
                type="button"
                disabled={saving || summary?.isClosed}
                onClick={handleCloseMonth}
              >
                Close month and create snapshot
              </button>
            </form>
          </div>

          <article className={styles.panel}>
            <h3>Finance transactions · {period}</h3>
            <FinanceTable
              table={transactionTable}
              emptyMessage="No transactions recorded for this period."
            />
          </article>
          <article className={styles.panel}>
            <h3>Reserve adjustments · {period}</h3>
            <FinanceTable
              table={reserveAdjustmentsTable}
              emptyMessage="No reserve adjustments recorded for this period."
            />
          </article>
        </>
      )}

      {!loading && activeView === 'payouts' && (
        <article className={styles.panel}>
          <div className={styles.panelHeader}>
            <h3>Payouts · {period}</h3>
            <button
              className={styles.primaryButton}
              type="button"
              disabled={saving || !summary?.isClosed}
              onClick={handleGeneratePayouts}
            >
              Generate from verified sessions
            </button>
          </div>
          {!summary?.isClosed && (
            <p className={styles.notice}>Close this period's snapshot before generating payouts.</p>
          )}
          <FinanceTable table={payoutsTable} emptyMessage="No payouts found for this period." />
        </article>
      )}

      {!loading && activeView === 'budgets' && (
        <>
          <form className={styles.panel} onSubmit={saveBudget}>
            <h3>Set department budget · {period}</h3>
            <div className={styles.formGrid}>
              <label>
                Department
                <select
                  value={budgetDraft.department}
                  onChange={(event) => setBudgetDraft((draft) => ({ ...draft, department: event.target.value }))}
                >
                  {DEPARTMENTS.map((department) => <option key={department}>{department}</option>)}
                </select>
              </label>
              <label>
                Amount
                <input
                  required
                  min="0"
                  step="0.01"
                  type="number"
                  value={budgetDraft.amount}
                  onChange={(event) => setBudgetDraft((draft) => ({ ...draft, amount: event.target.value }))}
                />
              </label>
              <label className={styles.fullWidth}>
                Note
                <textarea
                  maxLength="500"
                  value={budgetDraft.note}
                  onChange={(event) => setBudgetDraft((draft) => ({ ...draft, note: event.target.value }))}
                />
              </label>
            </div>
            <button className={styles.primaryButton} type="submit" disabled={saving}>
              Save budget
            </button>
          </form>
          <article className={styles.panel}>
            <h3>Department budgets</h3>
            {budgets.map((budget) => (
              <div className={styles.row} key={budget.id}>
                <span>{budget.department}{budget.note ? ` · ${budget.note}` : ''}</span>
                <strong>{money(budget.amount)}</strong>
              </div>
            ))}
            {budgets.length === 0 && <p className={styles.notice}>No budgets set for {period}.</p>}
          </article>
        </>
      )}

      {!loading && activeView === 'snapshots' && (
        <>
          {annual && (
            <div className={styles.metrics}>
              <FinanceMetric label="Annual gross billing" value={annual.grossBilling} />
              <FinanceMetric label="Annual commission" value={annual.companyCommissionRevenue} />
              <FinanceMetric label="Annual payroll" value={annual.staffPayroll} />
              <FinanceMetric label="Annual net profit" value={annual.netProfit} />
            </div>
          )}
          <article className={styles.panel}>
            <h3>Monthly financial snapshots · {year}</h3>
            <FinanceTable table={snapshotsTable} emptyMessage="No monthly records found." />
          </article>
        </>
      )}
    </section>
  );
}
