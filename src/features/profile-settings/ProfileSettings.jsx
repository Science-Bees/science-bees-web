import { useEffect, useState } from 'react';
import { Check, CreditCard, LoaderCircle, Pencil, Save, X } from 'lucide-react';
import {
  getMyBankDetailChangeStatus,
  getMyProfile,
  requestBankDetailChange,
  updateMyBankDetails,
  updateMyProfile,
} from '@entities/team-account';
import styles from './ProfileSettings.module.css';

const EMPTY_ADDRESS = {
  streetAddress: '',
  suburb: '',
  city: '',
  province: '',
  postalCode: '',
};

const SECTIONS = {
  personal: 'Personal details',
  location: 'Location',
  contacts: 'Contact persons',
};

const EMPTY_BANK_FORM = {
  bankName: '',
  branchCode: '',
  accountType: '',
  accountHolderName: '',
  accountNumber: '',
  confirmAccountNumber: '',
};

function makeForm(profile) {
  const contacts = new Map(
    (profile.contactPersons || []).map((person) => [person.slotNumber, person]),
  );
  return {
    firstName: profile.firstName || '',
    surname: profile.surname || '',
    phone: profile.phone || '',
    address: {
      ...EMPTY_ADDRESS,
      ...profile.address,
    },
    contactPersons: [1, 2].map((slotNumber) => {
      const person = contacts.get(slotNumber);
      return {
        slotNumber,
        fullName: person?.fullName || '',
        relationship: person?.relationship || '',
        phone: person?.phone || '',
        email: person?.email || '',
      };
    }),
  };
}

function hasContactDetails(person) {
  return [person.fullName, person.relationship, person.phone, person.email]
    .some((value) => value.trim());
}

function displayValue(value) {
  return value?.trim() || 'Not provided';
}

function Detail({ label, value }) {
  return (
    <div className={styles.detail}>
      <dt>{label}</dt>
      <dd>{displayValue(value)}</dd>
    </div>
  );
}

export default function ProfileSettings({ onProfileUpdated }) {
  const [profile, setProfile] = useState(null);
  const [form, setForm] = useState(null);
  const [editingSection, setEditingSection] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [bankStatus, setBankStatus] = useState(null);
  const [bankRequestReason, setBankRequestReason] = useState('');
  const [bankForm, setBankForm] = useState(EMPTY_BANK_FORM);
  const [bankLoading, setBankLoading] = useState(true);
  const [bankSaving, setBankSaving] = useState(false);
  const [bankError, setBankError] = useState('');
  const [bankMessage, setBankMessage] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    getMyProfile(controller.signal)
      .then((result) => {
        setProfile(result);
        setForm(makeForm(result));
      })
      .catch((loadError) => {
        if (!controller.signal.aborted) setError(loadError.message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    getMyBankDetailChangeStatus(controller.signal)
      .then(setBankStatus)
      .catch((loadError) => {
        if (!controller.signal.aborted) setBankError(loadError.message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setBankLoading(false);
      });
    return () => controller.abort();
  }, []);

  const beginEditing = (section) => {
    setForm(makeForm(profile));
    setEditingSection(section);
    setError('');
    setMessage('');
  };

  const cancelEditing = () => {
    setForm(makeForm(profile));
    setEditingSection(null);
    setError('');
  };

  const setField = (field, value) => {
    setForm((current) => ({ ...current, [field]: value }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!editingSection) return;

    setSaving(true);
    setError('');
    setMessage('');
    const payload = {
      ...makeForm(profile),
      ...(editingSection === 'personal' && {
        firstName: form.firstName,
        surname: form.surname,
        phone: form.phone,
      }),
      ...(editingSection === 'location' && { address: form.address }),
      ...(editingSection === 'contacts' && {
        contactPersons: form.contactPersons.filter(hasContactDetails),
      }),
    };

    try {
      const updatedProfile = await updateMyProfile(payload);
      setProfile(updatedProfile);
      setForm(makeForm(updatedProfile));
      setEditingSection(null);
      onProfileUpdated?.(updatedProfile);
      setMessage(`${SECTIONS[editingSection]} saved.`);
    } catch (saveError) {
      setError(saveError.message);
    } finally {
      setSaving(false);
    }
  };

  const handleBankRequest = async () => {
    const previousRequestId = bankStatus?.requestId;
    setBankSaving(true);
    setBankError('');
    setBankMessage('');
    try {
      const updatedStatus = await requestBankDetailChange(bankRequestReason.trim());
      setBankStatus(updatedStatus);
      setBankMessage(
        updatedStatus.notificationWarning
          || 'Your request was sent to the Financial Officers.',
      );
    } catch (requestError) {
      if (requestError.details !== 'timeout') {
        setBankError(requestError.message);
        return;
      }

      try {
        const latestStatus = await getMyBankDetailChangeStatus();
        setBankStatus(latestStatus);
        if (latestStatus.requestId && latestStatus.requestId !== previousRequestId) {
          setBankMessage(
            latestStatus.status === 'Pending'
              ? 'Your request was saved and is still being processed. Watch for portal and email notifications; do not submit it again.'
              : `Your request was saved. Its current status is ${latestStatus.status}. Check your portal and email notifications.`,
          );
        } else {
          setBankError(
            'The request timed out, and no new active request could be confirmed. Refresh your status before trying again.',
          );
        }
      } catch (statusError) {
        setBankError(
          `The request timed out and its status could not be confirmed. Check this page before trying again. ${statusError.message}`,
        );
      }
    } finally {
      setBankSaving(false);
    }
  };

  const handleBankSubmit = async (event) => {
    event.preventDefault();
    if (bankForm.accountNumber !== bankForm.confirmAccountNumber) {
      setBankError('The account numbers do not match.');
      return;
    }

    setBankSaving(true);
    setBankError('');
    setBankMessage('');
    try {
      const updatedStatus = await updateMyBankDetails(bankForm);
      setBankStatus(updatedStatus);
      setBankForm(EMPTY_BANK_FORM);
      setBankMessage(
        updatedStatus.notificationWarning
          || 'Your bank details were updated successfully.',
      );
    } catch (updateError) {
      setBankError(updateError.message);
    } finally {
      setBankSaving(false);
    }
  };

  const updateBankField = (field, value) => {
    setBankForm((current) => ({ ...current, [field]: value }));
  };

  if (loading) {
    return <p className={styles.state} role="status">Loading your profile…</p>;
  }

  if (!form || !profile) {
    return (
      <section className={styles.page}>
        <h2>Profile settings</h2>
        <p className={styles.error} role="alert">
          {error || 'Your profile could not be loaded.'}
        </p>
      </section>
    );
  }

  const editing = Boolean(editingSection);

  return (
    <section className={styles.page}>
      <header className={styles.heading}>
        <div>
          <p className={styles.kicker}>Your account</p>
          <h2>Profile settings</h2>
          <p>Review your profile and edit one section at a time.</p>
        </div>
      </header>

      {message && (
        <p className={styles.success} role="status">
          <Check size={17} /> {message}
        </p>
      )}
      {error && !editing && <p className={styles.error} role="alert">{error}</p>}

      <div className={styles.sections}>
        <section className={styles.section} aria-labelledby="profile-personal-heading">
          <header className={styles.sectionHeader}>
            <h3 id="profile-personal-heading">Personal details</h3>
            {!editing && (
              <button
                type="button"
                className={styles.editButton}
                onClick={() => beginEditing('personal')}
                aria-label="Edit personal details"
              >
                <Pencil size={15} /> Edit
              </button>
            )}
          </header>
          {editingSection === 'personal' ? (
            <form className={styles.form} onSubmit={handleSubmit}>
              <div className={styles.grid}>
                <label>
                  <span>First name</span>
                  <input
                    autoComplete="given-name"
                    maxLength={80}
                    required
                    value={form.firstName}
                    onChange={(event) => setField('firstName', event.target.value)}
                  />
                </label>
                <label>
                  <span>Surname</span>
                  <input
                    autoComplete="family-name"
                    maxLength={80}
                    required
                    value={form.surname}
                    onChange={(event) => setField('surname', event.target.value)}
                  />
                </label>
                <label>
                  <span>Personal phone</span>
                  <input
                    autoComplete="tel"
                    maxLength={32}
                    type="tel"
                    value={form.phone}
                    onChange={(event) => setField('phone', event.target.value)}
                  />
                </label>
                <label>
                  <span>Account email</span>
                  <input autoComplete="email" readOnly type="email" value={profile.email} />
                  <small>Contact an administrator if this email needs to change.</small>
                </label>
              </div>
              <EditActions saving={saving} onCancel={cancelEditing} />
            </form>
          ) : (
            <dl className={styles.detailGrid}>
              <Detail label="First name" value={profile.firstName} />
              <Detail label="Surname" value={profile.surname} />
              <Detail label="Personal phone" value={profile.phone} />
              <Detail label="Account email" value={profile.email} />
            </dl>
          )}
        </section>

        <section className={styles.section} aria-labelledby="profile-location-heading">
          <header className={styles.sectionHeader}>
            <h3 id="profile-location-heading">Location</h3>
            {!editing && (
              <button
                type="button"
                className={styles.editButton}
                onClick={() => beginEditing('location')}
                aria-label="Edit location"
              >
                <Pencil size={15} /> Edit
              </button>
            )}
          </header>
          {editingSection === 'location' ? (
            <form className={styles.form} onSubmit={handleSubmit}>
              <div className={styles.grid}>
                {Object.entries(form.address).map(([field, value]) => (
                  <label
                    className={field === 'streetAddress' ? styles.wide : ''}
                    key={field}
                  >
                    <span>
                      {field.replace(/[A-Z]/g, (letter) => ` ${letter}`)
                        .replace(/^./, (letter) => letter.toUpperCase())}
                    </span>
                    <input
                      autoComplete={field === 'streetAddress' ? 'street-address' : 'off'}
                      maxLength={field === 'streetAddress' ? 240 : field === 'postalCode' ? 32 : 120}
                      value={value || ''}
                      onChange={(event) => setForm((current) => ({
                        ...current,
                        address: { ...current.address, [field]: event.target.value },
                      }))}
                    />
                  </label>
                ))}
              </div>
              <EditActions saving={saving} onCancel={cancelEditing} />
            </form>
          ) : (
            <dl className={styles.detailGrid}>
              <Detail label="Street address" value={profile.address?.streetAddress} />
              <Detail label="Suburb" value={profile.address?.suburb} />
              <Detail label="City" value={profile.address?.city} />
              <Detail label="Province" value={profile.address?.province} />
              <Detail label="Postal code" value={profile.address?.postalCode} />
            </dl>
          )}
        </section>

        <section className={styles.section} aria-labelledby="profile-contacts-heading">
          <header className={styles.sectionHeader}>
            <h3 id="profile-contacts-heading">Contact persons</h3>
            {!editing && (
              <button
                type="button"
                className={styles.editButton}
                onClick={() => beginEditing('contacts')}
                aria-label="Edit contact persons"
              >
                <Pencil size={15} /> Edit
              </button>
            )}
          </header>
          {editingSection === 'contacts' ? (
            <form className={styles.form} onSubmit={handleSubmit}>
              <p className={styles.hint}>
                Add up to two people we can contact if needed. Leave a contact blank to remove it.
              </p>
              <div className={styles.contacts}>
                {form.contactPersons.map((person, index) => (
                  <fieldset key={person.slotNumber}>
                    <legend>Contact {person.slotNumber}</legend>
                    <div className={styles.grid}>
                      {['fullName', 'relationship', 'phone', 'email'].map((field) => (
                        <label key={field}>
                          <span>
                            {field.replace(/[A-Z]/g, (letter) => ` ${letter}`)
                              .replace(/^./, (letter) => letter.toUpperCase())}
                          </span>
                          <input
                            autoComplete="off"
                            maxLength={field === 'fullName' ? 160 : field === 'relationship' ? 120 : field === 'phone' ? 40 : 254}
                            required={field === 'fullName' && hasContactDetails(person)}
                            type={field === 'email' ? 'email' : field === 'phone' ? 'tel' : 'text'}
                            value={person[field]}
                            onChange={(event) => setForm((current) => ({
                              ...current,
                              contactPersons: current.contactPersons.map((item, itemIndex) =>
                                itemIndex === index
                                  ? { ...item, [field]: event.target.value }
                                  : item),
                            }))}
                          />
                        </label>
                      ))}
                    </div>
                  </fieldset>
                ))}
              </div>
              <EditActions saving={saving} onCancel={cancelEditing} />
            </form>
          ) : profile.contactPersons?.length ? (
            <div className={styles.contacts}>
              {profile.contactPersons.map((person) => (
                <div className={styles.contactCard} key={person.slotNumber}>
                  <h4>Contact {person.slotNumber}</h4>
                  <dl className={styles.detailGrid}>
                    <Detail label="Name" value={person.fullName} />
                    <Detail label="Relationship" value={person.relationship} />
                    <Detail label="Phone" value={person.phone} />
                    <Detail label="Email" value={person.email} />
                  </dl>
                </div>
              ))}
            </div>
          ) : (
            <p className={styles.empty}>No contact persons added.</p>
          )}
        </section>
      </div>

      <section className={styles.section} aria-labelledby="profile-bank-heading">
        <header className={styles.sectionHeader}>
          <h3 id="profile-bank-heading">Bank details</h3>
          <CreditCard size={19} aria-hidden="true" />
        </header>
        {bankLoading ? (
          <p className={styles.state} role="status">Loading bank change status…</p>
        ) : bankError && !bankStatus ? (
          <p className={styles.error} role="alert">{bankError}</p>
        ) : !bankStatus?.isEligible ? (
          <p className={styles.empty}>
            Bank detail changes through this workflow are available to staff members and tutors.
          </p>
        ) : (
          <>
            {bankMessage && (
              <p className={bankStatus.notificationWarning ? styles.warning : styles.success} role="status">
                {bankMessage}
              </p>
            )}
            {bankError && <p className={styles.error} role="alert">{bankError}</p>}
            <dl className={styles.detailGrid}>
              <Detail label="Bank" value={bankStatus.currentBankDetails?.bankName} />
              <Detail label="Account type" value={bankStatus.currentBankDetails?.accountType} />
              <Detail label="Account holder" value={bankStatus.currentBankDetails?.accountHolderName} />
              <Detail label="Account number" value={bankStatus.currentBankDetails?.maskedAccountNumber} />
              <Detail label="Branch code" value={bankStatus.currentBankDetails?.branchCode} />
            </dl>
            {bankStatus.status === 'Pending' && (
              <p className={styles.hint}>
                Your request is waiting for a Financial Officer to review it.
              </p>
            )}
            {bankStatus.status === 'Approved' && !bankStatus.canEdit && (
              <p className={styles.hint}>
                This approval has expired. Request a new authorization to continue.
              </p>
            )}
            {bankStatus.status === 'Declined' && (
              <p className={styles.hint}>
                Your request was declined{bankStatus.decisionNote
                  ? `: ${bankStatus.decisionNote}`
                  : '.'}
              </p>
            )}
            {bankStatus.status === 'Completed' && (
              <p className={styles.hint}>Your authorized bank detail change is complete.</p>
            )}
            {bankStatus.canRequest && (
              <div className={styles.bankActions}>
                <label className={styles.bankReason}>
                  <span>Reason for request (optional)</span>
                  <textarea
                    maxLength={500}
                    rows={2}
                    value={bankRequestReason}
                    onChange={(event) => setBankRequestReason(event.target.value)}
                  />
                </label>
                <div>
                  <p className={styles.hint}>
                    Request Financial Officer approval before changing your bank details.
                  </p>
                  <button
                    type="button"
                    className={styles.saveButton}
                    onClick={handleBankRequest}
                    disabled={bankSaving}
                  >
                    {bankSaving
                      ? <LoaderCircle className={styles.spinner} size={17} />
                      : <CreditCard size={17} />}
                    Request bank change
                  </button>
                </div>
              </div>
            )}
            {bankStatus.canEdit && (
              <form className={styles.form} onSubmit={handleBankSubmit}>
                <p className={styles.hint}>
                  Approval expires {new Date(bankStatus.expiresAtUtc).toLocaleString()}.
                  This one-time form closes after a successful update.
                </p>
                <div className={styles.grid}>
                  <label>
                    <span>Bank name</span>
                    <input
                      required
                      maxLength={120}
                      value={bankForm.bankName}
                      onChange={(event) => updateBankField('bankName', event.target.value)}
                    />
                  </label>
                  <label>
                    <span>Account holder</span>
                    <input
                      required
                      maxLength={160}
                      value={bankForm.accountHolderName}
                      onChange={(event) => updateBankField('accountHolderName', event.target.value)}
                    />
                  </label>
                  <label>
                    <span>Account type</span>
                    <input
                      maxLength={80}
                      value={bankForm.accountType}
                      onChange={(event) => updateBankField('accountType', event.target.value)}
                    />
                  </label>
                  <label>
                    <span>Branch code</span>
                    <input
                      maxLength={32}
                      value={bankForm.branchCode}
                      onChange={(event) => updateBankField('branchCode', event.target.value)}
                    />
                  </label>
                  <label>
                    <span>New account number</span>
                    <input
                      required
                      type="password"
                      inputMode="numeric"
                      pattern="[0-9]+"
                      autoComplete="new-password"
                      maxLength={34}
                      value={bankForm.accountNumber}
                      onChange={(event) => updateBankField('accountNumber', event.target.value)}
                    />
                  </label>
                  <label>
                    <span>Confirm account number</span>
                    <input
                      required
                      type="password"
                      inputMode="numeric"
                      pattern="[0-9]+"
                      autoComplete="new-password"
                      maxLength={34}
                      value={bankForm.confirmAccountNumber}
                      onChange={(event) => updateBankField('confirmAccountNumber', event.target.value)}
                    />
                  </label>
                </div>
                <div className={styles.actions}>
                  <button type="submit" className={styles.saveButton} disabled={bankSaving}>
                    {bankSaving
                      ? <LoaderCircle className={styles.spinner} size={17} />
                      : <Save size={17} />}
                    {bankSaving ? 'Saving…' : 'Save bank details'}
                  </button>
                </div>
              </form>
            )}
          </>
        )}
      </section>

      {editing && error && <p className={styles.error} role="alert">{error}</p>}
    </section>
  );
}

function EditActions({ saving, onCancel }) {
  return (
    <div className={styles.actions}>
      <button
        type="button"
        className={styles.cancelButton}
        onClick={onCancel}
        disabled={saving}
      >
        <X size={16} /> Cancel
      </button>
      <button type="submit" className={styles.saveButton} disabled={saving}>
        {saving
          ? <LoaderCircle className={styles.spinner} size={17} />
          : <Save size={17} />}
        {saving ? 'Saving…' : 'Save section'}
      </button>
    </div>
  );
}
