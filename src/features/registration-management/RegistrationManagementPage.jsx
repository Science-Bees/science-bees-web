import { useMemo, useState } from 'react';
import {
  flexRender,
  getCoreRowModel,
  getPaginationRowModel,
  useReactTable,
} from '@tanstack/react-table';
import { useInfiniteQuery } from '@tanstack/react-query';
import { getRegistrationPage } from '@entities/registration';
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
            <input
              id="registration-search"
              type="search"
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              placeholder="Student, email, subject, or level"
              maxLength={100}
            />
            <button type="submit">Search</button>
          </div>
        </form>
      </header>

      {registrationsQuery.error && (
        <p className={styles.error} role="alert">{registrationsQuery.error.message}</p>
      )}
      {registrationsQuery.isPending ? (
        <p className={styles.status} role="status">Loading registrations…</p>
      ) : (
        <>
          <div className={styles.tableWrap}>
            <table>
              <thead>
                {table.getHeaderGroups().map((headerGroup) => (
                  <tr key={headerGroup.id}>
                    {headerGroup.headers.map((header) => (
                      <th key={header.id}>
                        {flexRender(
                          header.column.columnDef.header,
                          header.getContext(),
                        )}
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
                        {flexRender(
                          cell.column.columnDef.cell,
                          cell.getContext(),
                        )}
                      </td>
                    ))}
                  </tr>
                ))}
                {registrations.length === 0 && (
                  <tr><td colSpan="6">No registrations found.</td></tr>
                )}
              </tbody>
            </table>
          </div>
          <footer className={styles.pagination}>
            <label>
              Rows per page
              <select
                value={pagination.pageSize}
                onChange={(event) => table.setPageSize(Number(event.target.value))}
              >
                {PAGE_SIZES.map((size) => (
                  <option key={size} value={size}>{size}</option>
                ))}
              </select>
            </label>
            <span>
              Showing {firstVisibleRegistration}–{lastVisibleRegistration} of {registrations.length}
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
          {registrationsQuery.hasNextPage && (
            <button
              className={styles.loadMore}
              type="button"
              disabled={registrationsQuery.isFetchingNextPage}
              onClick={() => registrationsQuery.fetchNextPage()}
            >
              {registrationsQuery.isFetchingNextPage ? 'Loading…' : 'Load more'}
            </button>
          )}
        </>
      )}
    </section>
  );
}
