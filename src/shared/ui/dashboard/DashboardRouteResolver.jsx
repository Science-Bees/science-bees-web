import { lazy, Suspense, useEffect, useRef } from 'react';
import { Alert, Skeleton } from '@shared/ui';
import styles from './Dashboard.module.css';

const RoleDashboardPage = lazy(() => import('./RoleDashboardPage.jsx'));

const DIRECTOR_DASHBOARDS = Object.freeze({
  supa_director: Object.freeze({ title: 'Supa Director', department: 'Executive' }),
  academic_head: Object.freeze({ title: 'Academic', department: 'Academics' }),
  operations_manager: Object.freeze({ title: 'Operations', department: 'Operations' }),
  wellness_welfare: Object.freeze({ title: 'Wellness & Welfare', department: 'Social and Welfare' }),
  financial_officer: Object.freeze({ title: 'Finance', department: 'Finance' }),
  marketing_head: Object.freeze({ title: 'Marketing', department: 'Marketing' }),
});

const SUPPORT_DASHBOARD_DEPARTMENTS = Object.freeze({
  executive: 'Executive',
  operations: 'Operations',
  academics: 'Academics',
  marketing: 'Marketing',
  'social and welfare': 'Social and Welfare',
  'social & welfare': 'Social and Welfare',
  finance: 'Finance',
});

function resolveDashboard(currentUser) {
  const directorDashboard = DIRECTOR_DASHBOARDS[currentUser?.role];
  if (directorDashboard) return directorDashboard;
  if (currentUser?.role !== 'supporting_role') return null;

  const departmentKey = currentUser.department?.trim().toLowerCase();
  const department = SUPPORT_DASHBOARD_DEPARTMENTS[departmentKey];
  return department
    ? { title: `${department} Support`, department }
    : null;
}

function DashboardLoadingFallback() {
  return (
    <div className={styles.pending} role="status" aria-label="Loading role dashboard">
      <Skeleton width="100%" height="var(--dashboard-chart-height)" />
    </div>
  );
}

export default function DashboardRouteResolver({
  currentUser,
  livePricing,
  pricingLoaded,
  onUnauthorized,
}) {
  const dashboard = resolveDashboard(currentUser);
  const redirected = useRef(false);

  useEffect(() => {
    if (!dashboard && onUnauthorized && !redirected.current) {
      redirected.current = true;
      onUnauthorized();
    }
  }, [dashboard, onUnauthorized]);

  if (!dashboard) {
    return (
      <Alert tone="warning" title="Dashboard route unavailable">
        Your account does not have a supported dashboard route. Returning to the team portal.
      </Alert>
    );
  }

  return (
    <Suspense fallback={<DashboardLoadingFallback />}>
      <RoleDashboardPage
        currentUser={currentUser}
        dashboard={dashboard}
        livePricing={livePricing}
        pricingLoaded={pricingLoaded}
      />
    </Suspense>
  );
}
