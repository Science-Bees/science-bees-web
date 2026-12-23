import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  finalizeRegistrationPayment,
  getRegistrationPaymentReview,
  updateFinancePaymentCheck,
  updateOperationsProofCheck,
} from '@entities/registration';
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

export default function PaymentVerificationPage({ currentUser }) {
  const queryClient = useQueryClient();
  const [notes, setNotes] = useState({});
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

      {reviewQuery.error && (
        <p className={styles.error} role="alert">{reviewQuery.error.message}</p>
      )}
      {mutation.error && (
        <p className={styles.error} role="alert">{mutation.error.message}</p>
      )}
      {mutation.data?.registrationId && (
        <p className={styles.success} role="status">
          Payment finalized. {mutation.data.emailsQueued} class and tutor email
          {mutation.data.emailsQueued === 1 ? ' job was' : ' jobs were'} queued.
        </p>
      )}
      {reviewQuery.isPending ? (
        <p className={styles.status} role="status">Loading payment reviews…</p>
      ) : registrations.length === 0 ? (
        <p className={styles.status} role="status">No registrations are awaiting payment review.</p>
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
                  <strong className={styles.amount}>{formatMoney(registration.totalAmount)}</strong>
                </header>

                <div className={styles.paymentReference}>
                  <span>Payment reference</span>
                  <strong>{registration.paymentReference}</strong>
                </div>
                <p className={styles.subjects}>
                  {registration.subjects.join(', ')} · Registered {formatDate(registration.createdAtUtc)}
                </p>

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
                    onConfirm={() => submitCheck('finance', registration.id, true)}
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
                    onConfirm={() => submitCheck('operations', registration.id, true)}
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
                  <button
                    className={styles.finalize}
                    type="button"
                    disabled={!financeConfirmed || !operationsConfirmed || mutation.isPending}
                    onClick={() => mutation.mutate({
                      action: 'finalize',
                      registrationId: registration.id,
                    })}
                  >
                    {mutation.isPending ? 'Processing…' : 'Finalize payment and send class links'}
                  </button>
                )}
              </article>
            );
          })}
        </div>
      )}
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
        <span className={`${styles.badge} ${status === 'Confirmed' ? styles.confirmed : ''}`}>
          {statusLabel(status)}
        </span>
      </div>
      <p className={styles.checkedAt}>{formatDate(checkedAt)}</p>
      {note && <p className={styles.reviewNote}>Last note: {note}</p>}
      {enabled && (
        <>
          <label>
            Note (required when requesting correction)
            <textarea
              value={noteValue}
              onChange={(event) => onNoteChange(event.target.value)}
              maxLength={1000}
              rows={2}
            />
          </label>
          <div className={styles.actions}>
            <button type="button" disabled={isPending} onClick={onConfirm}>
              Confirm
            </button>
            <button
              className={styles.flag}
              type="button"
              disabled={isPending || !noteValue.trim()}
              onClick={onFlag}
            >
              Request correction
            </button>
          </div>
        </>
      )}
    </section>
  );
}
