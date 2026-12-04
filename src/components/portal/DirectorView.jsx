import { HS_PROMOTION_PRICES } from '../../data/subjects';
import DirectorChart from './DirectorChart';
import RegistrationEnrollmentPanel from './RegistrationEnrollmentPanel';

export default function DirectorView({
  registrations,
  onShiftToEnrolled,
  onRetryEnrollment,
  onReplaceSubject,
  pricing,
  onUpdatePricing,
  onToggleDiscount,
}) {
  const registeredCount = registrations.filter((student) => student.status !== 'Enrolled').length;
  const enrolledCount = registrations.filter((student) => student.status === 'Enrolled').length;
  const countsByDivision = registrations.reduce((counts, student) => {
    const division = student.division === 'HS' ? 'highSchool' : 'university';
    if (student.status !== 'Enrolled') counts[division].registered += 1;
    if (student.status === 'Enrolled') counts[division].enrolled += 1;
    return counts;
  }, {
    highSchool: { registered: 0, enrolled: 0 },
    university: { registered: 0, enrolled: 0 },
  });
  const registrationChartData = {
    labels: ['High School', 'University'],
    datasets: [
      {
        label: 'Registered',
        data: [countsByDivision.highSchool.registered, countsByDivision.university.registered],
        backgroundColor: '#9a6700',
      },
      {
        label: 'Enrolled',
        data: [countsByDivision.highSchool.enrolled, countsByDivision.university.enrolled],
        backgroundColor: '#047857',
      },
    ],
  };

  return (
    <section>
      <div className={`portal-card pricing-control${pricing.discountActive ? ' pricing-control-active' : ''}`}>
        <div className="portal-pricing-head">
          <div>
            <p className="portal-kpi-label">Pricing & seasonal discount control</p>
            <h3>
              HS standard: R{pricing.hs1Subject} / R{pricing.hs2Subjects} / R{pricing.hs3PlusSubjects}
              {' · '}UNI: R{pricing.uniPerModule} per module
            </h3>
            <p className="portal-muted">
              HS promotion caps: 2 subjects R{HS_PROMOTION_PRICES.twoSubjects}; first 3 R{HS_PROMOTION_PRICES.firstThreeSubjects}, never above the standard rate. One subject and extras stay at the standard rate.
            </p>
          </div>
          <button
            type="button"
            onClick={onToggleDiscount}
            className={`btn ${pricing.discountActive ? 'btn-enrollment-confirmed' : 'btn-purple'}`}
            aria-pressed={pricing.discountActive}
          >
            {pricing.discountActive
              ? `Deactivate ${pricing.discountName} (${pricing.discountDivision || 'HS'})`
              : 'Activate discount'}
          </button>
        </div>

        <div className="portal-pricing-grid">
          <label className="portal-pricing-field">
            <span>Discount applies to</span>
            <select
              value={pricing.discountDivision || 'HS'}
              onChange={(event) => onUpdatePricing({ discountDivision: event.target.value })}
            >
              <option value="HS">High School</option>
              <option value="UNI">University</option>
            </select>
          </label>
          <label className="portal-pricing-field">
            <span>HS · 1 subject (R)</span>
            <input
              type="number"
              min="0"
              step="1"
              value={pricing.hs1Subject}
              onChange={(event) => onUpdatePricing({ hs1Subject: Math.max(0, Number(event.target.value)) })}
            />
          </label>
          <label className="portal-pricing-field">
            <span>HS · 2 subjects (R)</span>
            <input
              type="number"
              min="0"
              step="1"
              value={pricing.hs2Subjects}
              onChange={(event) => onUpdatePricing({ hs2Subjects: Math.max(0, Number(event.target.value)) })}
            />
          </label>
          <label className="portal-pricing-field">
            <span>HS · first 3 subjects (R)</span>
            <input
              type="number"
              min="0"
              step="1"
              value={pricing.hs3PlusSubjects}
              onChange={(event) => onUpdatePricing({ hs3PlusSubjects: Math.max(0, Number(event.target.value)) })}
            />
          </label>
          <label className="portal-pricing-field">
            <span>UNI · per module (R)</span>
            <input
              type="number"
              min="0"
              step="1"
              value={pricing.uniPerModule}
              onChange={(event) => onUpdatePricing({ uniPerModule: Math.max(0, Number(event.target.value)) })}
            />
          </label>
          {pricing.discountDivision === 'UNI' ? (
            <label className="portal-pricing-field">
              <span>UNI discount (%)</span>
              <input
                type="number"
                min="0"
                max="100"
                step="1"
                value={pricing.discountPercent}
                onChange={(event) => onUpdatePricing({
                  discountPercent: Math.min(100, Math.max(0, Number(event.target.value))),
                })}
              />
            </label>
          ) : (
            <div className="portal-pricing-field portal-pricing-fixed">
              <span>HS promotion prices</span>
              <strong>2 subjects R{HS_PROMOTION_PRICES.twoSubjects} · first 3 R{HS_PROMOTION_PRICES.firstThreeSubjects}</strong>
              <small>Fixed bundle offer; no percentage is applied.</small>
            </div>
          )}
          <label className="portal-pricing-field">
            <span>Promotion name</span>
            <input
              type="text"
              value={pricing.discountName}
              onChange={(event) => onUpdatePricing({ discountName: event.target.value })}
            />
          </label>
        </div>
      </div>

      <div className="portal-kpi-grid">
        <div className="portal-card">
          <p className="portal-kpi-label">Registered</p>
          <strong className="portal-kpi-value">{registeredCount}</strong>
        </div>
        <div className="portal-card">
          <p className="portal-kpi-label">Enrolled</p>
          <strong className="portal-kpi-value">{enrolledCount}</strong>
        </div>
      </div>

      <div className="portal-chart-grid">
        <DirectorChart
          title="Registrations by division"
          description="Compare new registrations with enrolled students to spot where follow-up may be needed."
          data={registrationChartData}
        />
      </div>

      <RegistrationEnrollmentPanel
        registrations={registrations}
        onEnroll={onShiftToEnrolled}
        onRetryEnrollment={onRetryEnrollment}
        onReplaceSubject={onReplaceSubject}
      />
    </section>
  );
}
