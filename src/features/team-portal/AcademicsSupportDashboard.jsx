import { useQuery } from '@tanstack/react-query';
import {
  getAcademicsApplicationCompleteness,
  getAcademicsSupportSummary,
} from '@entities/support';
import {
  Alert,
  Card,
  DashboardGridItem,
  DashboardPendingState,
  DashboardShell,
  DataTable,
  EmptyState,
  KpiRow,
} from '@shared/ui';
import styles from './AcademicsSupportDashboard.module.css';

function isAcademicsSupportUser(currentUser) {
  return currentUser?.role === 'supporting_role' &&
    currentUser?.department?.trim().toLowerCase() === 'academics';
}

export default function AcademicsSupportDashboard({ currentUser }) {
  const isAuthorized = isAcademicsSupportUser(currentUser);
  const summary = useQuery({
    queryKey: ['support-dashboard-summary', 'academics'],
    queryFn: ({ signal }) => getAcademicsSupportSummary(signal),
    enabled: isAuthorized,
    retry: false,
  });
  const applicationCompleteness = useQuery({
    queryKey: ['support-dashboard-academics-application-completeness'],
    queryFn: async ({ signal }) => {
      const rows = await getAcademicsApplicationCompleteness(signal);
      if (!Array.isArray(rows) || rows.some((row) =>
        typeof row.hasCv !== 'boolean' ||
        typeof row.hasTranscript !== 'boolean' ||
        typeof row.moduleMatch !== 'boolean'
      )) {
        throw new Error('The API returned invalid application-completeness flags.');
      }
      return rows;
    },
    enabled: isAuthorized,
    retry: false,
  });

  if (!isAuthorized) {
    return (
      <Alert tone="danger" title="Academic support dashboard access denied" role="alert">
        This read-only dashboard is limited to supporting_role accounts assigned to Academics.
      </Alert>
    );
  }

  const completenessRows = applicationCompleteness.data
    ? [
        { id: 'cv', metric: 'Has CV', count: applicationCompleteness.data.filter((item) => item.hasCv).length },
        { id: 'transcript', metric: 'Has transcript', count: applicationCompleteness.data.filter((item) => item.hasTranscript).length },
        { id: 'module-match', metric: 'Module match', count: applicationCompleteness.data.filter((item) => item.moduleMatch).length },
      ].map((item) => ({
        ...item,
        total: applicationCompleteness.data.length,
      }))
    : [];
  const qaRows = summary.data
    ? [
        { id: 'missing-recording', metric: 'Missing recording link', count: summary.data.missingRecordingCount },
        { id: 'missing-notes', metric: 'Missing notes / slides link', count: summary.data.missingNotesOrSlidesCount },
        { id: 'below-past-paper', metric: 'Below 3 past-paper questions', count: summary.data.belowPastPaperTargetCount },
        { id: 'meets-standard', metric: 'Meets QA standard', count: summary.data.meetsQaStandardCount },
      ]
    : [];

  return (
    <DashboardShell
      currentUser={currentUser}
      roleLabel="Head of Academics Support"
      title="Academic Coordinator / QA Support"
      titleId="academics-support-dashboard-title"
      description="Coordinate application and academic quality follow-ups without reviewer permissions or access to sensitive tutor documents."
    >
      <DashboardGridItem span={12}>
        <KpiRow
          items={[
            {
              id: 'unreviewed-applications',
              label: 'Unreviewed Tutor Applications',
              value: summary.data ? summary.data.openTutorApplicationCount : 'Pending',
              delta: summary.data
                ? 'Open applications counted by status only; no applicant names, contact details, or documents are returned.'
                : summary.error?.message || 'Loading the Academics-support-scoped count.',
              status: summary.data ? 'neutral' : 'warning',
              loading: summary.isPending,
            },
            {
              id: 'missing-qa-links',
              label: 'Missing Recording / Notes Links',
              value: summary.data
                ? `${summary.data.missingRecordingCount} / ${summary.data.missingNotesOrSlidesCount}`
                : 'Pending',
              delta: summary.data
                ? 'Missing recording / missing notes-or-slides counts; sessions may appear in both counts.'
                : summary.error?.message || 'Loading the Academics-support-scoped QA counts.',
              status: summary.data ? 'info' : 'warning',
              loading: summary.isPending,
            },
            {
              id: 'feedback-qa',
              label: 'Feedback Items Needing QA Triage',
              value: 'Pending',
              delta: 'No authorized feedback-review list endpoint is available.',
              status: 'warning',
            },
            {
              id: 'coverage-gaps',
              label: 'Subjects / Modules Missing Tutor Coverage',
              value: summary.data
                ? summary.data.activeOfferingsWithoutTutorCoverage
                : 'Pending',
              delta: summary.data
                ? 'Count of active offerings with no active tutor group; offering names and tutor details are not returned.'
                : summary.error?.message || 'Loading the Academics-support-scoped count.',
              status: summary.data ? 'neutral' : 'warning',
              loading: summary.isPending,
            },
          ]}
        />
      </DashboardGridItem>

      <DashboardGridItem span={12}>
        <Card
          as="section"
          title="Session QA completeness counts"
          subtitle="Recording / notes link checks and lesson-plan completeness (at least 3 past-paper questions)"
        >
          {summary.data ? (
            <DataTable
              label="Aggregated session QA counts"
              columns={[
                { key: 'metric', header: 'QA metric' },
                { key: 'count', header: 'Sessions', numeric: true },
              ]}
              rows={qaRows}
            />
          ) : (
            <EmptyState
              title={summary.error ? 'QA counts unavailable' : 'Loading QA counts'}
              description={summary.error?.message || 'Count-only session QA completeness; no tutor identities, log details, or welfare fields are exposed to Academics Support.'}
            />
          )}
        </Card>
      </DashboardGridItem>

      <DashboardGridItem span={6}>
        <Card
          as="section"
          title="Application completeness checklist"
          subtitle="Only yes/no completeness flags should be returned; no documents or identity details"
        >
          <DataTable
            label="Aggregate tutor application completeness"
            columns={[
              { key: 'metric', header: 'Completeness flag' },
              {
                key: 'count',
                header: 'Applications with flag',
                numeric: true,
                render: (count, row) => `${count} / ${row.total}`,
              },
            ]}
            rows={completenessRows}
            loading={applicationCompleteness.isPending}
            emptyState={(
              <EmptyState
                title={applicationCompleteness.error ? 'Application completeness unavailable' : 'No completeness records returned'}
                description={applicationCompleteness.error?.message || 'No aggregate completeness data is available yet.'}
              />
            )}
          />
        </Card>
      </DashboardGridItem>

      <DashboardGridItem span={6}>
        <Card
          as="section"
          title="Subject coverage gaps"
          subtitle="High School Grades 10–12 and University first-year offerings"
        >
          <DashboardPendingState
            title="Offering-level coverage detail is not available"
            description={summary.data
              ? `${summary.data.activeOfferingsWithoutTutorCoverage} active offerings currently lack an active tutor group. The scoped endpoint returns counts only, not subject names or tutor identities.`
              : 'No uncovered subject or module is inferred while the scoped summary is unavailable.'}
          />
        </Card>
      </DashboardGridItem>

      <DashboardGridItem span={12}>
        <Card
          as="section"
          title="Backend access gaps"
          subtitle="The scoped summary returns only counts supported by existing schema fields."
        >
          <ul className={styles.gapList}>
            <li>
              <code>GET /api/support/academics/summary</code> — live counts for active tutors, open applications, aggregate ratings, and uncovered offerings.
            </li>
            <li>
              Session QA summary counts are live; individual QA log records remain restricted to academic_head and supa_director.
            </li>
            <li>
              The scoped application-completeness route returns CV, transcript, and module-match booleans only; no applicant identity or sensitive attachments are returned.
            </li>
            <li>
              Offering-level names and coverage rows remain pending; the current endpoint intentionally exposes only an aggregate count.
            </li>
          </ul>
          <p className={styles.gapNote}>
            Proposed routes should enforce the Academics department and supporting_role server-side, remain read-only, and exclude tutor IDs, banking, payout, and welfare data.
          </p>
        </Card>
      </DashboardGridItem>
    </DashboardShell>
  );
}
