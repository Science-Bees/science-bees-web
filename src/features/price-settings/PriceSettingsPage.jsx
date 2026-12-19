import { useEffect, useState } from 'react';
import {
  getPricingManagement,
  savePricingManagement,
} from '@entities/pricing';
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

export default function PriceSettingsPage() {
  const [settings, setSettings] = useState(EMPTY_SETTINGS);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);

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

  if (loading) {
    return (
      <section className={styles.page} aria-busy="true">
        <p className={styles.loading}>Loading price settings…</p>
      </section>
    );
  }

  return (
    <section className={styles.page} aria-labelledby="price-settings-title">
      <header className={styles.heading}>
        <div>
          <p className={styles.kicker}>Supa Director</p>
          <h2 id="price-settings-title">Price settings</h2>
          <p>Set the prices shown to students and the discount applied to new registrations.</p>
        </div>
        <span className={styles.reference}>PRICING · SETTINGS</span>
      </header>

      {error && <p className={styles.error} role="alert">{error}</p>}
      {saved && (
        <p className={styles.success} role="status" aria-live="polite">
          Price settings saved.
        </p>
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
            <label>
              <span>Promotion active</span>
              <input
                type="checkbox"
                name="discountActive"
                checked={settings.discountActive}
                onChange={(event) => update('discountActive', event.target.checked)}
              />
            </label>
            <label>
              <span>Division</span>
              <select
                name="discountDivision"
                value={settings.discountDivision}
                onChange={(event) => update('discountDivision', event.target.value)}
              >
                <option value="HS">High School</option>
                <option value="UNI">University</option>
              </select>
            </label>
            <label>
              <span>Promotion name</span>
              <input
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

        <button type="submit" disabled={saving} aria-busy={saving}>
          {saving ? 'Saving…' : 'Save price settings'}
        </button>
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
      <input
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
