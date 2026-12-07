import { useEffect, useState } from 'react';
import { getCompanyProfile, updateCompanyProfile, uploadCompanyLogo } from '../../entities/company-profile/api/companyProfile.js';

const EMPTY_PROFILE = {
  companyName: '',
  tagline: '',
  legalName: '',
  registrationNumber: '',
  supportEmail: '',
  operationsEmail: '',
  adminWhatsapp: '',
  bankName: '',
  bankAccountName: '',
  bankAccountNumber: '',
  bankBranchCode: '',
  socialLinks: [],
  logoDataUrl: null,
};

const PROFILE_FIELDS = [
  ['companyName', 'Public company name'],
  ['tagline', 'Company tagline'],
  ['legalName', 'Legal company name'],
  ['registrationNumber', 'Company registration number'],
  ['supportEmail', 'Support email'],
  ['operationsEmail', 'Operations email'],
  ['adminWhatsapp', 'Admin WhatsApp'],
  ['bankName', 'Bank name'],
  ['bankAccountName', 'Bank account name'],
  ['bankAccountNumber', 'Bank account number'],
  ['bankBranchCode', 'Bank branch code'],
];

export default function CompanyProfileSettings() {
  const [profile, setProfile] = useState(EMPTY_PROFILE);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    getCompanyProfile(controller.signal)
      .then(setProfile)
      .catch((loadError) => {
        if (!controller.signal.aborted) setError(loadError.message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, []);

  const updateField = (field, value) =>
    setProfile((current) => ({ ...current, [field]: value }));

  const updateSocialLink = (index, field, value) => {
    setProfile((current) => ({
      ...current,
      socialLinks: current.socialLinks.map((link, itemIndex) =>
        itemIndex === index ? { ...link, [field]: value } : link
      ),
    }));
  };

  const handleSave = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    setMessage('');
    try {
      const profileRequest = { ...profile };
      delete profileRequest.logoDataUrl;
      const saved = await updateCompanyProfile(profileRequest);
      setProfile(saved);
      setMessage('Company profile saved.');
    } catch (saveError) {
      setError(saveError.message);
    } finally {
      setSaving(false);
    }
  };

  const handleLogoUpload = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setError('');
    setMessage('');
    try {
      setProfile(await uploadCompanyLogo(file));
      setMessage('Company logo uploaded and saved as a Base64 company file.');
    } catch (uploadError) {
      setError(uploadError.message);
    } finally {
      event.target.value = '';
    }
  };

  if (loading) {
    return <section className="portal-card" role="status">Loading company profile…</section>;
  }

  return (
    <section className="portal-card tutor-form">
      <h3 className="portal-section-title">Company profile &amp; files</h3>
      <p className="portal-muted">
        These details are used on registration PDFs and the public site. The logo is stored as Base64 in the company files table.
      </p>
      {error && <p className="portal-form-error" role="alert">{error}</p>}
      {message && <p className="portal-form-message" role="status">{message}</p>}
      <form className="company-profile-form" onSubmit={handleSave}>
        <div className="company-profile-grid">
          {PROFILE_FIELDS.map(([field, label]) => (
            <label className="form-field" key={field}>
              <span>{label}</span>
              <input
                type={field.toLowerCase().includes('email') ? 'email' : 'text'}
                required
                value={profile[field] || ''}
                onChange={(event) => updateField(field, event.target.value)}
              />
            </label>
          ))}
        </div>
        <div className="company-social-links">
          <div className="company-social-heading">
            <strong>Social links</strong>
            <button
              type="button"
              className="btn portal-quiet-button"
              onClick={() => updateField('socialLinks', [...profile.socialLinks, { name: '', url: '' }])}
            >
              Add social link
            </button>
          </div>
          {profile.socialLinks.map((link, index) => (
            <div className="company-social-row" key={`${link.name}-${index}`}>
              <label className="form-field">
                <span>Platform</span>
                <input required value={link.name} onChange={(event) => updateSocialLink(index, 'name', event.target.value)} />
              </label>
              <label className="form-field">
                <span>URL</span>
                <input type="url" required value={link.url} onChange={(event) => updateSocialLink(index, 'url', event.target.value)} />
              </label>
              <button
                type="button"
                className="btn portal-quiet-button"
                aria-label={`Remove ${link.name || 'social'} link`}
                onClick={() => updateField('socialLinks', profile.socialLinks.filter((_, itemIndex) => itemIndex !== index))}
              >
                Remove
              </button>
            </div>
          ))}
        </div>
        <div className="company-logo-row">
          {profile.logoDataUrl && <img src={profile.logoDataUrl} alt="Current company logo" />}
          <label className="form-field">
            <span>Upload JPEG logo (max 5 MB)</span>
            <input type="file" accept="image/jpeg,.jpg,.jpeg" onChange={handleLogoUpload} />
          </label>
        </div>
        <button type="submit" className="btn btn-purple" disabled={saving}>
          {saving ? 'Saving…' : 'Save company profile'}
        </button>
      </form>
    </section>
  );
}
