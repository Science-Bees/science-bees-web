import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Building2,
  CreditCard,
  FileText,
  ImagePlus,
  Link2,
  Pencil,
  Plus,
  Save,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  createCompanySocialLink,
  deleteCompanyFile,
  deleteCompanySocialLink,
  getCompanyProfile,
  uploadCompanyFile,
  uploadCompanyLogo,
  updateCompanyProfile,
  updateCompanySocialLink,
} from '@entities/company-profile';
import styles from './CompanyInformation.module.css';

const PROFILE_QUERY_KEY = ['company-profile'];

const SECTIONS = [
  { id: 'organization', label: 'Organization & Contact', icon: Building2 },
  { id: 'banking', label: 'Banking', icon: CreditCard },
  { id: 'agreements', label: 'Client agreements', icon: FileText },
  { id: 'files', label: 'Logo & Company Files', icon: FileText },
  { id: 'social', label: 'Social Links', icon: Link2 },
];

const PROFILE_FIELDS = {
  organization: [
    { key: 'companyName', label: 'Company name', required: true, maxLength: 160 },
    { key: 'tagline', label: 'Tagline', maxLength: 240 },
    { key: 'legalName', label: 'Legal name', required: true, maxLength: 200 },
    { key: 'registrationNumber', label: 'Registration number', maxLength: 100 },
    { key: 'supportEmail', label: 'Support email', type: 'email', maxLength: 254 },
    { key: 'operationsEmail', label: 'Operations email', type: 'email', maxLength: 254 },
    { key: 'supportPhone', label: 'Support phone', type: 'tel', maxLength: 64 },
    { key: 'adminWhatsapp', label: 'Admin WhatsApp', type: 'tel', maxLength: 64 },
    { key: 'address', label: 'Address', multiline: true, maxLength: 500 },
  ],
  banking: [
    { key: 'bankName', label: 'Bank name', maxLength: 120 },
    { key: 'bankAccountName', label: 'Account name', maxLength: 160 },
    { key: 'bankAccountNumber', label: 'Account number', maxLength: 64 },
    { key: 'bankBranchCode', label: 'Branch code', maxLength: 32 },
  ],
  agreements: [
    {
      key: 'highSchoolClientParentAgreementUrl',
      label: 'High School client-parent agreement URL',
      type: 'url',
      maxLength: 2048,
      link: true,
    },
    {
      key: 'universityClientAgreementUrl',
      label: 'University client agreement URL',
      type: 'url',
      maxLength: 2048,
      link: true,
    },
  ],
};

function profileDraftFrom(profile = {}) {
  return {
    companyName: profile.companyName || '',
    tagline: profile.tagline || '',
    legalName: profile.legalName || '',
    registrationNumber: profile.registrationNumber || '',
    supportEmail: profile.supportEmail || '',
    operationsEmail: profile.operationsEmail || '',
    supportPhone: profile.supportPhone || '',
    address: profile.address || '',
    adminWhatsapp: profile.adminWhatsapp || '',
    highSchoolClientParentAgreementUrl: profile.highSchoolClientParentAgreementUrl || '',
    universityClientAgreementUrl: profile.universityClientAgreementUrl || '',
    bankName: profile.bankName || '',
    bankAccountName: profile.bankAccountName || '',
    bankAccountNumber: profile.bankAccountNumber || '',
    bankBranchCode: profile.bankBranchCode || '',
  };
}

function getErrorMessage(error) {
  return error?.details?.detail || error?.message || 'The request could not be completed.';
}

function formatDate(value) {
  return value ? new Date(value).toLocaleString() : '—';
}

function displayValue(value) {
  return value?.trim() || 'Not provided';
}

function Detail({ label, value, link = false }) {
  return (
    <div className={styles.detail}>
      <dt>{label}</dt>
      <dd>
        {link && value?.trim()
          ? <a href={value} target="_blank" rel="noreferrer">{value}</a>
          : displayValue(value)}
      </dd>
    </div>
  );
}

export default function CompanyInformation({ onProfileUpdated }) {
  const queryClient = useQueryClient();
  const [section, setSection] = useState('organization');
  const [editingSection, setEditingSection] = useState(null);
  const [draft, setDraft] = useState(null);
  const [socialDraft, setSocialDraft] = useState(null);
  const [editingSocialId, setEditingSocialId] = useState('');
  const [profileSaving, setProfileSaving] = useState(false);
  const [socialSaving, setSocialSaving] = useState(false);
  const [logoUploading, setLogoUploading] = useState(false);
  const [fileUploading, setFileUploading] = useState(false);
  const [workingId, setWorkingId] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const profileQuery = useQuery({
    queryKey: PROFILE_QUERY_KEY,
    queryFn: ({ signal }) => getCompanyProfile(signal),
    retry: false,
  });
  const profile = profileQuery.data;
  const formValues = draft ?? profileDraftFrom(profile);

  const beginEditing = (sectionId) => {
    setDraft(profileDraftFrom(profile));
    setEditingSection(sectionId);
    setSocialDraft(null);
    setEditingSocialId('');
    setError('');
    setNotice('');
  };

  const cancelEditing = () => {
    setDraft(null);
    setSocialDraft(null);
    setEditingSocialId('');
    setEditingSection(null);
    setError('');
  };

  const reloadProfile = async () => {
    const updatedProfile = await getCompanyProfile();
    queryClient.setQueryData(PROFILE_QUERY_KEY, updatedProfile);
    onProfileUpdated?.(updatedProfile);
    return updatedProfile;
  };

  const updateDraft = (key, value) => {
    setDraft((current) => ({
      ...(current ?? profileDraftFrom(profile)),
      [key]: value,
    }));
  };

  const saveProfile = async (event) => {
    event.preventDefault();
    if (!['organization', 'banking', 'agreements'].includes(editingSection)) return;
    setProfileSaving(true);
    setError('');
    setNotice('');
    try {
      const updatedProfile = await updateCompanyProfile(formValues);
      setDraft(null);
      setEditingSection(null);
      queryClient.setQueryData(PROFILE_QUERY_KEY, updatedProfile);
      onProfileUpdated?.(updatedProfile);
      setNotice('Company information saved.');
    } catch (saveError) {
      setError(getErrorMessage(saveError));
    } finally {
      setProfileSaving(false);
    }
  };

  const openNewSocialForm = () => {
    setEditingSocialId('');
    setSocialDraft({ name: '', url: '' });
    setError('');
  };

  const openEditSocialForm = (link) => {
    setEditingSocialId(link.id);
    setSocialDraft({ name: link.name, url: link.url });
    setError('');
  };

  const closeSocialForm = () => {
    setSocialDraft(null);
    setEditingSocialId('');
  };

  const saveSocialLink = async (event) => {
    event.preventDefault();
    if (!socialDraft) return;
    setSocialSaving(true);
    setError('');
    setNotice('');
    try {
      if (editingSocialId) {
        await updateCompanySocialLink(editingSocialId, socialDraft);
        setNotice('Social link updated.');
      } else {
        await createCompanySocialLink(socialDraft);
        setNotice('Social link added.');
      }
      closeSocialForm();
      await reloadProfile();
    } catch (saveError) {
      setError(getErrorMessage(saveError));
    } finally {
      setSocialSaving(false);
    }
  };

  const removeSocialLink = async (link) => {
    if (!window.confirm(`Remove the ${link.name} social link? It will be soft-deleted.`)) return;
    setWorkingId(link.id);
    setError('');
    setNotice('');
    try {
      await deleteCompanySocialLink(link.id);
      await reloadProfile();
      setNotice(`${link.name} link removed.`);
    } catch (deleteError) {
      setError(getErrorMessage(deleteError));
    } finally {
      setWorkingId('');
    }
  };

  const handleLogoUpload = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setLogoUploading(true);
    setError('');
    setNotice('');
    try {
      const updatedProfile = await uploadCompanyLogo(file);
      queryClient.setQueryData(PROFILE_QUERY_KEY, updatedProfile);
      onProfileUpdated?.(updatedProfile);
      setNotice('Company logo uploaded.');
    } catch (uploadError) {
      setError(getErrorMessage(uploadError));
    } finally {
      setLogoUploading(false);
    }
  };

  const handleCompanyFileUpload = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setFileUploading(true);
    setError('');
    setNotice('');
    try {
      await uploadCompanyFile(file);
      await reloadProfile();
      setNotice(`${file.name} uploaded.`);
    } catch (uploadError) {
      setError(getErrorMessage(uploadError));
    } finally {
      setFileUploading(false);
    }
  };

  const removeCompanyFile = async (file) => {
    if (!window.confirm(`Remove ${file.fileName}? It will be soft-deleted.`)) return;
    setWorkingId(file.id);
    setError('');
    setNotice('');
    try {
      await deleteCompanyFile(file.id);
      await reloadProfile();
      setNotice(`${file.fileName} removed.`);
    } catch (deleteError) {
      setError(getErrorMessage(deleteError));
    } finally {
      setWorkingId('');
    }
  };

  const renderProfileFields = (fields) => fields.map((field) => (
    <label className={`${styles.field} ${field.multiline ? styles.wideField : ''}`} key={field.key}>
      <span>{field.label}{field.required && <b aria-hidden="true"> *</b>}</span>
      {field.multiline ? (
        <textarea
          required={field.required}
          maxLength={field.maxLength}
          value={formValues[field.key]}
          onChange={(event) => updateDraft(field.key, event.target.value)}
          rows={3}
        />
      ) : (
        <input
          type={field.type || 'text'}
          required={field.required}
          maxLength={field.maxLength}
          value={formValues[field.key]}
          onChange={(event) => updateDraft(field.key, event.target.value)}
        />
      )}
    </label>
  ));

  const renderProfileEditActions = () => (
    <div className={styles.actions}>
      <button
        type="button"
        className={styles.secondaryButton}
        onClick={cancelEditing}
        disabled={profileSaving}
      >
        <X size={15} /> Cancel
      </button>
      <button type="submit" className={styles.primaryButton} disabled={profileSaving}>
        <Save size={16} />
        {profileSaving ? 'Saving…' : 'Save changes'}
      </button>
    </div>
  );

  return (
    <section className={styles.page} aria-labelledby="company-info-title">
      <header className={styles.heading}>
        <div>
          <p className={styles.kicker}>Supa Director</p>
          <h2 id="company-info-title">Company Information</h2>
          <p>Manage the organization profile shown across Science Bees.</p>
        </div>
      </header>

      {error && <p className={styles.error} role="alert">{error}</p>}
      {notice && <p className={styles.success} role="status">{notice}</p>}

      <nav className={styles.tabs} role="tablist" aria-label="Company information sections">
        {SECTIONS.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={section === item.id}
              disabled={Boolean(editingSection)}
              className={section === item.id ? styles.activeTab : ''}
              onClick={() => {
                setSection(item.id);
                setError('');
                setNotice('');
              }}
            >
              <Icon size={16} />
              {item.label}
            </button>
          );
        })}
      </nav>

      {profileQuery.isPending ? (
        <p className={styles.loading} role="status">Loading company information…</p>
      ) : profileQuery.error ? (
        <p className={styles.error} role="alert">{getErrorMessage(profileQuery.error)}</p>
      ) : (
        <div className={styles.panel}>
          {section === 'organization' && (
            <div>
              <div className={styles.sectionHeading}>
                <div>
                  <h3>Organization & Contact</h3>
                  <p>These details are used on the public website and registration documents.</p>
                </div>
                {!editingSection && (
                  <button
                    type="button"
                    className={styles.editButton}
                    onClick={() => beginEditing('organization')}
                  >
                    <Pencil size={15} /> Edit
                  </button>
                )}
              </div>
              {editingSection === 'organization' ? (
                <form onSubmit={saveProfile}>
                  <div className={styles.formGrid}>
                    {renderProfileFields(PROFILE_FIELDS.organization)}
                  </div>
                  {renderProfileEditActions()}
                </form>
              ) : (
                <dl className={styles.detailGrid}>
                  {PROFILE_FIELDS.organization.map((field) => (
                    <Detail
                      key={field.key}
                      label={field.label}
                      value={profile[field.key]}
                    />
                  ))}
                </dl>
              )}
            </div>
          )}

          {section === 'banking' && (
            <div>
              <div className={styles.sectionHeading}>
                <div>
                  <h3>Banking</h3>
                  <p>Banking information is used on invoices and proof-of-payment instructions.</p>
                </div>
                {!editingSection && (
                  <button
                    type="button"
                    className={styles.editButton}
                    onClick={() => beginEditing('banking')}
                  >
                    <Pencil size={15} /> Edit
                  </button>
                )}
              </div>
              {editingSection === 'banking' ? (
                <form onSubmit={saveProfile}>
                  <div className={styles.formGrid}>
                    {renderProfileFields(PROFILE_FIELDS.banking)}
                  </div>
                  {renderProfileEditActions()}
                </form>
              ) : (
                <dl className={styles.detailGrid}>
                  {PROFILE_FIELDS.banking.map((field) => (
                    <Detail
                      key={field.key}
                      label={field.label}
                      value={profile[field.key]}
                    />
                  ))}
                </dl>
              )}
            </div>
          )}

          {section === 'agreements' && (
            <div>
              <div className={styles.sectionHeading}>
                <div>
                  <h3>Client agreements</h3>
                  <p>
                    Add the agreement link sent with each registration invoice.
                    High School registrations use the client-parent agreement;
                    University registrations use the University client agreement.
                  </p>
                </div>
                {!editingSection && (
                  <button
                    type="button"
                    className={styles.editButton}
                    onClick={() => beginEditing('agreements')}
                  >
                    <Pencil size={15} /> Edit
                  </button>
                )}
              </div>
              {editingSection === 'agreements' ? (
                <form onSubmit={saveProfile}>
                  <div className={styles.formGrid}>
                    {renderProfileFields(PROFILE_FIELDS.agreements)}
                  </div>
                  {renderProfileEditActions()}
                </form>
              ) : (
                <dl className={styles.detailGrid}>
                  {PROFILE_FIELDS.agreements.map((field) => (
                    <Detail
                      key={field.key}
                      label={field.label}
                      value={profile[field.key]}
                      link={field.link}
                    />
                  ))}
                </dl>
              )}
            </div>
          )}

          {section === 'files' && (
            <div className={styles.filesSection}>
              <div className={styles.sectionHeading}>
                <div>
                  <h3>Logo & Company Files</h3>
                  <p>Logo images and files are stored privately; file links expire after five minutes.</p>
                </div>
                {editingSection === 'files' ? (
                  <button type="button" className={styles.secondaryButton} onClick={cancelEditing}>
                    <X size={15} /> Done
                  </button>
                ) : (
                  <button
                    type="button"
                    className={styles.editButton}
                    onClick={() => beginEditing('files')}
                  >
                    <Pencil size={15} /> Edit
                  </button>
                )}
              </div>
              <div className={styles.logoCard}>
                <div className={styles.logoPreview}>
                  {profile.logoUrl ? (
                    <img src={profile.logoUrl} alt={`${profile.companyName} logo preview`} />
                  ) : (
                    <ImagePlus size={32} />
                  )}
                </div>
                <div className={styles.logoMeta}>
                  <strong>Company logo</strong>
                  <span>JPEG or PNG · up to 10 MiB</span>
                  {editingSection === 'files' && (
                    <label className={styles.secondaryButton}>
                      <Upload size={15} />
                      {logoUploading ? 'Uploading…' : profile.logoUrl ? 'Replace logo' : 'Upload logo'}
                      <input
                        type="file"
                        accept="image/jpeg,image/png,.jpg,.jpeg,.png"
                        onChange={handleLogoUpload}
                        disabled={logoUploading}
                      />
                    </label>
                  )}
                </div>
              </div>

              <div className={styles.sectionHeading}>
                <div>
                  <h3>Company files</h3>
                  <p>PDF, JPEG, or PNG files · up to 10 MiB each</p>
                </div>
                {editingSection === 'files' && (
                  <label className={styles.primaryButton}>
                    <Plus size={16} />
                    {fileUploading ? 'Uploading…' : 'Upload file'}
                    <input
                      type="file"
                      accept="application/pdf,image/jpeg,image/png,.pdf,.jpg,.jpeg,.png"
                      onChange={handleCompanyFileUpload}
                      disabled={fileUploading}
                    />
                  </label>
                )}
              </div>
              {(profile.files ?? []).length === 0 ? (
                <p className={styles.emptyState}>No company files have been uploaded.</p>
              ) : (
                <ul className={styles.fileList}>
                  {(profile.files ?? []).map((file) => (
                    <li key={file.id}>
                      <FileText size={18} />
                      <div className={styles.fileMeta}>
                        <strong>{file.fileName}</strong>
                        <span>
                          {Math.max(1, Math.ceil(file.sizeBytes / 1024))} KB · uploaded {formatDate(file.createdAtUtc)}
                        </span>
                      </div>
                      <div className={styles.actions}>
                        <a
                          className={styles.secondaryButton}
                          href={file.downloadUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          Open
                        </a>
                        {editingSection === 'files' && (
                          <button
                            type="button"
                            className={styles.deleteButton}
                            disabled={workingId === file.id}
                            onClick={() => removeCompanyFile(file)}
                          >
                            <Trash2 size={15} />
                            {workingId === file.id ? 'Removing…' : 'Remove'}
                          </button>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {section === 'social' && (
            <div>
              <div className={styles.sectionHeading}>
                <div>
                  <h3>Social Links</h3>
                  <p>Manage the links displayed in the public website footer.</p>
                </div>
                {editingSection === 'social' ? (
                  <div className={styles.actions}>
                    {!socialDraft && (
                      <button type="button" className={styles.primaryButton} onClick={openNewSocialForm}>
                        <Plus size={16} />
                        Add social link
                      </button>
                    )}
                    <button type="button" className={styles.secondaryButton} onClick={cancelEditing}>
                      <X size={15} /> Done
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    className={styles.editButton}
                    onClick={() => beginEditing('social')}
                  >
                    <Pencil size={15} /> Edit
                  </button>
                )}
              </div>
              {socialDraft && (
                <form className={styles.socialForm} onSubmit={saveSocialLink}>
                  <label className={styles.field}>
                    <span>Link name</span>
                    <input
                      required
                      maxLength={80}
                      value={socialDraft.name}
                      onChange={(event) => setSocialDraft((current) => ({
                        ...current,
                        name: event.target.value,
                      }))}
                      placeholder="Instagram"
                    />
                  </label>
                  <label className={styles.field}>
                    <span>URL</span>
                    <input
                      required
                      type="url"
                      maxLength={2048}
                      value={socialDraft.url}
                      onChange={(event) => setSocialDraft((current) => ({
                        ...current,
                        url: event.target.value,
                      }))}
                      placeholder="https://example.com/sciencebees"
                    />
                  </label>
                  <div className={styles.actions}>
                    <button
                      type="button"
                      className={styles.secondaryButton}
                      onClick={closeSocialForm}
                      disabled={socialSaving}
                    >
                      <X size={15} /> Cancel
                    </button>
                    <button type="submit" className={styles.primaryButton} disabled={socialSaving}>
                      <Save size={15} />
                      {socialSaving ? 'Saving…' : editingSocialId ? 'Save link' : 'Add link'}
                    </button>
                  </div>
                </form>
              )}
              {(profile.socialLinks ?? []).length === 0 ? (
                <p className={styles.emptyState}>No social links have been added.</p>
              ) : (
                <ul className={styles.socialList}>
                  {(profile.socialLinks ?? []).map((link) => (
                    <li key={link.id || link.name}>
                      <Link2 size={18} />
                      <div className={styles.fileMeta}>
                        <strong>{link.name}</strong>
                        <a href={link.url} target="_blank" rel="noopener noreferrer">{link.url}</a>
                      </div>
                      {editingSection === 'social' && (
                        <div className={styles.actions}>
                          <button
                            type="button"
                            className={styles.secondaryButton}
                            onClick={() => openEditSocialForm(link)}
                          >
                            <Pencil size={15} /> Edit
                          </button>
                          <button
                            type="button"
                            className={styles.deleteButton}
                            disabled={!link.id || workingId === link.id}
                            onClick={() => removeSocialLink(link)}
                          >
                            <Trash2 size={15} />
                            {workingId === link.id ? 'Removing…' : 'Remove'}
                          </button>
                        </div>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
