import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { getMarketingRegistrationSummary } from '@entities/registration';
import { getTutorGroups } from '@entities/tutor-group';
import {
  createSessionDeliveryLog,
  getMySessionDeliveryLogs,
  getSessionDeliveryLogs,
  getTutorWelfarePulses,
  submitTutorWelfarePulse,
  verifySessionDeliveryLog,
} from '@entities/operations';
import {
  createWorkflowExperiment,
  deleteWorkflowExperiment,
  getWorkflowAnalytics,
  getWorkflowExperiments,
  updateWorkflowExperiment,
} from '@entities/analytics';
import {
  Alert,
  Button,
  Card,
  DataTable,
  EmptyState,
  Input,
  Modal,
  PageHeader,
  Select,
  Skeleton,
  StatusBadge,
  Textarea,
} from '@shared/ui';
import styles from './TeamPortalWorkflowPages.module.css';

function formatDate(value) {
  return value ? new Date(value).toLocaleString() : '—';
}

function Metric({ label, value }) {
  return (
    <article className={styles.metric}>
      <span>{label}</span>
      <strong>{value ?? '—'}</strong>
    </article>
  );
}

function statusTone(value) {
  const status = String(value || '').toLowerCase();
  if (/(verified|confirmed|complete|active|high)/.test(status)) return 'success';
  if (/(failed|rejected|cancelled|low)/.test(status)) return 'danger';
  if (/(pending|submitted|planned|running|medium)/.test(status)) return 'warning';
  return 'neutral';
}

export function OperationsDashboardPage() {
  const queryClient = useQueryClient();
  const [logToVerify, setLogToVerify] = useState(null);
  const analytics = useQuery({
    queryKey: ['workflow-analytics'],
    queryFn: ({ signal }) => getWorkflowAnalytics(signal),
    retry: false,
  });
  const logs = useQuery({
    queryKey: ['operations-session-delivery-logs', 'Submitted'],
    queryFn: ({ signal }) => getSessionDeliveryLogs({ status: 'Submitted', signal }),
    retry: false,
  });
  const verify = useMutation({
    mutationFn: verifySessionDeliveryLog,
    onSuccess: () => queryClient.invalidateQueries({
      queryKey: ['operations-session-delivery-logs'],
    }),
  });

  return (
    <section className={styles.page} aria-labelledby="operations-dashboard-title">
      <header>
        <p className={styles.kicker}>Operations</p>
        <h2 id="operations-dashboard-title">Workflow dashboard</h2>
        <p>Operational metrics and submitted tutor session logs.</p>
      </header>
      {analytics.isError && <Alert tone="danger">{analytics.error.message}</Alert>}
      {analytics.isLoading && (
        <div className={styles.metrics} role="status" aria-label="Loading workflow metrics">
          {[0, 1, 2, 3].map((item) => <Skeleton height="5rem" key={item} />)}
        </div>
      )}
      {analytics.data && (
        <div className={styles.metrics}>
          <Metric label="Registrations" value={analytics.data.totalRegistrations} />
          <Metric label="Awaiting payment" value={analytics.data.awaitingPayment} />
          <Metric label="Enrollment retries" value={analytics.data.enrollmentJobsFailed} />
          <Metric label="Tutor applications pending" value={analytics.data.tutorApplicationsPending} />
          <Metric label="Late logs awaiting review" value={analytics.data.lateSessionLogsAwaitingVerification} />
        </div>
      )}
      {logs.isError && <Alert tone="danger">{logs.error.message}</Alert>}
      {verify.isError && <Alert tone="danger">{verify.error.message}</Alert>}
      <Card as="section" className={styles.card} title="Session-delivery logs to verify">
        <DataTable
          label="Session-delivery logs awaiting verification"
          rows={logs.data ?? []}
          loading={logs.isLoading}
          loadingRows={4}
          columns={[
            { key: 'sessionDateUtc', header: 'Session', numeric: true, render: (_value, log) => formatDate(log.sessionDateUtc) },
            { key: 'tutorName', header: 'Tutor' },
            { key: 'courseName', header: 'Course / group', render: (_value, log) => `${log.courseName} · ${log.tier}` },
            { key: 'attendanceCount', header: 'Attendance', numeric: true },
            {
              key: 'submission',
              header: 'Submitted',
              render: (_value, log) => (
                <StatusBadge status={log.isLateSubmission ? 'warning' : 'success'}>
                  {log.isLateSubmission ? 'Late' : 'On time'}
                </StatusBadge>
              ),
            },
            {
              key: 'review',
              header: 'Review',
              render: (_value, log) => (
                <Button
                  variant="secondary"
                  disabled={verify.isPending}
                  onClick={() => setLogToVerify(log)}
                >
                  Verify
                </Button>
              ),
            },
          ]}
          rowKey="id"
          stickyHeader
          emptyState={(
            <EmptyState
              title={logs.isError ? 'Session logs unavailable' : 'No session logs awaiting verification'}
              description={logs.isError
                ? 'Submitted logs could not be loaded. Review the error above and try again.'
                : 'Submitted tutor session logs that need review will appear here.'}
            />
          )}
        />
      </Card>
      <Modal
        open={Boolean(logToVerify)}
        title="Verify this session log?"
        labelledBy="verify-session-log-title"
        onClose={() => setLogToVerify(null)}
      >
        {logToVerify && (
          <p>
            Verify the session-delivery log for {logToVerify.tutorName} on{' '}
            <span className={styles.tabular}>{formatDate(logToVerify.sessionDateUtc)}</span>?
          </p>
        )}
        <div className={styles.actions}>
          <Button variant="secondary" onClick={() => setLogToVerify(null)}>Cancel</Button>
          <Button
            variant="primary"
            loading={verify.isPending}
            onClick={() => {
              if (!logToVerify) return;
              verify.mutate(logToVerify.id);
              setLogToVerify(null);
            }}
          >
            Verify session log
          </Button>
        </div>
      </Modal>
    </section>
  );
}

export function MarketingSummaryPage() {
  const summary = useQuery({
    queryKey: ['marketing-registration-summary'],
    queryFn: ({ signal }) => getMarketingRegistrationSummary(signal),
    retry: false,
  });

  return (
    <section className={styles.page} aria-labelledby="marketing-summary-title">
      <header>
        <p className={styles.kicker}>Marketing</p>
        <h2 id="marketing-summary-title">Registration summary</h2>
        <p>Aggregated registration and opt-in counts; student-level records are not exposed here.</p>
      </header>
      {summary.isLoading && (
        <div className={styles.metrics} role="status" aria-label="Loading marketing summary">
          {[0, 1, 2, 3].map((item) => <Skeleton height="5rem" key={item} />)}
        </div>
      )}
      {summary.isError && <Alert tone="danger">{summary.error.message}</Alert>}
      {summary.data && (
        <div className={styles.metrics}>
          <Metric label="All registrations" value={summary.data.totalRegistrations} />
          <Metric label="New this month" value={summary.data.newRegistrationsThisMonth} />
          <Metric label="High School" value={summary.data.highSchoolRegistrations} />
          <Metric label="University" value={summary.data.universityRegistrations} />
          <Metric label="Marketing opt-ins" value={summary.data.marketingOptIns} />
          <Metric label="Paid registrations" value={summary.data.paidRegistrations} />
        </div>
      )}
    </section>
  );
}

export function WelfarePulsePage({ currentUser }) {
  const isAuthorized = currentUser?.role === 'wellness_welfare';
  const [page, setPage] = useState(1);
  const pageSize = 50;
  const pulses = useQuery({
    queryKey: ['tutor-welfare-pulses', page, pageSize],
    queryFn: ({ signal }) => getTutorWelfarePulses({
      page,
      pageSize,
      signal,
    }),
    enabled: isAuthorized,
    retry: false,
  });

  if (!isAuthorized) {
    return (
      <Alert tone="danger" title="Welfare pulse access denied" role="alert">
        Confidential tutor welfare data is available only to the wellness_welfare role.
      </Alert>
    );
  }

  return (
    <section className={styles.page} aria-labelledby="welfare-pulse-title">
      <header>
        <p className={styles.kicker}>Social and Welfare</p>
        <h2 id="welfare-pulse-title">Tutor welfare pulses</h2>
        <p>Confidential pulse entries are visible only to the Social and Welfare role.</p>
      </header>
      {pulses.isError && <Alert tone="danger">{pulses.error.message}</Alert>}
      <DataTable
        label="Tutor welfare pulses"
        rows={pulses.data?.items ?? []}
        loading={pulses.isLoading}
        loadingRows={5}
        columns={[
          { key: 'sessionDateUtc', header: 'Date', numeric: true, render: (_value, pulse) => formatDate(pulse.sessionDateUtc) },
          { key: 'tutorName', header: 'Tutor' },
          { key: 'courseName', header: 'Course' },
          {
            key: 'pulse',
            header: 'Pulse',
            render: (_value, pulse) => <StatusBadge status={statusTone(pulse.pulse)}>{pulse.pulse}</StatusBadge>,
          },
          { key: 'confidentialNotes', header: 'Confidential notes', render: (_value, pulse) => pulse.confidentialNotes || '—' },
        ]}
        rowKey="id"
        stickyHeader
        emptyState={(
          <EmptyState
            title={pulses.isError ? 'Welfare pulses unavailable' : 'No welfare pulses submitted'}
            description={pulses.isError
              ? 'Welfare pulse entries could not be loaded. Review the error above and try again.'
              : 'Submitted tutor welfare pulses will appear here.'}
          />
        )}
      />
      <div className={styles.actions}>
        <Button
          variant="secondary"
          disabled={page <= 1 || pulses.isFetching}
          onClick={() => setPage((current) => Math.max(1, current - 1))}
        >
          Previous
        </Button>
        <span>
          Page {page} of {Math.max(1, Math.ceil((pulses.data?.totalCount || 0) / pageSize))}
        </span>
        <Button
          variant="secondary"
          disabled={!pulses.data?.hasNextPage || pulses.isFetching}
          onClick={() => setPage((current) => current + 1)}
        >
          Next
        </Button>
      </div>
    </section>
  );
}

function SessionPulseForm({ logId, onSubmit, disabled }) {
  const [pulse, setPulse] = useState('medium');
  const [notes, setNotes] = useState('');
  return (
    <form
      className={styles.pulseForm}
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit(logId, { pulse, confidentialNotes: notes });
      }}
    >
      <label>
        <span>Welfare pulse</span>
        <Select value={pulse} onChange={(event) => setPulse(event.target.value)}>
          <option value="low">Low</option>
          <option value="medium">Medium</option>
          <option value="high">High</option>
        </Select>
      </label>
      <label>
        <span>Confidential notes</span>
        <Textarea
          maxLength={2000}
          value={notes}
          onChange={(event) => setNotes(event.target.value)}
        />
      </label>
      <Button type="submit" variant="primary" disabled={disabled}>Save pulse</Button>
    </form>
  );
}

export function TutorSessionDeliveryPage({ currentUser }) {
  const queryClient = useQueryClient();
  const [form, setForm] = useState({
    tutorGroupId: '',
    sessionDateUtc: '',
    sessionEndUtc: '',
    attendanceCount: '0',
    recordingUrl: '',
    notesOrSlidesUrl: '',
    pastPaperQuestionsCount: '',
  });
  const groups = useQuery({
    queryKey: ['tutor-groups', currentUser.id],
    queryFn: ({ signal }) => getTutorGroups({
      tutorAccountId: currentUser.id,
      signal,
    }),
    retry: false,
  });
  const logs = useQuery({
    queryKey: ['my-session-delivery-logs'],
    queryFn: ({ signal }) => getMySessionDeliveryLogs(signal),
    retry: false,
  });
  const createLog = useMutation({
    mutationFn: createSessionDeliveryLog,
    onSuccess: () => {
      setForm((current) => ({
        ...current,
        sessionDateUtc: '',
        sessionEndUtc: '',
        attendanceCount: '0',
        recordingUrl: '',
        notesOrSlidesUrl: '',
        pastPaperQuestionsCount: '',
      }));
      queryClient.invalidateQueries({ queryKey: ['my-session-delivery-logs'] });
    },
  });
  const savePulse = useMutation({
    mutationFn: ({ id, payload }) => submitTutorWelfarePulse(id, payload),
    onSuccess: () => queryClient.invalidateQueries({
      queryKey: ['my-session-delivery-logs'],
    }),
  });

  const submitLog = (event) => {
    event.preventDefault();
    const recordingUrl = form.recordingUrl.trim();
    const notesOrSlidesUrl = form.notesOrSlidesUrl.trim();
    const pastPaperQuestionsCount = form.pastPaperQuestionsCount.trim();
    createLog.mutate({
      tutorGroupId: form.tutorGroupId,
      sessionDateUtc: new Date(form.sessionDateUtc).toISOString(),
      sessionEndUtc: new Date(form.sessionEndUtc).toISOString(),
      attendanceCount: Number(form.attendanceCount),
      recordingUrl: recordingUrl || null,
      notesOrSlidesUrl: notesOrSlidesUrl || null,
      pastPaperQuestionsCount: pastPaperQuestionsCount === ''
        ? null
        : Number(pastPaperQuestionsCount),
    });
  };

  return (
    <section className={styles.page} aria-labelledby="tutor-session-title">
      <header>
        <p className={styles.kicker}>Tutor</p>
        <h2 id="tutor-session-title">My session delivery</h2>
        <p>Submit attendance after a lesson and record a confidential welfare pulse.</p>
      </header>
      {(groups.isError || logs.isError || createLog.isError || savePulse.isError) && (
        <Alert tone="danger">
          {groups.error?.message || logs.error?.message || createLog.error?.message || savePulse.error?.message}
        </Alert>
      )}
      <Card as="form" className={styles.card} title="Submit a session log" onSubmit={submitLog}>
        <label>
          <span>Tutor group</span>
          <Select
            required
            value={form.tutorGroupId}
            onChange={(event) => setForm((current) => ({
              ...current,
              tutorGroupId: event.target.value,
            }))}
          >
            <option value="">{groups.isLoading ? 'Loading groups…' : 'Choose a group'}</option>
            {(groups.data ?? []).map((group) => (
              <option key={group.id} value={group.id}>
                {group.courseName} · {group.tier}
              </option>
            ))}
          </Select>
        </label>
        <div className={styles.formGrid}>
          <label>
            <span>Session start</span>
            <Input
              type="datetime-local"
              required
              value={form.sessionDateUtc}
              onChange={(event) => setForm((current) => ({
                ...current,
                sessionDateUtc: event.target.value,
              }))}
            />
          </label>
          <label>
            <span>Session end</span>
            <Input
              type="datetime-local"
              required
              value={form.sessionEndUtc}
              onChange={(event) => setForm((current) => ({
                ...current,
                sessionEndUtc: event.target.value,
              }))}
            />
          </label>
          <label>
            <span>Attendance count</span>
            <Input
              type="number"
              min="0"
              max="1000"
              required
              value={form.attendanceCount}
              onChange={(event) => setForm((current) => ({
                ...current,
                attendanceCount: event.target.value,
              }))}
            />
          </label>
          <label>
            <span>Recording URL (optional)</span>
            <Input
              type="text"
              inputMode="url"
              placeholder="https://"
              value={form.recordingUrl}
              onChange={(event) => setForm((current) => ({
                ...current,
                recordingUrl: event.target.value,
              }))}
            />
            <small>Use an https:// link to the lesson recording.</small>
          </label>
          <label>
            <span>Notes or slides URL (optional)</span>
            <Input
              type="text"
              inputMode="url"
              placeholder="https://"
              value={form.notesOrSlidesUrl}
              onChange={(event) => setForm((current) => ({
                ...current,
                notesOrSlidesUrl: event.target.value,
              }))}
            />
            <small>Use an https:// link to lesson notes or slides.</small>
          </label>
          <label>
            <span>Past-paper questions (optional)</span>
            <Input
              type="number"
              min="0"
              step="1"
              value={form.pastPaperQuestionsCount}
              onChange={(event) => setForm((current) => ({
                ...current,
                pastPaperQuestionsCount: event.target.value,
              }))}
            />
            <small>The QA standard requires at least 3 past-paper questions.</small>
          </label>
        </div>
        <Button type="submit" variant="primary" disabled={createLog.isPending || !form.tutorGroupId} loading={createLog.isPending}>
          {createLog.isPending ? 'Submitting…' : 'Submit session log'}
        </Button>
      </Card>
      <Card as="section" className={styles.card} title="Recent session logs">
        {logs.isLoading ? (
          <div className={styles.logSkeletons} role="status" aria-label="Loading your session logs">
            {[0, 1].map((item) => <Skeleton height="5rem" key={item} />)}
          </div>
        ) : logs.isError ? null : logs.data?.length ? (
          logs.data.map((log) => (
              <article className={styles.logCard} key={log.id}>
                <div>
                  <strong>{log.courseName} · {log.tier}</strong>
                  <span className={styles.tabular}>{formatDate(log.sessionDateUtc)} · {log.attendanceCount} attended</span>
                  <span>
                    <StatusBadge status={log.isLateSubmission ? 'warning' : 'success'}>
                      {log.isLateSubmission ? 'Late submission' : 'Submitted on time'}
                    </StatusBadge>
                    {' '}
                    <StatusBadge status={statusTone(log.status)}>{log.status}</StatusBadge>
                  </span>
                </div>
                <SessionPulseForm
                  logId={log.id}
                  onSubmit={(id, payload) => savePulse.mutate({ id, payload })}
                  disabled={savePulse.isPending}
                />
              </article>
          ))
        ) : (
          <EmptyState
            title="No session logs submitted"
            description="After a lesson, submit attendance to create your first session log."
          />
        )}
      </Card>
    </section>
  );
}

export function WorkflowExperimentsPage() {
  const queryClient = useQueryClient();
  const [editingId, setEditingId] = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [workingId, setWorkingId] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [form, setForm] = useState({
    key: '',
    name: '',
    status: 'Planned',
    outcome: '',
  });
  const experiments = useQuery({
    queryKey: ['workflow-experiments'],
    queryFn: ({ signal }) => getWorkflowExperiments(signal),
    retry: false,
  });

  const resetForm = () => {
    setEditingId('');
    setForm({ key: '', name: '', status: 'Planned', outcome: '' });
  };

  const editExperiment = (experiment) => {
    setError('');
    setSuccess('');
    setEditingId(experiment.id);
    setForm({
      key: experiment.key,
      name: experiment.name,
      status: experiment.status,
      outcome: experiment.outcome || '',
    });
  };

  const saveExperiment = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    setSuccess('');
    try {
      const payload = {
        name: form.name.trim(),
        status: form.status,
        outcome: form.outcome.trim() || null,
      };
      if (editingId) {
        await updateWorkflowExperiment(editingId, payload);
      } else {
        await createWorkflowExperiment({ ...payload, key: form.key.trim() });
      }
      await queryClient.invalidateQueries({ queryKey: ['workflow-experiments'] });
      setSuccess(editingId ? 'Workflow experiment updated.' : 'Workflow experiment created.');
      resetForm();
    } catch (saveError) {
      setError(saveError.message || 'The workflow experiment could not be saved.');
    } finally {
      setSaving(false);
    }
  };

  const removeExperiment = async (experiment) => {
    setWorkingId(experiment.id);
    setError('');
    setSuccess('');
    try {
      await deleteWorkflowExperiment(experiment.id);
      await queryClient.invalidateQueries({ queryKey: ['workflow-experiments'] });
      setSuccess('Workflow experiment deleted.');
      if (editingId === experiment.id) resetForm();
    } catch (deleteError) {
      setError(deleteError.message || 'The workflow experiment could not be deleted.');
    } finally {
      setWorkingId('');
    }
  };

  const confirmExperimentDeletion = async () => {
    const experiment = deleteTarget;
    setDeleteTarget(null);
    if (experiment) await removeExperiment(experiment);
  };

  const experimentColumns = [
    { key: 'key', header: 'Key' },
    { key: 'name', header: 'Name' },
    {
      key: 'status',
      header: 'Status',
      render: (_value, experiment) => (
        <StatusBadge status={statusTone(experiment.status)}>{experiment.status}</StatusBadge>
      ),
    },
    { key: 'outcome', header: 'Outcome', render: (_value, experiment) => experiment.outcome || '—' },
    {
      key: 'actions',
      header: 'Actions',
      render: (_value, experiment) => (
        <div className={styles.actions}>
          <Button
            variant="secondary"
            disabled={Boolean(workingId)}
            onClick={() => editExperiment(experiment)}
          >
            Edit
          </Button>
          <Button
            variant="danger"
            disabled={Boolean(workingId)}
            loading={workingId === experiment.id}
            onClick={() => setDeleteTarget(experiment)}
          >
            Delete
          </Button>
        </div>
      ),
    },
  ];

  return (
    <section aria-labelledby="workflow-experiments-title">
      <PageHeader
        eyebrow="Supa Director"
        title="Workflow experiments"
        titleId="workflow-experiments-title"
        titleAs="h2"
        description="Track internal workflow trials and their outcomes."
      />

      {error && <Alert tone="danger">{error}</Alert>}
      {success && <Alert tone="success">{success}</Alert>}

      <Card
        as="form"
        className={styles.card}
        title={editingId ? 'Edit experiment' : 'Create experiment'}
        onSubmit={saveExperiment}
      >
        <div className={styles.formGrid}>
          <label>
            <span>Unique key</span>
            <Input
              required
              maxLength="80"
              pattern="[a-zA-Z0-9][a-zA-Z0-9._-]*"
              disabled={Boolean(editingId)}
              value={form.key}
              onChange={(event) => setForm((current) => ({
                ...current,
                key: event.target.value,
              }))}
            />
          </label>
          <label>
            <span>Name</span>
            <Input
              required
              maxLength="160"
              value={form.name}
              onChange={(event) => setForm((current) => ({
                ...current,
                name: event.target.value,
              }))}
            />
          </label>
          <label>
            <span>Status</span>
            <Select
              value={form.status}
              onChange={(event) => setForm((current) => ({
                ...current,
                status: event.target.value,
              }))}
            >
              <option value="Planned">Planned</option>
              <option value="Active">Active</option>
              <option value="Running">Running</option>
              <option value="Completed">Completed</option>
              <option value="Cancelled">Cancelled</option>
            </Select>
          </label>
        </div>
        <label>
          <span>Outcome or notes</span>
          <Textarea
            maxLength="2000"
            rows="3"
            value={form.outcome}
            onChange={(event) => setForm((current) => ({
              ...current,
              outcome: event.target.value,
            }))}
          />
        </label>
        <div className={styles.formGrid}>
          <Button type="submit" variant="primary" disabled={saving} loading={saving}>
            {saving ? 'Saving…' : editingId ? 'Save changes' : 'Create experiment'}
          </Button>
          {editingId && (
            <Button type="button" variant="secondary" disabled={saving} onClick={resetForm}>
              Cancel edit
            </Button>
          )}
        </div>
      </Card>

      {experiments.error && <Alert tone="danger">{experiments.error.message}</Alert>}
      <Card as="section" className={styles.card} title="Saved experiments">
        <DataTable
          label="Saved workflow experiments"
          rows={experiments.data ?? []}
          loading={experiments.isLoading}
          loadingRows={4}
          columns={experimentColumns}
          rowKey="id"
          stickyHeader
          emptyState={(
            <EmptyState
              title={experiments.isError ? 'Workflow experiments unavailable' : 'No workflow experiments yet'}
              description={experiments.isError
                ? 'Experiments could not be loaded. Review the error above and try again.'
                : 'Create an experiment above to track an internal workflow trial and its outcome.'}
            />
          )}
        />
      </Card>
      <Modal
        open={Boolean(deleteTarget)}
        title="Delete this workflow experiment?"
        labelledBy="delete-workflow-experiment-title"
        onClose={() => setDeleteTarget(null)}
      >
        {deleteTarget && <p>Delete the “{deleteTarget.name}” workflow experiment?</p>}
        <div className={styles.actions}>
          <Button variant="secondary" onClick={() => setDeleteTarget(null)}>Cancel</Button>
          <Button
            variant="danger"
            loading={Boolean(deleteTarget && workingId === deleteTarget.id)}
            onClick={confirmExperimentDeletion}
          >
            Delete experiment
          </Button>
        </div>
      </Modal>
    </section>
  );
}
