import { useEffect, useMemo, useRef, useState } from 'react';
import { getRegistrationDocument } from '../../entities/registration/api/registrations.js';
import { getAvailableCourseOptions } from '../../entities/course-offering/api/courseOfferings.js';
import { getAcademicTermLabel } from '../../entities/course-offering/lib/academicTerms.js';

const REGISTRATION_STATUS_TABS = [
  { id: 'Registered', label: 'Registered' },
  { id: 'Enrolled', label: 'Enrolled (Active)' },
];

function getListStatus(registration) {
  const status = String(registration.status || '').toLowerCase();
  if (status === 'enrolled') return 'Enrolled';
  if (
    status === 'registered' ||
    status === 'payment verified' ||
    status === 'payment verified - pending assignment'
  ) {
    return 'Registered';
  }
  return null;
}

function formatDate(value) {
  if (!value) return 'Date unavailable';
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? 'Date unavailable'
    : date.toLocaleDateString(undefined, { day: '2-digit', month: 'short', year: 'numeric' });
}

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
  const [search, setSearch] = useState('');
  const [statusTab, setStatusTab] = useState('Registered');
  const [selectedRegistrationId, setSelectedRegistrationId] = useState('');
  const registrationDialogRef = useRef(null);
  const closeRegistrationDialogRef = useRef(null);

  const eligibleRegistrations = useMemo(
    () => registrations.filter((registration) => getListStatus(registration)),
    [registrations]
  );
  const statusCounts = useMemo(
    () => Object.fromEntries(REGISTRATION_STATUS_TABS.map((tab) => [
      tab.id,
      eligibleRegistrations.filter((registration) => getListStatus(registration) === tab.id).length,
    ])),
    [eligibleRegistrations]
  );
  const visibleRegistrations = useMemo(() => {
    const term = search.trim().toLowerCase();
    return eligibleRegistrations.filter((registration) => {
      if (getListStatus(registration) !== statusTab) return false;
      if (!term) return true;
      const searchable = [
        registration.studentName,
        registration.studentEmail,
        registration.invoiceEmail,
        registration.guarantorName,
        registration.gradeOrYear,
        ...(registration.subjects || []),
      ];
      return searchable.some((value) => String(value || '').toLowerCase().includes(term));
    });
  }, [eligibleRegistrations, search, statusTab]);
  const selectedRegistration = registrations.find((registration) =>
    registration.id === selectedRegistrationId
  );

  useEffect(() => {
    if (!selectedRegistrationId) return undefined;

    const previousActiveElement = document.activeElement;
    const previousBodyOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeRegistrationDialogRef.current?.focus();

    const handleDialogKeyDown = (event) => {
      if (event.key === 'Escape') {
        setSelectedRegistrationId('');
        return;
      }

      if (event.key !== 'Tab') return;
      const focusableElements = registrationDialogRef.current?.querySelectorAll(
        'button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
      );
      if (!focusableElements?.length) return;

      const firstElement = focusableElements[0];
      const lastElement = focusableElements[focusableElements.length - 1];
      if (event.shiftKey && document.activeElement === firstElement) {
        event.preventDefault();
        lastElement.focus();
      } else if (!event.shiftKey && document.activeElement === lastElement) {
        event.preventDefault();
        firstElement.focus();
      }
    };

    document.addEventListener('keydown', handleDialogKeyDown);
    return () => {
      document.body.style.overflow = previousBodyOverflow;
      document.removeEventListener('keydown', handleDialogKeyDown);
      if (previousActiveElement instanceof HTMLElement) previousActiveElement.focus();
    };
  }, [selectedRegistrationId]);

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

  const selectRegistration = (id) => {
    setSelectedRegistrationId((current) => current === id ? '' : id);
  };

  const handleStatusKeyDown = (event) => {
    if (!['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
    event.preventDefault();
    const currentIndex = REGISTRATION_STATUS_TABS.findIndex((tab) => tab.id === statusTab);
    const offset = event.key === 'ArrowRight' ? 1 : -1;
    const next = REGISTRATION_STATUS_TABS[
      (currentIndex + offset + REGISTRATION_STATUS_TABS.length) % REGISTRATION_STATUS_TABS.length
    ];
    setStatusTab(next.id);
    document.getElementById(`registration-tab-${next.id}`)?.focus();
  };

  const showReplacement = async (registration) => {
    setReplacementFor((current) => ({ ...current, [registration.id]: true }));
    if (replacementOptions[registration.id]) return;
    try {
      const options = await getAvailableCourseOptions(
        registration.division,
        registration.gradeOrYear,
        registration.intake
      );
      const eligible = options
        .filter((option) =>
          !(registration.subjects || []).includes(option.subject) &&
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

  const renderDetails = (registration) => {
    const enrolled = getListStatus(registration) === 'Enrolled';
    const processing = Boolean(registration.enrollmentProcessing);
    const assignments = registration.enrollmentAssignments || [];
    const result = results[registration.id];
    const isPending = registration.paymentVerified && !enrolled && !processing;
    const replacement = replacementFor[registration.id];

    return (
      <article className="portal-card registration-detail-card registration-expanded-details">
        <div className="registration-detail-heading">
          <div>
            <span className={`registration-status-pill ${enrolled ? 'is-enrolled' : 'is-registered'}`}>
              {enrolled ? 'Enrolled (Active)' : 'Registered'}
            </span>
            <h3>{registration.studentName}</h3>
            <p className="portal-muted">
              {registration.division === 'HS' ? 'High School' : 'University'} · {registration.gradeOrYear}
            </p>
          </div>
          <strong>R{Number(registration.totalAmount).toFixed(2)} / month</strong>
        </div>

        <dl className="registration-detail-grid">
          <div><dt>Registration ID</dt><dd>{registration.id}</dd></div>
          <div><dt>Registered</dt><dd>{formatDate(registration.createdAt)}</dd></div>
          <div><dt>Student email</dt><dd>{registration.studentEmail}</dd></div>
          <div><dt>Parent/guardian</dt><dd>{registration.guarantorName || 'Not provided'} · {registration.invoiceEmail || 'No email'}</dd></div>
          <div><dt>WhatsApp</dt><dd>{registration.whatsapp || 'Not provided'}</dd></div>
          <div><dt>School</dt><dd>{registration.schoolName || 'Not provided'}</dd></div>
          <div><dt>Subjects/modules</dt><dd>{(registration.subjects || []).join(', ') || 'None selected'}</dd></div>
          {(registration.selectedTutorGroups || []).length > 0 && (
            <div className="registration-detail-wide">
              <dt>{enrolled ? 'Allocated tutor groups' : 'Chosen class groups'}</dt>
              <dd>
                {registration.selectedTutorGroups
                  .map((selection) => `${selection.subject} · ${getAcademicTermLabel(selection.term)} ${selection.academicYear} · ${selection.status || (enrolled ? 'Active' : 'PendingPayment')} · ${selection.tutorName} · ${(selection.schedule || [])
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
          {registration.pendingAssignmentReason && (
            <div className="registration-detail-wide">
              <dt>Allocation status</dt>
              <dd>{registration.pendingAssignmentReason}</dd>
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

        {processing && (
          <div className="registration-processing-state" role="status" aria-live="polite">
            <span className="registration-processing-spinner" aria-hidden="true" />
            <span>Enrollment is still processing. This row will update when allocation finishes.</span>
            <button type="button" className="btn btn-purple" disabled>
              Processing enrollment…
            </button>
          </div>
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
              disabled={!paymentChecks[registration.id] || busyId === registration.id || processing}
              onClick={() => runAction(registration.id, () => onEnroll(registration.id))}
            >
              {processing
                ? 'Processing enrollment…'
                : busyId === registration.id
                  ? 'Starting enrollment…'
                  : 'Confirm payment & enroll'}
            </button>
          </div>
        )}

        {isPending && (
          <div className="registration-pending-action">
            <p className={registration.pendingAssignmentReason ? 'portal-form-error' : 'portal-muted'}>
              {registration.pendingAssignmentReason || 'Payment is verified; group allocation can be retried when a suitable group is available.'}
            </p>
            <div className="tutor-action-group">
              <button
                type="button"
                className="btn btn-purple"
                disabled={busyId === registration.id}
                onClick={() => runAction(registration.id, () => onRetryEnrollment(registration.id))}
              >
                {busyId === registration.id ? 'Starting retry…' : 'Retry group allocation'}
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
                {(registration.subjects || []).map((subject) => <option key={subject} value={subject}>{subject}</option>)}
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
              disabled={busyId === registration.id || processing}
              onClick={() => runAction(registration.id, () => onRetryEnrollment(registration.id))}
            >
              {processing ? 'Processing enrollment…' : busyId === registration.id ? 'Loading…' : 'View tutor WhatsApp drafts'}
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
  };

  return (
    <section className="portal-student-list registration-enrollment-panel" aria-labelledby="registration-enrollment-title">
      <h2 id="registration-enrollment-title" className="portal-section-title">Registrations &amp; payment-confirmed enrollment</h2>
      <p className="portal-muted">
        Registrations remain Registered until group allocation succeeds. Enrolled students are active.
      </p>

      <section className="tutor-review-table-section" aria-label="Student registrations">
        <div className="tutor-review-toolbar">
          <label className="tutor-review-search">
            <span aria-hidden="true">⌕</span>
            <span className="visually-hidden">Search registrations</span>
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search student name, email, or subject..."
            />
          </label>
          <div
            className="tutor-review-status-filters"
            role="tablist"
            aria-label="Filter registrations by status"
            onKeyDown={handleStatusKeyDown}
          >
            {REGISTRATION_STATUS_TABS.map((tab) => (
              <button
                type="button"
                key={tab.id}
                className="tutor-review-status-button"
                id={`registration-tab-${tab.id}`}
                role="tab"
                aria-selected={statusTab === tab.id}
                aria-controls="registration-table-panel"
                tabIndex={statusTab === tab.id ? 0 : -1}
                onClick={() => setStatusTab(tab.id)}
              >
                {tab.label} ({statusCounts[tab.id]})
              </button>
            ))}
          </div>
        </div>

        <div
          className="tutor-review-table-scroll"
          id="registration-table-panel"
          role="tabpanel"
          aria-labelledby={`registration-tab-${statusTab}`}
          tabIndex={0}
        >
          <table className="tutor-review-table registration-list-table">
            <caption className="visually-hidden">Student registration and active enrollment records</caption>
            <thead>
              <tr>
                <th scope="col">Student</th>
                <th scope="col">Division &amp; level</th>
                <th scope="col">Subjects / modules</th>
                <th scope="col">Contact</th>
                <th scope="col">Status</th>
                <th scope="col">Details</th>
              </tr>
            </thead>
            <tbody>
              {visibleRegistrations.map((registration) => {
                const status = getListStatus(registration);
                const enrolled = status === 'Enrolled';
                return (
                  <tr key={registration.id} className={selectedRegistrationId === registration.id ? 'is-selected' : undefined}>
                    <td>
                      <button
                        type="button"
                        className="registration-row-name"
                        aria-expanded={selectedRegistrationId === registration.id}
                        aria-controls="registration-selected-details"
                        onClick={() => selectRegistration(registration.id)}
                      >
                        {registration.studentName}
                      </button>
                      <code className="tutor-review-app-id">{registration.id}</code>
                      <span className="tutor-review-date">{formatDate(registration.createdAt)}</span>
                    </td>
                    <td>
                      <span className={`tutor-review-division-badge tutor-review-division-badge--${registration.division?.toLowerCase()}`}>
                        {registration.division}
                      </span>
                      <span className="tutor-review-qualification">{registration.gradeOrYear}</span>
                    </td>
                    <td>
                      <div className="tutor-review-subject-tags">
                        {(registration.subjects || []).map((subject) => (
                          <span className="tutor-review-subject-pill" key={subject}>{subject}</span>
                        ))}
                      </div>
                    </td>
                    <td>
                      <a className="tutor-review-contact" href={`mailto:${registration.studentEmail}`}>{registration.studentEmail}</a>
                      <a className="tutor-review-contact" href={`tel:${registration.whatsapp}`}>{registration.whatsapp}</a>
                    </td>
                    <td>
                      <span className={`registration-status-pill ${enrolled ? 'is-enrolled' : 'is-registered'}`}>
                        {enrolled ? 'Enrolled (Active)' : 'Registered'}
                      </span>
                      {registration.enrollmentProcessing && (
                        <small className="tutor-review-date">Enrollment processing…</small>
                      )}
                    </td>
                    <td>
                      <button
                        type="button"
                        className="btn tutor-review-outline-button"
                        onClick={() => selectRegistration(registration.id)}
                      >
                        {selectedRegistrationId === registration.id ? 'Close details' : 'View details'}
                      </button>
                    </td>
                  </tr>
                );
              })}
              {visibleRegistrations.length === 0 && (
                <tr>
                  <td colSpan="6" className="registration-empty-cell">
                    {eligibleRegistrations.length === 0
                      ? 'There are no registrations yet.'
                      : `No ${statusTab.toLowerCase()} students match this search.`}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {selectedRegistration && (
        <div
          className="registration-details-backdrop"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setSelectedRegistrationId('');
          }}
        >
          <section
            ref={registrationDialogRef}
            className="registration-details-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="registration-details-modal-title"
          >
            <header className="registration-details-modal-header">
              <div>
                <p className="tutor-review-eyebrow">Student record</p>
                <h2 id="registration-details-modal-title">Registration details</h2>
              </div>
              <button
                ref={closeRegistrationDialogRef}
                type="button"
                className="tutor-review-modal-close"
                aria-label="Close registration details"
                onClick={() => setSelectedRegistrationId('')}
              >
                ×
              </button>
            </header>
            <div className="registration-details-modal-content">
              {renderDetails(selectedRegistration)}
            </div>
          </section>
        </div>
      )}
    </section>
  );
}
