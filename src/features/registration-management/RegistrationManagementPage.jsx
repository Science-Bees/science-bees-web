import { useMemo, useState } from 'react';
import {
  flexRender,
  getCoreRowModel,
  getPaginationRowModel,
  useReactTable,
} from '@tanstack/react-table';
import { useInfiniteQuery } from '@tanstack/react-query';
import { getRegistrationPage } from '@entities/registration';
import {
  Alert,
  Button,
  DataTable,
  EmptyState,
  Input,
  Select,
  StatusBadge,
} from '@shared/ui';
import styles from './RegistrationManagementPage.module.css';

function formatMoney(value) {
  return `R${Number(value || 0).toLocaleString('en-ZA', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function formatDate(value) {
  const date = value ? new Date(value) : null;
  return date && !Number.isNaN(date.getTime())
    ? date.toLocaleString('en-ZA')
    : 'Date unavailable';
}

function statusTone(status) {
  const normalized = String(status || '').toLowerCase();
  if (/(paid|complete|approved|confirmed|enrolled)/.test(normalized)) return 'success';
  if (/(failed|rejected|cancelled|declined)/.test(normalized)) return 'danger';
  if (/(pending|awaiting|review|submitted)/.test(normalized)) return 'warning';
  return 'neutral';
}

const PAGE_SIZES = [10, 25, 50, 100];

export default function RegistrationManagementPage() {
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [pagination, setPagination] = useState({ pageIndex: 0, pageSize: 10 });
  const registrationsQuery = useInfiniteQuery({
    queryKey: ['student-registrations', search],
    queryFn: ({ pageParam, signal }) =>
      getRegistrationPage({ limit: 50, cursor: pageParam, search }, signal),
    initialPageParam: null,
    getNextPageParam: (page) => page.nextCursor ?? undefined,
    retry: false,
  });
  const registrations = registrationsQuery.data?.pages.flatMap((page) => page.items) ?? [];
  const columns = useMemo(() => [
    {
      accessorKey: 'createdAtUtc',
      header: 'Submitted',
      cell: ({ getValue }) => formatDate(getValue()),
    },
    {
      accessorKey: 'studentName',
      header: 'Student',
      cell: ({ row }) => (
        <>
          <strong>{row.original.studentName}</strong>
          <span className={styles.secondary}>{row.original.studentEmail}</span>
        </>
      ),
    },
    {
      accessorKey: 'division',
      header: 'Division / level',
      cell: ({ row }) => `${row.original.division} · ${row.original.gradeOrYear}`,
    },
    {
      accessorKey: 'subjects',
      header: 'Subjects / modules and groups',
      cell: ({ row }) => (
        <>
          {row.original.subjects?.length > 0
            ? row.original.subjects.join(', ')
            : 'Subject details unavailable'}
          {row.original.selectedGroups?.length > 0 && (
            <span className={styles.secondary}>
              Groups: {row.original.selectedGroups.join(', ')}
            </span>
          )}
        </>
      ),
    },
    {
      accessorKey: 'status',
      header: 'Status',
      cell: ({ getValue }) => {
        const status = getValue();
        return <StatusBadge status={statusTone(status)}>{status || 'Unknown'}</StatusBadge>;
      },
    },
    {
      accessorKey: 'totalAmount',
      header: 'Monthly amount',
      cell: ({ getValue }) => formatMoney(getValue()),
    },
  ], []);
  // eslint-disable-next-line react-hooks/incompatible-library -- TanStack table owns pagination.
  const table = useReactTable({
    data: registrations,
    columns,
    getCoreRowModel: getCoreRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    state: { pagination },
    onPaginationChange: setPagination,
  });
  const firstVisibleRegistration = registrations.length === 0
    ? 0
    : pagination.pageIndex * pagination.pageSize + 1;
  const lastVisibleRegistration = Math.min(
    (pagination.pageIndex + 1) * pagination.pageSize,
    registrations.length,
  );
  const tableColumns = table.getAllLeafColumns().map((column) => {
    const header = table.getHeaderGroups()[0]?.headers.find(
      (headerCell) => headerCell.column.id === column.id,
    );
    return {
      key: column.id,
      header: header
        ? flexRender(header.column.columnDef.header, header.getContext())
        : column.columnDef.header,
      numeric: column.id === 'createdAtUtc' || column.id === 'totalAmount',
      render: (_value, row) => {
        const cell = row.getVisibleCells().find((visibleCell) => visibleCell.column.id === column.id);
        return cell
          ? flexRender(cell.column.columnDef.cell, cell.getContext())
          : null;
      },
    };
  });

  const searchRegistrations = (event) => {
    event.preventDefault();
    setSearch(searchInput.trim());
    setPagination((current) => ({ ...current, pageIndex: 0 }));
  };

  return (
    <section className={styles.page} aria-labelledby="registration-management-title">
      <header className={styles.heading}>
        <div>
          <p className={styles.kicker}>Academic records</p>
          <h1 id="registration-management-title">Student registrations</h1>
          <p>Review submitted registrations, selected subjects, and recorded monthly amounts.</p>
        </div>
        <form className={styles.search} onSubmit={searchRegistrations}>
          <label htmlFor="registration-search">Search registrations</label>
          <div>
            <Input
              id="registration-search"
              type="search"
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              placeholder="Student, email, subject, or level"
              maxLength={100}
            />
            <Button type="submit" variant="primary">Search</Button>
          </div>
        </form>
      </header>

      {registrationsQuery.error && <Alert tone="danger">{registrationsQuery.error.message}</Alert>}
      <DataTable
        columns={tableColumns}
        rows={table.getRowModel().rows}
        rowKey={(row) => row.id}
        stickyHeader
        loading={registrationsQuery.isPending}
        loadingRows={6}
        label="Student registrations"
        className={styles.tableWrap}
        emptyState={(
          <EmptyState
            title={registrationsQuery.error ? 'Registrations unavailable' : 'No registrations found'}
            description={registrationsQuery.error
              ? 'Registrations could not be loaded. Review the error above and try again.'
              : search
                ? 'Try a different search term to find matching registrations.'
                : 'Submitted student registrations will appear here.'}
          />
        )}
      />
      {!registrationsQuery.isPending && registrations.length > 0 && (
          <footer className={styles.pagination}>
            <label>
              Rows per page
              <Select
                value={pagination.pageSize}
                onChange={(event) => table.setPageSize(Number(event.target.value))}
              >
                {PAGE_SIZES.map((size) => (
                  <option key={size} value={size}>{size}</option>
                ))}
              </Select>
            </label>
            <span className={styles.tabular}>
              Showing {firstVisibleRegistration}–{lastVisibleRegistration} of {registrations.length}
            </span>
            <div className={styles.pageControls}>
              <Button
                variant="secondary"
                onClick={() => table.previousPage()}
                disabled={!table.getCanPreviousPage()}
              >
                Previous
              </Button>
              <span className={styles.tabular}>
                Page {pagination.pageIndex + 1} of {Math.max(1, table.getPageCount())}
              </span>
              <Button
                variant="secondary"
                onClick={() => table.nextPage()}
                disabled={!table.getCanNextPage()}
              >
                Next
              </Button>
            </div>
          </footer>
      )}
      {registrationsQuery.hasNextPage && (
            <Button
              className={styles.loadMore}
              variant="secondary"
              type="button"
              loading={registrationsQuery.isFetchingNextPage}
              disabled={registrationsQuery.isFetchingNextPage}
              onClick={() => registrationsQuery.fetchNextPage()}
            >
              {registrationsQuery.isFetchingNextPage ? 'Loading…' : 'Load more'}
            </Button>
      )}
    </section>
  );
}
