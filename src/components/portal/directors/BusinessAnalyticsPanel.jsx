import { useCallback, useEffect, useState } from 'react';
import { Activity, RefreshCw } from 'lucide-react';
import {
  createWorkflowExperiment,
  getAnalyticsOverview,
  getSessionDeliveryLogs,
  getWorkflowExperiments,
  updateWorkflowExperiment,
} from '../../../services/analytics';

const initialExperiment = {
  key: '',
  ownerRole: 'supa_director',
  targetStage: 'Registration',
  hypothesis: '',
  successMetric: '',
  targetLiftPercent: 0,
  status: 'Active',
};

function money(value) {
  return `R${Number(value || 0).toLocaleString('en-ZA', { maximumFractionDigits: 2 })}`;
}

export default function BusinessAnalyticsPanel() {
  const [overview, setOverview] = useState(null);
  const [experiments, setExperiments] = useState([]);
  const [comparisons, setComparisons] = useState([]);
  const [sessionLogs, setSessionLogs] = useState([]);
  const [draft, setDraft] = useState(initialExperiment);
  const [notesById, setNotesById] = useState({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const refresh = useCallback(async (signal) => {
    const [overviewResult, experimentResult, sessionLogResult] = await Promise.all([
      getAnalyticsOverview(signal),
      getWorkflowExperiments(signal),
      getSessionDeliveryLogs(signal),
    ]);
    setOverview(overviewResult);
    setExperiments(experimentResult.experiments);
    setComparisons(experimentResult.comparisons);
    setSessionLogs(sessionLogResult);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    Promise.all([
      getAnalyticsOverview(controller.signal),
      getWorkflowExperiments(controller.signal),
      getSessionDeliveryLogs(controller.signal),
    ])
      .then(([overviewResult, experimentResult, sessionLogResult]) => {
        if (controller.signal.aborted) return;
        setOverview(overviewResult);
        setExperiments(experimentResult.experiments);
        setComparisons(experimentResult.comparisons);
        setSessionLogs(sessionLogResult);
      })
      .catch((loadError) => {
        if (!controller.signal.aborted) setError(loadError.message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [refresh]);

  const handleCreate = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    setMessage('');
    try {
      await createWorkflowExperiment({
        ...draft,
        targetLiftPercent: Number(draft.targetLiftPercent),
      });
      setDraft(initialExperiment);
      await refresh();
      setMessage('Experiment created. Registration links carry its active experiment tag.');
    } catch (saveError) {
      setError(saveError.message);
    } finally {
      setSaving(false);
    }
  };

  const handleStatusUpdate = async (experiment, status) => {
    setSaving(true);
    setError('');
    setMessage('');
    try {
      await updateWorkflowExperiment(experiment.id, {
        status,
        outcomeNotes: notesById[experiment.id] || experiment.outcomeNotes || '',
      });
      await refresh();
      setMessage(`${experiment.key} marked ${status.toLowerCase()}.`);
    } catch (saveError) {
      setError(saveError.message);
    } finally {
      setSaving(false);
    }
  };

  const comparisonByKey = new Map(
    comparisons.map((comparison) => [comparison.experimentKey || 'baseline', comparison])
  );
  const baselineRate = comparisonByKey.get('baseline')?.conversionRatePercent;

  return (
    <section className="portal-student-list">
      <div className="portal-student-card">
        <div>
          <h2 className="portal-section-title"><Activity size={18} /> Experiments &amp; bottlenecks</h2>
          <p className="portal-muted">Business unit economics, stage delays, tutor-group viability, and workflow experiment outcomes.</p>
        </div>
        <button type="button" className="btn portal-quiet-button" disabled={loading} onClick={() => {
          setLoading(true);
          setError('');
          refresh()
            .catch((loadError) => setError(loadError.message))
            .finally(() => setLoading(false));
        }}>
          <RefreshCw size={15} /> Refresh
        </button>
      </div>
      {error && <p className="portal-form-error" role="alert">{error}</p>}
      {message && <p className="portal-form-message" role="status">{message}</p>}
      {loading && <p className="portal-muted">Loading business analytics…</p>}
      {overview && (
        <>
          <div className="portal-kpi-grid">
            <article className="portal-card">
              <p className="portal-kpi-label">Booked pipeline</p>
              <strong className="portal-kpi-value">{money(overview.unitEconomics.bookedPipelineAmount)}</strong>
              <p className="portal-muted">{overview.unitEconomics.pendingPaymentSeats} pending seats</p>
            </article>
            <article className="portal-card">
              <p className="portal-kpi-label">Verified cash collected</p>
              <strong className="portal-kpi-value">{money(overview.unitEconomics.collectedCashAmount)}</strong>
            </article>
            <article className="portal-card">
              <p className="portal-kpi-label">Tutor payable · active seats</p>
              <strong className="portal-kpi-value">{money(overview.unitEconomics.tutorContractorPayable)}</strong>
              <p className="portal-muted">{overview.unitEconomics.activeSeats} active subject/module seats</p>
            </article>
            <article className="portal-card">
              <p className="portal-kpi-label">Company gross margin</p>
              <strong className="portal-kpi-value">{money(overview.unitEconomics.companyGrossMargin)}</strong>
              <p className="portal-muted">
                Overhead: {money(overview.unitEconomics.monthlyFixedOverhead)} ·
                {' '}break-even: {overview.unitEconomics.breakEvenSeatsRequired} seats ·
                {' '}{overview.unitEconomics.breakEvenCoveragePercent}% covered
              </p>
            </article>
          </div>
          <div className="portal-card">
            <h3 className="portal-section-title">Funnel bottlenecks</h3>
            <p className="portal-muted">
              Median registration → paid: {overview.funnel.registeredToPaidMedianHours ?? '—'} h ·
              {' '}paid → enrolled: {overview.funnel.paidToEnrolledMedianHours ?? '—'} h ·
              {' '}application → reviewed: {overview.funnel.appliedToReviewedMedianHours ?? '—'} h ·
              {' '}reviewed → approved: {overview.funnel.reviewedToApprovedMedianHours ?? '—'} h
            </p>
            <p className="portal-muted">
              {overview.funnel.overdueUnpaidRegistrations} unpaid registrations over 48 hours ·
              {' '}{overview.funnel.applicationsStuckUnderReview} applications under review over 72 hours
            </p>
            <div className="tutor-action-group">
              {overview.frictionReasons.map((reason) => (
                <span className="badge badge-registered" key={reason.reasonCode}>
                  {reason.reasonCode} · {reason.count}
                </span>
              ))}
            </div>
          </div>
          <div className="portal-card">
            <h3 className="portal-section-title">Tutor-group viability &amp; pulse</h3>
            <p className="portal-muted">
              Latest tutor pulse per tutor: {overview.latestTutorPulses.good} Good ·
              {' '}{overview.latestTutorPulses.needsSupport} Needs support ·
              {' '}{overview.latestTutorPulses.overloaded} Overloaded
            </p>
            <p className="portal-muted">
              Active groups per tutor: {overview.tutorGroupLoads.length === 0
                ? 'none'
                : overview.tutorGroupLoads.map((load) => `${load.tutorId} (${load.activeGroups})`).join(' · ')}
            </p>
            <div className="portal-student-list">
              {overview.groupViability.map((group) => (
                <div className="portal-file-row" key={group.tutorGroupId}>
                  <span>{group.subject} · Tutor {group.tutorId}</span>
                  <span className={`badge ${group.belowMinimumSeatCount ? 'badge-registered' : 'badge-enrolled'}`}>
                    {group.activeSeats} active seats{group.belowMinimumSeatCount ? ' · below 3' : ''}
                  </span>
                </div>
              ))}
            </div>
          </div>
          <div className="portal-card">
            <h3 className="portal-section-title">Recent tutor session delivery logs</h3>
            {sessionLogs.length === 0 ? (
              <p className="portal-muted">No tutor session logs have been submitted yet.</p>
            ) : sessionLogs.slice(0, 12).map((log) => (
              <div className="portal-file-row" key={log.id}>
                <span>{log.sessionDate} · Group {log.tutorGroupId} · Tutor {log.tutorId}</span>
                <span className="portal-muted">
                  {log.status} · {log.attendeesCount} attendees · pulse {log.tutorPulse}
                </span>
                {log.notes && <span className="portal-muted">{log.notes}</span>}
              </div>
            ))}
          </div>
        </>
      )}

      <form className="portal-card tutor-form" onSubmit={handleCreate}>
        <h3 className="portal-section-title">Create workflow experiment</h3>
        <div className="tutor-form-grid">
          <label className="form-field"><span>Experiment key</span>
            <input required pattern="[a-z0-9]+(-[a-z0-9]+)*" maxLength="80" value={draft.key}
              onChange={(event) => setDraft({ ...draft, key: event.target.value })} placeholder="pay-nudge-24h" />
          </label>
          <label className="form-field"><span>Owner role</span>
            <input required maxLength="80" value={draft.ownerRole}
              onChange={(event) => setDraft({ ...draft, ownerRole: event.target.value })} />
          </label>
          <label className="form-field"><span>Target stage</span>
            <input required maxLength="100" value={draft.targetStage}
              onChange={(event) => setDraft({ ...draft, targetStage: event.target.value })} />
          </label>
          <label className="form-field"><span>Target lift (%)</span>
            <input required type="number" min="0" max="1000" step="0.1" value={draft.targetLiftPercent}
              onChange={(event) => setDraft({ ...draft, targetLiftPercent: event.target.value })} />
          </label>
          <label className="form-field"><span>Hypothesis</span>
            <textarea required maxLength="1000" value={draft.hypothesis}
              onChange={(event) => setDraft({ ...draft, hypothesis: event.target.value })} />
          </label>
          <label className="form-field"><span>Success metric</span>
            <input required maxLength="300" value={draft.successMetric}
              onChange={(event) => setDraft({ ...draft, successMetric: event.target.value })} />
          </label>
          <label className="form-field"><span>Initial status</span>
            <select value={draft.status} onChange={(event) => setDraft({ ...draft, status: event.target.value })}>
              <option value="Draft">Draft</option><option value="Active">Active</option>
            </select>
          </label>
        </div>
        <button type="submit" className="btn btn-purple" disabled={saving}>Create experiment</button>
      </form>

      <div className="portal-student-list">
        {experiments.map((experiment) => {
          const comparison = comparisonByKey.get(experiment.key);
          const closed = experiment.status === 'Adopted' || experiment.status === 'Discarded';
          const registrationLink = new URL('/', window.location.origin);
          registrationLink.searchParams.set('experimentKey', experiment.key);
          const tutorApplicationLink = new URL('/apply-tutor', window.location.origin);
          tutorApplicationLink.searchParams.set('experimentKey', experiment.key);
          const delta = baselineRate == null || comparison == null
            ? null
            : comparison.conversionRatePercent - baselineRate;
          return (
            <article className="portal-card" key={experiment.id}>
                <span className={`badge ${experiment.status === 'Active' ? 'badge-enrolled' : 'badge-purple'}`}>
                  {experiment.status}
                </span>
                <h3>{experiment.key} · {experiment.targetStage}</h3>
                <p className="portal-muted">{experiment.hypothesis}</p>
                <p className="portal-muted">
                  Metric: {experiment.successMetric} · Target lift: {experiment.targetLiftPercent}%
                </p>
                {comparison && (
                  <>
                    <p className="portal-muted">
                      {comparison.convertedCount}/{comparison.entityCount} converted
                      {' '}({comparison.conversionRatePercent}%) · median conversion {comparison.medianConversionHours ?? '—'} h
                      {delta != null && ` · ${delta >= 0 ? '+' : ''}${delta.toFixed(2)} pp vs baseline`}
                    </p>
                    {comparison.medianStageDurations.length > 0 && (
                      <p className="portal-muted">
                        Median stages: {comparison.medianStageDurations
                          .map((stage) => `${stage.stage}: ${stage.medianHours} h`)
                          .join(' · ')}
                      </p>
                    )}
                  </>
                )}
                {experiment.status === 'Active' && (
                  <div className="tutor-action-group">
                    <a className="btn portal-quiet-button" href={registrationLink.toString()} target="_blank" rel="noreferrer">
                      Tagged student registration
                    </a>
                    <a className="btn portal-quiet-button" href={tutorApplicationLink.toString()} target="_blank" rel="noreferrer">
                      Tagged tutor application
                    </a>
                  </div>
                )}
                {!closed && (
                  <>
                    <label className="form-field"><span>Outcome notes</span>
                      <textarea maxLength="2000" value={notesById[experiment.id] ?? experiment.outcomeNotes ?? ''}
                        onChange={(event) => setNotesById({ ...notesById, [experiment.id]: event.target.value })} />
                    </label>
                    <div className="tutor-action-group">
                      {experiment.status === 'Draft' && (
                        <button type="button" className="btn btn-purple" disabled={saving}
                          onClick={() => handleStatusUpdate(experiment, 'Active')}>Activate</button>
                      )}
                      <button type="button" className="btn btn-enrollment-confirmed" disabled={saving}
                        onClick={() => handleStatusUpdate(experiment, 'Adopted')}>Adopt</button>
                      <button type="button" className="btn portal-quiet-button" disabled={saving}
                        onClick={() => handleStatusUpdate(experiment, 'Discarded')}>Discard</button>
                    </div>
                  </>
                )}
            </article>
          );
        })}
        {experiments.length === 0 && !loading && <p className="portal-muted">No workflow experiments have been created.</p>}
        {comparisonByKey.has('baseline') && (
          <article className="portal-card">
            <h3>Un tagged baseline</h3>
            <p className="portal-muted">
              {comparisonByKey.get('baseline').convertedCount}/{comparisonByKey.get('baseline').entityCount} converted
              {' '}({comparisonByKey.get('baseline').conversionRatePercent}%)
            </p>
          </article>
        )}
      </div>
    </section>
  );
}
