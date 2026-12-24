import { useEffect, useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  flexRender,
  getCoreRowModel,
  getPaginationRowModel,
  useReactTable,
} from '@tanstack/react-table';
import {
  createCourseOffering,
  deleteCourseOffering,
  getCourseOfferingDetails,
  getAcademicTermLabel,
  getManagedCourseOfferings,
  toggleCourseOfferingStatus,
  updateCourseOffering,
} from '@entities/course-offering';
import {
  Alert,
  Button,
  DataTable,
  EmptyState,
  Input,
  Modal,
  Select,
  Skeleton,
  StatusBadge,
  Tabs,
} from '@shared/ui';
import styles from './OfferedModules.module.css';

const TERM_OPTIONS = [
  { value: 'FULL_YEAR', label: 'Full Year' },
  { value: 'S1', label: 'Semester 1' },
  { value: 'S2', label: 'Semester 2' },
];

const PAGE_SIZES = [10, 25, 50, 100];
const STATUS_TABS = [
  { id: 'all', label: 'All statuses' },
  { id: 'active', label: 'Active' },
  { id: 'archived', label: 'Archived' },
  { id: 'deleted', label: 'Deleted' },
];

function createEmptyForm() {
  return {
    division: 'HS',
    code: '',
    name: '',
    gradeOrLevel: '',
    termType: 'FULL_YEAR',
    academicYear: 2027,
    maxSeatsPerGroup: 20,
    isActive: true,
    openForMidYearIntake: false,
    isDemo: false,
  };
}

function errorMessage(error) {
  return error?.details?.detail || error?.message || 'The request could not be completed.';
}

function formatDate(value) {
  return value ? new Date(value).toLocaleString() : '—';
}

function countLabel(value, singular, plural = `${singular}s`) {
  return `${value ?? 0} ${value === 1 ? singular : plural}`;
}

export default function OfferedModules({ currentUser }) {
  const queryClient = useQueryClient();
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [division, setDivision] = useState('');
  const [termType, setTermType] = useState('');
  const [academicYear, setAcademicYear] = useState('');
  const [status, setStatus] = useState('all');
  const [pagination, setPagination] = useState({ pageIndex: 0, pageSize: 10 });
  const [form, setForm] = useState(createEmptyForm);
  const [editingId, setEditingId] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [detailsId, setDetailsId] = useState('');
  const [confirmAction, setConfirmAction] = useState(null);
  const [saving, setSaving] = useState(false);
  const [workingId, setWorkingId] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    const timer = window.setTimeout(() => setSearch(searchInput.trim()), 250);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const filters = { search, division, termType, academicYear, status };
  const offeringsQuery = useQuery({
    queryKey: ['managed-course-offerings', filters],
    queryFn: ({ signal }) => getManagedCourseOfferings(signal, filters),
    staleTime: 300_000,
    retry: false,
  });
  const detailsQuery = useQuery({
    queryKey: ['course-offering-details', detailsId],
    queryFn: ({ signal }) => getCourseOfferingDetails(detailsId, signal),
    enabled: Boolean(detailsId),
    retry: false,
  });

  const canManage = ['academic_head', 'supa_director'].includes(currentUser?.role);
  const workspaceTitle = currentUser?.role === 'academic_head'
    ? 'Head of Academics'
    : currentUser?.role === 'supa_director'
      ? 'Supa Admin'
      : 'Operations';
  const offerings = offeringsQuery.data ?? [];
  const termOptions = form.division === 'HS'
    ? TERM_OPTIONS.slice(0, 1)
    : TERM_OPTIONS;

  const resetForm = () => {
    setForm(createEmptyForm());
    setEditingId('');
    setFormOpen(false);
  };

  const updateFormField = (field, value) => {
    setForm((current) => {
      const next = { ...current, [field]: value };
      if (field === 'division' && value === 'HS') {
        next.termType = 'FULL_YEAR';
        next.openForMidYearIntake = false;
      }
      if (field === 'termType' && value !== 'FULL_YEAR') {
        next.openForMidYearIntake = false;
      }
      return next;
    });
  };

  const openCreateForm = () => {
    setError('');
    setSuccess('');
    setEditingId('');
    setForm(createEmptyForm());
    setFormOpen(true);
  };

  const openEditForm = (offering) => {
    setError('');
    setSuccess('');
    setEditingId(offering.id);
    setForm({
      division: offering.division,
      code: offering.code,
      name: offering.name,
      gradeOrLevel: offering.gradeOrLevel,
      termType: offering.termType,
      academicYear: offering.academicYear,
      maxSeatsPerGroup: offering.maxSeatsPerGroup,
      isActive: offering.isActive,
      openForMidYearIntake: offering.openForMidYearIntake,
      isDemo: offering.isDemo,
    });
    setFormOpen(true);
  };

  const saveOffering = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    setSuccess('');
    const payload = {
      ...form,
      code: form.code.trim(),
      name: form.name.trim(),
      gradeOrLevel: form.gradeOrLevel.trim(),
      academicYear: Number(form.academicYear),
      maxSeatsPerGroup: Number(form.maxSeatsPerGroup),
      termType: form.division === 'HS' ? 'FULL_YEAR' : form.termType,
      openForMidYearIntake: form.division === 'UNI' &&
        form.termType === 'FULL_YEAR' &&
        form.openForMidYearIntake,
    };

    try {
      if (editingId) {
        await updateCourseOffering(editingId, payload);
      } else {
        await createCourseOffering(payload);
      }
      await queryClient.invalidateQueries({ queryKey: ['managed-course-offerings'] });
      setSuccess(editingId ? 'Offering updated.' : 'Offering created.');
      resetForm();
    } catch (saveError) {
      setError(errorMessage(saveError));
    } finally {
      setSaving(false);
    }
  };

  const updateArchiveStatus = async (offering) => {
    setWorkingId(offering.id);
    setError('');
    setSuccess('');
    try {
      await toggleCourseOfferingStatus(offering.id, !offering.isActive);
      await queryClient.invalidateQueries({ queryKey: ['managed-course-offerings'] });
      setSuccess(offering.isActive
        ? `${offering.name} was archived.`
        : `${offering.name} was restored.`);
    } catch (statusError) {
      setError(errorMessage(statusError));
    } finally {
      setWorkingId('');
    }
  };

  const changeArchiveStatus = (offering) => {
    if (offering.isActive) {
      setConfirmAction({ type: 'archive', offering });
      return;
    }
    return updateArchiveStatus(offering);
  };

  const removeOffering = (offering) => {
    setConfirmAction({ type: 'delete', offering });
  };

  const confirmOfferingAction = async () => {
    const action = confirmAction;
    if (!action) return;
    setConfirmAction(null);
    if (action.type === 'archive') {
      await updateArchiveStatus(action.offering);
      return;
    }
    const { offering } = action;

    setWorkingId(offering.id);
    setError('');
    setSuccess('');
    try {
      await deleteCourseOffering(offering.id);
      await queryClient.invalidateQueries({ queryKey: ['managed-course-offerings'] });
      setSuccess(`${offering.name} was soft-deleted. Choose Deleted in the status filter to view it.`);
    } catch (deleteError) {
      setError(errorMessage(deleteError));
    } finally {
      setWorkingId('');
    }
  };

  const selectedDetails = detailsQuery.data;
  const columns = useMemo(() => [
    {
      id: 'module',
      header: 'Module',
      cell: ({ row }) => (
        <>
          <strong>{row.original.code} · {row.original.name}</strong>
          {row.original.isDemo && <StatusBadge status="neutral">Demo</StatusBadge>}
        </>
      ),
    },
    {
      id: 'division',
      header: 'Division / Level',
      cell: ({ row }) => (
        <>
          {row.original.division === 'HS' ? 'High School' : 'University'}
          {' · '}
          {row.original.gradeOrLevel}
        </>
      ),
    },
    {
      id: 'term',
      header: 'Term / Year',
      cell: ({ row }) => (
        <>
          {getAcademicTermLabel(row.original.termType)}
          {' · '}
          {row.original.academicYear}
        </>
      ),
    },
    {
      accessorKey: 'maxSeatsPerGroup',
      header: 'Seats per group',
    },
    {
      id: 'usage',
      header: 'Usage',
      cell: ({ row }) => (
        <div className={styles.usage}>
          <span>{countLabel(row.original.registrationCount, 'registration')}</span>
          <span>{countLabel(row.original.activeStudentEnrollmentCount, 'active enrollment')}</span>
          <span>{countLabel(row.original.tutorGroupCount, 'group')}</span>
          <span>{countLabel(row.original.tutorAssignmentCount, 'assignment')}</span>
          <span>{countLabel(row.original.assessmentCount, 'assessment question')}</span>
        </div>
      ),
    },
    {
      id: 'status',
      header: 'Status',
      cell: ({ row }) => (
        <StatusBadge
          status={row.original.status === 'active'
            ? 'success'
            : row.original.status === 'archived' ? 'warning' : 'neutral'}
        >
          {row.original.status}
        </StatusBadge>
      ),
    },
    {
      id: 'actions',
      header: () => <span className={styles.srOnly}>Actions</span>,
      cell: ({ row, table }) => {
        const offering = row.original;
        const {
          canManage: canManageOffering,
          workingId: activeWorkingId,
          onShowDetails,
          onEdit,
          onArchive,
          onDelete,
        } = table.options.meta;
        const isDeleted = offering.status === 'deleted';
        const isArchived = offering.status === 'archived';
        const isWorking = activeWorkingId === offering.id;

        return (
          <div className={styles.rowActions}>
            <Button
              variant="secondary"
              onClick={() => onShowDetails(offering.id)}
            >
              Details
            </Button>
            {canManageOffering && !isDeleted && (
              <>
                <Button
                  variant="secondary"
                  onClick={() => onEdit(offering)}
                >
                  Edit
                </Button>
                <Button
                  variant="secondary"
                  disabled={isWorking}
                  onClick={() => onArchive(offering)}
                >
                  {isWorking ? 'Updating…' : isArchived ? 'Restore' : 'Archive'}
                </Button>
                <Button
                  variant="danger"
                  disabled={isWorking}
                  onClick={() => onDelete(offering)}
                >
                  {isWorking ? 'Deleting…' : 'Delete'}
                </Button>
              </>
            )}
          </div>
        );
      },
    },
  ], []);
  // eslint-disable-next-line react-hooks/incompatible-library -- TanStack table owns pagination.
  const table = useReactTable({
    data: offerings,
    columns,
    getCoreRowModel: getCoreRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    state: { pagination },
    onPaginationChange: setPagination,
    meta: {
      canManage,
      workingId,
      onShowDetails: setDetailsId,
      onEdit: openEditForm,
      onArchive: changeArchiveStatus,
      onDelete: removeOffering,
    },
  });
  const firstVisibleOffering = pagination.pageIndex * pagination.pageSize + 1;
  const lastVisibleOffering = Math.min(
    (pagination.pageIndex + 1) * pagination.pageSize,
    offerings.length,
  );
  const tableColumns = table.getHeaderGroups()[0]?.headers.map((header) => ({
    key: header.id,
    header: header.isPlaceholder
      ? null
      : flexRender(header.column.columnDef.header, header.getContext()),
    numeric: header.id === 'maxSeatsPerGroup',
    render: (_value, row) => {
      const cell = row.getVisibleCells().find((visibleCell) => visibleCell.column.id === header.id);
      return cell ? flexRender(cell.column.columnDef.cell, cell.getContext()) : null;
    },
  })) ?? [];
  const tableRows = table.getRowModel().rows;
  const tableContent = (
    <div className={styles.tableCard}>
      <DataTable
        columns={tableColumns}
        rows={tableRows}
        rowKey={(row) => row.id}
        stickyHeader
        loading={offeringsQuery.isPending}
        loadingRows={5}
        label="Offered modules"
        className={styles.tableWrap}
        emptyState={(
          <EmptyState
            title={offeringsQuery.error ? 'Modules unavailable' : 'No modules found'}
            description={offeringsQuery.error
              ? 'The offerings could not be loaded. Review the error above and try again.'
              : 'No offerings match the selected filters. Adjust the filters or create a module.'}
          />
        )}
      />
      {!offeringsQuery.isPending && offerings.length > 0 && (
        <footer className={styles.pagination}>
          <div className={styles.pageSize}>
            <label htmlFor="offering-page-size">Rows per page</label>
            <Select
              id="offering-page-size"
              value={pagination.pageSize}
              onChange={(event) => table.setPageSize(Number(event.target.value))}
            >
              {PAGE_SIZES.map((size) => (
                <option key={size} value={size}>{size}</option>
              ))}
            </Select>
          </div>
          <span className={styles.tabular}>
            Showing {firstVisibleOffering}–{lastVisibleOffering} of {offerings.length} offering{offerings.length === 1 ? '' : 's'}
            {offeringsQuery.isFetching ? ' · Refreshing…' : ''}
          </span>
          <div className={styles.pageControls}>
            <Button variant="secondary" onClick={() => table.previousPage()} disabled={!table.getCanPreviousPage()}>
              Previous
            </Button>
            <span className={styles.tabular}>
              Page {pagination.pageIndex + 1} of {Math.max(1, table.getPageCount())}
            </span>
            <Button variant="secondary" onClick={() => table.nextPage()} disabled={!table.getCanNextPage()}>
              Next
            </Button>
          </div>
        </footer>
      )}
    </div>
  );

  return (
    <section className={styles.page} aria-labelledby="offered-modules-title">
      <header className={styles.heading}>
        <div>
          <p className={styles.kicker}>
            {workspaceTitle}
          </p>
          <h2 id="offered-modules-title">Offered Modules</h2>
          <p>Review and manage the academic offerings used for registration and tutor allocation.</p>
        </div>
        {canManage && (
          <Button variant="primary" onClick={openCreateForm}>
            Create Module
          </Button>
        )}
      </header>

      {error && <Alert tone="danger">{error}</Alert>}
      {success && <Alert tone="success">{success}</Alert>}

      <div className={styles.filters} aria-label="Filter offered modules">
        <label className={styles.searchField}>
          <span>Search</span>
          <Input
            type="search"
            value={searchInput}
            onChange={(event) => {
              setSearchInput(event.target.value);
              table.setPageIndex(0);
            }}
            placeholder="Code, module name, grade or level"
          />
        </label>
        <label>
          <span>Division</span>
          <Select
            value={division}
            onChange={(event) => {
              setDivision(event.target.value);
              table.setPageIndex(0);
            }}
          >
            <option value="">All divisions</option>
            <option value="HS">High School</option>
            <option value="UNI">University</option>
          </Select>
        </label>
        <label>
          <span>Term</span>
          <Select
            value={termType}
            onChange={(event) => {
              setTermType(event.target.value);
              table.setPageIndex(0);
            }}
          >
            <option value="">All terms</option>
            {TERM_OPTIONS.map((term) => (
              <option key={term.value} value={term.value}>{term.label}</option>
            ))}
          </Select>
        </label>
        <label>
          <span>Academic year</span>
          <Input
            type="number"
            min="2000"
            max="9999"
            value={academicYear}
            onChange={(event) => {
              setAcademicYear(event.target.value);
              table.setPageIndex(0);
            }}
            placeholder="All years"
          />
        </label>
      </div>

      {offeringsQuery.error && <Alert tone="danger">{errorMessage(offeringsQuery.error)}</Alert>}
      <Tabs
        ariaLabel="Offering status filter"
        activeTab={status}
        onChange={(nextStatus) => {
          setStatus(nextStatus);
          table.setPageIndex(0);
        }}
        tabs={STATUS_TABS.map((tab) => ({ ...tab, content: tableContent }))}
      />

      {formOpen && (
        <Modal
          open={formOpen}
          title={editingId ? 'Edit Module' : 'Create Module'}
          labelledBy="offering-form-title"
          onClose={() => { if (!saving) resetForm(); }}
        >
            <p className={styles.kicker}>{editingId ? 'Edit offering' : 'New offering'}</p>
            <form className={styles.form} onSubmit={saveOffering}>
              {error && <Alert tone="danger">{error}</Alert>}
              <label>
                <span>Module code</span>
                <Input
                  required
                  maxLength="40"
                  value={form.code}
                  onChange={(event) => updateFormField('code', event.target.value)}
                />
              </label>
              <label>
                <span>Module name</span>
                <Input
                  required
                  maxLength="120"
                  value={form.name}
                  onChange={(event) => updateFormField('name', event.target.value)}
                />
              </label>
              <label>
                <span>Division</span>
                <Select
                  value={form.division}
                  onChange={(event) => updateFormField('division', event.target.value)}
                >
                  <option value="HS">High School</option>
                  <option value="UNI">University</option>
                </Select>
              </label>
              <label>
                <span>Grade / level</span>
                <Input
                  required
                  maxLength="100"
                  value={form.gradeOrLevel}
                  onChange={(event) => updateFormField('gradeOrLevel', event.target.value)}
                />
              </label>
              <label>
                <span>Term type</span>
                <Select
                  value={form.termType}
                  onChange={(event) => updateFormField('termType', event.target.value)}
                >
                  {termOptions.map((term) => (
                    <option key={term.value} value={term.value}>{term.label}</option>
                  ))}
                </Select>
              </label>
              <label>
                <span>Academic year</span>
                <Input
                  required
                  type="number"
                  min="2000"
                  max="9999"
                  value={form.academicYear}
                  onChange={(event) => updateFormField('academicYear', event.target.value)}
                />
              </label>
              <label>
                <span>Maximum seats per group</span>
                <Input
                  required
                  type="number"
                  min="1"
                  max="500"
                  value={form.maxSeatsPerGroup}
                  onChange={(event) => updateFormField('maxSeatsPerGroup', event.target.value)}
                />
              </label>
              <label>
                <span>Status</span>
                <Select
                  value={form.isActive ? 'active' : 'archived'}
                  onChange={(event) => updateFormField('isActive', event.target.value === 'active')}
                >
                  <option value="active">Active</option>
                  <option value="archived">Archived</option>
                </Select>
              </label>
              {form.division === 'UNI' && form.termType === 'FULL_YEAR' && (
                <label className={styles.checkboxField}>
                  <Input
                    type="checkbox"
                    checked={form.openForMidYearIntake}
                    onChange={(event) => updateFormField('openForMidYearIntake', event.target.checked)}
                  />
                  <span>Allow Semester 2 mid-year intake</span>
                </label>
              )}
              <footer className={styles.formActions}>
                <Button variant="secondary" onClick={resetForm} disabled={saving}>
                  Cancel
                </Button>
                <Button type="submit" variant="primary" loading={saving}>
                  {saving ? 'Saving…' : editingId ? 'Save changes' : 'Create module'}
                </Button>
              </footer>
            </form>
        </Modal>
      )}

      {detailsId && (
        <Modal
          open={Boolean(detailsId)}
          title={selectedDetails
            ? `${selectedDetails.code} · ${selectedDetails.name}`
            : 'Module details'}
          labelledBy="offering-details-title"
          onClose={() => setDetailsId('')}
        >
            <p className={styles.kicker}>Offering details</p>
            {detailsQuery.error ? (
              <Alert tone="danger">{errorMessage(detailsQuery.error)}</Alert>
            ) : detailsQuery.isPending ? (
              <div className={styles.skeletonStack} role="status" aria-label="Loading module details">
                <Skeleton height="1.25rem" />
                <Skeleton height="1.25rem" />
                <Skeleton height="1.25rem" />
              </div>
            ) : selectedDetails ? (
              <div className={styles.details}>
                <p><strong>Division / level</strong><span>{selectedDetails.division} · {selectedDetails.gradeOrLevel}</span></p>
                <p><strong>Term / year</strong><span>{getAcademicTermLabel(selectedDetails.termType)} · {selectedDetails.academicYear}</span></p>
                <p><strong>Status</strong><span><StatusBadge status={selectedDetails.status === 'active' ? 'success' : selectedDetails.status === 'archived' ? 'warning' : 'neutral'}>{selectedDetails.status}</StatusBadge></span></p>
                <p><strong>Seats per group</strong><span className={styles.tabular}>{selectedDetails.maxSeatsPerGroup}</span></p>
                <p><strong>Registrations</strong><span className={styles.tabular}>{selectedDetails.registrationCount ?? 0}</span></p>
                <p><strong>Active enrollments</strong><span className={styles.tabular}>{selectedDetails.activeStudentEnrollmentCount ?? 0}</span></p>
                <p><strong>Tutor groups</strong><span className={styles.tabular}>{selectedDetails.activeTutorGroupCount ?? 0} active / {selectedDetails.tutorGroupCount ?? 0} total</span></p>
                <p><strong>Tutor assignments</strong><span className={styles.tabular}>{selectedDetails.activeTutorAssignmentCount ?? 0} active / {selectedDetails.tutorAssignmentCount ?? 0} total</span></p>
                <p><strong>Assessment questions</strong><span className={styles.tabular}>{selectedDetails.assessmentCount ?? 0}</span></p>
                <p><strong>Created</strong><span className={styles.tabular}>{formatDate(selectedDetails.createdAtUtc)}</span></p>
                <p><strong>Updated</strong><span className={styles.tabular}>{formatDate(selectedDetails.updatedAtUtc)}</span></p>
                {selectedDetails.deletedAtUtc && (
                  <p><strong>Soft-deleted</strong><span className={styles.tabular}>{formatDate(selectedDetails.deletedAtUtc)}</span></p>
                )}
              </div>
            ) : null}
            <div className={styles.formActions}>
              <Button variant="secondary" onClick={() => setDetailsId('')}>Close</Button>
            </div>
        </Modal>
      )}

      <Modal
        open={Boolean(confirmAction)}
        title={confirmAction?.type === 'archive' ? 'Archive this offering?' : 'Delete this offering?'}
        labelledBy="offering-confirm-title"
        onClose={() => setConfirmAction(null)}
      >
        {confirmAction?.type === 'archive' ? (
          <p>
            Archive {confirmAction.offering.code} · {confirmAction.offering.name}? It will no longer be active for new registration.
          </p>
        ) : confirmAction && (
          <div className={styles.confirmCopy}>
            <p>
              Soft-delete {confirmAction.offering.code} · {confirmAction.offering.name}?
              Deleted offerings are retained with the deleting account and timestamp.
            </p>
            <p>
              Current references: {[
                countLabel(confirmAction.offering.registrationCount, 'registration'),
                countLabel(confirmAction.offering.activeStudentEnrollmentCount, 'active enrollment'),
                countLabel(confirmAction.offering.tutorGroupCount, 'tutor group'),
                countLabel(confirmAction.offering.tutorAssignmentCount, 'tutor assignment'),
                countLabel(confirmAction.offering.assessmentCount, 'assessment question'),
              ].join(', ')}.
            </p>
            <p>The API will reject deletion while linked records exist; archive it instead.</p>
          </div>
        )}
        <div className={styles.formActions}>
          <Button variant="secondary" onClick={() => setConfirmAction(null)}>Cancel</Button>
          <Button
            variant={confirmAction?.type === 'archive' ? 'primary' : 'danger'}
            loading={Boolean(confirmAction && workingId === confirmAction.offering.id)}
            onClick={confirmOfferingAction}
          >
            {confirmAction?.type === 'archive' ? 'Archive offering' : 'Delete offering'}
          </Button>
        </div>
      </Modal>
    </section>
  );
}
