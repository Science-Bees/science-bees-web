import { formatZar, getBusinessPlanUnitPrices } from '@shared/config';
import DashboardPendingState from './DashboardPendingState.jsx';
import DashboardShell from './DashboardShell.jsx';

export default function RoleDashboardPage({
  currentUser,
  dashboard,
  livePricing,
  pricingLoaded,
}) {
  const unitPrices = getBusinessPlanUnitPrices(livePricing, pricingLoaded);
  const sourceLabel = (source) => ({
    'pricing-api': 'pricing API',
    'offline-cache': 'offline pricing cache',
    'target-default': '2027 target default',
  })[source];

  return (
    <DashboardShell
      currentUser={currentUser}
      roleLabel={dashboard.title}
      title={`${dashboard.title} Dashboard`}
      titleId="team-role-dashboard-title"
      description={dashboard.description}
    >
      <DashboardPendingState
        title={`${dashboard.title} dashboard is being prepared`}
        description={`No dashboard metrics are shown until an authorized data source is connected. Current single-unit references: High School ${formatZar(unitPrices.highSchoolSubject)}/month (${sourceLabel(unitPrices.highSchoolSource)}) and University ${formatZar(unitPrices.universityModule)}/month (${sourceLabel(unitPrices.universitySource)}); these values do not apply bundle discounts.`}
      />
    </DashboardShell>
  );
}
