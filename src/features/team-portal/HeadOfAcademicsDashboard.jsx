import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Bar } from 'react-chartjs-2';
import {
  BarElement,
  CategoryScale,
  Chart as ChartJS,
  Legend,
  LinearScale,
  Tooltip,
} from 'chart.js';
import { getManagedCourseOfferings } from '@entities/course-offering';
import { getSessionQaLogs, getSessionQaSummary } from '@entities/operations';
import { getTutorApplicationsSummary } from '@entities/tutor-application';
import { getTutorAvailabilitySummary } from '@entities/tutor-availability';
import {
  ActionQueuePanel,
  Alert,
  Button,
  Card,
  ChartPanel,
  ChecklistPanel,
  DashboardGridItem,
  DashboardPendingState,
  DashboardShell,
  DataTable,
  EmptyState,
  KpiRow,
  StatusBadge,
  getChartTokens,
} from '@shared/ui';
import styles from './HeadOfAcademicsDashboard.module.css';

ChartJS.register(BarElement, CategoryScale, Legend, LinearScale, Tooltip);

const EMPTY_ARRAY = [];
const ACADEMIC_CHECKLIST = [
  {
    id: 'tutor-sla',
    label: 'Tutor SLA & Child Protection Code',
    description: 'Completion and acknowledgment status are not exposed by an authorized checklist endpoint.',
    complete: false,
  },
  {
    id: 'minor-dms',
    label: 'Zero 1-on-1 DMs with minors',
    description: 'No existing endpoint reports compliance with this communication policy.',
    complete: false,
  },
  {
    id: 'tutor-handbook',
    label: 'Tutor Portal Handbook',
    description: 'Publication and acknowledgment status are not exposed by the current API.',
    complete: false,
  },
];

function normalizeStatus(value) {
  return String(value || '').toLowerCase().replace(/[\s_-]/g, '');
}

function getApplicationStatus(status) {
  const normalized = normalizeStatus(status);
  const labels = {
    pending: 'Under Review',
    underreview: 'Under Review',
    furtherreview: 'Further Review',
    interviewscheduled: 'Interview Scheduled',
    waitingapproval: 'Waiting Approval',
    reserved: 'Reserved',
    approved: 'Approved',
    rejected: 'Rejected',
  };
  return labels[normalized] || status || 'Under Review';
}

function getStatusTone(status) {
  const normalized = normalizeStatus(status);
  if (
    ['approved', 'ready', 'complete', 'covered', 'atleast72hnotice'].includes(normalized)
  ) return 'success';
  if (['rejected', 'failed', 'danger'].includes(normalized)) return 'danger';
  if (
    [
      'pending',
      'underreview',
      'furtherreview',
      'interviewscheduled',
      'waitingapproval',
      'reserved',
      'gap',
      'unknown',
      'under72hnotice',
      'noactivetutorassignment',
      'noactivetutorgroup',
    ].includes(normalized) ||
    normalized.includes('pending')
  ) return 'warning';
  if (normalized === 'info' || normalized.includes('targetnotset')) return 'info';
  return 'neutral';
}

function formatSastDate(value) {
  if (!value) return 'Not scheduled';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Date unavailable';
  return new Intl.DateTimeFormat('en-ZA', {
    dateStyle: 'medium',
    timeZone: 'Africa/Johannesburg',
  }).format(date);
}

function getValidatedHttpsUrl(value) {
  if (typeof value !== 'string' || value.trim() === '') return null;
  try {
    const url = new URL(value.trim());
    return url.protocol === 'https:' && url.hostname ? url.href : null;
  } catch {
    return null;
  }
}

function renderQaLink(value, label) {
  const url = getValidatedHttpsUrl(value);
  return url
    ? <a href={url} target="_blank" rel="noopener noreferrer">{label}</a>
    : 'Not available';
}

function formatLoggedAt(value) {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return 'Date unavailable';
  return new Intl.DateTimeFormat('en-ZA', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Africa/Johannesburg',
  }).format(date);
}

function isCoverageOffering(offering) {
  const division = String(offering.division || '').toUpperCase();
  const level = String(offering.gradeOrLevel || '').trim().toLowerCase();
  if (division === 'HS') return /\b(10|11|12)\b/.test(level);
  if (division === 'UNI') {
    return /first\s*year|1st\s*year|year\s*1|^1(?:st)?$/.test(level);
  }
  return false;
}

function getOfferingLabel(offering) {
  return [
    offering.code,
    offering.name,
    offering.gradeOrLevel,
  ].filter(Boolean).join(' · ');
}

function localLink(label, view, onNavigateView, className = '') {
  return (
    <a
      href="/team"
      className={`${styles.drilldown} ${className}`}
      onClick={(event) => {
        if (!onNavigateView) return;
        event.preventDefault();
        onNavigateView(view);
      }}
    >
      {label}
    </a>
  );
}

export default function HeadOfAcademicsDashboard({
  currentUser,
  onNavigateView,
  onSwitchToTutor,
}) {
  const chartTokens = getChartTokens();
  const tutorQuery = useQuery({
    queryKey: ['academic-dashboard-active-vetted-tutors'],
    queryFn: async ({ signal }) => {
      const summary = await getTutorAvailabilitySummary(signal);
      if (!Number.isInteger(summary?.activeApprovedTutorCount)) {
        throw new Error('The API returned an invalid tutor-availability summary.');
      }
      return summary;
    },
    retry: false,
  });
  const applicationsQuery = useQuery({
    queryKey: ['academic-dashboard-tutor-applications'],
    queryFn: async ({ signal }) => {
      const summary = await getTutorApplicationsSummary(signal);
      if (
        !Number.isInteger(summary?.pendingCount) ||
        !Array.isArray(summary?.pendingPreview)
      ) {
        throw new Error('The API returned an invalid tutor-application summary.');
      }
      return summary;
    },
    retry: false,
  });
  const offeringsQuery = useQuery({
    queryKey: ['academic-dashboard-course-offering-coverage'],
    queryFn: async ({ signal }) => {
      const offerings = await getManagedCourseOfferings(signal, { status: 'active' });
      if (!Array.isArray(offerings) || offerings.some((offering) =>
        !Number.isInteger(offering.activeTutorGroupCount) ||
        !Number.isInteger(offering.activeTutorAssignmentCount)
      )) {
        throw new Error('The API returned invalid managed course-offering coverage data.');
      }
      return offerings;
    },
    retry: false,
  });
  const sessionQaSummaryQuery = useQuery({
    queryKey: ['academic-dashboard-session-qa-summary'],
    queryFn: ({ signal }) => getSessionQaSummary({ signal }),
    refetchOnWindowFocus: false,
    retry: false,
  });
  const sessionQaLogsQuery = useQuery({
    queryKey: ['academic-dashboard-session-qa-logs'],
    queryFn: ({ signal }) => getSessionQaLogs({ page: 1, pageSize: 100, signal }),
    refetchOnWindowFocus: false,
    retry: false,
  });

  const pendingApplications = applicationsQuery.data?.pendingPreview || EMPTY_ARRAY;
  const pendingApplicationCount = applicationsQuery.data?.pendingCount ?? 0;
  const coverageOfferings = useMemo(
    () => (offeringsQuery.data || EMPTY_ARRAY).filter(isCoverageOffering),
    [offeringsQuery.data],
  );
  const coverageRows = coverageOfferings.map((offering) => {
    const activeGroups = offering.activeTutorGroupCount;
    const activeAssignments = offering.activeTutorAssignmentCount;
    let coverageStatus = 'Coverage target not set';
    if (activeAssignments === 0) coverageStatus = 'No active tutor assignment';
    else if (activeGroups === 0) coverageStatus = 'No active tutor group';
    return {
      id: offering.id,
      label: getOfferingLabel(offering),
      division: `${offering.division} · ${offering.gradeOrLevel}`,
      activeGroups,
      activeAssignments,
      coverageStatus,
    };
  });

  const coverageData = {
    labels: coverageRows.map((row) => row.label),
    datasets: [
      {
        label: 'Active tutor assignments',
        data: coverageRows.map((row) => row.activeAssignments),
        backgroundColor: chartTokens.primary,
        borderColor: chartTokens.primary,
        borderWidth: 1,
      },
      {
        label: 'Active tutor groups',
        data: coverageRows.map((row) => row.activeGroups),
        backgroundColor: chartTokens.info,
        borderColor: chartTokens.info,
        borderWidth: 1,
      },
    ],
  };
  const coverageOptions = {
    indexAxis: 'y',
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        position: 'bottom',
        labels: { color: chartTokens.text },
      },
      tooltip: {
        callbacks: {
          label: (context) => `${context.dataset.label}: ${context.parsed.x}`,
        },
      },
    },
    scales: {
      x: {
        beginAtZero: true,
        ticks: { color: chartTokens.muted, precision: 0 },
        grid: { color: chartTokens.border },
      },
      y: {
        ticks: { color: chartTokens.muted, autoSkip: true },
        grid: { display: false },
      },
    },
  };

  const applicationRows = pendingApplications.map((application) => ({
    id: application.id,
    displayName: application.displayName,
    division: application.division || 'Not specified',
    statusLabel: getApplicationStatus(application.status),
    statusTone: getStatusTone(application.status),
    submitted: formatSastDate(application.submittedAtUtc),
    review: localLink('Review application', 'tutor-applications', onNavigateView),
  }));
  const applicationColumns = [
    { key: 'displayName', header: 'Applicant' },
    { key: 'division', header: 'Division' },
    {
      key: 'statusLabel',
      header: 'Status',
      render: (label, row) => <StatusBadge status={row.statusTone}>{label}</StatusBadge>,
    },
    { key: 'submitted', header: 'Submitted' },
    { key: 'review', header: 'Open' },
  ];
  const coverageColumns = [
    { key: 'label', header: 'Offering' },
    { key: 'division', header: 'Division / level' },
    { key: 'activeGroups', header: 'Active groups', numeric: true },
    { key: 'activeAssignments', header: 'Active tutor assignments', numeric: true },
    {
      key: 'coverageStatus',
      header: 'Coverage signal',
      render: (value) => <StatusBadge status={getStatusTone(value)}>{value}</StatusBadge>,
    },
  ];

  const hasDualTutorAccess = currentUser?.role === 'academic_head' &&
    currentUser?.availableRoles?.includes('tutor') === true;
  const dashboardErrors = [
    ['Active vetted tutor summary', tutorQuery.error],
    ['Tutor applications', applicationsQuery.error],
    ['Course-offering coverage', offeringsQuery.error],
  ].filter(([, error]) => error);

  return (
    <DashboardShell
      currentUser={currentUser}
      roleLabel="Head of Academics"
      title="Head of Academics Dashboard"
      titleId="head-of-academics-dashboard-title"
      description="Review tutor recruitment, teaching coverage, and academic readiness using role-authorized data."
    >
      {dashboardErrors.length > 0 && (
        <DashboardGridItem span={12}>
          <div className={styles.errors} role="alert">
            {dashboardErrors.map(([label, error]) => (
              <Alert key={label} tone="danger" title={`${label} unavailable`}>
                {error.message || `The ${label.toLowerCase()} could not be loaded.`}
              </Alert>
            ))}
          </div>
        </DashboardGridItem>
      )}

      {hasDualTutorAccess && (
        <DashboardGridItem span={12}>
          <Card
            as="section"
            title="My Teaching Shortcut"
            subtitle="Your tutor self-service role is available; personal tutor activity is kept out of directorate metrics."
          >
            <div className={styles.shortcutActions}>
              <Button
                variant="primary"
                onClick={() => onSwitchToTutor?.('tutor-availability')}
              >
                Open my availability
              </Button>
              <Button
                variant="secondary"
                onClick={() => onSwitchToTutor?.('tutor-sessions')}
              >
                Open my session logs
              </Button>
            </div>
            <p className={styles.panelNote}>
              Both links switch to your existing Tutor role before opening the tutor-only views.
            </p>
          </Card>
        </DashboardGridItem>
      )}

      <DashboardGridItem span={12}>
        <KpiRow
          items={[
            {
              id: 'active-vetted-tutors',
              label: 'Active Vetted Tutors',
              value: tutorQuery.error
                ? 'Unavailable'
                : tutorQuery.data?.activeApprovedTutorCount ?? 0,
              delta: 'The API includes Active tutor profiles with an Approved application; this count does not depend on submitted availability slots.',
              status: tutorQuery.error ? 'danger' : 'info',
              loading: tutorQuery.isPending,
            },
            {
              id: 'pending-applications',
              label: 'Pending Tutor Applications',
              value: applicationsQuery.error ? 'Unavailable' : pendingApplicationCount,
              delta: 'Applications not yet Approved or Rejected.',
              status: applicationsQuery.error ? 'danger' : pendingApplicationCount ? 'warning' : 'success',
              loading: applicationsQuery.isPending,
            },
            {
              id: 'explanation-rating',
              label: 'Avg Explanation Rating',
              value: 'Pending',
              delta: 'No authorized feedback-read endpoint or separately stored explanation score.',
              status: 'warning',
            },
            {
              id: 'punctuality-rating',
              label: 'Avg Punctuality Rating',
              value: 'Pending',
              delta: 'No authorized feedback-read endpoint or separately stored punctuality score.',
              status: 'warning',
            },
            {
              id: 'exam-confidence',
              label: 'Exam Confidence Index',
              value: 'Pending',
              delta: 'Exam-confidence responses are not stored as a separate feedback dimension.',
              status: 'warning',
            },
          ]}
        />
      </DashboardGridItem>

      <DashboardGridItem span={12}>
        <ChartPanel
          title="Subject / module coverage matrix"
          insight="Bars compare active tutor assignments and active tutor groups for configured High School Grades 10–12 and University first-year offerings; zero counts are called out below."
          chartType="bar"
          loading={offeringsQuery.isPending}
          hasData={coverageRows.length > 0}
          emptyTitle={offeringsQuery.error ? 'Offering coverage unavailable' : 'No active offerings in this coverage scope'}
          emptyDescription={offeringsQuery.error?.message || 'The API does not expose curriculum or university-provider metadata, so CAPS versus IEB and UJ-specific coverage cannot be independently classified.'}
          seriesLabels={[
            'Active tutor assignments',
            'Active tutor groups',
            'Zero assignments/groups are marked in the coverage table.',
          ]}
        >
          <Bar
            data={coverageData}
            options={coverageOptions}
            role="img"
            aria-label="Horizontal comparison of active tutor assignments and active tutor groups for configured target-scope offerings."
          />
        </ChartPanel>
        <div className={styles.matrixTable}>
          {offeringsQuery.isPending ? (
            <DataTable
              label="Subject and module coverage details"
              columns={coverageColumns}
              rows={[]}
              loading
              loadingRows={4}
            />
          ) : offeringsQuery.error ? (
            <EmptyState
              title="Coverage details unavailable"
              description="Course-offering counts could not be loaded."
            />
          ) : (
            <DataTable
              label="Subject and module coverage details"
              columns={coverageColumns}
              rows={coverageRows}
              rowKey="id"
              stickyHeader
              emptyState={(
                <EmptyState
                  title="No coverage rows to show"
                  description="Matching active offerings will appear here when the course-offering API reports them."
                />
              )}
            />
          )}
        </div>
        <p className={styles.panelNote}>
          No minimum coverage target is configured in the API. Positive counts are not labeled “fully covered”; zero tutor assignments or groups are explicitly flagged.
        </p>
      </DashboardGridItem>

      <DashboardGridItem span={6}>
        <Card
          as="section"
          title="Tutor rating distribution / trend"
          subtitle="No authorized feedback-read endpoint currently exposes rating records or timestamps for an academic dashboard."
        >
          <div className={styles.chartPending}>
            <DashboardPendingState
              title="Rating distribution unavailable"
              description="The feedback API stores one optional overall 1–5 rating, but exposes only tutor choices and anonymous submission—not feedback records. No distribution or trend is fabricated."
            />
          </div>
        </Card>
      </DashboardGridItem>

      <DashboardGridItem span={6}>
        <ChecklistPanel
          title="Academic compliance checklist"
          description="Completion is not tracked by an authorized endpoint; items remain pending until an authoritative status source exists."
          items={ACADEMIC_CHECKLIST}
        />
      </DashboardGridItem>

      <DashboardGridItem span={12}>
        <ActionQueuePanel
          title="Tutor application review queue"
          description="Preview shows only display name, division, status, and submission time. Use the existing review workflow for authorized applicant details and decisions."
          items={applicationRows}
          columns={applicationColumns}
          loading={applicationsQuery.isPending}
          emptyTitle={applicationsQuery.error ? 'Application queue unavailable' : 'No applications awaiting a decision'}
          emptyDescription={applicationsQuery.error
            ? 'The authorized tutor-application endpoint could not be loaded.'
            : 'There are no applications awaiting a decision.'}
        />
      </DashboardGridItem>

      <DashboardGridItem span={6}>
        <Card
          as="section"
          title="Session QA & recording audit"
          subtitle="Read-only QA fields only; recording and notes/slides links are rendered only when they are valid HTTPS URLs."
        >
          {sessionQaSummaryQuery.data && (
            <p>
              {sessionQaSummaryQuery.data.meetsQaStandardCount} meet the standard;
              {' '}{sessionQaSummaryQuery.data.missingRecordingCount} lack a recording link;
              {' '}{sessionQaSummaryQuery.data.missingNotesOrSlidesCount} lack notes/slides;
              {' '}{sessionQaSummaryQuery.data.belowPastPaperTargetCount} are below 3 past-paper questions.
            </p>
          )}
          {sessionQaSummaryQuery.error && (
            <Alert tone="danger" title="Session QA summary unavailable" role="alert">
              {sessionQaSummaryQuery.error.message}
            </Alert>
          )}
          {sessionQaLogsQuery.error && (
            <Alert tone="danger" title="Session QA log table unavailable" role="alert">
              {sessionQaLogsQuery.error.message}
            </Alert>
          )}
          <DataTable
            label="Read-only session QA logs"
            columns={[
              { key: 'offeringName', header: 'Offering' },
              { key: 'tutorDisplayName', header: 'Tutor' },
              {
                key: 'loggedAtUtc',
                header: 'Logged (SAST)',
                render: (value) => formatLoggedAt(value),
              },
              {
                key: 'recordingUrl',
                header: 'Recording',
                render: (value) => renderQaLink(value, 'Open recording'),
              },
              {
                key: 'notesOrSlidesUrl',
                header: 'Notes / slides',
                render: (value) => renderQaLink(value, 'Open notes / slides'),
              },
              {
                key: 'pastPaperQuestionsCount',
                header: 'Past-paper questions',
                numeric: true,
                render: (value) => value == null ? 'Not recorded' : value,
              },
              {
                key: 'meetsQaStandard',
                header: 'QA standard',
                render: (meets) => (
                  <StatusBadge status={meets ? 'success' : 'warning'}>
                    {meets ? 'Meets standard' : 'Needs follow-up'}
                  </StatusBadge>
                ),
              },
            ]}
            rows={sessionQaLogsQuery.data || EMPTY_ARRAY}
            rowKey="id"
            loading={sessionQaLogsQuery.isPending}
            emptyState={(
              <EmptyState
                title={sessionQaLogsQuery.error ? 'Session QA logs unavailable' : 'No session QA logs returned'}
                description={sessionQaLogsQuery.error?.message || 'No read-only session QA log records were returned.'}
              />
            )}
          />
          {hasDualTutorAccess && (
            <div className={styles.pendingLink}>
              <Button
                variant="secondary"
                onClick={() => onSwitchToTutor?.('tutor-sessions')}
              >
                Switch role to view my own session logs
              </Button>
            </div>
          )}
        </Card>
      </DashboardGridItem>

      <DashboardGridItem span={6}>
        <Card
          as="section"
          title="Student feedback flags"
          subtitle="Anonymous feedback content is not fetched or displayed in this dashboard."
        >
          <DashboardPendingState
            title="Feedback review queue unavailable"
            description="The API has no staff-authorized feedback listing or safeguarding/integrity flags endpoint. The public feedback submission form is not an internal review view."
          />
        </Card>
      </DashboardGridItem>

      <DashboardGridItem span={12}>
        <Card
          as="section"
          title="Academic workspaces"
          subtitle="Open existing role-authorized screens; workflow decisions remain in their current feature pages."
        >
          <div className={styles.workspaceLinks}>
            {localLink('Tutor application review', 'tutor-applications', onNavigateView)}
            {localLink('Offered modules', 'course-offerings', onNavigateView)}
            {localLink('Tutor groups', 'tutor-groups', onNavigateView)}
            {localLink('Tutor availability overview', 'tutor-availability-overview', onNavigateView)}
          </div>
        </Card>
      </DashboardGridItem>
    </DashboardShell>
  );
}
