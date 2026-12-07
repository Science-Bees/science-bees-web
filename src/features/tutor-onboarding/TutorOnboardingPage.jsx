import { useCallback, useEffect, useState } from 'react';
import Logo from '../../shared/ui/Logo.jsx';
import { submitTutorOnboarding, verifyTutorOnboarding } from '../../entities/tutor/api/tutorApplications.js';
import HoneypotField from '../../shared/ui/HoneypotField.jsx';
import TurnstileWidget from '../../shared/ui/TurnstileWidget.jsx';

const BANKS = [
  ['Absa', '632005'],
  ['Capitec', '470010'],
  ['Discovery Bank', '679000'],
  ['FNB', '250655'],
  ['GoTyme / TymeBank', '678910'],
  ['Investec', '580105'],
  ['Nedbank', '198765'],
  ['Standard Bank', '051001'],
];

const PROVINCES = [
  'Eastern Cape',
  'Free State',
  'Gauteng',
  'KwaZulu-Natal',
  'Limpopo',
  'Mpumalanga',
  'North West',
  'Northern Cape',
  'Western Cape',
];

const INITIAL_VALUES = {
  legalFullName: '',
  idOrPassportNumber: '',
  taxReferenceNumber: '',
  streetAddress: '',
  suburb: '',
  city: '',
  province: '',
  postalCode: '',
  bankName: '',
  branchCode: '',
  accountType: '',
  accountHolderName: '',
  accountNumber: '',
  confirmAccountNumber: '',
  emergencyContactName: '',
  emergencyContactRelationship: '',
  emergencyContactPhone: '',
  charterAccepted: false,
};

function Field({ label, name, value, onChange, required = true, ...props }) {
  return (
    <label className="portal-pricing-field">
      <span>{label}{required ? ' *' : ''}</span>
      <input
        name={name}
        value={value}
        onChange={onChange}
        required={required}
        {...props}
      />
    </label>
  );
}

export default function TutorOnboardingPage({ token, onBack }) {
  const [verification, setVerification] = useState(null);
  const [verificationError, setVerificationError] = useState('');
  const [loading, setLoading] = useState(Boolean(token));
  const [values, setValues] = useState(INITIAL_VALUES);
  const [bankConfirmationFile, setBankConfirmationFile] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [turnstileToken, setTurnstileToken] = useState('');
  const [turnstileResetKey, setTurnstileResetKey] = useState(0);
  const handleTurnstileVerify = useCallback((value) => setTurnstileToken(value), []);

  useEffect(() => {
    if (!token) {
      return undefined;
    }

    const controller = new AbortController();
    verifyTutorOnboarding(token, controller.signal)
      .then((result) => {
        if (controller.signal.aborted) return;
        setVerification(result);
        window.history.replaceState({}, '', window.location.pathname);
        setValues((current) => ({
          ...current,
          legalFullName: result.applicantName || '',
          accountHolderName: result.applicantName || '',
        }));
        setSubmitted(Boolean(result.alreadySubmitted));
      })
      .catch((error) => {
        if (!controller.signal.aborted) setVerificationError(error.message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [token]);

  const handleChange = (event) => {
    const { name, value, checked, type } = event.target;
    setValues((current) => ({
      ...current,
      [name]: type === 'checkbox' ? checked : value,
      ...(name === 'bankName'
        ? { branchCode: BANKS.find(([bank]) => bank === value)?.[1] || '' }
        : {}),
    }));
  };
  const displayedVerificationError = token
    ? verificationError
    : 'This onboarding link is missing its token.';

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (submitting) return;
    setSubmitError('');
    if (values.accountNumber !== values.confirmAccountNumber) {
      setSubmitError('Account number and confirmation do not match.');
      return;
    }

    setSubmitting(true);
    try {
      const honeypotValue =
        event.currentTarget.elements.namedItem('companyWebsite')?.value || '';
      await submitTutorOnboarding(
        token,
        values,
        bankConfirmationFile,
        honeypotValue,
        turnstileToken
      );
      setSubmitted(true);
    } catch (error) {
      setSubmitError(error.message);
      setTurnstileToken('');
      setTurnstileResetKey((current) => current + 1);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="application-page tutor-onboarding-page">
      <header className="application-header">
        <a className="application-brand" href="/" onClick={(event) => {
          event.preventDefault();
          onBack?.();
        }}>
          <Logo variant="official" size={38} />
          <span>SCIENCE BEES · TUTOR ONBOARDING</span>
        </a>
        <button type="button" className="btn application-back" onClick={onBack}>Return to website</button>
      </header>

      <div className="application-content tutor-onboarding-content">
        <section className="application-intro">
          <p className="application-kicker">Secure recruitment onboarding</p>
          <h1>Complete your tutor details</h1>
          <p>
            This single-use link collects the information needed to prepare your independent
            contractor agreement and EFT payments. Sensitive ID, tax and bank account values are
            encrypted before they are stored.
          </p>
          {verification && (
            <p className="application-response-note">
              <strong>{verification.applicantName}</strong> · {verification.division} · {verification.subjects?.join(', ')}
            </p>
          )}
        </section>

        {loading && <section className="application-form" role="status">Verifying your secure link…</section>}
        {displayedVerificationError && (
          <section className="application-form" role="alert">
            <h2>This onboarding link cannot be used</h2>
            <p>{displayedVerificationError}</p>
            <p>Links expire after 7 days and can be submitted only once. Contact the Science Bees Academic Team for a new link.</p>
          </section>
        )}
        {submitted && verification && (
          <section className="application-form" role="status">
            <h2>Onboarding received</h2>
            <p>Your onboarding form has already been submitted. The Science Bees team will review your details.</p>
          </section>
        )}

        {!loading && !displayedVerificationError && verification && !submitted && (
          <form className="application-form tutor-onboarding-form" onSubmit={handleSubmit}>
            <HoneypotField />
            <h2>Identity &amp; SARS contractor details</h2>
            <div className="portal-pricing-grid">
              <Field label="Legal full name" name="legalFullName" value={values.legalFullName} onChange={handleChange} autoComplete="name" maxLength={150} />
              <Field label="South African ID or passport number" name="idOrPassportNumber" value={values.idOrPassportNumber} onChange={handleChange} maxLength={64} autoComplete="off" />
              <Field label="SARS tax reference number" name="taxReferenceNumber" value={values.taxReferenceNumber} onChange={handleChange} required={false} maxLength={32} autoComplete="off" />
            </div>

            <h2>Residential address &amp; location</h2>
            <div className="portal-pricing-grid">
              <Field label="Street address" name="streetAddress" value={values.streetAddress} onChange={handleChange} autoComplete="street-address" maxLength={250} />
              <Field label="Suburb / area" name="suburb" value={values.suburb} onChange={handleChange} maxLength={100} />
              <Field label="City / town" name="city" value={values.city} onChange={handleChange} autoComplete="address-level2" maxLength={100} />
              <label className="portal-pricing-field">
                <span>South African province *</span>
                <select name="province" value={values.province} onChange={handleChange} required>
                  <option value="">Select province</option>
                  {PROVINCES.map((province) => <option key={province}>{province}</option>)}
                </select>
              </label>
              <Field label="Postal code" name="postalCode" value={values.postalCode} onChange={handleChange} inputMode="numeric" pattern="[0-9]{4}" maxLength={4} autoComplete="postal-code" />
            </div>

            <h2>South African EFT banking details</h2>
            <div className="portal-pricing-grid">
              <Field label="Account holder name" name="accountHolderName" value={values.accountHolderName} onChange={handleChange} maxLength={150} />
              <label className="portal-pricing-field">
                <span>Bank *</span>
                <select name="bankName" value={values.bankName} onChange={handleChange} required>
                  <option value="">Select bank</option>
                  {BANKS.map(([bank]) => <option key={bank}>{bank}</option>)}
                  <option value="Other">Other / custom bank</option>
                </select>
              </label>
              {values.bankName === 'Other' && (
                <Field
                  label="Custom bank name"
                  name="customBankName"
                  value={values.customBankName || ''}
                  onChange={(event) => setValues((current) => ({
                    ...current,
                    customBankName: event.target.value,
                    bankName: event.target.value,
                  }))}
                  maxLength={100}
                />
              )}
              <Field
                label="Universal branch code"
                name="branchCode"
                value={values.branchCode}
                onChange={handleChange}
                inputMode="numeric"
                pattern="[0-9]{6}"
                maxLength={6}
              />
              <label className="portal-pricing-field">
                <span>Account type *</span>
                <select name="accountType" value={values.accountType} onChange={handleChange} required>
                  <option value="">Select account type</option>
                  <option>Cheque / Current</option>
                  <option>Savings</option>
                  <option>Transmission</option>
                </select>
              </label>
              <Field label="Account number" name="accountNumber" value={values.accountNumber} onChange={handleChange} inputMode="numeric" pattern="[0-9]{6,20}" maxLength={20} autoComplete="off" />
              <Field label="Confirm account number" name="confirmAccountNumber" value={values.confirmAccountNumber} onChange={handleChange} inputMode="numeric" pattern="[0-9]{6,20}" maxLength={20} autoComplete="off" />
              <label className="portal-pricing-field">
                <span>Bank confirmation letter (optional)</span>
                <input
                  type="file"
                  accept=".pdf,.png,.jpg,.jpeg,application/pdf,image/png,image/jpeg"
                  onChange={(event) => setBankConfirmationFile(event.target.files?.[0] || null)}
                />
              </label>
            </div>

            <h2>Emergency contact &amp; POPIA notice</h2>
            <div className="portal-pricing-grid">
              <Field label="Emergency contact full name" name="emergencyContactName" value={values.emergencyContactName} onChange={handleChange} maxLength={150} />
              <Field label="Relationship" name="emergencyContactRelationship" value={values.emergencyContactRelationship} onChange={handleChange} maxLength={80} />
              <Field label="Emergency contact phone" name="emergencyContactPhone" value={values.emergencyContactPhone} onChange={handleChange} type="tel" maxLength={24} autoComplete="tel" />
            </div>
            <p className="application-response-note">
              Please tell your emergency contact that you are providing their name, relationship and
              phone number to Science Bees for legitimate safety and welfare purposes. They may
              contact us to exercise their rights under POPIA.
            </p>

            <h2>Independent Contractor Tutor Charter sign-off</h2>
            <ul className="tutor-onboarding-charter">
              <li>Your current tutor share is <strong>{verification.activeTutorCommissionPercent}%</strong>, based on the active company commission.</li>
              <li>Session logs must be submitted within 24 hours of each session ending.</li>
              <li>The 12-month anti-poaching restriction in the Tutor Contractor Charter applies after the engagement ends.</li>
            </ul>
            <label className="tutor-onboarding-consent">
              <input
                type="checkbox"
                name="charterAccepted"
                checked={values.charterAccepted}
                onChange={handleChange}
                required
              />
              <span>I have read and digitally accept the Independent Contractor Tutor Charter, including the terms above. *</span>
            </label>

            <TurnstileWidget onVerify={handleTurnstileVerify} resetKey={turnstileResetKey} />
            {submitError && <p className="portal-form-error" role="alert">{submitError}</p>}
            <button type="submit" className="btn btn-purple" disabled={submitting}>
              {submitting ? 'Submitting securely…' : 'Submit tutor onboarding'}
            </button>
            <p className="portal-muted">The secure link expires after 7 days and is invalidated after successful submission.</p>
          </form>
        )}
      </div>
    </main>
  );
}
