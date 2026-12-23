import { useEffect, useMemo, useState } from 'react';
import { CircleAlert, ShieldCheck } from 'lucide-react';
import {
  approveBankDetailChange,
  declineBankDetailChange,
  getBankDetailChangeRequests,
} from '@entities/team-account';
import { Alert, Button, Card, EmptyState, Input, PageHeader, Select, StatusBadge } from '@shared/ui';
import styles from './BankDetailChangeRequests.module.css';

const EMPTY_REQUESTS = [];
const FILTERS = ['Pending', 'Approved', 'Declined', 'Expired', 'Completed', 'All'];

function formatDate(value) {
  return value ? new Date(value).toLocaleString() : '—';
}

function statusTone(status) {
  if (status === 'Pending') return 'warning';
  if (status === 'Approved' || status === 'Completed') return 'success';
  if (status === 'Declined' || status === 'Expired') return 'danger';
  return 'neutral';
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
      <PageHeader
        eyebrow="Financial Officer · Supa Director"
        title="Bank change requests"
        titleId="bank-change-title"
        titleAs="h2"
        description="Review requests from staff and tutors. Bank account details are never shown here."
        actions={<ShieldCheck size={26} aria-hidden="true" />}
      />

      <div className={styles.toolbar}>
        <label>
          <span>Request status</span>
          <Select value={filter} onChange={(event) => setFilter(event.target.value)}>
            {FILTERS.map((status) => (
              <option key={status} value={status}>{status}</option>
            ))}
          </Select>
        </label>
        <span className={styles.count}>
          {visibleRequests.length} {visibleRequests.length === 1 ? 'request' : 'requests'}
        </span>
      </div>

      {message && <Alert tone={messageIsWarning ? 'warning' : 'success'}>{message}</Alert>}
      {error && <Alert tone="danger">{error}</Alert>}

      {loading ? (
        <p className={styles.state} role="status">Loading bank change requests…</p>
      ) : visibleRequests.length === 0 ? (
        <EmptyState
          icon={<CircleAlert size={22} />}
          title={`No ${filter === 'All' ? '' : `${filter.toLowerCase()} `}bank change requests`}
          description="Requests that match this status will appear here."
        />
      ) : (
        <div className={styles.list}>
          {visibleRequests.map((request) => (
            <Card as="article" className={styles.card} key={request.id}>
              <header className={styles.cardHeader}>
                <div>
                  <h3>{request.requesterName}</h3>
                  <p>{request.requesterRole} · {request.requesterEmail}</p>
                </div>
                <StatusBadge status={statusTone(request.status)}>{request.status}</StatusBadge>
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
                    <Alert tone="warning" role="note">
                      Self-approval blocked: you cannot decide your own request.
                    </Alert>
                  ) : (
                    <>
                  <Button
                    type="button"
                    disabled={Boolean(savingId)}
                    onClick={() => decide(request, 'approve')}
                    variant="primary"
                    loading={savingId === request.id}
                  >
                    Approve
                  </Button>
                  <label className={styles.noteField}>
                    <span>Optional decline note</span>
                    <Input
                      maxLength={500}
                      value={declineNotes[request.id] || ''}
                      onChange={(event) => setDeclineNotes((current) => ({
                        ...current,
                        [request.id]: event.target.value,
                      }))}
                    />
                  </label>
                  <Button
                    type="button"
                    disabled={Boolean(savingId)}
                    onClick={() => decide(request, 'decline')}
                    variant="secondary"
                    loading={savingId === request.id}
                  >
                    Decline
                  </Button>
                    </>
                  )}
                </div>
              )}
            </Card>
          ))}
        </div>
      )}
    </section>
  );
}
