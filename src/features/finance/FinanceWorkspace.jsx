import { useEffect, useState } from 'react';
import { flexRender, getCoreRowModel, getPaginationRowModel, useReactTable } from '@tanstack/react-table';
import {
  adjustCompanyReserve,
  closeFinancialMonth,
  confirmPayout,
  createFinanceTransaction,
  deleteFinanceTransaction,
  FinancePricingDetails,
  getComplianceDocumentCategories,
  getComplianceDocumentUrl,
  getComplianceDocuments,
  getAnnualFinancialSummary,
  getDepartmentBudgets,
  getFinancePeriodPack,
  getFinanceReadiness,
  getFinanceTransactions,
  getFinancialSummary,
  generatePayouts,
  getPayouts,
  getReserveAdjustments,
  saveDepartmentBudget,
  uploadComplianceDocument,
  updateFinanceTransaction,
  verifyComplianceDocument,
  archiveComplianceDocument,
} from '@entities/finance';
import {
  Button,
  DataTable,
  EmptyState,
  Modal,
  Skeleton,
  StatusBadge,
  Tabs,
} from '@shared/ui';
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
    meta: { numeric: true },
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
          className={styles.deleteButton}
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
    meta: { numeric: true },
    cell: ({ getValue }) => money(getValue()),
  },
  {
    accessorKey: 'balanceAfter',
    header: 'Balance after',
    meta: { numeric: true },
    cell: ({ getValue }) => money(getValue()),
  },
];

const PAYOUT_COLUMNS = [
  { accessorKey: 'staffName', header: 'Recipient' },
  { accessorKey: 'role', header: 'Role' },
  {
    accessorKey: 'amount',
    header: 'Amount',
    meta: { numeric: true },
    cell: ({ getValue }) => money(getValue()),
  },
  {
    accessorKey: 'status',
    header: 'Status',
    cell: ({ getValue }) => {
      const status = getValue();
      return <StatusBadge status={getStatusTone(status)}>{status}</StatusBadge>;
    },
  },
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
    id: 'proofDocumentId',
    header: 'Proof document',
    cell: ({ row, table }) => row.original.status.toLowerCase() === 'paid'
      ? row.original.proofDocumentId || '—'
      : (
        <select
          aria-label={`Proof document for ${row.original.staffName}`}
          value={table.options.meta?.payoutProofDocuments[row.original.id] || ''}
          onChange={(event) => table.options.meta?.setPayoutProofDocuments((items) => ({
            ...items,
            [row.original.id]: event.target.value,
          }))}
        >
          <option value="">No proof attached</option>
          {(table.options.meta?.proofDocuments || []).map((document) => (
            <option key={document.id} value={document.id}>
              {document.categoryName} · {document.title}
            </option>
          ))}
        </select>
      ),
  },
  {
    id: 'overrideReason',
    header: 'Override reason',
    cell: ({ row, table }) => row.original.status.toLowerCase() === 'paid'
      ? row.original.overrideReason || '—'
      : (
        <input
          aria-label={`Override reason for ${row.original.staffName}`}
          maxLength="500"
          value={table.options.meta?.payoutOverrideReasons[row.original.id] || ''}
          onChange={(event) => table.options.meta?.setPayoutOverrideReasons((items) => ({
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
    cell: ({ getValue }) => (
      <StatusBadge status={getValue() ? 'success' : 'warning'}>
        {getValue() ? 'Closed snapshot' : 'Open'}
      </StatusBadge>
    ),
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

function getStatusTone(status) {
  const value = String(status || '').toLowerCase();
  if (['pass', 'valid', 'active', 'paid', 'closed', 'success'].includes(value)) return 'success';
  if (['fail', 'expired', 'error', 'overdue', 'rejected'].includes(value)) return 'danger';
  if (['warning', 'expiringin30d', 'pending', 'missing'].includes(value)) return 'warning';
  return 'neutral';
}

function saveDownload(filename, blob) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  })[character]);
}

function expiryCountdown(value) {
  if (!value) return '';
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const expiry = new Date(`${value}T00:00:00`);
  const days = Math.ceil((expiry.getTime() - today.getTime()) / 86_400_000);
  return days < 0 ? `expired ${Math.abs(days)} day(s) ago` : `${days} day(s) remaining`;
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
  const headers = table.getHeaderGroups()[0]?.headers ?? [];
  const columns = headers.map((header) => ({
    key: header.column.id,
    header: header.isPlaceholder
      ? null
      : flexRender(header.column.columnDef.header, header.getContext()),
    numeric: Boolean(header.column.columnDef.meta?.numeric),
  }));
  const tableRows = rows.map((row) => Object.fromEntries(
    row.getVisibleCells().map((cell) => [
      cell.column.id,
      flexRender(cell.column.columnDef.cell, cell.getContext()),
    ]),
  ));
  const totalRows = table.getCoreRowModel().rows.length;
  const { pageIndex, pageSize } = table.getState().pagination;
  const firstRow = totalRows === 0 ? 0 : pageIndex * pageSize + 1;
  const lastRow = Math.min((pageIndex + 1) * pageSize, totalRows);

  return (
    <div className={styles.dataTable}>
      <div className={styles.tableWrap}>
        <DataTable
          columns={columns}
          rows={tableRows}
          rowKey={(_, index) => rows[index]?.id ?? index}
          label="Finance records"
          emptyState={
            <EmptyState
              title="No records for this period"
              description={emptyMessage}
            />
          }
        />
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

function ReadinessStrip({ readiness, period, onExport, onPrint }) {
  return (
    <section className={styles.readiness} aria-labelledby="finance-readiness-title">
      <div className={styles.readinessHeader}>
        <div>
          <h3 id="finance-readiness-title">Monthly readiness · {period}</h3>
          <p>
            {readiness.requireProofOnClose
              ? 'Proof attachments are required to close this period.'
              : 'Missing proof attachments are warnings; closing remains available.'}
          </p>
        </div>
        <div className={styles.exportActions}>
          <button type="button" onClick={() => onExport('csv')}>Download CSV</button>
          <button type="button" onClick={() => onExport('json')}>Download JSON</button>
          <button type="button" onClick={onPrint}>Print / Save PDF</button>
        </div>
      </div>
      <div className={styles.readinessItems}>
        {readiness.checklist.map((item) => (
          <article
            key={item.code}
            className={`${styles.readinessItem} ${styles[`readiness${item.status}`] || ''}`}
          >
            <strong>{item.label}</strong>
            <StatusBadge status={getStatusTone(item.status)}>{item.status}</StatusBadge>
            {item.missingProofCount > 0 && (
              <small>{item.missingProofCount} ledger entries missing proof</small>
            )}
            {item.details?.length > 0 && (
              <small>{item.details.length} item(s) need attention</small>
            )}
          </article>
        ))}
      </div>
      <div className={styles.alertsTable}>
        <h4>Allocation drift alerts</h4>
        <div className={styles.tableWrap}>
          <table>
            <thead>
              <tr>
                <th>Allocation</th>
                <th>Target</th>
                <th>Actual</th>
                <th>Variance</th>
                <th>Amount target / actual</th>
                <th>Severity</th>
              </tr>
            </thead>
            <tbody>
              {readiness.allocationAlerts.map((alert) => (
                <tr key={alert.categoryCode}>
                  <td>{alert.categoryCode}</td>
                  <td>{alert.targetPct}%</td>
                  <td>{alert.actualPct}%</td>
                  <td>{alert.variancePct} pp</td>
                  <td>{money(alert.targetAmountZar)} / {money(alert.actualAmountZar)}</td>
                  <td>{alert.severity}</td>
                </tr>
              ))}
              {readiness.allocationAlerts.length === 0 && (
                <tr><td colSpan="6">No active allocation configuration is available.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
      <details className={styles.analytics}>
        <summary>Phase 1 thresholds and scenario projections</summary>
        <div className={styles.tableWrap}>
          <table>
            <thead><tr><th>Milestone</th><th>Target pool</th><th>Subscriptions</th><th>Required gross</th></tr></thead>
            <tbody>
              {readiness.thresholds.map((item) => (
                <tr key={item.milestoneCode}>
                  <td>{item.milestoneName}</td>
                  <td>{money(item.targetCompanyPoolZar)}</td>
                  <td>{item.subscriptionsNeeded}</td>
                  <td>{money(item.exactGrossRevenueRequiredZar)}</td>
                </tr>
              ))}
              {readiness.thresholds.length === 0 && <tr><td colSpan="4">No volume thresholds configured.</td></tr>}
            </tbody>
          </table>
        </div>
        <div className={styles.tableWrap}>
          <table>
            <thead><tr><th>Monthly scenario</th><th>Gross revenue</th><th>Tutor payouts</th><th>Company pool</th></tr></thead>
            <tbody>
              {readiness.monthlyScenarios.map((item) => (
                <tr key={item.scenarioCode}>
                  <td>{item.scenarioName}</td>
                  <td>{money(item.grossRevenueZar)}</td>
                  <td>{money(item.tutorPayoutZar)}</td>
                  <td>{money(item.companyPoolZar)}</td>
                </tr>
              ))}
              {readiness.monthlyScenarios.length === 0 && <tr><td colSpan="4">No monthly scenarios configured.</td></tr>}
            </tbody>
          </table>
        </div>
        <div className={styles.tableWrap}>
          <table>
            <thead><tr><th>Annual scenario</th><th>Gross revenue</th><th>Tutor payouts</th><th>Company pool</th></tr></thead>
            <tbody>
              {readiness.annualScenarios.map((item) => (
                <tr key={item.scenarioCode}>
                  <td>{item.scenarioName}</td>
                  <td>{money(item.annualGrossRevenueZar)}</td>
                  <td>{money(item.annualTutorPayoutZar)}</td>
                  <td>{money(item.annualCompanyPoolZar)}</td>
                </tr>
              ))}
              {readiness.annualScenarios.length === 0 && <tr><td colSpan="4">No annual scenarios configured.</td></tr>}
            </tbody>
          </table>
        </div>
      </details>
    </section>
  );
}

function ComplianceVaultPanel({ currentUser, period }) {
  const [categories, setCategories] = useState([]);
  const [documents, setDocuments] = useState([]);
  const [categoryFilter, setCategoryFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [draft, setDraft] = useState({
    categoryCode: '',
    title: '',
    divisionScope: 'ALL',
    period,
    effectiveFrom: '',
    expiresOn: '',
    notes: '',
    file: null,
  });
  const [dateDrafts, setDateDrafts] = useState({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [pendingVaultAction, setPendingVaultAction] = useState(null);

  useEffect(() => {
    const controller = new AbortController();
    Promise.all([
      getComplianceDocumentCategories(controller.signal),
      getComplianceDocuments({
        categoryCode: categoryFilter,
        status: statusFilter,
      }, controller.signal),
    ])
      .then(([nextCategories, nextDocuments]) => {
        if (controller.signal.aborted) return;
        setCategories(nextCategories || []);
        setDocuments(nextDocuments || []);
        setError('');
      })
      .catch((loadError) => {
        if (!controller.signal.aborted) setError(loadError.message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [categoryFilter, statusFilter, reloadKey]);

  const selectedCategory = categories.find((category) =>
    category.categoryCode === (draft.categoryCode || categoryFilter));
  const editableCategories = categories.filter((category) =>
    currentUser?.role === 'supa_director' || category.ownerRole === 'financial_officer');
  const submitDocument = async (event) => {
    event.preventDefault();
    if (!draft.file || !draft.categoryCode) {
      setError('Choose a category and PDF, JPEG, or PNG file.');
      return;
    }
    if (draft.file.size > 10 * 1024 * 1024) {
      setError('Files must be 10 MB or smaller.');
      return;
    }
    const formData = new FormData();
    formData.append('file', draft.file);
    formData.append('categoryCode', draft.categoryCode);
    formData.append('title', draft.title.trim() || draft.file.name);
    formData.append('divisionScope', draft.divisionScope);
    if (draft.period) formData.append('period', draft.period);
    if (draft.effectiveFrom) formData.append('effectiveFrom', draft.effectiveFrom);
    if (draft.expiresOn) formData.append('expiresOn', draft.expiresOn);
    if (draft.notes) formData.append('notes', draft.notes);
    setSaving(true);
    setError('');
    setMessage('');
    try {
      await uploadComplianceDocument(formData);
      setMessage('Document version uploaded for review.');
      setUploadOpen(false);
      setDraft((value) => ({ ...value, file: null, title: '', notes: '' }));
      setReloadKey((value) => value + 1);
    } catch (uploadError) {
      setError(uploadError.message);
    } finally {
      setSaving(false);
    }
  };

  const openDocument = async (documentId) => {
    try {
      const response = await getComplianceDocumentUrl(documentId);
      window.open(response.url, '_blank', 'noopener,noreferrer');
    } catch (openError) {
      setError(openError.message);
    }
  };

  const completeDocumentVerification = async (document) => {
    const values = dateDrafts[document.id] || {};
    setSaving(true);
    setError('');
    try {
      await verifyComplianceDocument(document.id, {
        effectiveFrom: values.effectiveFrom || document.effectiveFrom || null,
        expiresOn: values.expiresOn || document.expiresOn || null,
      });
      setMessage('Document verified and activated.');
      setReloadKey((value) => value + 1);
    } catch (verifyError) {
      setError(verifyError.message);
    } finally {
      setSaving(false);
    }
  };

  const completeDocumentArchive = async (document) => {
    setSaving(true);
    setError('');
    try {
      await archiveComplianceDocument(document.id);
      setMessage('Document archived.');
      setReloadKey((value) => value + 1);
    } catch (archiveError) {
      setError(archiveError.message);
    } finally {
      setSaving(false);
    }
  };

  const requestVaultAction = (action, document) => {
    const verifying = action === 'verify';
    setPendingVaultAction({
      title: verifying ? 'Verify and activate this document?' : 'Soft-archive this document?',
      description: verifying
        ? `Verify "${document.title}" and make its current version active?`
        : `Archive "${document.title}"? This document will no longer be treated as active.`,
      run: () => (verifying
        ? completeDocumentVerification(document)
        : completeDocumentArchive(document)),
    });
  };

  const confirmVaultAction = () => {
    const action = pendingVaultAction;
    setPendingVaultAction(null);
    action?.run();
  };

  return (
    <section className={styles.panel} aria-labelledby="compliance-vault-title">
      <div className={styles.panelHeader}>
        <div>
          <h3 id="compliance-vault-title">Compliance Vault</h3>
          <p>Private documents are accessed through short-lived signed links.</p>
        </div>
        <span>{currentUser?.role === 'supa_director' ? 'Supa Director' : 'Financial Officer'}</span>
      </div>
      {error && <p className={styles.error} role="alert">{error}</p>}
      {message && <p className={styles.success} role="status">{message}</p>}
      <div className={styles.vaultFilters}>
        <label>
          Category
          <select value={categoryFilter} onChange={(event) => {
            setCategoryFilter(event.target.value);
            setDraft((value) => ({ ...value, categoryCode: event.target.value }));
          }}>
            <option value="">All categories</option>
            {categories.map((category) => (
              <option key={category.categoryCode} value={category.categoryCode}>
                {category.categoryName}
              </option>
            ))}
          </select>
        </label>
        <label>
          Readiness
          <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
            <option value="">All readiness</option>
            <option value="Valid">Valid</option>
            <option value="ExpiringIn30d">Expiring in 30d</option>
            <option value="Expired">Expired</option>
            <option value="Missing">Missing</option>
          </select>
        </label>
      </div>
      <div className={styles.vaultCategories}>
        {categories.map((category) => (
          <button
            key={category.categoryCode}
            type="button"
            className={categoryFilter === category.categoryCode ? styles.selectedChip : styles.chip}
            onClick={() => {
              const nextCategory = categoryFilter === category.categoryCode
                ? ''
                : category.categoryCode;
              setCategoryFilter(nextCategory);
              setDraft((current) => ({ ...current, categoryCode: nextCategory }));
            }}
          >
            {category.categoryName}
          </button>
        ))}
      </div>
      {selectedCategory?.ownerRole === 'supa_director' && currentUser?.role === 'financial_officer' && (
        <p className={styles.notice}>Director-owned category · read-only for Financial Officers.</p>
      )}
      {editableCategories.length > 0 && (
        <button
          className={styles.primaryButton}
          type="button"
          onClick={() => {
            setDraft((value) => ({
              ...value,
              period,
              categoryCode: value.categoryCode || categoryFilter,
            }));
            setUploadOpen(true);
          }}
        >
          Upload / replace version
        </button>
      )}
      {uploadOpen && (
        <div className={styles.vaultModalBackdrop}>
          <form
            className={styles.vaultUpload}
            role="dialog"
            aria-modal="true"
            aria-labelledby="vault-upload-title"
            onSubmit={submitDocument}
          >
          <div className={styles.panelHeader}>
            <h4 id="vault-upload-title">Upload / replace version</h4>
            <button type="button" onClick={() => setUploadOpen(false)}>Close</button>
          </div>
          <div className={styles.formGrid}>
            <label>
              Category
              <select
                required
                value={draft.categoryCode}
                onChange={(event) => {
                  setCategoryFilter(event.target.value);
                  setDraft((value) => ({ ...value, categoryCode: event.target.value }));
                }}
              >
                <option value="">Choose a category</option>
                {categories.filter((category) =>
                  currentUser?.role === 'supa_director' || category.ownerRole === 'financial_officer')
                  .map((category) => (
                    <option key={category.categoryCode} value={category.categoryCode}>
                      {category.categoryName}
                    </option>
                  ))}
              </select>
            </label>
            <label>
              Title
              <input
                maxLength="200"
                value={draft.title}
                onChange={(event) => setDraft((value) => ({ ...value, title: event.target.value }))}
              />
            </label>
            <label>
              Division scope
              <select
                value={draft.divisionScope}
                onChange={(event) => setDraft((value) => ({ ...value, divisionScope: event.target.value }))}
              >
                <option value="ALL">All</option>
                <option value="HIGH_SCHOOL">High School</option>
                <option value="UNIVERSITY">University</option>
                <option value="INTERNAL">Internal</option>
              </select>
            </label>
            <label>
              Related period
              <input
                type="month"
                value={draft.period}
                onChange={(event) => setDraft((value) => ({ ...value, period: event.target.value }))}
              />
            </label>
            <label>
              Effective from
              <input
                type="date"
                value={draft.effectiveFrom}
                onChange={(event) => setDraft((value) => ({ ...value, effectiveFrom: event.target.value }))}
              />
            </label>
            <label>
              Expiry date{selectedCategory?.requiresExpiry ? ' · required' : ''}
              <input
                type="date"
                required={Boolean(selectedCategory?.requiresExpiry)}
                value={draft.expiresOn}
                onChange={(event) => setDraft((value) => ({ ...value, expiresOn: event.target.value }))}
              />
            </label>
            <label className={styles.fullWidth}>
              File · PDF/JPEG/PNG · max 10 MB
              <input
                type="file"
                accept="application/pdf,image/jpeg,image/png"
                onChange={(event) => setDraft((value) => ({
                  ...value,
                  file: event.target.files?.[0] || null,
                  title: value.title || event.target.files?.[0]?.name || '',
                }))}
              />
            </label>
            <label className={styles.fullWidth}>
              Notes
              <textarea
                maxLength="1000"
                value={draft.notes}
                onChange={(event) => setDraft((value) => ({ ...value, notes: event.target.value }))}
              />
            </label>
          </div>
          <button className={styles.primaryButton} type="submit" disabled={saving}>
            Upload document
          </button>
          </form>
        </div>
      )}
      {loading ? (
        <div className={styles.loadingState} role="status" aria-label="Loading compliance documents">
          <Skeleton height="1rem" width="70%" />
          <Skeleton height="5rem" />
          <Skeleton height="5rem" />
        </div>
      ) : documents.length === 0 ? (
        <EmptyState
          title="No documents match these filters"
          description="Try another category or readiness filter."
        />
      ) : (
        <div className={styles.vaultList}>
          {documents.map((document) => {
            const category = categories.find((item) => item.categoryCode === document.categoryCode);
            const dates = dateDrafts[document.id] || {};
            return (
              <article className={styles.vaultDocument} key={`${document.id || document.categoryCode}-${document.relatedEntityId || ''}`}>
                <div className={styles.panelHeader}>
                  <div>
                    <h4>{document.title}</h4>
                    <p>{document.categoryName} · {document.ownerRole === 'supa_director' ? 'Supa Director' : 'Financial Officer'}</p>
                  </div>
                  <StatusBadge status={getStatusTone(document.readinessStatus)}>
                    {document.readinessStatus === 'ExpiringIn30d' ? 'Expiring in 30d' : document.readinessStatus}
                  </StatusBadge>
                </div>
                <p>
                  {document.versionLabel || 'No active version'}
                  {document.expiresOn
                    ? ` · Expires ${document.expiresOn} (${expiryCountdown(document.expiresOn)})`
                    : ''}
                  {document.relatedEntityId ? ` · ${document.relatedEntityId}` : ''}
                </p>
                {document.id && (
                  <>
                    {document.canEdit && document.status !== 'ACTIVE' && (
                      <div className={styles.formGrid}>
                        <label>
                          Effective from
                          <input
                            type="date"
                            value={dates.effectiveFrom ?? document.effectiveFrom ?? ''}
                            onChange={(event) => setDateDrafts((current) => ({
                              ...current,
                              [document.id]: { ...dates, effectiveFrom: event.target.value },
                            }))}
                          />
                        </label>
                        <label>
                          Expiry date{category?.requiresExpiry ? ' · required' : ''}
                          <input
                            type="date"
                            required={category?.requiresExpiry}
                            value={dates.expiresOn ?? document.expiresOn ?? ''}
                            onChange={(event) => setDateDrafts((current) => ({
                              ...current,
                              [document.id]: { ...dates, expiresOn: event.target.value },
                            }))}
                          />
                        </label>
                      </div>
                    )}
                    <div className={styles.vaultActions}>
                      <button type="button" onClick={() => openDocument(document.id)}>Signed download</button>
                      {document.canEdit && document.status !== 'ACTIVE' && (
                        <button type="button" disabled={saving} onClick={() => requestVaultAction('verify', document)}>
                          Verify
                        </button>
                      )}
                      {document.canEdit && document.status !== 'ARCHIVED' && (
                        <button type="button" disabled={saving} onClick={() => requestVaultAction('archive', document)}>
                          Soft-archive
                        </button>
                      )}
                    </div>
                  </>
                )}
              </article>
            );
          })}
        </div>
      )}
      <Modal
        open={Boolean(pendingVaultAction)}
        title={pendingVaultAction?.title}
        onClose={() => {
          if (!saving) setPendingVaultAction(null);
        }}
        footer={
          <>
            <Button variant="secondary" onClick={() => setPendingVaultAction(null)} disabled={saving}>
              Cancel
            </Button>
            <Button
              variant={pendingVaultAction?.title?.startsWith('Soft-archive') ? 'danger' : 'primary'}
              onClick={confirmVaultAction}
              loading={saving}
            >
              Confirm
            </Button>
          </>
        }
      >
        <p>{pendingVaultAction?.description}</p>
      </Modal>
    </section>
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
  const [payoutProofDocuments, setPayoutProofDocuments] = useState({});
  const [payoutOverrideReasons, setPayoutOverrideReasons] = useState({});
  const [generationOverrideReason, setGenerationOverrideReason] = useState('');
  const [proofDocuments, setProofDocuments] = useState([]);
  const [readiness, setReadiness] = useState(null);
  const [financeTab, setFinanceTab] = useState('overview');
  const [pendingConfirmation, setPendingConfirmation] = useState(null);
  const requestKey = `${activeView}|${period}|${year}|${reloadKey}`;
  const pageKey = `${activeView}|${period}|${year}`;
  const loading = loadedRequestKey !== requestKey;

  useEffect(() => {
    if (loadedRequestKey === requestKey ||
      (activeView === 'finances' && financeTab !== 'overview')) {
      return undefined;
    }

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
  }, [activeView, financeTab, loadedRequestKey, period, year, reloadKey, requestKey]);

  useEffect(() => {
    if (!['dashboard', 'finances', 'payouts'].includes(activeView)) {
      return undefined;
    }
    if (activeView === 'finances' && financeTab !== 'overview') {
      return undefined;
    }
    const controller = new AbortController();
    getFinanceReadiness(period, controller.signal)
      .then((result) => {
        if (!controller.signal.aborted) setReadiness(result);
      })
      .catch((requestError) => {
        if (!controller.signal.aborted) {
          setError({ key: requestKey, message: requestError.message });
        }
      });
    return () => controller.abort();
  }, [activeView, financeTab, period, requestKey]);

  useEffect(() => {
    if (activeView !== 'payouts') return undefined;
    const controller = new AbortController();
    getComplianceDocuments({
      categoryCode: 'PAYOUT_EXPENSE_POP',
      status: 'Valid',
    }, controller.signal)
      .then((documents) => {
        if (!controller.signal.aborted) {
          setProofDocuments((documents || []).filter((document) =>
            document.id && document.status === 'ACTIVE'));
        }
      })
      .catch((requestError) => {
        if (!controller.signal.aborted) {
          setError({ key: requestKey, message: requestError.message });
        }
      });
    return () => controller.abort();
  }, [activeView, requestKey]);

  const runAction = async (action, successMessage) => {
    setSaving(true);
    setError(null);
    setMessage(null);
    try {
      await action();
      setMessage({ key: pageKey, text: successMessage });
      setReloadKey((value) => value + 1);
    } catch (actionError) {
      const failures = actionError.details?.failures;
      const message = Array.isArray(failures) && failures.length > 0
        ? failures.map((failure) => {
          const ids = failure.affectedIds?.length
            ? ` (${failure.affectedIds.join(', ')})`
            : '';
          return `${failure.message}${ids}`;
        }).join(' ')
        : actionError.message;
      setError({ key: requestKey, message });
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
    setPendingConfirmation({
      title: 'Close this financial month?',
      description: `Closing ${period} creates a locked financial snapshot. Review the readiness checklist before continuing.`,
      confirmLabel: 'Close month and create snapshot',
      variant: 'danger',
      run: () => runAction(() => closeFinancialMonth(period), `${period} snapshot closed.`),
    });
  };

  const handleConfirmPayout = (payout) => {
    const paymentReference = paymentReferences[payout.id]?.trim();
    if (!paymentReference) {
      setError('Enter the EFT reference before confirming payment.');
      return;
    }
    const overrideReason = payoutOverrideReasons[payout.id]?.trim() || '';
    const proofDocumentId = payoutProofDocuments[payout.id] || '';
    runAction(
      () => confirmPayout(payout.id, paymentReference, overrideReason, proofDocumentId),
      `Payment confirmed for ${payout.staffName}.`,
    );
  };

  const handleGeneratePayouts = () => {
    runAction(
      () => generatePayouts(period, generationOverrideReason.trim()),
      `Payouts generated for ${period}.`,
    );
  };

  const exportPeriodPack = async (format) => {
    setError(null);
    try {
      const response = await getFinancePeriodPack(period, format);
      if (format === 'csv') {
        saveDownload(`science-bees-period-pack-${period}.csv`, response);
      } else {
        saveDownload(
          `science-bees-period-pack-${period}.json`,
          new Blob([JSON.stringify(response, null, 2)], { type: 'application/json' }),
        );
      }
    } catch (exportError) {
      setError({ key: requestKey, message: exportError.message });
    }
  };

  const printPeriodPack = async () => {
    const printWindow = window.open('', '_blank');
    if (!printWindow) {
      setError({ key: requestKey, message: 'Allow pop-ups to open the print-ready Period Pack.' });
      return;
    }
    try {
      const pack = await getFinancePeriodPack(period, 'json');
      const ledgerRows = pack.ledgerLines.map((line) => `
        <tr><td>${escapeHtml(line.accountCode)}</td><td>${escapeHtml(line.accountName)}</td>
        <td>${escapeHtml(line.entryType)}</td><td>${money(line.totalDebitsZar)}</td>
        <td>${money(line.totalCreditsZar)}</td></tr>`).join('');
      const alertRows = pack.allocationAlerts.map((alert) => `
        <tr><td>${escapeHtml(alert.categoryCode)}</td><td>${alert.targetPct}%</td>
        <td>${alert.actualPct}%</td><td>${alert.variancePct} pp</td>
        <td>${escapeHtml(alert.severity)}</td></tr>`).join('');
      const printTokens = [
        '--font-sans',
        '--color-text',
        '--color-brand-ocean',
        '--color-border',
        '--color-surface-subtle',
      ].map((token) => `${token}:${getComputedStyle(document.documentElement).getPropertyValue(token).trim()}`)
        .join(';');
      printWindow.document.write(`<!doctype html><html><head><title>Management Accounts · ${escapeHtml(period)}</title>
        <style>:root{${printTokens}}body{font:14px var(--font-sans);color:var(--color-text);margin:32px}
        h1,h2{color:var(--color-brand-ocean)}table{width:100%;border-collapse:collapse;margin:16px 0}
        th,td{text-align:left;border:1px solid var(--color-border);padding:7px}
        th{background:var(--color-surface-subtle)}.summary{display:flex;gap:24px}
        @media print{body{margin:12mm}}</style>
        </head><body><h1>Science Bees Management Accounts</h1><p>Period: ${escapeHtml(period)} · ${pack.isPreliminary ? 'Preliminary live preview' : 'Closed snapshot'}</p>
        <section class="summary"><p>Gross active billing: ${money(pack.summary.grossActiveBilling)}</p>
        <p>Net monthly profit: ${money(pack.summary.netMonthlyProfit)}</p>
        <p>Missing ledger proofs: ${pack.readiness.missingProofCount}</p></section>
        <h2>Ledger period summary</h2><table><thead><tr><th>Account</th><th>Name</th><th>Type</th><th>Debits</th><th>Credits</th></tr></thead><tbody>${ledgerRows}</tbody></table>
        <h2>Allocation drift</h2><table><thead><tr><th>Category</th><th>Target</th><th>Actual</th><th>Variance</th><th>Severity</th></tr></thead><tbody>${alertRows}</tbody></table>
        <script>window.onload=()=>window.print()</script></body></html>`);
      printWindow.document.close();
    } catch (printError) {
      printWindow.close();
      setError({ key: requestKey, message: printError.message });
    }
  };

  const handleDeleteTransaction = (transaction) => {
    setPendingConfirmation({
      title: 'Delete this transaction?',
      description: `Delete the ${transaction.type.toLowerCase()} record "${transaction.category}"?`,
      confirmLabel: 'Delete transaction',
      variant: 'danger',
      run: () => runAction(
        () => deleteFinanceTransaction(transaction.id),
        'Transaction deleted.',
      ),
    });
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
      proofDocuments,
      payoutProofDocuments,
      setPayoutProofDocuments,
      payoutOverrideReasons,
      setPayoutOverrideReasons,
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

  const financeOverviewContent = loading ? (
    <div className={styles.loadingState} role="status" aria-label="Loading finance overview">
      <Skeleton height="1rem" width="70%" />
      <Skeleton height="7rem" />
      <Skeleton height="7rem" />
    </div>
  ) : (
    <>
      {summary && (
        <div className={styles.metrics}>
          <FinanceMetric label="Gross active billing" value={summary.grossActiveBilling} />
          <FinanceMetric label="Company commission" value={summary.companyCommissionRevenue} />
          <FinanceMetric label="Staff payroll" value={summary.totalActualStaffDue} />
          <FinanceMetric label="Net monthly profit" value={summary.netMonthlyProfit} />
          <FinanceMetric label="Company reserve" value={summary.companyReserveBalance} />
          <FinanceMetric label="Estimated valuation" value={summary.estimatedCompanyValuation} />
        </div>
      )}
      <FinancePricingDetails />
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
          <Button
            variant="primary"
            type="submit"
            disabled={saving || summary?.isClosed}
          >
            {editingTransactionId ? 'Save transaction' : 'Record transaction'}
          </Button>
          {editingTransactionId && (
            <Button
              className={styles.secondaryButton}
              variant="secondary"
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
            </Button>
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
          <Button variant="primary" type="submit" disabled={saving || summary?.isClosed}>
            Save reserve adjustment
          </Button>
          <Button
            className={styles.secondaryButton}
            variant="secondary"
            type="button"
            disabled={saving || summary?.isClosed}
            onClick={handleCloseMonth}
          >
            Close month and create snapshot
          </Button>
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
  );
  const financeTabs = [
    { id: 'overview', label: 'Finance overview', content: financeOverviewContent },
    {
      id: 'vault',
      label: 'Compliance Vault',
      content: <ComplianceVaultPanel currentUser={currentUser} period={period} />,
    },
  ];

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
      {loading && activeView !== 'finances' && (
        <div className={styles.loadingMessage} role="status">
          <Skeleton width="12rem" height="1rem" />
          <span>Loading financial records…</span>
        </div>
      )}

      {!loading && readiness && ['dashboard', 'finances'].includes(activeView) && (
        <ReadinessStrip
          readiness={readiness}
          period={period}
          onExport={exportPeriodPack}
          onPrint={printPeriodPack}
        />
      )}

      {activeView === 'finances' && (
        <Tabs
          tabs={financeTabs}
          activeTab={financeTab}
          onChange={setFinanceTab}
          ariaLabel="Finance workspace sections"
        />
      )}

      {!loading && activeView === 'dashboard' && (
        <FinancePricingDetails />
      )}

      {!loading && summary && activeView === 'dashboard' && (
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

      {!loading && activeView === 'payouts' && (
        <article className={styles.panel}>
          <div className={styles.panelHeader}>
            <h3>Payouts · {period}</h3>
            <div className={styles.payoutGeneration}>
              <label className={styles.overrideField}>
                Override reason (required if Operations verification is missing)
                <input
                  maxLength="500"
                  value={generationOverrideReason}
                  onChange={(event) => setGenerationOverrideReason(event.target.value)}
                />
              </label>
              <button
                className={styles.primaryButton}
                type="button"
                disabled={saving || !summary?.isClosed}
                onClick={handleGeneratePayouts}
              >
                Generate from verified sessions
              </button>
            </div>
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
      <Modal
        open={Boolean(pendingConfirmation)}
        title={pendingConfirmation?.title}
        onClose={() => {
          if (!saving) setPendingConfirmation(null);
        }}
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => setPendingConfirmation(null)}
              disabled={saving}
            >
              Cancel
            </Button>
            <Button
              variant={pendingConfirmation?.variant || 'primary'}
              loading={saving}
              onClick={() => {
                const action = pendingConfirmation;
                setPendingConfirmation(null);
                action?.run();
              }}
            >
              {pendingConfirmation?.confirmLabel || 'Confirm'}
            </Button>
          </>
        }
      >
        <p>{pendingConfirmation?.description}</p>
      </Modal>
    </section>
  );
}
