import { useEffect, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  flexRender,
  getCoreRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
} from '@tanstack/react-table';
import { Plus, RefreshCw, Search, X } from 'lucide-react';
import { getTutorGroups as getManagedTutorGroups, saveTutorGroups } from '@entities/course-offering';
import { getApprovedTutorGroupCandidates } from '@entities/tutor-group';
import TutorGroupAssignmentDialog from '../tutor-applications/TutorGroupAssignmentDialog.jsx';
import styles from './TutorGroupsPage.module.css';

const EMPTY_GROUPS = [];
const EMPTY_APPLICATIONS = [];
const STATUS_FILTERS = [
  { value: 'all', label: 'All availability' },
  { value: 'Available', label: 'Available' },
  { value: 'Full', label: 'Full / taken' },
  { value: 'Inactive', label: 'Inactive' },
];

function getOfferingLabel(group) {
  return `${group.courseCode ? `${group.courseCode} · ` : ''}${group.courseName}` +
    `${group.gradeOrLevel ? ` · ${group.gradeOrLevel}` : ''}`;
}

function formatSchedule(schedule) {
  if (!schedule?.length) return 'Not scheduled';
  return schedule
    .map((slot) => `${slot.dayOfWeek} ${slot.startTime}–${slot.endTime}`)
    .join(', ');
}

function statusClassName(status) {
  if (status === 'Available') return styles.availableStatus;
  if (status === 'Full') return styles.fullStatus;
  return styles.inactiveStatus;
}

export default function TutorGroupsPage({
  onCreateGroup,
  canAssignTutor = false,
  canManageGroups = false,
}) {
  const [includeInactive, setIncludeInactive] = useState(false);
  const [search, setSearch] = useState('');
  const [courseOfferingId, setCourseOfferingId] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [pagination, setPagination] = useState({ pageIndex: 0, pageSize: 10 });
  const [sorting, setSorting] = useState([]);
  const [pickerMode, setPickerMode] = useState('');
  const [assignmentApplication, setAssignmentApplication] = useState(null);
  const [selectedApplicationId, setSelectedApplicationId] = useState('');
  const [workingGroupId, setWorkingGroupId] = useState('');
  const [managementError, setManagementError] = useState('');
  const {
    data: allGroups = EMPTY_GROUPS,
    error,
    isPending,
    isFetching,
    refetch,
  } = useQuery({
    queryKey: ['managed-tutor-groups'],
    queryFn: ({ signal }) => getManagedTutorGroups(signal),
    retry: false,
  });
  const data = useMemo(
    () => includeInactive
      ? allGroups
      : allGroups.filter(({ group }) => group.isActive),
    [allGroups, includeInactive],
  );
  const {
    data: applications = EMPTY_APPLICATIONS,
    error: applicationsError,
    isPending: applicationsPending,
  } = useQuery({
    queryKey: ['approved-tutor-group-candidates'],
    queryFn: ({ signal }) => getApprovedTutorGroupCandidates(signal),
    enabled: Boolean(pickerMode),
    retry: false,
  });

  const eligibleApplications = useMemo(() => applications.filter((application) =>
    application.tutorAccountId &&
    application.approvedCourseOfferings?.length), [applications]);
  const selectedApplication = eligibleApplications.find(
    (application) => application.id === selectedApplicationId,
  );

  const offerings = useMemo(() => {
    const uniqueOfferings = new Map();
    data.forEach(({ group }) => {
      if (!uniqueOfferings.has(group.courseOfferingId)) {
        uniqueOfferings.set(group.courseOfferingId, {
          id: group.courseOfferingId,
          label: getOfferingLabel(group),
        });
      }
    });
    return [...uniqueOfferings.values()].sort((first, second) =>
      first.label.localeCompare(second.label));
  }, [data]);

  const filteredGroups = useMemo(() => {
    const searchTerm = search.trim().toLowerCase();
    return data.filter((item) => {
      const { group } = item;
      if (courseOfferingId && group.courseOfferingId !== courseOfferingId) return false;
      if (statusFilter !== 'all' && item.availabilityStatus !== statusFilter) return false;
      if (!searchTerm) return true;
      return [
        group.courseCode,
        group.courseName,
        group.division,
        group.gradeOrLevel,
        group.tier,
        group.tutorName,
      ].filter(Boolean).join(' ').toLowerCase().includes(searchTerm);
    });
  }, [courseOfferingId, data, search, statusFilter]);

  async function toggleGroupActive(item) {
    const nextIsActive = !item.group.isActive;
    if (item.group.isActive &&
        !window.confirm(`Deactivate Tier ${item.group.tier} for ${item.group.courseName}?`)) {
      return;
    }

    setWorkingGroupId(item.group.id);
    setManagementError('');
    try {
      await saveTutorGroups([{
        groupId: item.group.id,
        isActive: nextIsActive,
      }]);
      await refetch();
    } catch (saveError) {
      setManagementError(saveError.message || 'The tutor group could not be updated.');
    } finally {
      setWorkingGroupId('');
    }
  }

  const columns = useMemo(() => [
    {
      id: 'course',
      header: 'Subject / module',
      accessorFn: ({ group }) => getOfferingLabel(group),
      cell: ({ row }) => (
        <div className={styles.primaryCell}>
          <strong>{getOfferingLabel(row.original.group)}</strong>
          <span>
            {row.original.group.division} · {row.original.group.termType} ·
            {' '}{row.original.group.academicYear}
          </span>
        </div>
      ),
    },
    {
      id: 'group',
      header: 'Group and tutor',
      accessorFn: ({ group }) => `${group.tier} ${group.tutorName}`,
      cell: ({ row }) => (
        <div className={styles.primaryCell}>
          <strong>Tier {row.original.group.tier}</strong>
          <span>{row.original.group.tutorName}</span>
        </div>
      ),
    },
    {
      id: 'schedule',
      header: 'Schedule',
      accessorFn: ({ group }) => formatSchedule(group.schedule),
      cell: ({ row }) => formatSchedule(row.original.group.schedule),
    },
    {
      id: 'seats',
      header: 'Student seats',
      accessorFn: (item) => item.enrolledStudentCount,
      cell: ({ row }) => (
        <div className={styles.seatCell}>
          <strong>
            {row.original.enrolledStudentCount} / {row.original.capacity}
          </strong>
          <span>{row.original.remainingCapacity} open</span>
        </div>
      ),
    },
    {
      id: 'availability',
      header: 'Availability',
      accessorKey: 'availabilityStatus',
      cell: ({ getValue }) => {
        const status = getValue();
        return (
          <span className={`${styles.status} ${statusClassName(status)}`}>
            {status === 'Full' ? 'Full / taken' : status}
          </span>
        );
      },
    },
    {
      id: 'actions',
      header: 'Actions',
      cell: ({ row, table: currentTable }) => {
        const {
          canManageGroups: canManage,
          workingGroupId: currentWorkingGroupId,
          onToggleGroupActive,
        } = currentTable.options.meta;
        if (!canManage) return null;

        const item = row.original;
        return (
          <button
            type="button"
            className={styles.refreshButton}
            disabled={Boolean(currentWorkingGroupId)}
            onClick={() => onToggleGroupActive(item)}
          >
            {currentWorkingGroupId === item.group.id
              ? 'Updating…'
              : item.group.isActive
                ? 'Deactivate'
                : 'Reactivate'}
          </button>
        );
      },
    },
  ], []);

  // eslint-disable-next-line react-hooks/incompatible-library -- TanStack table owns pagination.
  const table = useReactTable({
    data: filteredGroups,
    columns,
    getCoreRowModel: getCoreRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    getSortedRowModel: getSortedRowModel(),
    onPaginationChange: setPagination,
    onSortingChange: setSorting,
    state: { pagination, sorting },
    meta: {
      canManageGroups,
      workingGroupId,
      onToggleGroupActive: toggleGroupActive,
    },
  });

  useEffect(() => {
    setPagination((current) => ({ ...current, pageIndex: 0 }));
  }, [courseOfferingId, includeInactive, search, statusFilter]);

  const totals = useMemo(() => data.reduce((counts, item) => {
    const status = item.availabilityStatus.toLowerCase();
    counts[status] = (counts[status] || 0) + 1;
    return counts;
  }, { available: 0, full: 0, inactive: 0 }), [data]);

  const openCreatePicker = () => {
    setSelectedApplicationId('');
    setPickerMode('create');
  };

  const openAssignPicker = () => {
    setSelectedApplicationId('');
    setPickerMode('assign');
  };

  const continueToGroupAction = (event) => {
    event.preventDefault();
    if (!selectedApplication) return;
    const application = {
      ...selectedApplication,
      applicantName: `${selectedApplication.firstName} ${selectedApplication.surname}`.trim(),
    };
    if (pickerMode === 'assign') {
      setAssignmentApplication(application);
    } else {
      onCreateGroup(application, () => refetch());
    }
    setPickerMode('');
  };

  const closeTutorPicker = () => setPickerMode('');

  return (
    <section className={styles.page} aria-labelledby="tutor-groups-title">
      <header className={styles.header}>
        <div>
          <p className={styles.eyebrow}>
            {canAssignTutor ? 'Tutor operations' : 'Tutor application'}
          </p>
          <h1 id="tutor-groups-title">Tutor groups</h1>
          <p>
            Available groups have open student seats. Full / taken groups have
            reached capacity. The assigned tutor is shown for each group.
          </p>
        </div>
        <div className={styles.headerActions}>
          <button
            type="button"
            className={styles.createButton}
            onClick={openCreatePicker}
          >
            <Plus size={17} /> Create group
          </button>
          {canAssignTutor && (
            <button
              type="button"
              className={styles.createButton}
              onClick={openAssignPicker}
            >
              Assign approved tutor
            </button>
          )}
          <button
            type="button"
            className={styles.refreshButton}
            onClick={() => refetch()}
            disabled={isFetching}
          >
            <RefreshCw size={16} className={isFetching ? styles.spinning : undefined} />
            {isFetching ? 'Refreshing…' : 'Refresh'}
          </button>
        </div>
      </header>

      {managementError && (
        <div className={styles.error} role="alert">
          <span>{managementError}</span>
          <button type="button" onClick={() => setManagementError('')}>Dismiss</button>
        </div>
      )}

      <div className={styles.summary} aria-label="Group availability totals">
        <article><span>Total groups</span><strong>{data.length}</strong></article>
        <article><span>Available</span><strong>{totals.available}</strong></article>
        <article><span>Full / taken</span><strong>{totals.full}</strong></article>
        <article><span>Inactive</span><strong>{totals.inactive}</strong></article>
      </div>

      <div className={styles.toolbar}>
        <label className={styles.search}>
          <Search size={17} aria-hidden="true" />
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search subject, group, or tutor"
          />
        </label>
        <select
          className={styles.filter}
          value={courseOfferingId}
          onChange={(event) => setCourseOfferingId(event.target.value)}
          aria-label="Filter by subject or module"
        >
          <option value="">All subjects and modules</option>
          {offerings.map((offering) => (
            <option key={offering.id} value={offering.id}>{offering.label}</option>
          ))}
        </select>
        <select
          className={styles.filter}
          value={statusFilter}
          onChange={(event) => setStatusFilter(event.target.value)}
          aria-label="Filter by availability"
        >
          {STATUS_FILTERS.map((option) => (
            <option key={option.value} value={option.value}>{option.label}</option>
          ))}
        </select>
        <label className={styles.inactiveToggle}>
          <input
            type="checkbox"
            checked={includeInactive}
            onChange={(event) => setIncludeInactive(event.target.checked)}
          />
          Include inactive groups
        </label>
      </div>

      {error && (
        <div className={styles.error} role="alert">
          <span>{error.message || 'Tutor groups could not be loaded.'}</span>
          <button type="button" onClick={() => refetch()}>Try again</button>
        </div>
      )}

      <div className={styles.tableCard}>
        <div className={styles.tableScroll}>
          <table className={styles.table}>
            <thead>
              {table.getHeaderGroups().map((headerGroup) => (
                <tr key={headerGroup.id}>
                  {headerGroup.headers.map((header) => (
                    <th key={header.id}>
                      {header.isPlaceholder ? null : (
                        <button
                          type="button"
                          className={styles.sortButton}
                          onClick={header.column.getToggleSortingHandler()}
                        >
                          {flexRender(header.column.columnDef.header, header.getContext())}
                          {{ asc: ' ↑', desc: ' ↓' }[header.column.getIsSorted()] || ''}
                        </button>
                      )}
                    </th>
                  ))}
                </tr>
              ))}
            </thead>
            <tbody>
              {isPending ? (
                <tr><td colSpan={columns.length}>Loading tutor groups…</td></tr>
              ) : error ? (
                <tr><td colSpan={columns.length}>Group information is unavailable.</td></tr>
              ) : table.getRowModel().rows.length === 0 ? (
                <tr>
                  <td colSpan={columns.length}>
                    {data.length ? 'No groups match these filters.' : 'No tutor groups found.'}
                  </td>
                </tr>
              ) : table.getRowModel().rows.map((row) => (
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
        <footer className={styles.pagination}>
          <span>
            {filteredGroups.length ? table.getState().pagination.pageIndex * pagination.pageSize + 1 : 0}
            {'–'}{Math.min(
              (pagination.pageIndex + 1) * pagination.pageSize,
              filteredGroups.length,
            )} of {filteredGroups.length} groups
          </span>
          <div className={styles.pageControls}>
            <label>
              Rows
              <select
                value={pagination.pageSize}
                onChange={(event) => table.setPageSize(Number(event.target.value))}
                aria-label="Rows per page"
              >
                {[10, 25, 50].map((size) => (
                  <option key={size} value={size}>{size}</option>
                ))}
              </select>
            </label>
            <button
              type="button"
              onClick={() => table.previousPage()}
              disabled={!table.getCanPreviousPage()}
            >
              Previous
            </button>
            <button
              type="button"
              onClick={() => table.nextPage()}
              disabled={!table.getCanNextPage()}
            >
              Next
            </button>
          </div>
        </footer>
      </div>

      {pickerMode && (
        <div
          className={styles.dialogBackdrop}
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeTutorPicker();
          }}
        >
          <section
            className={styles.createPicker}
            role="dialog"
            aria-modal="true"
            aria-labelledby="create-group-picker-title"
          >
            <header className={styles.createPickerHeader}>
              <div>
                <p className={styles.eyebrow}>Tutor groups</p>
                <h2 id="create-group-picker-title">
                  {pickerMode === 'assign' ? 'Assign an approved tutor' : 'Create a group'}
                </h2>
                <p>
                  Select an approved tutor with an active offering.
                </p>
              </div>
              <button
                type="button"
                className={styles.closePicker}
                onClick={closeTutorPicker}
                aria-label="Close create group"
              >
                <X size={18} />
              </button>
            </header>
            <form className={styles.pickerForm} onSubmit={continueToGroupAction}>
              {applicationsPending ? (
                <p className={styles.pickerStatus} role="status">
                  Loading approved tutors…
                </p>
              ) : applicationsError ? (
                <p className={styles.error} role="alert">
                  {applicationsError.message || 'Approved tutors could not be loaded.'}
                </p>
              ) : eligibleApplications.length ? (
                <label className={styles.applicationSelect}>
                  Approved tutor
                  <select
                    value={selectedApplicationId}
                    onChange={(event) => setSelectedApplicationId(event.target.value)}
                    required
                  >
                    <option value="" disabled>Select an approved tutor</option>
                    {eligibleApplications.map((application) => (
                      <option key={application.id} value={application.id}>
                        {`${application.firstName} ${application.surname}`.trim()}
                        {' · '}{application.approvedCourseOfferings.length} approved offerings
                      </option>
                    ))}
                  </select>
                </label>
              ) : (
                <p className={styles.pickerStatus}>
                  No approved tutors with active approved offerings are available.
                </p>
              )}
              <footer className={styles.pickerFooter}>
                <button
                  type="button"
                  className={styles.cancelButton}
                  onClick={closeTutorPicker}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className={styles.createButton}
                  disabled={
                    applicationsPending ||
                    Boolean(applicationsError) ||
                    !selectedApplication
                  }
                >
                  Continue
                </button>
              </footer>
            </form>
          </section>
        </div>
      )}

      {assignmentApplication && (
        <TutorGroupAssignmentDialog
          application={assignmentApplication}
          mode="assign"
          onClose={() => setAssignmentApplication(null)}
          onComplete={() => {
            setAssignmentApplication(null);
            refetch();
          }}
        />
      )}

    </section>
  );
}
