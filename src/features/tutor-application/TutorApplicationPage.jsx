import { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, Send } from 'lucide-react';
import { HS_GRADES } from '@shared/config';
import { submitTutorApplication } from '@entities/tutor-application';
import { getTutorApplicationCourseOptions } from '@entities/course-offering';
import { HoneypotField, Logo, ProgressStepper, TurnstileWidget } from '@shared/ui';
import styles from './TutorApplicationPage.module.css';

const maxCvSize = 5 * 1024 * 1024;

function getSubmissionErrorMessage(error) {
  if (error.status === 413) {
    return 'The application request was too large. Make sure your PDF CV is 5 MB or smaller.';
  }
  if (error.status === 429) {
    return 'Too many applications have been submitted from this connection. Please wait a few minutes and try again.';
  }
  if (error.status >= 500) {
    return 'The application could not be saved right now. Please try again later.';
  }
  return error.message || 'The application could not be submitted. Please try again.';
}

async function encodeCv(file) {
  if (file.size > maxCvSize) {
    throw new Error('The CV must be 5 MB or smaller.');
  }

  const bytes = new Uint8Array(await file.arrayBuffer());
  if (new TextDecoder().decode(bytes.subarray(0, 5)) !== '%PDF-') {
    throw new Error('Upload a valid PDF CV.');
  }

  let binary = '';
  for (let offset = 0; offset < bytes.length; offset += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + 0x8000));
  }

  return {
    fileName: file.name,
    dataBase64: btoa(binary),
  };
}

export default function TutorApplicationPage({ onBack }) {
  const [subjects, setSubjects] = useState([]);
  const [division, setDivision] = useState('HS');
  const [offeringsResult, setOfferingsResult] = useState({
    division: '',
    offerings: [],
    error: '',
    usingLocalFallback: false,
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [application, setApplication] = useState(null);
  const [turnstileToken, setTurnstileToken] = useState('');
  const [turnstileResetKey, setTurnstileResetKey] = useState(0);
  const handleTurnstileVerify = useCallback((token) => setTurnstileToken(token), []);

  useEffect(() => {
    const controller = new AbortController();
    getTutorApplicationCourseOptions(division, controller.signal)
      .then((options) => {
        if (controller.signal.aborted) return;
        const subjectsForDivision = options;
        setOfferingsResult({
          division,
          offerings: subjectsForDivision,
          error: '',
          usingLocalFallback: options.some((option) => option.isFallback),
        });
        setSubjects((selected) => selected.filter((offeringId) =>
          subjectsForDivision.some((offering) => offering.offeringId === offeringId)
        ));
      })
      .catch((loadError) => {
        if (!controller.signal.aborted) {
          setOfferingsResult({
            division,
            offerings: [],
            error: loadError.message,
            usingLocalFallback: false,
          });
        }
      });
    return () => controller.abort();
  }, [division]);

  const offeringsLoading = offeringsResult.division !== division;
  const availableOfferings = offeringsLoading ? [] : offeringsResult.offerings;
  const offeringsError = offeringsLoading ? '' : offeringsResult.error;
  const usingLocalFallback = !offeringsLoading && offeringsResult.usingLocalFallback;

  const toggleSubject = (offeringId) => {
    setSubjects((selected) => selected.includes(offeringId)
      ? selected.filter((item) => item !== offeringId)
      : [...selected, offeringId]);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (offeringsLoading || offeringsError) {
      setError(offeringsError || 'Wait for the subject and module list to load before submitting.');
      return;
    }
    if (subjects.length === 0) {
      setError('Select at least one subject or module.');
      return;
    }

    const form = event.currentTarget;
    const formData = new FormData(form);
    const honeypotValue = formData.get('sb_contact_check') || '';
    const cvFile = form.elements.namedItem('cv')?.files?.[0];
    if (!cvFile) {
      setError('Upload a PDF CV.');
      return;
    }

    setError('');
    setApplication(null);
    setSaving(true);

    try {
      const cv = await encodeCv(cvFile);
      const savedApplication = await submitTutorApplication({
        firstName: String(formData.get('firstName') || '').trim(),
        surname: String(formData.get('surname') || '').trim(),
        email: String(formData.get('email') || '').trim(),
        phone: String(formData.get('phone') || '').trim(),
        occupation: String(formData.get('occupation') || '').trim(),
        division,
        courseOfferingIds: subjects,
        cv,
        honeypotValue,
        turnstileToken,
      });
      setApplication(savedApplication);
      setSubjects([]);
      setDivision('HS');
      form.reset();
    } catch (submitError) {
      setError(getSubmissionErrorMessage(submitError));
    } finally {
      setTurnstileToken('');
      setTurnstileResetKey((current) => current + 1);
      setSaving(false);
    }
  };

  return (
    <main className={styles.applicationPage}>
      <header className={styles.applicationHeader}>
        <a
          href="/"
          className={styles.applicationBrand}
          onClick={(event) => {
            event.preventDefault();
            onBack();
          }}
        >
          <Logo variant="official" size={44} />
          <span>Science Bees · Tutor applications</span>
        </a>
        <button
          type="button"
          className={styles.applicationBack}
          onClick={onBack}
        >
          <ArrowLeft size={16} /> Public website
        </button>
      </header>

      <div className={styles.applicationContent}>
        <section className={styles.applicationIntro}>
          <p className={styles.applicationKicker}>Join the hive</p>
          <h1>Tutor application</h1>
          <p>
            We’re glad you’re considering joining Science Bees High School. Share your contact details,
            current university or occupation, and the subjects you are prepared to teach.
          </p>
          <p className={styles.applicationResponseNote}>
            Applications are reviewed by the team. If you have not heard back within 14 days, your
            application may not have been successful or may be reserved.
          </p>
        </section>

        <section className={styles.applicationGuide} aria-labelledby="application-guide-title">
          <h2 id="application-guide-title">Understand the tutor role</h2>
          <ul>
            <li>Standard tutor share is 85% of group subscription revenue; the company retains 15%.</li>
            <li>Sessions are one hour long, and tutors are expected to host at least eight sessions per month.</li>
            <li>Prepare structured lessons, communicate through official channels, and promptly report concerns to Admin.</li>
            <li>Student information is confidential. Do not privately message students or share their details.</li>
          </ul>
          <p>These are highlights only; the full responsibility guide and formal agreement take precedence.</p>
        </section>

        <form className={styles.applicationForm} onSubmit={handleSubmit}>
          <HoneypotField />
          <h2>Start your application</h2>
          <label className={styles.formField} htmlFor="application-first-name">
            <span>First name</span>
            <input id="application-first-name" name="firstName" autoComplete="given-name" maxLength={80} placeholder="e.g. Amina" required />
          </label>
          <label className={styles.formField} htmlFor="application-surname">
            <span>Surname</span>
            <input id="application-surname" name="surname" autoComplete="family-name" maxLength={80} placeholder="Your family name" required />
          </label>
          <label className={styles.formField} htmlFor="application-email">
            <span>Email address</span>
            <input id="application-email" name="email" type="email" autoComplete="email" maxLength={254} placeholder="name@example.com" required />
          </label>
          <label className={styles.formField} htmlFor="application-phone">
            <span>Phone number</span>
            <input id="application-phone" name="phone" type="tel" autoComplete="tel" inputMode="tel" maxLength={40} placeholder="e.g. 082 123 4567" required />
          </label>
          <label className={styles.formField} htmlFor="application-occupation">
            <span>Current university or occupation</span>
            <input id="application-occupation" name="occupation" maxLength={160} placeholder="University, qualification, or current role" required />
          </label>
          <label className={styles.formField} htmlFor="application-cv">
            <span>CV (PDF, max 5 MB)</span>
            <input id="application-cv" name="cv" type="file" accept=".pdf,application/pdf" required />
          </label>

          <label className={styles.formField} htmlFor="application-division">
            <span>Area of interest</span>
            <select
              id="application-division"
              value={division}
              onChange={(event) => {
                setDivision(event.target.value);
                setSubjects([]);
              }}
            >
              <option value="HS">High School</option>
              <option value="UNI">University</option>
            </select>
          </label>

          <fieldset className={styles.applicationSubjects}>
            <legend>{division === 'HS' ? 'Subjects you can teach' : 'Modules you can teach'}</legend>
            {division === 'HS' && (
              <p>Select any subjects you are qualified and willing to teach.</p>
            )}
            <div className={styles.subjectOptions}>
              {availableOfferings.map((offering, index) => (
                <label key={offering.offeringId || `${offering.code}-${offering.gradeOrYear}-${index}`}>
                  <input
                    type="checkbox"
                    checked={subjects.includes(offering.offeringId)}
                    disabled={!offering.offeringId}
                    onChange={() => toggleSubject(offering.offeringId)}
                  />
                  {offering.name || offering.subject}
                  {offering.offeringId && (
                    <small> · {offering.gradeOrYear} · {offering.academicYear}</small>
                  )}
                </label>
              ))}
            </div>
            {!offeringsLoading && !offeringsError && availableOfferings.length === 0 && (
              <p className={styles.applicationLevelNote}>
                No active {division === 'HS' ? 'subjects' : 'modules'} are currently available.
              </p>
            )}
            {division === 'HS' && (
              <p className={styles.applicationLevelNote}>High School levels: {HS_GRADES.join(', ')}.</p>
            )}
            {division === 'UNI' && (
              <p className={styles.applicationLevelNote}>Choose from active University modules.</p>
            )}
          </fieldset>

          {offeringsLoading && (
            <p className={styles.applicationLevelNote} role="status">
              Loading active subjects and modules…
            </p>
          )}
          {offeringsError && <p className={styles.applicationSubmitError} role="alert">{offeringsError}</p>}
          {usingLocalFallback && (
            <p className={styles.applicationLevelNote} role="status">
              The API is unreachable, so the built-in subject list is shown.
            </p>
          )}
          <p className={styles.applicationPrivacyNote}>
            This application and CV are sent securely to the Science Bees API for Academic Head review.
            Do not submit ID or bank details.
          </p>
          {error && <p className={styles.applicationSubmitError} role="alert">{error}</p>}
          {application && (
            <section className={styles.applicationSubmitStatus} role="status" aria-live="polite">
              <h3>Application received</h3>
              <p>{application.message}{application.id ? ` Reference: ${application.id}` : ''}</p>
              <ProgressStepper
                steps={['Application received', 'Academic team review', 'Email update']}
                current={1}
              />
              <h4>What happens next?</h4>
              <p>
                The Academic team will review your details and contact you by email. If you have not
                heard back within 14 days, the application may not have been successful or may be
                reserved.
              </p>
            </section>
          )}
          {application?.deliveryWarning && (
            <p className={styles.applicationDeliveryWarning} role="status">
              {application.deliveryWarning}
            </p>
          )}
          <TurnstileWidget onVerify={handleTurnstileVerify} resetKey={turnstileResetKey} />
          <button type="submit" className={styles.applicationSubmit} disabled={saving}>
            <Send size={16} /> {saving ? 'Saving application…' : 'Submit application'}
          </button>
        </form>
      </div>
    </main>
  );
}
