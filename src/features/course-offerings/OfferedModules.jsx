import { useMemo, useState } from 'react';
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
import styles from './OfferedModules.module.css';

const TERM_OPTIONS = [
  { value: 'FULL_YEAR', label: 'Full Year' },
  { value: 'S1', label: 'Semester 1' },
  { value: 'S2', label: 'Semester 2' },
];

const PAGE_SIZES = [10, 25, 50, 100];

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
  const [saving, setSaving] = useState(false);
  const [workingId, setWorkingId] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const filters = { search, division, termType, academicYear, status };
  const offeringsQuery = useQuery({
    queryKey: ['managed-course-offerings', filters],
    queryFn: ({ signal }) => getManagedCourseOfferings(signal, filters),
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

  const changeArchiveStatus = async (offering) => {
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

  const removeOffering = async (offering) => {
    const references = [
      countLabel(offering.registrationCount, 'registration'),
      countLabel(offering.activeStudentEnrollmentCount, 'active enrollment'),
      countLabel(offering.tutorGroupCount, 'tutor group'),
      countLabel(offering.tutorAssignmentCount, 'tutor assignment'),
      countLabel(offering.assessmentCount, 'assessment question'),
    ].join(', ');
    const confirmation = [
      `Soft-delete ${offering.code} · ${offering.name}?`,
      'Deleted offerings are retained in the database with the deleting account and timestamp.',
      `Current references: ${references}.`,
      'The API will reject deletion while linked records exist; archive it instead.',
    ].join('\n\n');
    if (!window.confirm(confirmation)) return;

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
          {row.original.isDemo && <span className={styles.demoBadge}>Demo</span>}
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
        <span className={`${styles.status} ${styles[row.original.status] || ''}`}>
          {row.original.status}
        </span>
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
            <button
              type="button"
              className={styles.quietButton}
              onClick={() => onShowDetails(offering.id)}
            >
              Details
            </button>
            {canManageOffering && !isDeleted && (
              <>
                <button
                  type="button"
                  className={styles.quietButton}
                  onClick={() => onEdit(offering)}
                >
                  Edit
                </button>
                <button
                  type="button"
                  className={styles.quietButton}
                  disabled={isWorking}
                  onClick={() => onArchive(offering)}
                >
                  {isWorking ? 'Updating…' : isArchived ? 'Restore' : 'Archive'}
                </button>
                <button
                  type="button"
                  className={styles.deleteButton}
                  disabled={isWorking}
                  onClick={() => onDelete(offering)}
                >
                  {isWorking ? 'Deleting…' : 'Delete'}
                </button>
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
          <button type="button" className={styles.primaryButton} onClick={openCreateForm}>
            Create Module
          </button>
        )}
      </header>

      {error && <p className={styles.error} role="alert">{error}</p>}
      {success && <p className={styles.success} role="status">{success}</p>}

      <div className={styles.filters} aria-label="Filter offered modules">
        <label className={styles.searchField}>
          <span>Search</span>
          <input
            type="search"
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              table.setPageIndex(0);
            }}
            placeholder="Code, module name, grade or level"
          />
        </label>
        <label>
          <span>Division</span>
          <select
            value={division}
            onChange={(event) => {
              setDivision(event.target.value);
              table.setPageIndex(0);
            }}
          >
            <option value="">All divisions</option>
            <option value="HS">High School</option>
            <option value="UNI">University</option>
          </select>
        </label>
        <label>
          <span>Term</span>
          <select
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
          </select>
        </label>
        <label>
          <span>Academic year</span>
          <input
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
        <label>
          <span>Status</span>
          <select
            value={status}
            onChange={(event) => {
              setStatus(event.target.value);
              table.setPageIndex(0);
            }}
          >
            <option value="all">All statuses</option>
            <option value="active">Active</option>
            <option value="archived">Archived</option>
            <option value="deleted">Deleted</option>
          </select>
        </label>
      </div>

      <div className={styles.tableCard}>
        {offeringsQuery.error && (
          <p className={styles.error} role="alert">{errorMessage(offeringsQuery.error)}</p>
        )}
        {offeringsQuery.isPending ? (
          <p className={styles.tableMessage} role="status">Loading offered modules…</p>
        ) : offerings.length === 0 ? (
          <p className={styles.tableMessage}>No modules match these filters.</p>
        ) : (
          <div className={styles.tableWrap}>
            <table className={styles.table} aria-busy={offeringsQuery.isFetching}>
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
                {table.getRowModel().rows.map((row) => (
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
        )}
        {!offeringsQuery.isPending && offerings.length > 0 && (
          <footer className={styles.pagination}>
            <div className={styles.pageSize}>
              <label htmlFor="offering-page-size">Rows per page</label>
              <select
                id="offering-page-size"
                value={pagination.pageSize}
                onChange={(event) => table.setPageSize(Number(event.target.value))}
              >
                {PAGE_SIZES.map((size) => (
                  <option key={size} value={size}>{size}</option>
                ))}
              </select>
            </div>
            <span>
              Showing {firstVisibleOffering}–{lastVisibleOffering} of {offerings.length} offering{offerings.length === 1 ? '' : 's'}
              {offeringsQuery.isFetching ? ' · Refreshing…' : ''}
            </span>
            <div className={styles.pageControls}>
              <button
                type="button"
                onClick={() => table.previousPage()}
                disabled={!table.getCanPreviousPage()}
              >
                Previous
              </button>
              <span>
                Page {pagination.pageIndex + 1} of {Math.max(1, table.getPageCount())}
              </span>
              <button
                type="button"
                onClick={() => table.nextPage()}
                disabled={!table.getCanNextPage()}
              >
                Next
              </button>
            </div>
          </footer>
        )}
      </div>

      {formOpen && (
        <div
          className={styles.backdrop}
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !saving) resetForm();
          }}
        >
          <section
            className={styles.modal}
            role="dialog"
            aria-modal="true"
            aria-labelledby="offering-form-title"
          >
            <header className={styles.modalHeader}>
              <div>
                <p className={styles.kicker}>{editingId ? 'Edit offering' : 'New offering'}</p>
                <h3 id="offering-form-title">{editingId ? 'Edit Module' : 'Create Module'}</h3>
              </div>
              <button
                type="button"
                className={styles.closeButton}
                onClick={resetForm}
                disabled={saving}
                aria-label="Close module form"
              >
                ×
              </button>
            </header>
            <form className={styles.form} onSubmit={saveOffering}>
              {error && <p className={styles.error} role="alert">{error}</p>}
              <label>
                <span>Module code</span>
                <input
                  required
                  maxLength="40"
                  value={form.code}
                  onChange={(event) => updateFormField('code', event.target.value)}
                />
              </label>
              <label>
                <span>Module name</span>
                <input
                  required
                  maxLength="120"
                  value={form.name}
                  onChange={(event) => updateFormField('name', event.target.value)}
                />
              </label>
              <label>
                <span>Division</span>
                <select
                  value={form.division}
                  onChange={(event) => updateFormField('division', event.target.value)}
                >
                  <option value="HS">High School</option>
                  <option value="UNI">University</option>
                </select>
              </label>
              <label>
                <span>Grade / level</span>
                <input
                  required
                  maxLength="100"
                  value={form.gradeOrLevel}
                  onChange={(event) => updateFormField('gradeOrLevel', event.target.value)}
                />
              </label>
              <label>
                <span>Term type</span>
                <select
                  value={form.termType}
                  onChange={(event) => updateFormField('termType', event.target.value)}
                >
                  {termOptions.map((term) => (
                    <option key={term.value} value={term.value}>{term.label}</option>
                  ))}
                </select>
              </label>
              <label>
                <span>Academic year</span>
                <input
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
                <input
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
                <select
                  value={form.isActive ? 'active' : 'archived'}
                  onChange={(event) => updateFormField('isActive', event.target.value === 'active')}
                >
                  <option value="active">Active</option>
                  <option value="archived">Archived</option>
                </select>
              </label>
              {form.division === 'UNI' && form.termType === 'FULL_YEAR' && (
                <label className={styles.checkboxField}>
                  <input
                    type="checkbox"
                    checked={form.openForMidYearIntake}
                    onChange={(event) => updateFormField('openForMidYearIntake', event.target.checked)}
                  />
                  <span>Allow Semester 2 mid-year intake</span>
                </label>
              )}
              {error && <p className={styles.error} role="alert">{error}</p>}
              <footer className={styles.formActions}>
                <button type="button" className={styles.quietButton} onClick={resetForm} disabled={saving}>
                  Cancel
                </button>
                <button type="submit" className={styles.primaryButton} disabled={saving}>
                  {saving ? 'Saving…' : editingId ? 'Save changes' : 'Create module'}
                </button>
              </footer>
            </form>
          </section>
        </div>
      )}

      {detailsId && (
        <div
          className={styles.backdrop}
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setDetailsId('');
          }}
        >
          <section
            className={styles.modal}
            role="dialog"
            aria-modal="true"
            aria-labelledby="offering-details-title"
          >
            <header className={styles.modalHeader}>
              <div>
                <p className={styles.kicker}>Offering details</p>
                <h3 id="offering-details-title">
                  {selectedDetails
                    ? `${selectedDetails.code} · ${selectedDetails.name}`
                    : 'Module details'}
                </h3>
              </div>
              <button
                type="button"
                className={styles.closeButton}
                onClick={() => setDetailsId('')}
                aria-label="Close module details"
              >
                ×
              </button>
            </header>
            {detailsQuery.error ? (
              <p className={styles.error} role="alert">{errorMessage(detailsQuery.error)}</p>
            ) : detailsQuery.isPending ? (
              <p className={styles.tableMessage} role="status">Loading module details…</p>
            ) : selectedDetails ? (
              <div className={styles.details}>
                <p><strong>Division / level</strong><span>{selectedDetails.division} · {selectedDetails.gradeOrLevel}</span></p>
                <p><strong>Term / year</strong><span>{getAcademicTermLabel(selectedDetails.termType)} · {selectedDetails.academicYear}</span></p>
                <p><strong>Status</strong><span>{selectedDetails.status}</span></p>
                <p><strong>Seats per group</strong><span>{selectedDetails.maxSeatsPerGroup}</span></p>
                <p><strong>Registrations</strong><span>{selectedDetails.registrationCount ?? 0}</span></p>
                <p><strong>Active enrollments</strong><span>{selectedDetails.activeStudentEnrollmentCount ?? 0}</span></p>
                <p><strong>Tutor groups</strong><span>{selectedDetails.activeTutorGroupCount ?? 0} active / {selectedDetails.tutorGroupCount ?? 0} total</span></p>
                <p><strong>Tutor assignments</strong><span>{selectedDetails.activeTutorAssignmentCount ?? 0} active / {selectedDetails.tutorAssignmentCount ?? 0} total</span></p>
                <p><strong>Assessment questions</strong><span>{selectedDetails.assessmentCount ?? 0}</span></p>
                <p><strong>Created</strong><span>{formatDate(selectedDetails.createdAtUtc)}</span></p>
                <p><strong>Updated</strong><span>{formatDate(selectedDetails.updatedAtUtc)}</span></p>
                {selectedDetails.deletedAtUtc && (
                  <p><strong>Soft-deleted</strong><span>{formatDate(selectedDetails.deletedAtUtc)}</span></p>
                )}
              </div>
            ) : null}
          </section>
        </div>
      )}
    </section>
  );
}
