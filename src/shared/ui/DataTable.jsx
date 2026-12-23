import EmptyState from './EmptyState.jsx';
import Skeleton from './Skeleton.jsx';
import styles from './DataTable.module.css';

export default function DataTable({
  columns = [],
  rows = [],
  rowKey = 'id',
  loading = false,
  loadingRows = 5,
  stickyHeader = false,
  emptyState,
  className = '',
  label = 'Data table',
}) {
  const getRowKey = (row, index) =>
    typeof rowKey === 'function' ? rowKey(row, index) : row?.[rowKey] ?? index;

  return (
    <div className={`${styles.wrapper} ${className}`}>
      <table className={styles.table} aria-label={label} aria-busy={loading}>
        <thead className={stickyHeader ? styles.stickyHeader : undefined}>
          <tr>
            {columns.map((column) => (
              <th
                key={column.key}
                scope="col"
                className={column.numeric ? styles.numeric : undefined}
              >
                {column.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {loading
            ? Array.from({ length: loadingRows }, (_, rowIndex) => (
                <tr key={`loading-${rowIndex}`} aria-hidden="true">
                  {columns.map((column) => (
                    <td
                      key={column.key}
                      className={column.numeric ? styles.numeric : undefined}
                    >
                      <Skeleton width="80%" height="1rem" />
                    </td>
                  ))}
                </tr>
              ))
            : rows.map((row, rowIndex) => (
                <tr key={getRowKey(row, rowIndex)}>
                  {columns.map((column) => (
                    <td
                      key={column.key}
                      className={column.numeric ? styles.numeric : undefined}
                    >
                      {column.render
                        ? column.render(row[column.key], row, rowIndex)
                        : row[column.key]}
                    </td>
                  ))}
                </tr>
              ))}
        </tbody>
      </table>
      {!loading && rows.length === 0 && (
        <div className={styles.empty}>
          {emptyState || (
            <EmptyState
              title="No records"
              description="There is no data to display right now."
            />
          )}
        </div>
      )}
    </div>
  );
}
