import {
  Button,
  PageHeader,
  Select,
} from '@shared/ui';
import {
  canExportDashboardCsv,
  downloadDashboardCsv,
} from '@shared/config';
import DashboardErrorBoundary from './DashboardErrorBoundary.jsx';
import styles from './Dashboard.module.css';

function getRoleHeading(currentUser) {
  const department = currentUser?.department?.trim();
  if (currentUser?.role === 'supporting_role' && department) {
    return `${department} Support`;
  }
  return currentUser?.roleTitle || currentUser?.portalScope || 'Team';
}

export default function DashboardShell({
  currentUser,
  roleLabel,
  title,
  titleId,
  description,
  period,
  periodOptions = [],
  onPeriodChange,
  exportOptions,
  children,
}) {
  const canExport = exportOptions &&
    canExportDashboardCsv(currentUser?.role, exportOptions.allowedRoles);
  const actions = (periodOptions.length > 0 || canExport) ? (
    <div className={styles.headerActions}>
      {periodOptions.length > 0 && (
        <label className={styles.periodControl}>
          <span>Reporting period</span>
          <Select
            aria-label="Reporting period"
            value={period ?? ''}
            onChange={onPeriodChange}
            disabled={!onPeriodChange}
          >
            {periodOptions.map((option) => (
              <option key={option.value} value={option.value}>{option.label}</option>
            ))}
          </Select>
        </label>
      )}
      {canExport && (
        <Button
          variant="secondary"
          onClick={() => downloadDashboardCsv({
            ...exportOptions,
            role: currentUser.role,
          })}
        >
          Export CSV
        </Button>
      )}
    </div>
  ) : null;

  return (
    <section className={styles.shell} aria-labelledby={titleId}>
      <PageHeader
        eyebrow={`${roleLabel || getRoleHeading(currentUser)} dashboard`}
        title={title}
        titleId={titleId}
        titleAs="h2"
        description={description}
        actions={actions}
      />
      <DashboardErrorBoundary>
        <div className={styles.grid}>{children}</div>
      </DashboardErrorBoundary>
    </section>
  );
}
