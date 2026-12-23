import { useEffect, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  flexRender,
  getCoreRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
} from '@tanstack/react-table';
import { Plus, RefreshCw, Search } from 'lucide-react';
import { getTutorGroups as getManagedTutorGroups, saveTutorGroups } from '@entities/course-offering';
import { getApprovedTutorGroupCandidates } from '@entities/tutor-group';
import TutorGroupAssignmentDialog from '../tutor-applications/TutorGroupAssignmentDialog.jsx';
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

function statusTone(status) {
  if (status === 'Available') return 'success';
  if (status === 'Full') return 'warning';
  return 'neutral';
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
  const [confirmGroup, setConfirmGroup] = useState(null);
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

  function requestGroupToggle(item) {
    if (item.group.isActive) {
      setConfirmGroup(item);
      return;
    }
    return toggleGroupActive(item);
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
          <StatusBadge status={statusTone(status)}>
            {status === 'Full' ? 'Full / taken' : status}
          </StatusBadge>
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
          <Button
            variant="secondary"
            disabled={Boolean(currentWorkingGroupId)}
            loading={currentWorkingGroupId === item.group.id}
            onClick={() => onToggleGroupActive(item)}
          >
            {currentWorkingGroupId === item.group.id
              ? 'Updating…'
              : item.group.isActive
                ? 'Deactivate'
                : 'Reactivate'}
          </Button>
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
      onToggleGroupActive: requestGroupToggle,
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
  const tableColumns = table.getHeaderGroups()[0]?.headers.map((header) => ({
    key: header.id,
    header: header.column.getCanSort() ? (
      <Button
        variant="ghost"
        className={styles.sortButton}
        onClick={header.column.getToggleSortingHandler()}
      >
        {header.column.columnDef.header}
        {{ asc: ' ↑', desc: ' ↓' }[header.column.getIsSorted()] || ''}
      </Button>
    ) : header.column.columnDef.header,
    numeric: header.id === 'seats',
    render: (_value, row) => {
      const cell = row.getVisibleCells().find((visibleCell) => visibleCell.column.id === header.id);
      return cell ? flexRender(cell.column.columnDef.cell, cell.getContext()) : null;
    },
  })) ?? [];
  const tableContent = (
    <>
      <DataTable
        columns={tableColumns}
        rows={table.getRowModel().rows}
        rowKey={(row) => row.id}
        stickyHeader
        loading={isPending}
        loadingRows={6}
        label="Tutor groups"
        className={styles.tableCard}
        emptyState={error ? (
          <EmptyState
            title="Tutor groups unavailable"
            description="Group information could not be loaded. Try again."
          />
        ) : (
          <EmptyState
            title={data.length ? 'No groups match these filters' : 'No tutor groups found'}
            description={data.length
              ? 'Change or clear the search and availability filters to see groups.'
              : 'Active and inactive tutor groups will appear here when available.'}
          />
        )}
      />
      {!isPending && filteredGroups.length > 0 && (
      <footer className={styles.pagination}>
        <span className={styles.tabular}>
          {filteredGroups.length ? table.getState().pagination.pageIndex * pagination.pageSize + 1 : 0}
          {'–'}{Math.min(
            (pagination.pageIndex + 1) * pagination.pageSize,
            filteredGroups.length,
          )} of {filteredGroups.length} groups
        </span>
        <div className={styles.pageControls}>
          <label>
            Rows
            <Select
              value={pagination.pageSize}
              onChange={(event) => table.setPageSize(Number(event.target.value))}
              aria-label="Rows per page"
            >
              {[10, 25, 50].map((size) => (
                <option key={size} value={size}>{size}</option>
              ))}
            </Select>
          </label>
          <Button variant="secondary" onClick={() => table.previousPage()} disabled={!table.getCanPreviousPage()}>
            Previous
          </Button>
          <Button variant="secondary" onClick={() => table.nextPage()} disabled={!table.getCanNextPage()}>
            Next
          </Button>
        </div>
      </footer>
      )}
    </>
  );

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
          <Button
            variant="primary"
            onClick={openCreatePicker}
          >
            <Plus size={17} /> Create group
          </Button>
          {canAssignTutor && (
            <Button
              variant="secondary"
              onClick={openAssignPicker}
            >
              Assign approved tutor
            </Button>
          )}
          <Button
            variant="secondary"
            onClick={() => refetch()}
            disabled={isFetching}
            loading={isFetching}
          >
            <RefreshCw size={16} />
            Refresh
          </Button>
        </div>
      </header>

      {managementError && <Alert tone="danger">{managementError}</Alert>}

      <div className={styles.summary} aria-label="Group availability totals">
        <article><span>Total groups</span><strong className={styles.tabular}>{data.length}</strong></article>
        <article><span>Available</span><strong className={styles.tabular}>{totals.available}</strong></article>
        <article><span>Full / taken</span><strong className={styles.tabular}>{totals.full}</strong></article>
        <article><span>Inactive</span><strong className={styles.tabular}>{totals.inactive}</strong></article>
      </div>

      <div className={styles.toolbar}>
        <label className={styles.search}>
          <Search size={17} aria-hidden="true" />
          <Input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search subject, group, or tutor"
          />
        </label>
        <Select
          className={styles.filter}
          value={courseOfferingId}
          onChange={(event) => setCourseOfferingId(event.target.value)}
          aria-label="Filter by subject or module"
        >
          <option value="">All subjects and modules</option>
          {offerings.map((offering) => (
            <option key={offering.id} value={offering.id}>{offering.label}</option>
          ))}
        </Select>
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
        <Alert tone="danger">
          {error.message || 'Tutor groups could not be loaded.'}
          <Button variant="secondary" onClick={() => refetch()}>Try again</Button>
        </Alert>
      )}
      <Tabs
        ariaLabel="Tutor group availability"
        activeTab={statusFilter}
        onChange={setStatusFilter}
        tabs={STATUS_FILTERS.map((option) => ({
          id: option.value,
          label: option.label,
          content: tableContent,
        }))}
      />

      {pickerMode && (
        <Modal
          open={Boolean(pickerMode)}
          title={pickerMode === 'assign' ? 'Assign an approved tutor' : 'Create a group'}
          labelledBy="create-group-picker-title"
          onClose={closeTutorPicker}
        >
            <p className={styles.eyebrow}>Tutor groups</p>
            <p>Select an approved tutor with an active offering.</p>
            <form className={styles.pickerForm} onSubmit={continueToGroupAction}>
              {applicationsPending ? (
                <div role="status" aria-label="Loading approved tutors">
                  <Skeleton height="2.75rem" />
                </div>
              ) : applicationsError ? (
                <Alert tone="danger">
                  {applicationsError.message || 'Approved tutors could not be loaded.'}
                </Alert>
              ) : eligibleApplications.length ? (
                <label className={styles.applicationSelect}>
                  Approved tutor
                  <Select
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
                  </Select>
                </label>
              ) : (
                <EmptyState
                  title="No approved tutors available"
                  description="An approved tutor with an active offering is required to create or assign a group."
                />
              )}
              <footer className={styles.pickerFooter}>
                <Button variant="secondary" onClick={closeTutorPicker}>
                  Cancel
                </Button>
                <Button
                  type="submit"
                  variant="primary"
                  disabled={
                    applicationsPending ||
                    Boolean(applicationsError) ||
                    !selectedApplication
                  }
                >
                  Continue
                </Button>
              </footer>
            </form>
        </Modal>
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

      <Modal
        open={Boolean(confirmGroup)}
        title="Deactivate this tutor group?"
        labelledBy="deactivate-group-title"
        onClose={() => setConfirmGroup(null)}
      >
        {confirmGroup && (
          <p>
            Deactivate Tier {confirmGroup.group.tier} for {confirmGroup.group.courseName}?
            The group will no longer be available for new student registrations.
          </p>
        )}
        <div className={styles.pickerFooter}>
          <Button variant="secondary" onClick={() => setConfirmGroup(null)}>Cancel</Button>
          <Button
            variant="danger"
            loading={Boolean(confirmGroup && workingGroupId === confirmGroup.group.id)}
            onClick={async () => {
              const item = confirmGroup;
              if (!item) return;
              setConfirmGroup(null);
              await toggleGroupActive(item);
            }}
          >
            Deactivate group
          </Button>
        </div>
      </Modal>

    </section>
  );
}
