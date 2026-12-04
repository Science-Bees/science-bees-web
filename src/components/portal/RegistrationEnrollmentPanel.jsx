import { useState } from 'react';
import { getAvailableCourseOptions, getRegistrationDocument } from '../../services/registrations';

function scheduleFitsAvailability(schedule, availability = []) {
  const cells = new Set(availability.map((slot) => `${slot.day}:${slot.startTime}`));
  return schedule.every((slot) => {
    const [startHour, startMinute] = slot.startTime.split(':').map(Number);
    const [endHour, endMinute] = slot.endTime.split(':').map(Number);
    for (let time = startHour * 60 + startMinute; time < endHour * 60 + endMinute; time += 30) {
      const startTime = `${String(Math.floor(time / 60)).padStart(2, '0')}:${String(time % 60).padStart(2, '0')}`;
      if (!cells.has(`${slot.day}:${startTime}`)) return false;
    }
    return true;
  });
}

export default function RegistrationEnrollmentPanel({
  registrations,
  onEnroll,
  onRetryEnrollment,
  onReplaceSubject,
}) {
  const [paymentChecks, setPaymentChecks] = useState({});
  const [busyId, setBusyId] = useState('');
  const [results, setResults] = useState({});
  const [errors, setErrors] = useState({});
  const [replacementFor, setReplacementFor] = useState({});
  const [replacementOptions, setReplacementOptions] = useState({});

  const runAction = async (id, action) => {
    setBusyId(id);
    setErrors((current) => ({ ...current, [id]: '' }));
    try {
      const result = await action();
      if (result) setResults((current) => ({ ...current, [id]: result }));
    } catch (error) {
      setErrors((current) => ({ ...current, [id]: error.message }));
    } finally {
      setBusyId('');
    }
  };

  const showReplacement = async (registration) => {
    setReplacementFor((current) => ({ ...current, [registration.id]: true }));
    if (replacementOptions[registration.id]) return;
    try {
      const options = await getAvailableCourseOptions(registration.division, registration.gradeOrYear);
      const eligible = options
        .filter((option) =>
          !registration.subjects.includes(option.subject) &&
          option.groups.some((group) =>
            scheduleFitsAvailability(group.schedule, registration.weeklyAvailability)
          )
        )
        .map((option) => option.subject);
      setReplacementOptions((current) => ({ ...current, [registration.id]: eligible }));
    } catch (error) {
      setErrors((current) => ({ ...current, [registration.id]: error.message }));
      setReplacementOptions((current) => ({ ...current, [registration.id]: [] }));
    }
  };

  const openSavedInvoice = async (registrationId) => {
    const printWindow = window.open('about:blank', '_blank');
    if (!printWindow) {
      throw new Error('Allow pop-ups to open the saved invoice.');
    }

    try {
      const invoice = await getRegistrationDocument(registrationId, 'invoice');
      const invoiceUrl = URL.createObjectURL(invoice);
      printWindow.location.href = invoiceUrl;
      printWindow.addEventListener('load', () => {
        printWindow.focus();
        printWindow.print();
      }, { once: true });
      window.setTimeout(() => URL.revokeObjectURL(invoiceUrl), 60_000);
    } catch (error) {
      printWindow.close();
      throw error;
    }
  };

  return (
    <section className="portal-student-list" aria-labelledby="registration-enrollment-title">
      <h2 id="registration-enrollment-title" className="portal-section-title">Registrations &amp; payment-confirmed enrollment</h2>
      <p className="portal-muted">
        Review each request, verify payment, then enroll. Group links are sent only after allocation succeeds.
      </p>
      {registrations.length === 0 ? (
        <article className="portal-card"><p className="portal-muted">There are no registrations yet.</p></article>
      ) : registrations.map((registration) => {
        const enrolled = registration.status === 'Enrolled';
        const assignments = registration.enrollmentAssignments || [];
        const result = results[registration.id];
        const isPending = registration.paymentVerified && !enrolled;
        const replacement = replacementFor[registration.id];
        return (
          <article key={registration.id} className="portal-card registration-detail-card">
            <div className="registration-detail-heading">
              <div>
                <span className={`badge ${enrolled ? 'badge-enrolled' : 'badge-registered'}`}>
                  {registration.status}
                </span>
                <h3>{registration.studentName}</h3>
                <p className="portal-muted">
                  {registration.division === 'HS' ? 'High School' : 'University'} · {registration.gradeOrYear}
                </p>
              </div>
              <strong>R{Number(registration.totalAmount).toFixed(2)} / month</strong>
            </div>
            <dl className="registration-detail-grid">
              <div><dt>Student email</dt><dd>{registration.studentEmail}</dd></div>
              <div><dt>Parent/guardian</dt><dd>{registration.guarantorName || 'Not provided'} · {registration.invoiceEmail || 'No email'}</dd></div>
              <div><dt>WhatsApp</dt><dd>{registration.whatsapp}</dd></div>
              <div><dt>Subjects/modules</dt><dd>{(registration.subjects || []).join(', ')}</dd></div>
              {(registration.selectedTutorGroups || []).length > 0 && (
                <div className="registration-detail-wide">
                  <dt>Chosen class groups</dt>
                  <dd>
                    {registration.selectedTutorGroups
                      .map((selection) => `${selection.subject} · ${selection.tutorName} · ${selection.schedule
                        .map((slot) => `${slot.day} ${slot.startTime}–${slot.endTime}`)
                        .join(', ')}`)
                      .join('; ')}
                  </dd>
                </div>
              )}
              <div className="registration-detail-wide">
                <dt>{(registration.selectedTutorGroups || []).length > 0 ? 'Selected class times' : 'Weekly availability'}</dt>
                <dd>
                  {(registration.weeklyAvailability || [])
                    .map((slot) => `${slot.day} ${slot.startTime}–${slot.endTime}`)
                    .join(', ') || 'Not recorded'}
                </dd>
              </div>
              {registration.paymentVerified && (
                <div className="registration-detail-wide">
                  <dt>Payment verified</dt>
                  <dd>{registration.paymentVerifiedAt ? new Date(registration.paymentVerifiedAt).toLocaleString() : 'Yes'}</dd>
                </div>
              )}
            </dl>

            {errors[registration.id] && <p className="portal-form-error" role="alert">{errors[registration.id]}</p>}
            <button
              type="button"
              className="btn portal-quiet-button"
              disabled={busyId === registration.id}
              onClick={() => runAction(registration.id, () => openSavedInvoice(registration.id))}
            >
              {busyId === registration.id ? 'Opening invoice…' : 'Print latest saved invoice'}
            </button>
            {result?.deliveryErrors?.length > 0 && (
              <p className="portal-form-error" role="alert">{result.deliveryErrors.join(' ')}</p>
            )}

            {!registration.paymentVerified && !enrolled && (
              <div className="registration-payment-action">
                <label>
                  <input
                    type="checkbox"
                    checked={Boolean(paymentChecks[registration.id])}
                    onChange={(event) => setPaymentChecks((current) => ({
                      ...current,
                      [registration.id]: event.target.checked,
                    }))}
                  />
                  I have verified that the student/parent has paid.
                </label>
                <button
                  type="button"
                  className="btn btn-purple"
                  disabled={!paymentChecks[registration.id] || busyId === registration.id}
                  onClick={() => runAction(registration.id, () => onEnroll(registration.id))}
                >
                  {busyId === registration.id ? 'Allocating…' : 'Confirm payment & enroll'}
                </button>
              </div>
            )}

            {isPending && (
              <div className="registration-pending-action">
                <p className="portal-form-error">
                  {registration.pendingAssignmentReason || 'No compatible tutor group currently has capacity.'}
                </p>
                <div className="tutor-action-group">
                  <button
                    type="button"
                    className="btn btn-purple"
                    disabled={busyId === registration.id}
                    onClick={() => runAction(registration.id, () => onRetryEnrollment(registration.id))}
                  >
                    {busyId === registration.id ? 'Retrying…' : 'Retry group allocation'}
                  </button>
                  <button type="button" className="btn portal-quiet-button" onClick={() => showReplacement(registration)}>
                    Replace an unavailable subject
                  </button>
                </div>
              </div>
            )}

            {replacement && isPending && (
              <div className="registration-payment-action">
                <label>
                  Subject to replace
                  <select
                    value={replacementFor[`${registration.id}:current`] || ''}
                    onChange={(event) => setReplacementFor((current) => ({
                      ...current,
                      [`${registration.id}:current`]: event.target.value,
                    }))}
                  >
                    <option value="">Choose subject</option>
                    {registration.subjects.map((subject) => <option key={subject} value={subject}>{subject}</option>)}
                  </select>
                </label>
                <label>
                  Active replacement
                  <select
                    value={replacementFor[`${registration.id}:next`] || ''}
                    onChange={(event) => setReplacementFor((current) => ({
                      ...current,
                      [`${registration.id}:next`]: event.target.value,
                    }))}
                  >
                    <option value="">Choose subject</option>
                    {(replacementOptions[registration.id] || []).map((subject) => (
                      <option key={subject} value={subject}>{subject}</option>
                    ))}
                  </select>
                </label>
                {replacementOptions[registration.id]?.length === 0 && (
                  <p className="portal-muted">No other active subject matches this learner’s schedule. Activate or add an eligible group first.</p>
                )}
                <button
                  type="button"
                  className="btn btn-gold"
                  disabled={
                    busyId === registration.id ||
                    !replacementFor[`${registration.id}:current`] ||
                    !replacementFor[`${registration.id}:next`]
                  }
                  onClick={() => runAction(registration.id, () => onReplaceSubject(
                    registration.id,
                    replacementFor[`${registration.id}:current`],
                    replacementFor[`${registration.id}:next`],
                  ))}
                >
                  {busyId === registration.id ? 'Updating…' : 'Replace subject & email corrected invoice'}
                </button>
                <p className="portal-muted">The paid monthly total is preserved. A corrected invoice is emailed to the student and parent.</p>
              </div>
            )}

            {enrolled && (
              <div className="registration-assignment-list">
                <h4>Allocated tutor groups</h4>
                {assignments.map((assignment) => (
                  <p key={assignment.tutorGroupId}>
                    <strong>{assignment.subject}</strong> · {assignment.tutorName} ·{' '}
                    <a href={assignment.whatsappGroupLink} target="_blank" rel="noreferrer">WhatsApp group</a>
                  </p>
                ))}
                <button
                  type="button"
                  className="btn portal-quiet-button"
                  disabled={busyId === registration.id}
                  onClick={() => runAction(registration.id, () => onRetryEnrollment(registration.id))}
                >
                  {busyId === registration.id ? 'Loading…' : 'View tutor WhatsApp drafts'}
                </button>
                {(result?.tutorWhatsappDrafts || []).map((draft) => (
                  <p key={`${draft.tutorName}:${draft.subject}`}>
                    <a href={draft.url} target="_blank" rel="noreferrer">
                      WhatsApp draft for {draft.tutorName} · {draft.subject}
                    </a>
                  </p>
                ))}
              </div>
            )}
          </article>
        );
      })}
    </section>
  );
}
