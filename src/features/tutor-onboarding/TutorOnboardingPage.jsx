import { useCallback, useEffect, useState } from 'react';
import { LoaderCircle } from 'lucide-react';
import { HoneypotField, Logo, ProgressStepper, TurnstileWidget } from '@shared/ui';
import { submitTutorOnboarding, verifyTutorOnboarding } from '@entities/tutor-application';
import styles from './TutorOnboardingPage.module.css';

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
  customBankName: '',
  branchCode: '',
  accountType: '',
  accountHolderName: '',
  accountNumber: '',
  confirmAccountNumber: '',
  contact1FullName: '',
  contact1Relationship: '',
  contact1Phone: '',
  contact1Email: '',
  contact2FullName: '',
  contact2Relationship: '',
  contact2Phone: '',
  contact2Email: '',
  charterAccepted: false,
};

function Field({ label, name, value, onChange, required = true, hint, ...props }) {
  return (
    <label className="portal-pricing-field">
      <span>{label}{required ? ' *' : ''}</span>
      <input
        name={name}
        value={value}
        onChange={onChange}
        required={required}
        aria-describedby={hint ? `${name}-hint` : undefined}
        {...props}
      />
      {hint && <small id={`${name}-hint`}>{hint}</small>}
    </label>
  );
}

export default function TutorOnboardingPage({ token: initialToken, onBack }) {
  const [token] = useState(initialToken);
  const [verification, setVerification] = useState(null);
  const [verificationError, setVerificationError] = useState('');
  const [loading, setLoading] = useState(Boolean(token));
  const [values, setValues] = useState(INITIAL_VALUES);
  const [bankConfirmationFile, setBankConfirmationFile] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [notificationWarning, setNotificationWarning] = useState('');
  const [turnstileToken, setTurnstileToken] = useState('');
  const [turnstileResetKey, setTurnstileResetKey] = useState(0);
  const handleTurnstileVerify = useCallback((value) => setTurnstileToken(value), []);

  useEffect(() => {
    if (!token) return undefined;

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
    const trimmedValues = Object.fromEntries(
      Object.entries(values).map(([field, value]) => [
        field,
        typeof value === 'string' ? value.trim() : value,
      ]),
    );
    if (trimmedValues.accountNumber !== trimmedValues.confirmAccountNumber) {
      setSubmitError('Account number and confirmation do not match.');
      return;
    }

    setSubmitting(true);
    try {
      const formData = new FormData(event.currentTarget);
      const customBank = trimmedValues.bankName === 'Other';
      const contactPersons = [
        {
          slotNumber: 1,
          fullName: trimmedValues.contact1FullName,
          relationship: trimmedValues.contact1Relationship,
          phone: trimmedValues.contact1Phone,
          email: trimmedValues.contact1Email,
        },
      ];
      if ([
        trimmedValues.contact2FullName,
        trimmedValues.contact2Relationship,
        trimmedValues.contact2Phone,
        trimmedValues.contact2Email,
      ].some(Boolean)) {
        contactPersons.push({
          slotNumber: 2,
          fullName: trimmedValues.contact2FullName,
          relationship: trimmedValues.contact2Relationship,
          phone: trimmedValues.contact2Phone,
          email: trimmedValues.contact2Email,
        });
      }

      const result = await submitTutorOnboarding({
        token,
        legalFullName: trimmedValues.legalFullName,
        idOrPassportNumber: trimmedValues.idOrPassportNumber,
        taxReferenceNumber: trimmedValues.taxReferenceNumber,
        address: {
          streetAddress: trimmedValues.streetAddress,
          suburb: trimmedValues.suburb,
          city: trimmedValues.city,
          province: trimmedValues.province,
          postalCode: trimmedValues.postalCode,
        },
        bankDetails: {
          bankName: customBank ? trimmedValues.customBankName : trimmedValues.bankName,
          branchCode: trimmedValues.branchCode,
          accountType: trimmedValues.accountType,
          accountHolderName: trimmedValues.accountHolderName,
          accountNumber: trimmedValues.accountNumber,
          confirmAccountNumber: trimmedValues.confirmAccountNumber,
        },
        contactPersons,
        charterAccepted: values.charterAccepted,
        bankConfirmationFile,
        honeypotValue: formData.get('sb_contact_check') || '',
        turnstileToken,
      });
      setNotificationWarning(result.notificationWarning || '');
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
    <main className={`application-page tutor-onboarding-page ${styles.page}`}>
      <header className="application-header">
        <a
          className="application-brand"
          href="/"
          onClick={(event) => {
            event.preventDefault();
            onBack?.();
          }}
        >
          <Logo variant="official" size={38} />
          <span>SCIENCE BEES · TUTOR ONBOARDING</span>
        </a>
        <button type="button" className="btn application-back" onClick={onBack}>
          Return to website
        </button>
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

        {loading && (
          <section className={`application-form ${styles.loadingStatus}`} role="status" aria-live="polite">
            <LoaderCircle size={18} aria-hidden="true" />
            Verifying your secure link…
          </section>
        )}
        {displayedVerificationError && (
          <section className="application-form" role="alert">
            <h2>This onboarding link cannot be used</h2>
            <p>{displayedVerificationError}</p>
            <p>Links expire after 7 days and can be submitted only once. Contact the Science Bees Academic Team for a new link.</p>
          </section>
        )}
        {submitted && verification && (
          <section className={`application-form ${styles.submissionSuccess}`} role="status" aria-live="polite">
            <h2>Success — onboarding received</h2>
            <p>Your onboarding form has been submitted. The Science Bees team will review your details.</p>
            <ProgressStepper
              steps={['Details submitted', 'Team review', 'Follow-up if needed']}
              current={1}
            />
            <h3>What happens next?</h3>
            <p>
              The team will check your details and contact you if anything else is needed. You do not
              need to submit this secure link again.
            </p>
            {notificationWarning && (
              <p className={styles.deliveryWarning} role="alert">{notificationWarning}</p>
            )}
          </section>
        )}

        {!loading && !displayedVerificationError && verification && !submitted && (
          <form className="application-form tutor-onboarding-form" onSubmit={handleSubmit}>
            <HoneypotField />
            <h2>Identity &amp; SARS contractor details</h2>
            <div className="portal-pricing-grid">
              <Field label="Legal full name" name="legalFullName" value={values.legalFullName} onChange={handleChange} autoComplete="name" maxLength={150} />
              <Field label="South African ID or passport number" name="idOrPassportNumber" value={values.idOrPassportNumber} onChange={handleChange} maxLength={64} autoComplete="off" hint="Enter it as shown on your document; leading and trailing spaces are removed on submit." />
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
              <Field label="Postal code" name="postalCode" value={values.postalCode} onChange={handleChange} inputMode="numeric" pattern="[0-9]{4}" maxLength={4} autoComplete="postal-code" hint="Use the four-digit South African postal code." />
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
                  value={values.customBankName}
                  onChange={handleChange}
                  maxLength={100}
                />
              )}
              <Field label="Universal branch code" name="branchCode" value={values.branchCode} onChange={handleChange} inputMode="numeric" pattern="[0-9]{6}" maxLength={6} hint="Use the six-digit universal branch code shown by your bank." />
              <label className="portal-pricing-field">
                <span>Account type *</span>
                <select name="accountType" value={values.accountType} onChange={handleChange} required>
                  <option value="">Select account type</option>
                  <option>Cheque / Current</option>
                  <option>Savings</option>
                  <option>Transmission</option>
                </select>
              </label>
              <Field label="Account number" name="accountNumber" value={values.accountNumber} onChange={handleChange} inputMode="numeric" pattern="[0-9]{6,20}" maxLength={20} autoComplete="off" hint="Enter 6–20 digits. Do not include spaces or punctuation." />
              <Field label="Confirm account number" name="confirmAccountNumber" value={values.confirmAccountNumber} onChange={handleChange} inputMode="numeric" pattern="[0-9]{6,20}" maxLength={20} autoComplete="off" hint="Re-enter the same account number." />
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
              <Field label="Emergency contact full name" name="contact1FullName" value={values.contact1FullName} onChange={handleChange} maxLength={150} />
              <Field label="Relationship" name="contact1Relationship" value={values.contact1Relationship} onChange={handleChange} maxLength={80} />
              <Field label="Emergency contact phone" name="contact1Phone" value={values.contact1Phone} onChange={handleChange} type="tel" maxLength={24} autoComplete="tel" />
              <Field label="Emergency contact email" name="contact1Email" value={values.contact1Email} onChange={handleChange} type="email" required={false} maxLength={254} autoComplete="email" />
            </div>
            <p className="application-response-note">
              Please tell your emergency contact that you are providing their name, relationship and
              phone number to Science Bees for legitimate safety and welfare purposes. They may
              contact us to exercise their rights under POPIA.
            </p>

            <h2>Additional contact (optional)</h2>
            <div className="portal-pricing-grid">
              <Field label="Full name" name="contact2FullName" value={values.contact2FullName} onChange={handleChange} required={false} maxLength={150} />
              <Field label="Relationship" name="contact2Relationship" value={values.contact2Relationship} onChange={handleChange} required={false} maxLength={80} />
              <Field label="Phone" name="contact2Phone" value={values.contact2Phone} onChange={handleChange} required={false} type="tel" maxLength={24} />
              <Field label="Email" name="contact2Email" value={values.contact2Email} onChange={handleChange} required={false} type="email" maxLength={254} />
            </div>

            <h2>Independent Contractor Tutor Charter sign-off</h2>
            <ul className="tutor-onboarding-charter">
              <li>Your tutor share and payout terms will be confirmed by Science Bees before your first payment.</li>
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
            <button
              type="submit"
              className="btn btn-purple"
              disabled={submitting}
              aria-busy={submitting}
            >
              {submitting && <LoaderCircle size={16} className={styles.loadingIcon} aria-hidden="true" />}
              {submitting ? 'Submitting securely…' : 'Submit tutor onboarding'}
            </button>
            <p className="portal-muted">The secure link expires after 7 days and is invalidated after successful submission.</p>
          </form>
        )}
      </div>
    </main>
  );
}
