import { useState } from 'react';
import { ArrowLeft, Send } from 'lucide-react';
import { HS_GRADES, SUBJECTS } from '../../data/subjects';
import { submitTutorApplication } from '../../data/tutorApplications';
import Logo from '../common/Logo';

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
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [applicationId, setApplicationId] = useState('');

  const toggleSubject = (subject) => {
    setSubjects((selected) => selected.includes(subject)
      ? selected.filter((item) => item !== subject)
      : [...selected, subject]);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (subjects.length === 0) {
      setError('Select at least one subject or module.');
      return;
    }

    const form = event.currentTarget;
    const formData = new FormData(form);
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
      const savedApplication = await submitTutorApplication({
        applicantName: formData.get('fullName'),
        email: formData.get('email'),
        phone: formData.get('phone'),
        qualification: formData.get('occupation'),
        division,
        subjects,
        cv,
      });
      setApplicationId(savedApplication.id);
      setSubjects([]);
      setDivision('HS');
      form.reset();
    } catch (submitError) {
      setError(submitError.message);
    } finally {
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
                {SUBJECTS[division].map((subject) => (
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
                {SUBJECTS[division].map((subject) => (
                  <label key={subject}>
                    <input type="checkbox" checked={subjects.includes(subject)} onChange={() => toggleSubject(subject)} />
                    {subject}
                  </label>
                ))}
              </div>
              <p className="application-level-note">Current demo applications cover first-year modules.</p>
            </fieldset>
          )}

          <p className="application-privacy-note">
            Local demo: submitting saves this application to Data/applications.json on the computer
            running the development server, including the uploaded CV, where the Academic Head can
            review it. This file is not suitable for sensitive information; do not submit ID or bank details.
          </p>
          {error && <p className="application-submit-error" role="alert">{error}</p>}
          {applicationId && (
            <p className="application-submit-status" role="status">
              Application saved for Academic Head review. Reference: {applicationId}
            </p>
          )}
          <button type="submit" className="btn btn-gold" disabled={saving}>
            <Send size={16} /> {saving ? 'Saving application…' : 'Submit application'}
          </button>
        </form>
      </div>
    </main>
  );
}
