import { useMemo, useState } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import {
  flexRender,
  getCoreRowModel,
  useReactTable,
} from '@tanstack/react-table';
import { getAuditLogs } from '@entities/team-account';
import styles from './SystemAuditLogs.module.css';

const CATEGORIES = [
  { value: 'all', label: 'All Logs' },
  { value: 'auth', label: 'Auth & Login' },
  { value: 'team', label: 'Team & Staff' },
  { value: 'finance', label: 'Finance' },
  { value: 'academics', label: 'Academics' },
  { value: 'security', label: 'Security Alerts' },
];

const PAGE_SIZES = [15, 25, 50, 100];

function formatTimestamp(value) {
  return new Date(value).toLocaleString();
}

export default function SystemAuditLogs() {
  const [category, setCategory] = useState('all');
  const [pageIndex, setPageIndex] = useState(0);
  const [pageSize, setPageSize] = useState(15);
  const columns = useMemo(() => [
    {
      accessorKey: 'occurredAtUtc',
      header: 'Time',
      cell: ({ getValue }) => formatTimestamp(getValue()),
    },
    {
      accessorKey: 'description',
      header: 'Event',
      cell: ({ getValue }) => <span className={styles.description}>{getValue()}</span>,
    },
    {
      id: 'actor',
      header: 'Actor',
      cell: ({ row }) => row.original.actorRoles?.join(', ') || 'Anonymous',
    },
    {
      accessorKey: 'httpMethod',
      header: 'Method',
      cell: ({ getValue }) => {
        const method = getValue();
        return <span className={`${styles.method} ${styles[`method${method}`] || ''}`}>{method}</span>;
      },
    },
    {
      accessorKey: 'statusCode',
      header: 'Status',
      cell: ({ getValue }) => {
        const status = getValue();
        return <span className={status >= 400 ? styles.statusError : styles.statusSuccess}>{status}</span>;
      },
    },
    {
      accessorKey: 'isSecurityFlagged',
      header: 'Security',
      cell: ({ getValue }) => getValue()
        ? <span className={styles.securityFlag}>Security flag</span>
        : <span className={styles.noFlag}>—</span>,
    },
  ], []);
  const query = useQuery({
    queryKey: ['system-audit-logs', category, pageIndex, pageSize],
    queryFn: ({ signal }) => getAuditLogs({
      page: pageIndex + 1,
      pageSize,
      category,
      signal,
    }),
    placeholderData: keepPreviousData,
    retry: false,
  });
  const page = query.data;
  // eslint-disable-next-line react-hooks/incompatible-library -- TanStack table owns pagination.
  const table = useReactTable({
    data: page?.items ?? [],
    columns,
    getCoreRowModel: getCoreRowModel(),
    manualPagination: true,
    pageCount: Math.ceil((page?.totalCount ?? 0) / pageSize),
    state: { pagination: { pageIndex, pageSize } },
    onPaginationChange: (updater) => {
      const next = typeof updater === 'function'
        ? updater({ pageIndex, pageSize })
        : updater;
      setPageIndex(next.pageIndex);
      if (next.pageSize !== pageSize) setPageSize(next.pageSize);
    },
  });

  const selectCategory = (nextCategory) => {
    setCategory(nextCategory);
    setPageIndex(0);
  };

  return (
    <section className={styles.section}>
      <div className={styles.heading}>
        <div>
          <p className={styles.kicker}>Team Operations</p>
          <h2>System Audit Logs</h2>
        </div>
      </div>

      <div className={styles.tabs} role="tablist" aria-label="Audit log categories">
        {CATEGORIES.map((item) => (
          <button
            key={item.value}
            id={`audit-tab-${item.value}`}
            type="button"
            role="tab"
            aria-selected={category === item.value}
            className={category === item.value ? styles.activeTab : ''}
            onClick={() => selectCategory(item.value)}
          >
            {item.label}
          </button>
        ))}
      </div>

      {query.error && (
        <p className={styles.error} role="alert">
          {query.error.message || 'Audit logs could not be loaded.'}
        </p>
      )}

      <div className={styles.tableCard}>
        <div className={styles.tableWrap}>
          <table className={styles.table} aria-busy={query.isPending || query.isFetching}>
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
              {query.isPending ? (
                <tr><td colSpan={columns.length}>Loading audit logs…</td></tr>
              ) : !page?.items?.length ? (
                <tr><td colSpan={columns.length}>No audit events recorded.</td></tr>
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
        <div className={styles.pagination}>
          <div className={styles.pageSize}>
            <label htmlFor="audit-page-size">Rows per page</label>
            <select
              id="audit-page-size"
              value={pageSize}
              onChange={(event) => {
                setPageSize(Number(event.target.value));
                setPageIndex(0);
              }}
            >
              {PAGE_SIZES.map((size) => <option key={size} value={size}>{size}</option>)}
            </select>
          </div>
          <span>
            {page?.totalCount ?? 0} events
            {query.isFetching && !query.isPending ? ' · Updating…' : ''}
          </span>
          <div className={styles.pageControls}>
            <button
              type="button"
              onClick={() => table.previousPage()}
              disabled={!table.getCanPreviousPage() || query.isFetching}
            >
              Previous
            </button>
            <span>Page {pageIndex + 1} of {Math.max(1, table.getPageCount())}</span>
            <button
              type="button"
              onClick={() => table.nextPage()}
              disabled={!table.getCanNextPage() || query.isFetching}
            >
              Next
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
