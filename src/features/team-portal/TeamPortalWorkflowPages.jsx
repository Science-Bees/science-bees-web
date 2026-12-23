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

export function OperationsDashboardPage() {
  const queryClient = useQueryClient();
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
      {analytics.isError && <p className={styles.error} role="alert">{analytics.error.message}</p>}
      {analytics.data && (
        <div className={styles.metrics}>
          <Metric label="Registrations" value={analytics.data.totalRegistrations} />
          <Metric label="Awaiting payment" value={analytics.data.awaitingPayment} />
          <Metric label="Enrollment retries" value={analytics.data.enrollmentJobsFailed} />
          <Metric label="Tutor applications pending" value={analytics.data.tutorApplicationsPending} />
          <Metric label="Late logs awaiting review" value={analytics.data.lateSessionLogsAwaitingVerification} />
        </div>
      )}
      <section className={styles.card} aria-labelledby="session-review-title">
        <h3 id="session-review-title">Session-delivery logs to verify</h3>
        {logs.isError && <p className={styles.error} role="alert">{logs.error.message}</p>}
        {verify.isError && <p className={styles.error} role="alert">{verify.error.message}</p>}
        {logs.isLoading
          ? <p>Loading session logs…</p>
          : logs.data?.length
            ? (
              <div className={styles.tableWrap}>
                <table>
                  <thead>
                    <tr>
                      <th>Session</th>
                      <th>Tutor</th>
                      <th>Course / group</th>
                      <th>Attendance</th>
                      <th>Submitted</th>
                      <th>Review</th>
                    </tr>
                  </thead>
                  <tbody>
                    {logs.data.map((log) => (
                      <tr key={log.id}>
                        <td>{formatDate(log.sessionDateUtc)}</td>
                        <td>{log.tutorName}</td>
                        <td>{log.courseName} · {log.tier}</td>
                        <td>{log.attendanceCount}</td>
                        <td>{log.isLateSubmission ? 'Late' : 'On time'}</td>
                        <td>
                          <button
                            type="button"
                            disabled={verify.isPending}
                            onClick={() => verify.mutate(log.id)}
                          >
                            Verify
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )
            : <p>No session-delivery logs are waiting for verification.</p>}
      </section>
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
      {summary.isLoading && <p>Loading marketing summary…</p>}
      {summary.isError && <p className={styles.error} role="alert">{summary.error.message}</p>}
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

export function WelfarePulsePage() {
  const pulses = useQuery({
    queryKey: ['tutor-welfare-pulses'],
    queryFn: ({ signal }) => getTutorWelfarePulses({ signal }),
    retry: false,
  });

  return (
    <section className={styles.page} aria-labelledby="welfare-pulse-title">
      <header>
        <p className={styles.kicker}>Social and Welfare</p>
        <h2 id="welfare-pulse-title">Tutor welfare pulses</h2>
        <p>Confidential pulse entries are visible only to the Social and Welfare role.</p>
      </header>
      {pulses.isError && <p className={styles.error} role="alert">{pulses.error.message}</p>}
      {pulses.isLoading
        ? <p>Loading welfare pulses…</p>
        : pulses.data?.length
          ? (
            <div className={styles.tableWrap}>
              <table>
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Tutor</th>
                    <th>Course</th>
                    <th>Pulse</th>
                    <th>Confidential notes</th>
                  </tr>
                </thead>
                <tbody>
                  {pulses.data.map((pulse) => (
                    <tr key={pulse.id}>
                      <td>{formatDate(pulse.sessionDateUtc)}</td>
                      <td>{pulse.tutorName}</td>
                      <td>{pulse.courseName}</td>
                      <td>{pulse.pulse}</td>
                      <td>{pulse.confidentialNotes || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
          : <p>No welfare pulses have been submitted.</p>}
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
        <select value={pulse} onChange={(event) => setPulse(event.target.value)}>
          <option value="low">Low</option>
          <option value="medium">Medium</option>
          <option value="high">High</option>
        </select>
      </label>
      <label>
        <span>Confidential notes</span>
        <textarea
          maxLength={2000}
          value={notes}
          onChange={(event) => setNotes(event.target.value)}
        />
      </label>
      <button type="submit" disabled={disabled}>Save pulse</button>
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
    createLog.mutate({
      tutorGroupId: form.tutorGroupId,
      sessionDateUtc: new Date(form.sessionDateUtc).toISOString(),
      sessionEndUtc: new Date(form.sessionEndUtc).toISOString(),
      attendanceCount: Number(form.attendanceCount),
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
        <p className={styles.error} role="alert">
          {groups.error?.message || logs.error?.message || createLog.error?.message || savePulse.error?.message}
        </p>
      )}
      <form className={styles.card} onSubmit={submitLog}>
        <h3>Submit a session log</h3>
        <label>
          <span>Tutor group</span>
          <select
            required
            value={form.tutorGroupId}
            onChange={(event) => setForm((current) => ({
              ...current,
              tutorGroupId: event.target.value,
            }))}
          >
            <option value="">Choose a group</option>
            {(groups.data ?? []).map((group) => (
              <option key={group.id} value={group.id}>
                {group.courseName} · {group.tier}
              </option>
            ))}
          </select>
        </label>
        <div className={styles.formGrid}>
          <label>
            <span>Session start</span>
            <input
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
            <input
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
            <input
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
        </div>
        <button type="submit" disabled={createLog.isPending || !form.tutorGroupId}>
          {createLog.isPending ? 'Submitting…' : 'Submit session log'}
        </button>
      </form>
      <section className={styles.card} aria-labelledby="my-session-logs-title">
        <h3 id="my-session-logs-title">Recent session logs</h3>
        {logs.isLoading
          ? <p>Loading your session logs…</p>
          : logs.data?.length
            ? logs.data.map((log) => (
              <article className={styles.logCard} key={log.id}>
                <div>
                  <strong>{log.courseName} · {log.tier}</strong>
                  <span>{formatDate(log.sessionDateUtc)} · {log.attendanceCount} attended</span>
                  <span>{log.isLateSubmission ? 'Late submission' : 'Submitted on time'} · {log.status}</span>
                </div>
                <SessionPulseForm
                  logId={log.id}
                  onSubmit={(id, payload) => savePulse.mutate({ id, payload })}
                  disabled={savePulse.isPending}
                />
              </article>
            ))
            : <p>No session logs have been submitted.</p>}
      </section>
    </section>
  );
}

export function WorkflowExperimentsPage() {
  const queryClient = useQueryClient();
  const [editingId, setEditingId] = useState('');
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
    if (!window.confirm(`Delete the "${experiment.name}" workflow experiment?`)) return;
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

  return (
    <section className={styles.page} aria-labelledby="workflow-experiments-title">
      <header>
        <p className={styles.kicker}>Supa Director</p>
        <h2 id="workflow-experiments-title">Workflow experiments</h2>
        <p>Track internal workflow trials and their outcomes.</p>
      </header>

      {error && <p className={styles.error} role="alert">{error}</p>}
      {success && <p role="status">{success}</p>}

      <form className={styles.card} onSubmit={saveExperiment}>
        <h3>{editingId ? 'Edit experiment' : 'Create experiment'}</h3>
        <div className={styles.formGrid}>
          <label>
            <span>Unique key</span>
            <input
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
            <input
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
            <select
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
            </select>
          </label>
        </div>
        <label>
          <span>Outcome or notes</span>
          <textarea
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
          <button type="submit" disabled={saving}>
            {saving ? 'Saving…' : editingId ? 'Save changes' : 'Create experiment'}
          </button>
          {editingId && (
            <button type="button" disabled={saving} onClick={resetForm}>
              Cancel edit
            </button>
          )}
        </div>
      </form>

      <section className={styles.card} aria-labelledby="experiment-list-title">
        <h3 id="experiment-list-title">Saved experiments</h3>
        {experiments.error && (
          <p className={styles.error} role="alert">{experiments.error.message}</p>
        )}
        {experiments.isLoading
          ? <p>Loading workflow experiments…</p>
          : experiments.data?.length
            ? (
              <div className={styles.tableWrap}>
                <table>
                  <thead>
                    <tr>
                      <th>Key</th>
                      <th>Name</th>
                      <th>Status</th>
                      <th>Outcome</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {experiments.data.map((experiment) => (
                      <tr key={experiment.id}>
                        <td>{experiment.key}</td>
                        <td>{experiment.name}</td>
                        <td>{experiment.status}</td>
                        <td>{experiment.outcome || '—'}</td>
                        <td>
                          <button
                            type="button"
                            disabled={Boolean(workingId)}
                            onClick={() => editExperiment(experiment)}
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            disabled={Boolean(workingId)}
                            onClick={() => removeExperiment(experiment)}
                          >
                            {workingId === experiment.id ? 'Deleting…' : 'Delete'}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )
            : <p>No workflow experiments have been created.</p>}
      </section>
    </section>
  );
}
