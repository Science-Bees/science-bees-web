import { useCallback, useEffect, useMemo, useState } from 'react';
import { CheckCircle, MessageCircle, Printer } from 'lucide-react';
import {
  DEFAULT_PRICING,
  HS_GRADES,
  HS_FREQUENCIES,
  HS_GOALS,
  SUBJECT_COLORS,
} from '@shared/config';
import {
  getRegistrationRenewalToken,
  renewRegistration,
} from '@entities/registration';
import {
  getAcademicTermLabel,
  getAvailableCourseOptions,
} from '@entities/course-offering';
import {
  Button,
  Card,
  HoneypotField,
  ProgressStepper,
  TurnstileWidget,
} from '@shared/ui';

const EMPTY_COURSE_OPTIONS = [];
const EMPTY_ACTIVE_MODULES = [];

function schedulesOverlap(first, second) {
  return first.some((left) => second.some((right) => {
    if (left.day.toLowerCase() !== right.day.toLowerCase()) return false;
    const toMinutes = (time) => {
      const [hours, minutes] = time.split(':').map(Number);
      return hours * 60 + minutes;
    };
    return toMinutes(left.startTime) < toMinutes(right.endTime) &&
      toMinutes(right.startTime) < toMinutes(left.endTime);
  }));
}

function normalizeLevel(value) {
  return String(value || '').trim().replace(/^grade\s+/i, '').toLowerCase();
}

function formatInvoiceDate(value) {
  const date = value ? new Date(value) : null;
  return date && !Number.isNaN(date.getTime())
    ? date.toLocaleDateString('en-ZA')
    : 'Date unavailable';
}

function getInvoiceDeliveryMessage(invoice) {
  const deliveryPhrase = invoice.emailSent ? 'was emailed' : 'is addressed';
  if (invoice.division === 'HS') {
    return `The invoice ${deliveryPhrase} to the parent or guardian at ${invoice.invoiceEmail}, with ${invoice.studentEmail} copied.`;
  }
  if (invoice.invoiceEmail && invoice.invoiceEmail !== invoice.studentEmail) {
    return `The invoice ${deliveryPhrase} to ${invoice.studentEmail}, with ${invoice.invoiceEmail} copied.`;
  }
  return `The invoice ${deliveryPhrase} to ${invoice.studentEmail}.`;
}

function SelectedGroupPicker({
  division,
  selectedSubjects,
  optionsForLevel,
  selectedGroupIds,
  onSelectGroup,
  groupConflictsWithAnotherSelection,
  selectedGroupsOverlap,
}) {
  if (selectedSubjects.length === 0) return null;

  return (
    <fieldset className="registration-group-selection">
      <legend>Choose one class group for each selected subject/module</legend>
      <p className="portal-muted">
        Each group keeps the same tutor and recurring class times. Your request cannot be submitted until a group is selected for every subject. <strong>Please make sure that the times do not clash with one another if 2 or more are selected.</strong>
      </p>
      {selectedSubjects.map((subject) => {
        const option = optionsForLevel.find((item) => item.subject === subject);
        return (
          <div key={subject} className="registration-subject-groups">
            <div
              className="registration-subject-group-options"
              style={{ '--program-art-rgb': SUBJECT_COLORS[division]?.[subject] || '132 107 177' }}
            >
              <h4>{subject}</h4>
              {(option?.groups || []).map((group) => (
                <label
                  key={group.id}
                  className={`registration-group-option${selectedGroupIds[subject] === group.id ? ' is-selected' : ''}`}
                >
                  <input
                    type="radio"
                    name={`group-${subject}`}
                    value={group.id}
                    checked={selectedGroupIds[subject] === group.id}
                    disabled={
                      selectedGroupIds[subject] !== group.id &&
                      groupConflictsWithAnotherSelection(subject, group)
                    }
                    onChange={() => onSelectGroup(subject, group.id)}
                  />
                  <span>
                    <strong>{subject} · Group {group.tier}</strong>
                    {' · '}{getAcademicTermLabel(option?.term)} {option?.academicYear}
                    {' · '}{group.remainingCapacity} place{group.remainingCapacity === 1 ? '' : 's'} left
                    <span className="registration-group-schedule">
                      {group.schedule.map((slot) => `${slot.day} ${slot.startTime}–${slot.endTime}`).join(' · ')}
                    </span>
                  </span>
                </label>
              ))}
              {(option?.groups || []).length === 0 && (
                <p className="portal-form-error">No available groups remain for this subject. Remove it or refresh the offerings.</p>
              )}
            </div>
          </div>
        );
      })}
      {selectedGroupsOverlap && (
        <p className="portal-form-error" role="alert">
          Selected class groups overlap. Choose groups with non-conflicting times.
        </p>
      )}
    </fieldset>
  );
}

export default function RegisterForm({
  division,
  setDivision,
  selectedSubjects,
  setSelectedSubjects,
  pricing,
  companyProfile,
  calculateTotal,
  onRegister,
}) {
  const experimentKey = new URLSearchParams(window.location.search).get('experimentKey') || '';
  const frictionReasonCode = new URLSearchParams(window.location.search).get('frictionReasonCode') || '';
  // Shared Fields
  const [studentName, setStudentName] = useState('');
  const [studentEmail, setStudentEmail] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [marketingOptIn, setMarketingOptIn] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [turnstileToken, setTurnstileToken] = useState('');
  const [turnstileResetKey, setTurnstileResetKey] = useState(0);
  const handleTurnstileVerify = useCallback((token) => setTurnstileToken(token), []);
  const clientAgreementUrl = division === 'UNI'
    ? companyProfile?.universityClientAgreementUrl
    : companyProfile?.highSchoolClientParentAgreementUrl;
  const requiredAgreementName = division === 'UNI'
    ? 'University client agreement'
    : 'High School client-parent agreement';

  // High School Specific Fields
  const [grade, setGrade] = useState(HS_GRADES[0]);
  const [frequency, setFrequency] = useState(HS_FREQUENCIES[0]);
  const [currentLevel, setCurrentLevel] = useState('4');
  const [schoolName, setSchoolName] = useState('');
  const [primaryGoal, setPrimaryGoal] = useState(HS_GOALS[1]);
  const [selectedGroupIds, setSelectedGroupIds] = useState({});
  const [guarantorName, setGuarantorName] = useState('');
  const [guarantorEmail, setGuarantorEmail] = useState('');

  // University Specific Fields
  const [universityLevel, setUniversityLevel] = useState('');
  const [intake, setIntake] = useState(() => {
    const requestedIntake = new URLSearchParams(window.location.search).get('intake')?.toUpperCase();
    return requestedIntake === 'S2' ? 'S2' : 'S1';
  });
  const [renewalToken] = useState(() =>
    new URLSearchParams(window.location.search).get('renewToken') || ''
  );
  const [renewalSource, setRenewalSource] = useState(null);
  const [renewalLoading, setRenewalLoading] = useState(Boolean(renewalToken));
  const [renewalError, setRenewalError] = useState('');
  const [agreedTerms, setAgreedTerms] = useState(false);
  const [courseOptionsResult, setCourseOptionsResult] = useState({ key: '', options: [], error: '' });

  const [confirmedInvoice, setConfirmedInvoice] = useState(null);
  const [invoicePrintError, setInvoicePrintError] = useState('');

  const handlePrintInvoice = () => {
    if (!confirmedInvoice) {
      setInvoicePrintError('Invoice details are unavailable. Please contact Science Bees Admin.');
      return;
    }
    setInvoicePrintError('');
    window.print();
  };

  const handleDivisionChange = (newDiv) => {
    if (renewalToken && newDiv !== 'UNI') return;
    setDivision(newDiv);
    setSelectedSubjects([]);
    setSelectedGroupIds({});
  };

  const handleSubjectToggle = (subject) => {
    const removing = selectedSubjects.includes(subject);
    setSelectedSubjects((current) => removing
      ? current.filter((item) => item !== subject)
      : [...current, subject]);
    setSelectedGroupIds((current) => {
      if (!removing) return current;
      return Object.fromEntries(Object.entries(current).filter(([key]) => key !== subject));
    });
  };

  const handleGroupSelect = (subject, groupId) => {
    setSelectedGroupIds((current) => ({ ...current, [subject]: groupId }));
  };

  useEffect(() => {
    if (!renewalToken) return undefined;
    const controller = new AbortController();
    getRegistrationRenewalToken(renewalToken, controller.signal)
      .then((source) => {
        setRenewalSource(source);
        setDivision('UNI');
        setStudentName(source.studentName || '');
        setStudentEmail(source.studentEmail || '');
        setGuarantorName(source.guarantorName || '');
        setGuarantorEmail(source.invoiceEmail || '');
        setWhatsapp(source.whatsapp || '');
        setUniversityLevel(source.gradeOrYear || '');
        setRenewalError('');
      })
      .catch((error) => {
        if (!controller.signal.aborted) {
          setRenewalError(error.message);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setRenewalLoading(false);
      });
    return () => controller.abort();
  }, [renewalToken, setDivision]);

  const billing = calculateTotal(division, selectedSubjects.length);
  const optionsKey = `${division}:${division === 'HS' ? grade : ''}:${division === 'UNI' ? intake : ''}`;
  const courseOptionsLoading = courseOptionsResult.key !== optionsKey;
  const courseOptions = courseOptionsResult.key === optionsKey
    ? courseOptionsResult.options
    : EMPTY_COURSE_OPTIONS;
  const courseOptionsError = courseOptionsResult.key === optionsKey ? courseOptionsResult.error : '';
  const usingLocalFallback = courseOptions.some((option) => option.isFallback);
  const availableLevels = useMemo(
    () => [...new Set(courseOptions.map((option) => option.gradeOrYear))].sort(),
    [courseOptions],
  );
  const selectedLevel = division === 'HS'
    ? grade
    : availableLevels.includes(universityLevel) ? universityLevel : availableLevels[0] || '';
  const continuingFullYearModules = renewalSource?.activeFullYearModules || EMPTY_ACTIVE_MODULES;
  const optionsForLevel = useMemo(
    () => courseOptions.filter((option) =>
      normalizeLevel(option.gradeOrYear) === normalizeLevel(selectedLevel) &&
      !(option.term === 'FULL_YEAR' && continuingFullYearModules.some((module) =>
        module.subject === option.subject && module.academicYear === option.academicYear
      ))
    ),
    [courseOptions, continuingFullYearModules, selectedLevel],
  );
  const chosenGroups = selectedSubjects
    .map((subject) => ({
      subject,
      group: optionsForLevel
        .find((option) => option.subject === subject)
        ?.groups.find((group) => group.id === selectedGroupIds[subject]),
    }))
    .filter((choice) => choice.group);
  const selectedGroupsOverlap = chosenGroups.some((choice, index) =>
    chosenGroups.slice(index + 1).some((other) =>
      schedulesOverlap(choice.group.schedule, other.group.schedule)
    )
  );
  const continuingFullYearSchedule = continuingFullYearModules.flatMap((module) => module.schedule || []);
  const overlapsContinuingFullYear = chosenGroups.some((choice) =>
    schedulesOverlap(choice.group.schedule, continuingFullYearSchedule)
  );
  const eligibleSubjects = useMemo(
    () => new Set(optionsForLevel.map((option) => option.subject)),
    [optionsForLevel],
  );
  const allGroupsSelected = selectedSubjects.length > 0 && selectedSubjects.every((subject) =>
    optionsForLevel
      .find((option) => option.subject === subject)
      ?.groups.some((group) => group.id === selectedGroupIds[subject])
  ) && !selectedGroupsOverlap;

  const groupConflictsWithAnotherSelection = (subject, group) =>
    chosenGroups.some((choice) =>
      choice.subject !== subject && schedulesOverlap(group.schedule, choice.group.schedule)
    );

  useEffect(() => {
    const controller = new AbortController();
    const key = `${division}:${division === 'HS' ? grade : ''}:${division === 'UNI' ? intake : ''}`;
    getAvailableCourseOptions(
      division,
      division === 'HS' ? grade : '',
      division === 'UNI' ? intake : '',
      controller.signal
    )
      .then((options) => setCourseOptionsResult({ key, options, error: '' }))
      .catch((error) => {
        if (!controller.signal.aborted) {
          setCourseOptionsResult({ key, options: [], error: error.message });
        }
      })
    return () => controller.abort();
  }, [division, grade, intake]);

  const discountDivision = pricing.discountDivision || DEFAULT_PRICING.discountDivision;
  const promotionAppliesToDivision =
    pricing.discountActive && discountDivision === division;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSubmitting) return;
    if (renewalLoading || (renewalToken && !renewalSource)) {
      setSubmitError(renewalError || 'The returning-student registration is still being verified. Please wait.');
      return;
    }
    if (selectedSubjects.length === 0) {
      setSubmitError('Please select at least one subject/module.');
      return;
    }
    if (courseOptionsLoading || courseOptionsError) {
      setSubmitError('Active subjects could not be verified. Please wait for the offering list to load or try again.');
      return;
    }
    if (selectedSubjects.some((subject) => !eligibleSubjects.has(subject))) {
      setSubmitError('One of your selected subjects is no longer available. Review your selections.');
      return;
    }
    if (!allGroupsSelected) {
      setSubmitError('Choose one available group per subject/module and avoid overlapping class times.');
      return;
    }
    if (!companyProfile?.adminWhatsapp) {
      setSubmitError('Company contact details are unavailable. Please refresh the page and try again.');
      return;
    }
    if (!clientAgreementUrl) {
      setSubmitError(
        `The ${requiredAgreementName.toLowerCase()} link is not configured. Please contact Science Bees before registering.`
      );
      return;
    }
    if (division === 'UNI' && !agreedTerms) {
      setSubmitError('Please agree to the Academic Integrity & Tutor Boundaries policy.');
      return;
    }
    setSubmitError('');
    setIsSubmitting(true);
    const honeypotValue = e.currentTarget.elements.namedItem('sb_contact_check')?.value || '';
    const selectedTutorGroups = selectedSubjects.map((subject) => {
      const option = optionsForLevel.find((item) => item.subject === subject);
      const group = option?.groups.find((item) => item.id === selectedGroupIds[subject]);
      return {
        subject,
        tutorGroupId: selectedGroupIds[subject],
        academicYear: option?.academicYear,
        term: option?.term,
        schedule: group?.schedule || [],
      };
    });

    const payload = {
      division,
      studentName: studentName.trim(),
      studentEmail: studentEmail.trim(),
      marketingOptIn,
      honeypotValue,
      turnstileToken,
      ...(experimentKey ? { experimentKey } : {}),
      ...(frictionReasonCode ? { frictionReasonCode } : {}),
      guarantorName: guarantorName.trim(),
      invoiceEmail: guarantorEmail.trim(),
      whatsapp: whatsapp.trim(),
      gradeOrYear: selectedLevel,
      subjects: selectedSubjects,
      ...(division === 'UNI' ? {
        intake,
      } : {}),
      selectedTutorGroups: selectedTutorGroups.map((selection) => ({
        subject: selection.subject,
        tutorGroupId: selection.tutorGroupId,
        academicYear: selection.academicYear,
        term: selection.term,
      })),
      ...(division === 'HS'
        ? { frequency, currentLevel, schoolName: schoolName.trim(), primaryGoal }
        : {}),
    };

    try {
      const record = renewalToken
        ? await renewRegistration({
            token: renewalToken,
            honeypotValue,
            turnstileToken,
            selectedTutorGroups: payload.selectedTutorGroups,
          })
        : await onRegister(payload);
      setConfirmedInvoice({
        ...record,
        createdAtUtc: record.createdAtUtc || new Date().toISOString(),
        packageAmount: record.packageAmount ?? billing.packageTotal,
        additionalAmount: record.additionalAmount ?? billing.addOnTotal,
        discountAmount: record.discountAmount ?? billing.discountAmount,
        discountApplied: record.discountApplied ??
          (billing.discountAmount > 0 ? pricing.discountName : null),
        selectedTutorGroups,
      });
      setStudentName('');
      setStudentEmail('');
      setWhatsapp('');
      setSelectedSubjects([]);
      setSelectedGroupIds({});
      setSchoolName('');
      setGuarantorName('');
      setGuarantorEmail('');
      setAgreedTerms(false);
    } catch (error) {
      setSubmitError(error.message);
    } finally {
      setTurnstileToken('');
      setTurnstileResetKey((current) => current + 1);
      setIsSubmitting(false);
    }
  };

  const buildAdminRequestLink = (inv) => {
    const msg =
      `Hi ${companyProfile?.companyName || 'Science Bees'} Admin, I would like to request tutoring. Please confirm availability and next steps before I make payment.\n\n` +
      `• Request reference: ${inv.paymentReference || inv.id}\n` +
      `• Student: ${inv.studentName}\n` +
      `• Student email: ${inv.studentEmail}\n` +
      `• WhatsApp: ${inv.whatsapp}\n` +
      `• Email for follow-up: ${inv.invoiceEmail}\n` +
      `• Division and level: ${inv.division} · ${inv.gradeOrYear}\n` +
      `• Subjects: ${inv.subjects.join(', ')}\n` +
      (inv.frequency ? `• Preferred frequency: ${inv.frequency}\n` : '') +
      (inv.selectedTutorGroups?.length
        ? `• Selected classes: ${inv.selectedTutorGroups.map((selection) => `${selection.subject} · ${getAcademicTermLabel(selection.term)} ${selection.academicYear} (${(selection.schedule || []).map((slot) => `${slot.day} ${slot.startTime}-${slot.endTime}`).join(', ')})`).join('; ')}\n`
        : '') +
      `• Monthly quote: R${inv.totalAmount}\n` +
      `Please confirm the payment instructions. I will send proof of payment after I have paid.`;
    return `https://wa.me/${companyProfile.adminWhatsapp.replace(/\D/g, '')}?text=${encodeURIComponent(msg)}`;
  };

  return (
    <section id="register" className="section" style={{ background: 'var(--bg-subtle)' }}>
      <div className="container">
        <div className="registration-intro">
          <p className="section-kicker">05 / Your next step</p>
          <h2 className="section-title">Build a plan that starts with your goals.</h2>
          <p>
            Choose a division and subjects to see a live monthly quote. After registration, your invoice is emailed to the correct billing contact.
          </p>
        </div>

        {confirmedInvoice ? (
          <>
          <Card className="registration-confirmation" as="section">
            <div className="registration-confirmation-heading">
              <CheckCircle size={28} />
              <h3>Your invoice is ready</h3>
            </div>
            <p className={confirmedInvoice.emailSent || confirmedInvoice.emailPending
              ? 'registration-email-status'
              : 'registration-email-status is-error'} role={confirmedInvoice.emailSent || confirmedInvoice.emailPending ? 'status' : 'alert'}>
              {confirmedInvoice.emailSent
                ? getInvoiceDeliveryMessage(confirmedInvoice)
                : confirmedInvoice.emailPending
                  ? `Your invoice is ready to print. The invoice email is queued. ${getInvoiceDeliveryMessage(confirmedInvoice)}`
                : confirmedInvoice.emailError || `Your registration was saved, but we could not send the invoice email. Please contact ${companyProfile?.companyName || 'Science Bees'} Admin.`}
            </p>
            <ProgressStepper
              steps={['Request received', 'Confirm availability with Admin', 'Pay and send proof']}
              current={1}
            />
            <section className="registration-next-steps" aria-labelledby="registration-next-steps-title">
              <h4 id="registration-next-steps-title">What happens next?</h4>
              <ol>
                <li>Send the request to Admin and confirm your selected classes are available.</li>
                <li>Wait for payment instructions before paying the invoice.</li>
                <li>After payment, send proof to Admin so your subscription and class links can be activated.</li>
              </ol>
            </section>

            <div className="registration-print-invoice">
              <header className="registration-invoice-header">
                <div>
                  <p className="registration-invoice-brand">{companyProfile?.companyName || 'Science Bees'}</p>
                  <p>{companyProfile?.legalName || ''}</p>
                  <p>Reg: {companyProfile?.registrationNumber || ''} · WhatsApp: {companyProfile?.adminWhatsapp || ''}</p>
                </div>
                <h3>TAX INVOICE</h3>
              </header>
              <div className="registration-invoice-meta">
                <p><strong>Invoice No:</strong> {confirmedInvoice.id}</p>
                <p><strong>Date:</strong> {formatInvoiceDate(confirmedInvoice.createdAtUtc || confirmedInvoice.createdAt)}</p>
              </div>
              <h4>Billed to</h4>
              {confirmedInvoice.invoiceEmail !== confirmedInvoice.studentEmail && (
                <p><strong>Parent / guardian:</strong> {confirmedInvoice.guarantorName || 'Parent or guardian'} · {confirmedInvoice.invoiceEmail}</p>
              )}
              <p><strong>Student:</strong> {confirmedInvoice.studentName} · {confirmedInvoice.studentEmail}</p>
              <p><strong>Division / level:</strong> {confirmedInvoice.division} · {confirmedInvoice.gradeOrYear}</p>
              <p><strong>Subjects / modules:</strong> {(confirmedInvoice.selectedTutorGroups || [])
                .map((selection) => `${selection.subject} · ${getAcademicTermLabel(selection.term)} ${selection.academicYear}`)
                .join('; ') || confirmedInvoice.subjects.join(', ')}</p>
              <p><strong>Selected class times:</strong> {(confirmedInvoice.selectedTutorGroups || [])
                .map((selection) => `${selection.subject} · ${(selection.schedule || []).map((slot) => `${slot.day} ${slot.startTime}–${slot.endTime}`).join(', ')}`)
                .join('; ')}</p>
              <table className="registration-invoice-lines">
                <tbody>
                  <tr><td>Monthly {confirmedInvoice.division === 'HS' ? 'group session' : 'module'} subscription</td><td>R{Number(confirmedInvoice.packageAmount).toFixed(2)}</td></tr>
                  {confirmedInvoice.additionalAmount > 0 && (
                    <tr><td>Additional subjects</td><td>R{Number(confirmedInvoice.additionalAmount).toFixed(2)}</td></tr>
                  )}
                  {confirmedInvoice.discountAmount > 0 && (
                    <tr><td>{confirmedInvoice.discountApplied}</td><td>−R{Number(confirmedInvoice.discountAmount).toFixed(2)}</td></tr>
                  )}
                  <tr className="registration-invoice-total"><th>Total due</th><th>R{Number(confirmedInvoice.totalAmount).toFixed(2)}</th></tr>
                </tbody>
              </table>
              <h4>Banking details for EFT</h4>
              <p>{companyProfile?.bankName} · Account Name: {companyProfile?.bankAccountName} · Account No: {companyProfile?.bankAccountNumber} · Branch Code: {companyProfile?.bankBranchCode}</p>
              <p><strong>Payment reference:</strong> {confirmedInvoice.paymentReference || confirmedInvoice.id}</p>
              <p>Please send proof of payment to {companyProfile?.adminWhatsapp} to activate your subscription and receive your class links.</p>
            </div>

            <div className="registration-print-actions">
              {companyProfile?.adminWhatsapp && (
                <a href={buildAdminRequestLink(confirmedInvoice)} target="_blank" rel="noreferrer" className="btn registration-whatsapp-button">
                  <MessageCircle size={18} /> Send request to Admin WhatsApp
                </a>
              )}
              <Button type="button" variant="secondary" onClick={handlePrintInvoice}>
                <Printer size={18} /> Print invoice
              </Button>
              <Button type="button" variant="primary" onClick={() => setConfirmedInvoice(null)}>
                Start another request
              </Button>
            </div>
            </Card>
            {invoicePrintError && <p className="registration-email-status is-error" role="alert">{invoicePrintError}</p>}
            <p className="registration-whatsapp-note">
              The WhatsApp message opens as a draft. Check its details and press Send to contact the team. Confirm availability with Admin before paying.
            </p>
          </>
        ) : (
          <div className="grid-2 registration-layout">
            <Card as="form" className="registration-form" onSubmit={handleSubmit}>
              <HoneypotField />
              {/* HS / UNI Division Switcher */}
              <div className="registration-division-switcher">
                <Button
                  type="button"
                  variant={division === 'HS' ? 'primary' : 'secondary'}
                  className="registration-division-option"
                  fullWidth
                  onClick={() => handleDivisionChange('HS')}
                  disabled={Boolean(renewalToken)}
                >
                  High School (Grades 10–12)
                </Button>
                <Button
                  type="button"
                  variant={division === 'UNI' ? 'primary' : 'secondary'}
                  className="registration-division-option"
                  fullWidth
                  onClick={() => handleDivisionChange('UNI')}
                >
                  University
                </Button>
              </div>

              {renewalToken && (
                <p className={renewalError ? 'portal-form-error' : 'portal-form-message'} role={renewalError ? 'alert' : 'status'}>
                  {renewalError
                    ? `This renewal link could not be verified: ${renewalError}`
                    : renewalLoading
                      ? 'Verifying your previous registration…'
                      : 'Returning student · details were pre-filled from your previous registration. Full-year modules remain active and are excluded from this invoice.'}
                </p>
              )}

              <div>
                <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.3rem' }}>
                  Full Name * <span style={{ fontWeight: 400, color: 'var(--text-muted)' }}>(as written on your ID)</span>
                </label>
                <input type="text" required autoComplete="name" placeholder="Student's full name" value={studentName} onChange={(e) => setStudentName(e.target.value)} style={{ width: '100%', padding: '0.65rem', border: '1px solid var(--border-hairline)' }} />
                <small className="registration-field-hint">Enter the name that should appear on the registration and invoice.</small>
              </div>

              <div className="grid-2" style={{ gap: '1rem' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.3rem' }}>Student Email *</label>
                  <input type="email" required autoComplete="email" placeholder="name@example.com" value={studentEmail} onChange={(e) => setStudentEmail(e.target.value)} style={{ width: '100%', padding: '0.65rem', border: '1px solid var(--border-hairline)' }} />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.3rem' }}>WhatsApp Number *</label>
                  <input type="tel" required inputMode="tel" autoComplete="tel" placeholder="e.g. 061 370 3836" value={whatsapp} onChange={(e) => setWhatsapp(e.target.value)} style={{ width: '100%', padding: '0.65rem', border: '1px solid var(--border-hairline)' }} />
                  <small className="registration-field-hint">Use the mobile number Admin can message on WhatsApp.</small>
                </div>
              </div>

              {division === 'HS' ? (
                <>
                  <div className="grid-2" style={{ gap: '1rem' }}>
                    <div>
                      <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.3rem' }}>Grade *</label>
                      <select value={grade} onChange={(e) => {
                        setGrade(e.target.value);
                        setSelectedSubjects([]);
                        setSelectedGroupIds({});
                      }} style={{ width: '100%', padding: '0.65rem', border: '1px solid var(--border-hairline)', background: 'var(--color-surface)' }}>
                        {HS_GRADES.map((g) => <option key={g} value={g}>{g}</option>)}
                      </select>
                    </div>
                    <div>
                      <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.3rem' }}>School Name *</label>
                      <input type="text" required value={schoolName} onChange={(e) => setSchoolName(e.target.value)} style={{ width: '100%', padding: '0.65rem', border: '1px solid var(--border-hairline)' }} />
                    </div>
                  </div>

                  <div>
                    <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.4rem' }}>
                      Subject Needed * (standard: 1 R{pricing.hs1Subject} | 2 R{pricing.hs2Subjects} | first 3 R{pricing.hs3PlusSubjects}; each extra: R{pricing.hsExtraSubjectPrice}
                      {promotionAppliesToDivision && division === 'HS'
                        ? ` · HS promo: 2 for R${Math.min(Number(pricing.hs2Subjects), Number(pricing.hs2PromotionPrice))} | first 3 for R${Math.min(Number(pricing.hs3PlusSubjects), Number(pricing.hs3PromotionPrice))}`
                        : ''})
                    </label>
                    {promotionAppliesToDivision && division === 'HS' && (
                      <p className="subject-selection-note is-promo" role="note">
                        {`Selection order matters: the first 2 subjects you click make the R${Math.min(Number(pricing.hs2Subjects), Number(pricing.hs2PromotionPrice))} bundle; if you choose 3, those first 3 make the R${Math.min(Number(pricing.hs3PlusSubjects), Number(pricing.hs3PromotionPrice))} bundle. One subject stays R${pricing.hs1Subject}; each later subject is R${pricing.hsExtraSubjectPrice}.`}
                      </p>
                    )}
                    <div className="grid-2" style={{ gap: '0.45rem' }}>
                      {optionsForLevel.map((option) => (
                        <label key={option.subject} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: eligibleSubjects.has(option.subject) ? 'pointer' : 'not-allowed', fontSize: '0.9rem', opacity: eligibleSubjects.has(option.subject) ? 1 : 0.55 }}>
                          <input
                            type="checkbox"
                            checked={selectedSubjects.includes(option.subject)}
                            disabled={!eligibleSubjects.has(option.subject)}
                            onChange={() => handleSubjectToggle(option.subject)}
                          />
                          <span>{option.subject} <small className="badge badge-purple">{getAcademicTermLabel(option.term)} · {option.academicYear}</small></span>
                        </label>
                      ))}
                    </div>
                    {optionsForLevel.length === 0 && !courseOptionsLoading && (
                      <p className="portal-muted">No active tutor groups are currently available for this grade.</p>
                    )}
                  </div>

                  <SelectedGroupPicker
                    division={division}
                    selectedSubjects={selectedSubjects}
                    optionsForLevel={optionsForLevel}
                    selectedGroupIds={selectedGroupIds}
                    onSelectGroup={handleGroupSelect}
                    groupConflictsWithAnotherSelection={groupConflictsWithAnotherSelection}
                    selectedGroupsOverlap={selectedGroupsOverlap}
                  />
                  <div className="grid-2" style={{ gap: '1rem' }}>
                    <div>
                      <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.3rem' }}>Preferred Frequency *</label>
                      <select value={frequency} onChange={(e) => setFrequency(e.target.value)} style={{ width: '100%', padding: '0.65rem', border: '1px solid var(--border-hairline)', background: 'var(--color-surface)' }}>
                        {HS_FREQUENCIES.map((f) => <option key={f} value={f}>{f}</option>)}
                      </select>
                    </div>
                    <div>
                      <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.3rem' }}>Primary Goal *</label>
                      <select value={primaryGoal} onChange={(e) => setPrimaryGoal(e.target.value)} style={{ width: '100%', padding: '0.65rem', border: '1px solid var(--border-hairline)', background: 'var(--color-surface)' }}>
                        {HS_GOALS.map((g) => <option key={g} value={g}>{g}</option>)}
                      </select>
                    </div>
                  </div>

                  <div>
                    <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.35rem' }}>
                      Current Grade on Subjects * (1 = Fail, 7 = Distinction)
                    </label>
                    <div style={{ display: 'flex', gap: '0.65rem', flexWrap: 'wrap' }}>
                      {['1', '2', '3', '4', '5', '6', '7'].map((lvl) => (
                        <label key={lvl} style={{ display: 'flex', alignItems: 'center', gap: '0.3rem', cursor: 'pointer' }}>
                          <input type="radio" name="currentLevel" value={lvl} checked={currentLevel === lvl} onChange={(e) => setCurrentLevel(e.target.value)} />
                          <span>{lvl}</span>
                        </label>
                      ))}
                    </div>
                  </div>

                  <div className="grid-2" style={{ gap: '1rem' }}>
                    <div>
                      <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.3rem' }}>Parent / guardian full name *</label>
                      <input type="text" required autoComplete="name" value={guarantorName} onChange={(e) => setGuarantorName(e.target.value)} style={{ width: '100%', padding: '0.65rem', border: '1px solid var(--border-hairline)' }} />
                    </div>
                    <div>
                      <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.3rem' }}>Parent / guardian email *</label>
                      <input type="email" required autoComplete="email" value={guarantorEmail} onChange={(e) => setGuarantorEmail(e.target.value)} style={{ width: '100%', padding: '0.65rem', border: '1px solid var(--border-hairline)' }} />
                    </div>
                  </div>
                </>
              ) : (
                <>
                  <div>
                    <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.4rem' }}>
                      Intake *
                    </label>
                    <select
                      required
                      value={intake}
                      disabled={Boolean(renewalToken)}
                      onChange={(event) => {
                        setIntake(event.target.value);
                        setSelectedSubjects([]);
                        setSelectedGroupIds({});
                      }}
                      style={{ width: '100%', padding: '0.65rem', border: '1px solid var(--border-hairline)', background: 'var(--color-surface)' }}
                    >
                      <option value="S1">Semester 1</option>
                      <option value="S2">Semester 2</option>
                    </select>
                  </div>

                  {continuingFullYearModules.length > 0 && (
                    <div className="portal-card" role="status">
                      <strong>Continuing Full-Year modules · not included in this invoice</strong>
                      <ul className="invoice-items">
                        {continuingFullYearModules.map((module) => (
                          <li key={`${module.tutorGroupId}-${module.academicYear}`}>
                            <span>
                              {module.subject} · {getAcademicTermLabel(module.term)} {module.academicYear}
                              {' · '}{module.tutorName}
                              {module.schedule?.length
                                ? ` · ${module.schedule.map((slot) => `${slot.day} ${slot.startTime}–${slot.endTime}`).join(', ')}`
                                : ''}
                            </span>
                            <span>Active</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  <div>
                    <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.4rem' }}>
                      University level *
                    </label>
                    <select
                      required
                      value={universityLevel}
                      onChange={(event) => {
                        setUniversityLevel(event.target.value);
                        setSelectedSubjects([]);
                        setSelectedGroupIds({});
                      }}
                      style={{ width: '100%', padding: '0.65rem', border: '1px solid var(--border-hairline)', background: 'var(--color-surface)' }}
                    >
                      {availableLevels.map((level) => <option key={level} value={level}>{level}</option>)}
                    </select>
                    <p className="portal-muted">Only levels and modules with an active tutor group and available capacity are listed.</p>
                  </div>

                  <div>
                    <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.4rem' }}>
                      Select available modules * (R{pricing.uniPerModule} per module/month)
                    </label>
                    <div className="grid-2" style={{ gap: '0.5rem' }}>
                      {optionsForLevel.map((option) => (
                        <label key={`${option.subject}-${option.academicYear}-${option.term}`} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: eligibleSubjects.has(option.subject) ? 'pointer' : 'not-allowed', opacity: eligibleSubjects.has(option.subject) ? 1 : 0.55 }}>
                          <input
                            type="checkbox"
                            checked={selectedSubjects.includes(option.subject)}
                            disabled={!eligibleSubjects.has(option.subject)}
                            onChange={() => handleSubjectToggle(option.subject)}
                          />
                          <span>{option.subject} <small className="badge badge-purple">{getAcademicTermLabel(option.term)} · {option.academicYear}</small></span>
                        </label>
                      ))}
                    </div>
                    {optionsForLevel.length === 0 && !courseOptionsLoading && (
                      <p className="portal-muted">No active tutor groups are currently available for this level.</p>
                    )}
                  </div>

                  <SelectedGroupPicker
                    division={division}
                    selectedSubjects={selectedSubjects}
                    optionsForLevel={optionsForLevel}
                    selectedGroupIds={selectedGroupIds}
                    onSelectGroup={handleGroupSelect}
                    groupConflictsWithAnotherSelection={groupConflictsWithAnotherSelection}
                    selectedGroupsOverlap={selectedGroupsOverlap}
                  />
                  {overlapsContinuingFullYear && (
                    <p className="portal-form-error" role="status">
                      One or more selected Semester 2 groups overlap with a continuing Full-Year module. Review the timetable before submitting.
                    </p>
                  )}

                  <div className="grid-2" style={{ gap: '1rem' }}>
                    <div>
                      <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.3rem' }}>Parent / guardian full name (optional)</label>
                      <input type="text" autoComplete="name" value={guarantorName} onChange={(e) => setGuarantorName(e.target.value)} style={{ width: '100%', padding: '0.65rem', border: '1px solid var(--border-hairline)' }} />
                    </div>
                    <div>
                      <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.3rem' }}>Parent / guardian email (optional)</label>
                      <input type="email" autoComplete="email" value={guarantorEmail} onChange={(e) => setGuarantorEmail(e.target.value)} style={{ width: '100%', padding: '0.65rem', border: '1px solid var(--border-hairline)' }} />
                    </div>
                  </div>

                  <label style={{ display: 'flex', alignItems: 'flex-start', gap: '0.6rem', fontSize: '0.85rem', color: 'var(--text-muted)', cursor: 'pointer' }}>
                    <input type="checkbox" required checked={agreedTerms} onChange={(e) => setAgreedTerms(e.target.checked)} style={{ marginTop: '0.25rem' }} />
                    <span>
                      I acknowledge the <strong>Academic Integrity</strong> policy (tutors do not complete graded assignments/exams) and <strong>Tutor Boundaries</strong> (all communication stays inside the official Private Module Hive).
                    </span>
                  </label>
                </>
              )}

              <label style={{ display: 'flex', alignItems: 'flex-start', gap: '0.6rem', fontSize: '0.85rem', color: 'var(--text-muted)', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={marketingOptIn}
                  onChange={(event) => setMarketingOptIn(event.target.checked)}
                  style={{ marginTop: '0.25rem' }}
                />
                <span>
                  I agree to receive Science Bees updates and promotional messages. This consent is optional and can be withdrawn at any time.
                </span>
              </label>

              {(courseOptionsLoading || renewalLoading) && <p className="portal-muted" role="status">Loading active subjects and modules…</p>}
              {courseOptionsError && <p className="portal-form-error" role="alert">{courseOptionsError}</p>}
              {usingLocalFallback && (
                <p className="portal-muted" role="status">
                  The API is unreachable, so the built-in subject list is shown. Tutor-group availability must be restored before registration can be submitted.
                </p>
              )}
              {companyProfile && !companyProfile.adminWhatsapp && (
                <p className="portal-form-error" role="alert">
                  Company contact details are unavailable. Registration cannot be submitted until an Admin WhatsApp contact is configured.
                </p>
              )}
              {companyProfile && !clientAgreementUrl && (
                <p className="portal-form-error" role="alert">
                  The {requiredAgreementName.toLowerCase()} link has not been configured. Registration cannot be submitted yet.
                </p>
              )}
              <TurnstileWidget onVerify={handleTurnstileVerify} resetKey={turnstileResetKey} />
              {submitError && <p className="portal-form-error" role="alert">{submitError}</p>}
              <Button
                type="submit"
                variant="primary"
                size="lg"
                fullWidth
                className="registration-submit"
                disabled={isSubmitting || courseOptionsLoading || renewalLoading || Boolean(renewalError) || !allGroupsSelected || !companyProfile?.adminWhatsapp || !clientAgreementUrl}
                loading={isSubmitting}
              >
                {isSubmitting ? 'Saving request…' : courseOptionsLoading || renewalLoading ? 'Loading available groups…' : 'Save my request'}
              </Button>
            </Card>

            {/* Sticky Live Invoice Summary */}
            <aside className="invoice-summary">
              <p className="invoice-summary-kicker">
                Live Monthly Quote
              </p>
              <h3 className="invoice-summary-title">
                {division === 'HS' ? `High School (${grade})` : 'University First-Year'}
              </h3>

              {promotionAppliesToDivision && (
                <div className="invoice-promotion">
                  {division === 'HS'
                    ? `${pricing.discountName}: 2 subjects R${Math.min(Number(pricing.hs2Subjects), Number(pricing.hs2PromotionPrice))} and the first 3 R${Math.min(Number(pricing.hs3PlusSubjects), Number(pricing.hs3PromotionPrice))}. One subject and extras remain full price.`
                    : `${pricing.discountName}: ${pricing.discountPercent}% off UNI modules.`}
                </div>
              )}
              {pricing.discountActive && discountDivision !== division && (
                <p className="invoice-ineligible">
                  The active promotion applies to {discountDivision === 'HS' ? 'High School' : 'University'} registrations, not this quote.
                </p>
              )}

              {selectedSubjects.length === 0 ? (
                <p className="invoice-empty">Select subjects/modules on the left to see your monthly total.</p>
              ) : (
                <ul className="invoice-items">
                  {selectedSubjects.map((sub, index) => (
                    <li key={sub}>
                      <span>{sub}</span>
                      <span>
                        {division === 'HS' && index >= 3
                          ? `Add-on · R${pricing.hsExtraSubjectPrice}`
                          : division === 'UNI'
                            ? `R${pricing.uniPerModule}`
                            : 'In bundle'}
                      </span>
                    </li>
                  ))}
                </ul>
              )}

              {selectedSubjects.length > 0 && (
                <div className="invoice-breakdown">
                  <div>
                    <span>
                      {division === 'HS'
                        ? selectedSubjects.length > 3 ? 'First 3 subject bundle' : `${selectedSubjects.length}-subject bundle`
                        : `Modules (${selectedSubjects.length} × R${pricing.uniPerModule})`}
                    </span>
                    <strong>R{billing.packageTotal}</strong>
                  </div>
                  {billing.addOnCount > 0 && (
                    <div>
                      <span>Extra subjects ({billing.addOnCount} × R{pricing.hsExtraSubjectPrice}, not discounted)</span>
                      <strong>R{billing.addOnTotal}</strong>
                    </div>
                  )}
                  {billing.discountAmount > 0 && (
                    <div>
                      <span>
                        {division === 'HS'
                          ? `${pricing.discountName} (HS bundle saving)`
                          : `${pricing.discountName} (${pricing.discountPercent}% off)`}
                      </span>
                      <strong>−R{billing.discountAmount}</strong>
                    </div>
                  )}
                </div>
              )}

              {billing.discountAmount > 0 && (
                <p className="invoice-savings">
                  You save <strong>R{billing.discountAmount} / month</strong>
                </p>
              )}

              <div className="invoice-total">
                <span>Total Monthly</span>
                <span>R{billing.finalTotal}</span>
              </div>
            </aside>
          </div>
        )}
      </div>
    </section>
  );
}