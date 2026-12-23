import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  finalizeRegistrationPayment,
  getRegistrationPaymentReview,
  updateFinancePaymentCheck,
  updateOperationsProofCheck,
} from '@entities/registration';
import {
  Alert,
  Button,
  EmptyState,
  Modal,
  Skeleton,
  StatusBadge,
  Textarea,
} from '@shared/ui';
import styles from './PaymentVerificationPage.module.css';

function formatMoney(value) {
  return `R${Number(value || 0).toLocaleString('en-ZA', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function formatDate(value) {
  if (!value) return 'Not checked';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? 'Date unavailable' : date.toLocaleString('en-ZA');
}

function statusLabel(status) {
  if (status === 'Confirmed') return 'Confirmed';
  if (status === 'NeedsCorrection') return 'Correction requested';
  return 'Awaiting review';
}

function statusTone(status) {
  if (status === 'Confirmed') return 'success';
  if (status === 'NeedsCorrection') return 'danger';
  return 'warning';
}

export default function PaymentVerificationPage({ currentUser }) {
  const queryClient = useQueryClient();
  const [notes, setNotes] = useState({});
  const [confirmAction, setConfirmAction] = useState(null);
  const isFinance = ['financial_officer', 'supa_director'].includes(currentUser?.role);
  const isOperations = ['operations_manager', 'supa_director'].includes(currentUser?.role);
  const reviewQuery = useQuery({
    queryKey: ['registration-payment-review'],
    queryFn: ({ signal }) => getRegistrationPaymentReview(signal),
    refetchInterval: 30000,
    retry: false,
  });
  const mutation = useMutation({
    mutationFn: async ({ action, registrationId, confirmed, note }) => {
      if (action === 'finance') {
        return updateFinancePaymentCheck(registrationId, confirmed, note);
      }
      if (action === 'operations') {
        return updateOperationsProofCheck(registrationId, confirmed, note);
      }
      return finalizeRegistrationPayment(registrationId);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['registration-payment-review'] });
    },
  });

  const submitCheck = (action, registrationId, confirmed) => {
    const note = notes[`${registrationId}:${action}`] || '';
    if (!confirmed && !note.trim()) return;
    mutation.mutate({ action, registrationId, confirmed, note });
  };

  const confirmReviewAction = () => {
    const action = confirmAction;
    setConfirmAction(null);
    if (!action) return;
    if (action.type === 'finalize') {
      mutation.mutate({ action: 'finalize', registrationId: action.registrationId });
      return;
    }
    submitCheck(action.action, action.registrationId, true);
  };

  const registrations = reviewQuery.data || [];
  return (
    <section className={styles.page} aria-labelledby="payment-verification-title">
      <header className={styles.heading}>
        <div>
          <p className={styles.kicker}>Finance + Operations</p>
          <h1 id="payment-verification-title">Student payment verification</h1>
          <p>
            Operations confirms proof arrived on WhatsApp. Finance verifies the payment
            reference against the bank record and finalizes only after both checks pass.
          </p>
        </div>
      </header>

      {reviewQuery.error && <Alert tone="danger">{reviewQuery.error.message}</Alert>}
      {mutation.error && <Alert tone="danger">{mutation.error.message}</Alert>}
      {mutation.data?.registrationId && (
        <Alert tone="success">
          Payment finalized. {mutation.data.emailsQueued} class and tutor email
          {mutation.data.emailsQueued === 1 ? ' job was' : ' jobs were'} queued.
        </Alert>
      )}
      {reviewQuery.isPending ? (
        <div className={styles.cards} role="status" aria-label="Loading payment reviews">
          {[0, 1].map((item) => (
            <div className={styles.cardSkeleton} key={item}>
              <Skeleton height="1.5rem" width="60%" />
              <Skeleton height="1rem" width="85%" />
              <Skeleton height="5rem" />
            </div>
          ))}
        </div>
      ) : registrations.length === 0 ? (
        <EmptyState
          title={reviewQuery.error ? 'Payment reviews unavailable' : 'No payment reviews pending'}
          description={reviewQuery.error
            ? 'Payment reviews could not be loaded. Review the error above and try again.'
            : 'Registrations that need Finance or Operations review will appear here.'}
        />
      ) : (
        <div className={styles.cards}>
          {registrations.map((registration) => {
            const financeConfirmed = registration.financePaymentStatus === 'Confirmed';
            const operationsConfirmed = registration.operationsProofStatus === 'Confirmed';
            return (
              <article className={styles.card} key={registration.id}>
                <header className={styles.cardHeader}>
                  <div>
                    <h2>{registration.studentName}</h2>
                    <p>{registration.studentEmail} · {registration.studentPhone}</p>
                    <p>{registration.division} · {registration.gradeOrYear}</p>
                  </div>
                  <strong className={`${styles.amount} ${styles.tabular}`}>
                    {formatMoney(registration.totalAmount)}
                  </strong>
                </header>

                <div className={styles.paymentReference}>
                  <span>Payment reference</span>
                  <strong>{registration.paymentReference}</strong>
                </div>
                <p className={styles.subjects}>
                  {registration.subjects.join(', ')} · Registered{' '}
                  <span className={styles.tabular}>{formatDate(registration.createdAtUtc)}</span>
                </p>

                <div className={styles.progressSummary}>
                  <div className={styles.progressLabel}>
                    <strong>
                      {[financeConfirmed, operationsConfirmed].filter(Boolean).length} of 2 reviews complete
                    </strong>
                    <span>Both checks are required before payment can be finalized.</span>
                  </div>
                  <div className={styles.reviewProgress} aria-label="Review status">
                    <StatusBadge status={statusTone(registration.financePaymentStatus)}>
                      Finance: {statusLabel(registration.financePaymentStatus)}
                    </StatusBadge>
                    <StatusBadge status={statusTone(registration.operationsProofStatus)}>
                      Operations: {statusLabel(registration.operationsProofStatus)}
                    </StatusBadge>
                  </div>
                </div>
                <div className={styles.checks}>
                  <ReviewCheck
                    title="Finance: bank payment"
                    status={registration.financePaymentStatus}
                    checkedAt={registration.financePaymentCheckedAtUtc}
                    note={registration.financePaymentNote}
                    enabled={isFinance}
                    noteValue={notes[`${registration.id}:finance`] || ''}
                    onNoteChange={(value) => setNotes((current) => ({
                      ...current,
                      [`${registration.id}:finance`]: value,
                    }))}
                    onConfirm={() => setConfirmAction({
                      type: 'check',
                      action: 'finance',
                      registrationId: registration.id,
                    })}
                    onFlag={() => submitCheck('finance', registration.id, false)}
                    isPending={mutation.isPending}
                  />
                  <ReviewCheck
                    title="Operations: proof on WhatsApp"
                    status={registration.operationsProofStatus}
                    checkedAt={registration.operationsProofCheckedAtUtc}
                    note={registration.operationsProofNote}
                    enabled={isOperations}
                    noteValue={notes[`${registration.id}:operations`] || ''}
                    onNoteChange={(value) => setNotes((current) => ({
                      ...current,
                      [`${registration.id}:operations`]: value,
                    }))}
                    onConfirm={() => setConfirmAction({
                      type: 'check',
                      action: 'operations',
                      registrationId: registration.id,
                    })}
                    onFlag={() => submitCheck('operations', registration.id, false)}
                    isPending={mutation.isPending}
                  />
                </div>

                <div className={styles.groups}>
                  <h3>Selected classes</h3>
                  {registration.groups.map((group) => (
                    <div className={styles.group} key={`${registration.id}:${group.groupId}`}>
                      <strong>{group.subject} · Tier {group.tier}</strong>
                      <span>Tutor: {group.tutorName}</span>
                      {group.whatsappUrl
                        ? (
                          <a href={group.whatsappUrl} target="_blank" rel="noreferrer">
                            WhatsApp group
                          </a>
                        )
                        : <span>WhatsApp invite missing</span>}
                      {group.meetUrl
                        ? (
                          <a href={group.meetUrl} target="_blank" rel="noreferrer">
                            Google Meet
                          </a>
                        )
                        : <span>Google Meet link missing</span>}
                    </div>
                  ))}
                </div>

                {isFinance && (
                  <Button
                    className={styles.finalize}
                    variant="primary"
                    disabled={!financeConfirmed || !operationsConfirmed || mutation.isPending}
                    onClick={() => setConfirmAction({
                      type: 'finalize',
                      registrationId: registration.id,
                    })}
                  >
                    Finalize payment and send class links
                  </Button>
                )}
              </article>
            );
          })}
        </div>
      )}
      <Modal
        open={Boolean(confirmAction)}
        title={confirmAction?.type === 'finalize' ? 'Finalize this payment?' : 'Confirm review check?'}
        labelledBy="payment-review-confirm-title"
        onClose={() => setConfirmAction(null)}
      >
        <p>
          {confirmAction?.type === 'finalize'
            ? 'Both Finance and Operations checks are complete. Finalizing will record the payment and send the class links.'
            : `Confirm the ${confirmAction?.action === 'finance' ? 'Finance bank-payment' : 'Operations WhatsApp-proof'} review for this registration?`}
        </p>
        <div className={styles.actions}>
          <Button variant="secondary" onClick={() => setConfirmAction(null)}>Cancel</Button>
          <Button variant="primary" loading={mutation.isPending} onClick={confirmReviewAction}>
            {confirmAction?.type === 'finalize' ? 'Finalize payment' : 'Confirm review'}
          </Button>
        </div>
      </Modal>
    </section>
  );
}

function ReviewCheck({
  title,
  status,
  checkedAt,
  note,
  enabled,
  noteValue,
  onNoteChange,
  onConfirm,
  onFlag,
  isPending,
}) {
  return (
    <section className={styles.reviewCheck} aria-label={title}>
      <div className={styles.checkHeader}>
        <h3>{title}</h3>
        <StatusBadge status={statusTone(status)}>{statusLabel(status)}</StatusBadge>
      </div>
      <p className={`${styles.checkedAt} ${styles.tabular}`}>{formatDate(checkedAt)}</p>
      {note && <p className={styles.reviewNote}>Last note: {note}</p>}
      {enabled && (
        <>
          <label>
            Note (required when requesting correction)
            <Textarea
              value={noteValue}
              onChange={(event) => onNoteChange(event.target.value)}
              maxLength={1000}
              rows={2}
            />
          </label>
          <div className={styles.actions}>
            <Button variant="primary" disabled={isPending} onClick={onConfirm}>
              Confirm
            </Button>
            <Button
              variant="secondary"
              disabled={isPending || !noteValue.trim()}
              onClick={onFlag}
            >
              Request correction
            </Button>
          </div>
        </>
      )}
    </section>
  );
}
