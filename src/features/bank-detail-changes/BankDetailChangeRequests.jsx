import { useEffect, useMemo, useState } from 'react';
import { Check, CircleAlert, LoaderCircle, ShieldCheck, X } from 'lucide-react';
import {
  approveBankDetailChange,
  declineBankDetailChange,
  getBankDetailChangeRequests,
} from '@entities/team-account';
import styles from './BankDetailChangeRequests.module.css';

const EMPTY_REQUESTS = [];
const FILTERS = ['Pending', 'Approved', 'Declined', 'Expired', 'Completed', 'All'];

function formatDate(value) {
  return value ? new Date(value).toLocaleString() : '—';
}

function statusClass(status) {
  return styles[`status${status}`] || styles.statusDefault;
}

export default function BankDetailChangeRequests({ currentUser }) {
  const [requests, setRequests] = useState(EMPTY_REQUESTS);
  const [filter, setFilter] = useState('Pending');
  const [declineNotes, setDeclineNotes] = useState({});
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [messageIsWarning, setMessageIsWarning] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    const loadRequests = () => {
      getBankDetailChangeRequests(controller.signal)
        .then((items) => {
          if (!controller.signal.aborted) {
            setRequests(items || EMPTY_REQUESTS);
            setError('');
          }
        })
        .catch((loadError) => {
          if (!controller.signal.aborted) setError(loadError.message);
        })
        .finally(() => {
          if (!controller.signal.aborted) setLoading(false);
        });
    };

    loadRequests();
    const interval = window.setInterval(loadRequests, 15000);
    return () => {
      controller.abort();
      window.clearInterval(interval);
    };
  }, []);

  const visibleRequests = useMemo(() => (
    filter === 'All'
      ? requests
      : requests.filter((request) => request.status === filter)
  ), [filter, requests]);

  const decide = async (request, decision) => {
    setSavingId(request.id);
    setError('');
    setMessage('');
    setMessageIsWarning(false);
    try {
      const updatedRequest = decision === 'approve'
        ? await approveBankDetailChange(request.id)
        : await declineBankDetailChange(
          request.id,
          declineNotes[request.id] || '',
        );
      setRequests((current) => current.map((item) =>
        item.id === updatedRequest.id ? updatedRequest : item));
      setMessage(
        updatedRequest.notificationWarning
          || `Request ${decision === 'approve' ? 'approved' : 'declined'}.`,
      );
      setMessageIsWarning(Boolean(updatedRequest.notificationWarning));
      setDeclineNotes((current) => {
        const next = { ...current };
        delete next[request.id];
        return next;
      });
    } catch (decisionError) {
      setError(decisionError.message);
    } finally {
      setSavingId('');
    }
  };

  return (
    <section className={styles.page} aria-labelledby="bank-change-title">
      <header className={styles.heading}>
        <div>
          <p className={styles.kicker}>Financial Officer · Supa Director</p>
          <h2 id="bank-change-title">Bank change requests</h2>
          <p>Review requests from staff and tutors. Bank account details are never shown here.</p>
        </div>
        <ShieldCheck size={26} aria-hidden="true" />
      </header>

      <div className={styles.toolbar}>
        <label>
          <span>Request status</span>
          <select value={filter} onChange={(event) => setFilter(event.target.value)}>
            {FILTERS.map((status) => (
              <option key={status} value={status}>{status}</option>
            ))}
          </select>
        </label>
        <span className={styles.count}>
          {visibleRequests.length} {visibleRequests.length === 1 ? 'request' : 'requests'}
        </span>
      </div>

      {message && (
        <p className={messageIsWarning ? styles.warning : styles.success} role="status">
          <Check size={17} /> {message}
        </p>
      )}
      {error && <p className={styles.error} role="alert">{error}</p>}

      {loading ? (
        <p className={styles.state} role="status">Loading bank change requests…</p>
      ) : visibleRequests.length === 0 ? (
        <div className={styles.empty}>
          <CircleAlert size={22} />
          <p>No {filter === 'All' ? '' : `${filter.toLowerCase()} `}bank change requests.</p>
        </div>
      ) : (
        <div className={styles.list}>
          {visibleRequests.map((request) => (
            <article className={styles.card} key={request.id}>
              <header className={styles.cardHeader}>
                <div>
                  <h3>{request.requesterName}</h3>
                  <p>{request.requesterRole} · {request.requesterEmail}</p>
                </div>
                <span className={`${styles.status} ${statusClass(request.status)}`}>
                  {request.status}
                </span>
              </header>
              <dl className={styles.details}>
                <div>
                  <dt>Requested</dt>
                  <dd>{formatDate(request.requestedAtUtc)}</dd>
                </div>
                <div>
                  <dt>Reason</dt>
                  <dd>{request.reason || 'No reason provided'}</dd>
                </div>
                {request.status === 'Approved' && (
                  <div>
                    <dt>Authorization expires</dt>
                    <dd>{formatDate(request.expiresAtUtc)}</dd>
                  </div>
                )}
                {request.decisionNote && (
                  <div>
                    <dt>Decision note</dt>
                    <dd>{request.decisionNote}</dd>
                  </div>
                )}
              </dl>
              {request.status === 'Pending' && (
                <div className={styles.actions}>
                  {request.requesterTeamAccountId === currentUser?.id ? (
                    <p className={styles.warning} role="note">
                      Self-approval blocked: you cannot decide your own request.
                    </p>
                  ) : (
                    <>
                  <button
                    type="button"
                    className={styles.approveButton}
                    disabled={Boolean(savingId)}
                    onClick={() => decide(request, 'approve')}
                  >
                    {savingId === request.id
                      ? <LoaderCircle className={styles.spinner} size={16} />
                      : <Check size={16} />}
                    Approve
                  </button>
                  <label className={styles.noteField}>
                    <span>Optional decline note</span>
                    <input
                      maxLength={500}
                      value={declineNotes[request.id] || ''}
                      onChange={(event) => setDeclineNotes((current) => ({
                        ...current,
                        [request.id]: event.target.value,
                      }))}
                    />
                  </label>
                  <button
                    type="button"
                    className={styles.declineButton}
                    disabled={Boolean(savingId)}
                    onClick={() => decide(request, 'decline')}
                  >
                    {savingId === request.id
                      ? <LoaderCircle className={styles.spinner} size={16} />
                      : <X size={16} />}
                    Decline
                  </button>
                    </>
                  )}
                </div>
              )}
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
