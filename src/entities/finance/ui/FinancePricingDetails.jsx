import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  correctRegistrationPrice,
  getFinancePricingDetails,
  getRegistrationPriceCorrectionCandidates,
} from '../api/financeApi.js';
import styles from './FinancePricingDetails.module.css';

function money(value) {
  return `R${Number(value || 0).toLocaleString('en-ZA', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function RegistrationPriceCorrectionForm({ candidate, mutation }) {
  const [correctedTotal, setCorrectedTotal] = useState(
    candidate.currentTotalAmount.toFixed(2)
  );
  const [reason, setReason] = useState('');
  const correction = mutation.data?.registrationId === candidate.registrationId
    ? mutation.data
    : null;

  const submitCorrection = (event) => {
    event.preventDefault();
    mutation.mutate({
      registrationId: candidate.registrationId,
      correction: {
        expectedCurrentTotalAmount: candidate.currentTotalAmount,
        correctedTotalAmount: Number(correctedTotal),
        reason: reason.trim(),
      },
    });
  };

  return (
    <article className={styles.candidate}>
      <div>
        <strong>{candidate.studentName}</strong>
        <span className={styles.note}>
          {candidate.studentEmail} · {candidate.division} · {candidate.gradeOrYear}
        </span>
        <span className={styles.note}>{candidate.subjects.join(', ')}</span>
        <span className={styles.note}>
          Current recorded total: {money(candidate.currentTotalAmount)}
        </span>
      </div>
      <form className={styles.correctionForm} onSubmit={submitCorrection}>
        <label>
          Correct total (ZAR)
          <input
            type="number"
            min="0"
            max="99999999.99"
            step="0.01"
            required
            value={correctedTotal}
            onChange={(event) => setCorrectedTotal(event.target.value)}
          />
        </label>
        <label>
          Reason for correction
          <textarea
            minLength="8"
            maxLength="500"
            required
            value={reason}
            onChange={(event) => setReason(event.target.value)}
          />
        </label>
        <button type="submit" disabled={mutation.isPending}>
          {mutation.isPending ? 'Saving…' : 'Save correction'}
        </button>
        {correction && (
          <span className={styles.success} role="status">
            Updated to {money(correction.correctedTotalAmount)}. Invoice files were not changed.
          </span>
        )}
      </form>
    </article>
  );
}

export default function FinancePricingDetails() {
  const queryClient = useQueryClient();
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const pricingQuery = useQuery({
    queryKey: ['finance-pricing-details'],
    queryFn: ({ signal }) => getFinancePricingDetails(signal),
    staleTime: 300_000,
    retry: false,
  });
  const candidatesQuery = useQuery({
    queryKey: ['finance-registration-price-corrections', search],
    queryFn: ({ signal }) =>
      getRegistrationPriceCorrectionCandidates({ limit: 50, search }, signal),
    retry: false,
  });
  const correctionMutation = useMutation({
    mutationFn: ({ registrationId, correction }) =>
      correctRegistrationPrice(registrationId, correction),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['finance-registration-price-corrections'] });
      queryClient.invalidateQueries({ queryKey: ['student-registrations'] });
    },
  });
  const pricing = pricingQuery.data;
  const submitSearch = (event) => {
    event.preventDefault();
    setSearch(searchInput.trim());
  };

  return (
    <article className={styles.card} aria-labelledby="finance-pricing-title">
      <header>
        <p className={styles.kicker}>Registration pricing</p>
        <h3 id="finance-pricing-title">Current standard prices</h3>
      </header>
      {pricingQuery.error ? (
        <p className={styles.error} role="alert">
          {pricingQuery.error.message || 'Price details could not be loaded.'}
        </p>
      ) : pricingQuery.isPending ? (
        <p className={styles.notice} role="status">Loading saved price settings…</p>
      ) : (
        <>
          <dl className={styles.prices}>
            <div><dt>High School · 1 subject</dt><dd>{money(pricing.hs1Subject)}</dd></div>
            <div><dt>High School · 2 subjects</dt><dd>{money(pricing.hs2Subjects)}</dd></div>
            <div><dt>High School · first 3 subjects</dt><dd>{money(pricing.hs3PlusSubjects)}</dd></div>
            <div><dt>Each additional High School subject</dt><dd>{money(pricing.hsExtraSubjectPrice)}</dd></div>
            <div><dt>University · per module</dt><dd>{money(pricing.uniPerModule)}</dd></div>
          </dl>
          <p className={styles.note}>
            Saved settings apply to new registrations. Existing records keep their saved amount unless an authorized correction is recorded below.
          </p>
          {pricing.discountActive && (
            <p className={styles.promotion}>
              Active promotion: {pricing.discountName || 'Unnamed promotion'} · {pricing.discountDivision}
              {pricing.discountDivision === 'HS'
                ? ` · 2 subjects ${money(Math.min(pricing.hs2Subjects, pricing.hs2PromotionPrice))}, first 3 ${money(Math.min(pricing.hs3PlusSubjects, pricing.hs3PromotionPrice))}`
                : ` · ${pricing.discountPercent}% off`}
            </p>
          )}
        </>
      )}
      <section className={styles.correctionSection} aria-labelledby="registration-correction-title">
        <header>
          <p className={styles.kicker}>Unpaid registrations</p>
          <h3 id="registration-correction-title">Correct a recorded registration price</h3>
        </header>
        <p className={styles.note}>
          Corrections are limited to unpaid, not-yet-enrolled registrations. Each change records the old and new totals, actor, and reason in the audit log; saved invoice files are left unchanged.
        </p>
        <form className={styles.searchForm} onSubmit={submitSearch}>
          <label htmlFor="price-correction-search">Find a registration</label>
          <div>
            <input
              id="price-correction-search"
              type="search"
              maxLength={100}
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              placeholder="Student, email, or subject"
            />
            <button type="submit">Search</button>
          </div>
        </form>
        {candidatesQuery.error && (
          <p className={styles.error} role="alert">{candidatesQuery.error.message}</p>
        )}
        {correctionMutation.error && (
          <p className={styles.error} role="alert">{correctionMutation.error.message}</p>
        )}
        {candidatesQuery.isPending ? (
          <p className={styles.notice} role="status">Loading eligible registrations…</p>
        ) : candidatesQuery.data?.length ? (
          <div className={styles.candidateList}>
            {candidatesQuery.data.map((candidate) => (
              <RegistrationPriceCorrectionForm
                key={`${candidate.registrationId}:${candidate.currentTotalAmount}`}
                candidate={candidate}
                mutation={correctionMutation}
              />
            ))}
          </div>
        ) : !candidatesQuery.error ? (
          <p className={styles.notice}>No eligible registrations found.</p>
        ) : null}
      </section>
    </article>
  );
}
