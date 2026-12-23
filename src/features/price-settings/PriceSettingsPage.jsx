import { useEffect, useState } from 'react';
import {
  getCommissionNotice,
  getPricingManagement,
  savePricingManagement,
  updateCommissionNotice,
} from '@entities/pricing';
import { Alert, Button, Checkbox, Input, PageHeader, Select, Skeleton } from '@shared/ui';
import styles from './PriceSettingsPage.module.css';

const EMPTY_SETTINGS = {
  hs1Subject: 0,
  hs2Subjects: 0,
  hs3PlusSubjects: 0,
  hsExtraSubjectPrice: 0,
  hs2PromotionPrice: 0,
  hs3PromotionPrice: 0,
  uniPerModule: 0,
  discountActive: false,
  discountDivision: 'HS',
  discountName: '',
  discountPercent: 0,
  monthlyFixedOverhead: 0,
};

function numberValue(value) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function toLocalDateTimeInput(value) {
  if (!value) return '';
  const date = new Date(value);
  const localDate = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return localDate.toISOString().slice(0, 16);
}

export default function PriceSettingsPage() {
  const [settings, setSettings] = useState(EMPTY_SETTINGS);
  const [commissionNotice, setCommissionNotice] = useState(null);
  const [commissionForm, setCommissionForm] = useState({
    scheduledCompanyCommissionPercent: '',
    effectiveAtLocal: '',
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [commissionSaving, setCommissionSaving] = useState(false);
  const [error, setError] = useState('');
  const [commissionError, setCommissionError] = useState('');
  const [saved, setSaved] = useState(false);
  const [commissionSaved, setCommissionSaved] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    getPricingManagement(controller.signal)
      .then((result) => {
        if (!controller.signal.aborted) setSettings(result);
      })
      .catch((caught) => {
        if (!controller.signal.aborted) setError(caught.message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    getCommissionNotice(controller.signal)
      .then((result) => {
        if (!controller.signal.aborted) {
          setCommissionNotice(result);
          setCommissionForm({
            scheduledCompanyCommissionPercent:
              result.scheduledCompanyCommissionPercent ?? '',
            effectiveAtLocal: toLocalDateTimeInput(result.effectiveDateUtc),
          });
        }
      })
      .catch((caught) => {
        if (!controller.signal.aborted) setError(caught.message);
      });
    return () => controller.abort();
  }, []);

  const update = (field, value) => {
    setSaved(false);
    setSettings((current) => ({ ...current, [field]: value }));
  };

  const submit = async (event) => {
    event.preventDefault();
    setSaving(true);
    setSaved(false);
    setError('');
    try {
      const result = await savePricingManagement(settings);
      setSettings(result);
      setSaved(true);
    } catch (caught) {
      setError(caught.message);
    } finally {
      setSaving(false);
    }
  };

  const submitCommissionSchedule = async (event) => {
    event.preventDefault();
    setCommissionSaving(true);
    setCommissionSaved(false);
    setCommissionError('');
    try {
      const result = await updateCommissionNotice({
        scheduledCompanyCommissionPercent: Number(
          commissionForm.scheduledCompanyCommissionPercent
        ),
        effectiveAtUtc: new Date(commissionForm.effectiveAtLocal).toISOString(),
      });
      setCommissionNotice(result);
      setCommissionForm({
        scheduledCompanyCommissionPercent:
          result.scheduledCompanyCommissionPercent ?? '',
        effectiveAtLocal: toLocalDateTimeInput(result.effectiveDateUtc),
      });
      setCommissionSaved(true);
    } catch (caught) {
      setCommissionError(caught.message);
    } finally {
      setCommissionSaving(false);
    }
  };

  const cancelCommissionSchedule = async () => {
    setCommissionSaving(true);
    setCommissionSaved(false);
    setCommissionError('');
    try {
      const result = await updateCommissionNotice({
        scheduledCompanyCommissionPercent: null,
        effectiveAtUtc: null,
      });
      setCommissionNotice(result);
      setCommissionForm({
        scheduledCompanyCommissionPercent: '',
        effectiveAtLocal: '',
      });
      setCommissionSaved(true);
    } catch (caught) {
      setCommissionError(caught.message);
    } finally {
      setCommissionSaving(false);
    }
  };

  if (loading) {
    return (
      <section className={styles.page} aria-busy="true">
        <Skeleton height="2rem" width="12rem" />
      </section>
    );
  }

  return (
    <section className={styles.page} aria-labelledby="price-settings-title">
      <PageHeader
        eyebrow="Supa Director"
        title="Price settings"
        titleId="price-settings-title"
        description="Set the prices shown to students and the discount applied to new registrations."
      />

      {error && <Alert tone="danger">{error}</Alert>}
      {saved && (
        <Alert tone="success">Price settings saved.</Alert>
      )}
      {commissionNotice && (
        <Alert tone="info">
          Company commission: {commissionNotice.currentCompanyCommissionPercent}%.
          {commissionNotice.scheduledCompanyCommissionPercent == null
            ? ' No future rate is scheduled.'
            : ` ${commissionNotice.scheduledCompanyCommissionPercent}% takes effect ${commissionNotice.effectiveDateUtc ? new Date(commissionNotice.effectiveDateUtc).toLocaleDateString() : 'on an unconfigured date'}${commissionNotice.daysUntilEffective == null ? '' : ` (${commissionNotice.daysUntilEffective} days)`}.`}
        </Alert>
      )}

      <form className={styles.form} onSubmit={submit}>
        <fieldset>
          <legend>High School standard prices</legend>
          <div className={styles.grid}>
            <NumberField label="One subject" value={settings.hs1Subject} onChange={(value) => update('hs1Subject', value)} />
            <NumberField label="Two subjects" value={settings.hs2Subjects} onChange={(value) => update('hs2Subjects', value)} />
            <NumberField label="First three subjects" value={settings.hs3PlusSubjects} onChange={(value) => update('hs3PlusSubjects', value)} />
            <NumberField label="Each additional subject" value={settings.hsExtraSubjectPrice} onChange={(value) => update('hsExtraSubjectPrice', value)} />
          </div>
        </fieldset>

        <fieldset>
          <legend>University standard price</legend>
          <div className={styles.grid}>
            <NumberField label="Per module" value={settings.uniPerModule} onChange={(value) => update('uniPerModule', value)} />
          </div>
        </fieldset>

        <fieldset>
          <legend>Promotion</legend>
          <div className={styles.grid}>
            <Checkbox
              label="Promotion active"
              className={styles.checkboxField}
              name="discountActive"
              checked={settings.discountActive}
              onChange={(event) => update('discountActive', event.target.checked)}
            />
            <label>
              <span>Division</span>
              <Select
                name="discountDivision"
                value={settings.discountDivision}
                onChange={(event) => update('discountDivision', event.target.value)}
              >
                <option value="HS">High School</option>
                <option value="UNI">University</option>
              </Select>
            </label>
            <label>
              <span>Promotion name</span>
              <Input
                name="discountName"
                required
                maxLength={80}
                value={settings.discountName}
                onChange={(event) => update('discountName', event.target.value)}
              />
            </label>
            <NumberField label="University discount (%)" value={settings.discountPercent} onChange={(value) => update('discountPercent', value)} max={100} />
            <NumberField label="HS two-subject promotion cap" value={settings.hs2PromotionPrice} onChange={(value) => update('hs2PromotionPrice', value)} />
            <NumberField label="HS first-three promotion cap" value={settings.hs3PromotionPrice} onChange={(value) => update('hs3PromotionPrice', value)} />
          </div>
        </fieldset>

        <fieldset>
          <legend>Internal</legend>
          <div className={styles.grid}>
            <NumberField label="Monthly fixed overhead" value={settings.monthlyFixedOverhead} onChange={(value) => update('monthlyFixedOverhead', value)} step="0.01" />
          </div>
        </fieldset>

        <Button type="submit" variant="primary" loading={saving} aria-busy={saving}>
          {saving ? 'Saving…' : 'Save price settings'}
        </Button>
      </form>

      <form className={styles.form} onSubmit={submitCommissionSchedule}>
        <fieldset>
          <legend>Company commission schedule</legend>
          <p>Schedule a future company commission rate from 5% to 30%.</p>
          <div className={styles.grid}>
            <label>
              <span>Future company commission (%)</span>
              <Input
                type="number"
                min="5"
                max="30"
                step="0.01"
                required
                value={commissionForm.scheduledCompanyCommissionPercent}
                onChange={(event) => {
                  setCommissionSaved(false);
                  setCommissionForm((current) => ({
                    ...current,
                    scheduledCompanyCommissionPercent: event.target.value,
                  }));
                }}
              />
            </label>
            <label>
              <span>Effective date and time (local)</span>
              <Input
                type="datetime-local"
                required
                value={commissionForm.effectiveAtLocal}
                onChange={(event) => {
                  setCommissionSaved(false);
                  setCommissionForm((current) => ({
                    ...current,
                    effectiveAtLocal: event.target.value,
                  }));
                }}
              />
            </label>
          </div>
          <p>The effective instant is saved in UTC and applied automatically.</p>
        </fieldset>
        {commissionError && (
          <Alert tone="danger">{commissionError}</Alert>
        )}
        {commissionSaved && (
          <Alert tone="success">Commission schedule saved.</Alert>
        )}
        <Button type="submit" variant="primary" loading={commissionSaving} aria-busy={commissionSaving}>
          {commissionSaving ? 'Saving…' : 'Schedule commission change'}
        </Button>
        <Button
          type="button"
          disabled={commissionSaving || commissionNotice?.scheduledCompanyCommissionPercent == null}
          onClick={cancelCommissionSchedule}
          variant="secondary"
        >
          Cancel scheduled change
        </Button>
      </form>
    </section>
  );
}

function NumberField({
  label,
  value,
  onChange,
  max,
  step = '1',
}) {
  const name = label
    .toLowerCase()
    .replaceAll(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  return (
    <label>
      <span>{label}</span>
      <Input
        type="number"
        name={name}
        inputMode="decimal"
        autoComplete="off"
        min="0"
        max={max}
        step={step}
        value={value}
        onChange={(event) => onChange(numberValue(event.target.value))}
      />
    </label>
  );
}
