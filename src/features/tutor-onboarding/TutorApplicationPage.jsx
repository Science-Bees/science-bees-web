import { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, Send } from 'lucide-react';
import { HS_GRADES } from '../../shared/config/subjects.js';
import { submitTutorApplication } from '../../entities/tutor/api/tutorApplications.js';
import { getAvailableCourseOptions } from '../../entities/course-offering/api/courseOfferings.js';
import Logo from '../../shared/ui/Logo.jsx';
import HoneypotField from '../../shared/ui/HoneypotField.jsx';
import TurnstileWidget from '../../shared/ui/TurnstileWidget.jsx';

const maxCvSize = 5 * 1024 * 1024;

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
  const [applicationId, setApplicationId] = useState('');
  const [turnstileToken, setTurnstileToken] = useState('');
  const [turnstileResetKey, setTurnstileResetKey] = useState(0);
  const handleTurnstileVerify = useCallback((token) => setTurnstileToken(token), []);

  useEffect(() => {
    const controller = new AbortController();
    getAvailableCourseOptions(division, '', '', controller.signal)
      .then((options) => {
        if (controller.signal.aborted) return;
        const subjectsForDivision = [...new Set(options.map((option) => option.name || option.subject))];
        setOfferingsResult({
          division,
          offerings: subjectsForDivision,
          error: '',
          usingLocalFallback: options.some((option) => option.isFallback),
        });
        setSubjects((selected) => selected.filter((subject) => subjectsForDivision.includes(subject)));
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

  const toggleSubject = (subject) => {
    setSubjects((selected) => selected.includes(subject)
      ? selected.filter((item) => item !== subject)
      : [...selected, subject]);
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
    const honeypotValue = formData.get('companyWebsite') || '';
    const cvFile = form.elements.namedItem('cv')?.files?.[0];
    if (!cvFile) {
      setError('Upload a PDF CV.');
      return;
    }
    setError('');
    setApplicationId('');
    setSaving(true);

    try {
      const cv = await encodeCv(cvFile);
      const searchParams = new URLSearchParams(window.location.search);
      const savedApplication = await submitTutorApplication({
        applicantName: formData.get('fullName'),
        email: formData.get('email'),
        phone: formData.get('phone'),
        qualification: formData.get('occupation'),
        division,
        subjects,
        cv,
        honeypotValue,
        turnstileToken,
        ...(searchParams.get('experimentKey')
          ? { experimentKey: searchParams.get('experimentKey') }
          : {}),
        ...(searchParams.get('frictionReasonCode')
          ? { frictionReasonCode: searchParams.get('frictionReasonCode') }
          : {}),
      });
      setApplicationId(savedApplication.id);
      setSubjects([]);
      setDivision('HS');
      form.reset();
    } catch (submitError) {
      setError(submitError.message);
    } finally {
      setTurnstileToken('');
      setTurnstileResetKey((current) => current + 1);
      setSaving(false);
    }
  };

  return (
    <main className="application-page">
      <header className="application-header">
        <a href="/" className="application-brand" onClick={(event) => { event.preventDefault(); onBack(); }}>
          <Logo variant="official" size={44} />
          <span>Science Bees · Tutor applications</span>
        </a>
        <button type="button" className="btn portal-quiet-button application-back" onClick={onBack}>
          <ArrowLeft size={16} /> Public website
        </button>
      </header>

      <div className="application-content">
        <section className="application-intro">
          <p className="application-kicker">Join the hive</p>
          <h1>Tutor application</h1>
          <p>
            We’re glad you’re considering joining Science Bees High School. Share your contact details,
            current university or occupation, and the subjects you are prepared to teach.
          </p>
          <p className="application-response-note">
            Applications are reviewed by the team. If you have not heard back within 14 days, your
            application may not have been successful or may be reserved.
          </p>
        </section>

        <section className="application-guide" aria-labelledby="application-guide-title">
          <h2 id="application-guide-title">Understand the tutor role</h2>
          <ul>
            <li>Standard tutor share is 85% of group subscription revenue; the company retains 15%.</li>
            <li>Sessions are one hour long, and tutors are expected to host at least eight sessions per month.</li>
            <li>Prepare structured lessons, communicate through official channels, and promptly report concerns to Admin.</li>
            <li>Student information is confidential. Do not privately message students or share their details.</li>
          </ul>
          <p>These are highlights only; the full responsibility guide and formal agreement take precedence.</p>
        </section>

        <form className="application-form" onSubmit={handleSubmit}>
          <HoneypotField />
          <h2>Start your application</h2>
          <label className="form-field" htmlFor="application-full-name">
            <span>Full name</span>
            <input id="application-full-name" name="fullName" autoComplete="name" required />
          </label>
          <label className="form-field" htmlFor="application-email">
            <span>Email address</span>
            <input id="application-email" name="email" type="email" autoComplete="email" required />
          </label>
          <label className="form-field" htmlFor="application-phone">
            <span>Phone number</span>
            <input id="application-phone" name="phone" type="tel" autoComplete="tel" required />
          </label>
          <label className="form-field" htmlFor="application-occupation">
            <span>Current university or occupation</span>
            <input id="application-occupation" name="occupation" required />
          </label>
          <label className="form-field" htmlFor="application-cv">
            <span>CV (PDF, max 5 MB)</span>
            <input id="application-cv" name="cv" type="file" accept=".pdf,application/pdf" required />
          </label>

          <label className="form-field" htmlFor="application-division">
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

          {division === 'HS' && (
            <fieldset className="application-subjects">
              <legend>Subjects you can teach</legend>
              <p>Select any subjects you are qualified and willing to teach.</p>
              <div>
                {availableOfferings.map((subject) => (
                  <label key={subject}>
                    <input type="checkbox" checked={subjects.includes(subject)} onChange={() => toggleSubject(subject)} />
                    {subject}
                  </label>
                ))}
              </div>
              <p className="application-level-note">High School levels: {HS_GRADES.join(', ')}.</p>
            </fieldset>
          )}

          {division === 'UNI' && (
            <fieldset className="application-subjects">
              <legend>Modules you can teach</legend>
              <div>
                {availableOfferings.map((subject) => (
                  <label key={subject}>
                    <input type="checkbox" checked={subjects.includes(subject)} onChange={() => toggleSubject(subject)} />
                    {subject}
                  </label>
                ))}
              </div>
              <p className="application-level-note">Choose from active University modules.</p>
            </fieldset>
          )}

          {offeringsLoading && <p className="application-level-note" role="status">Loading active subjects and modules…</p>}
          {offeringsError && <p className="application-submit-error" role="alert">{offeringsError}</p>}
          {usingLocalFallback && (
            <p className="application-level-note" role="status">
              The API is unreachable, so the built-in subject list is shown.
            </p>
          )}
          <p className="application-privacy-note">
            This application and CV are sent to the Science Bees API for Academic Head review.
            The current local JSON demo store is not encrypted; do not submit ID or bank details.
          </p>
          {error && <p className="application-submit-error" role="alert">{error}</p>}
          {applicationId && (
            <p className="application-submit-status" role="status">
              Application saved for Academic Head review. Reference: {applicationId}
            </p>
          )}
          <TurnstileWidget onVerify={handleTurnstileVerify} resetKey={turnstileResetKey} />
          <button type="submit" className="btn btn-gold" disabled={saving}>
            <Send size={16} /> {saving ? 'Saving application…' : 'Submit application'}
          </button>
        </form>
      </div>
    </main>
  );
}
