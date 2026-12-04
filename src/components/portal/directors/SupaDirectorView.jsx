import { useState } from 'react';
import DirectorView from '../DirectorView';
import OperationsManagerView from './OperationsManagerView';
import MarketingHeadView from './MarketingHeadView';
import WellnessWelfareView from './WellnessWelfareView';
import FinancialOfficerView from './FinancialOfficerView';
import AcademicHeadView from './AcademicHeadView';
import CompanyProfileSettings from './CompanyProfileSettings';

export default function SupaDirectorView(props) {
  const [scope, setScope] = useState('master');
  const [promoDate, setPromoDate] = useState('');
  const [promoDateMessage, setPromoDateMessage] = useState('');

  const handlePromoDateSubmit = (event) => {
    event.preventDefault();
    if (!promoDate) return;
    props.onAddApprovedPromoDate(promoDate);
    setPromoDateMessage(`${promoDate} is now approved for a free promo class.`);
    setPromoDate('');
  };

  return (
    <div>
      <div className="portal-tabs" role="group" aria-label="Supa Director workspace switcher">
        <button type="button" className="btn portal-tab" aria-pressed={scope === 'master'} onClick={() => setScope('master')}>
          Master Overview &amp; Pricing
        </button>
        <button type="button" className="btn portal-tab" aria-pressed={scope === 'ops'} onClick={() => setScope('ops')}>
          Operations
        </button>
        <button type="button" className="btn portal-tab" aria-pressed={scope === 'marketing'} onClick={() => setScope('marketing')}>
          Marketing
        </button>
        <button type="button" className="btn portal-tab" aria-pressed={scope === 'wellness'} onClick={() => setScope('wellness')}>
          Wellness &amp; Welfare
        </button>
        <button type="button" className="btn portal-tab" aria-pressed={scope === 'finance'} onClick={() => setScope('finance')}>
          Finance
        </button>
        <button type="button" className="btn portal-tab" aria-pressed={scope === 'academics'} onClick={() => setScope('academics')}>
          Academics
        </button>
        <button type="button" className="btn portal-tab" aria-pressed={scope === 'promo_calendar'} onClick={() => setScope('promo_calendar')}>
          Promo calendar dates
        </button>
        <button type="button" className="btn portal-tab" aria-pressed={scope === 'company'} onClick={() => setScope('company')}>
          Company profile
        </button>
      </div>

      {scope === 'master' && <DirectorView {...props} />}
      {scope === 'company' && <CompanyProfileSettings />}
      {scope === 'ops' && (
        <OperationsManagerView
          registrations={props.registrations}
          opsData={props.opsData}
          tutors={props.tutors}
          onSignSessionLog={props.onSignSessionLog}
          onToggleFeedbackReviewed={props.onToggleFeedbackReviewed}
        />
      )}
      {scope === 'marketing' && (
        <MarketingHeadView
          registrations={props.registrations}
          opsData={props.opsData}
          tutors={props.tutors}
          onAddMarketingPromoDay={props.onAddMarketingPromoDay}
        />
      )}
      {scope === 'wellness' && <WellnessWelfareView opsData={props.opsData} registrations={props.registrations} />}
      {scope === 'finance' && (
        <FinancialOfficerView
          registrations={props.registrations}
          opsData={props.opsData}
          tutors={props.tutors}
          onAllocateBudget={props.onAllocateBudget}
          onAddTransaction={props.onAddTransaction}
          onMarkPayoutPaid={props.onMarkPayoutPaid}
          onSetTutorCommissionPercent={props.onSetTutorCommissionPercent}
          onReviewTutorPromotion={props.onReviewTutorPromotion}
          onGenerateTutorPayouts={props.onGenerateTutorPayouts}
        />
      )}
      {scope === 'academics' && (
        <AcademicHeadView
          opsData={props.opsData}
          tutors={props.tutors}
          registrations={props.registrations}
          onShiftToEnrolled={props.onShiftToEnrolled}
          onRetryEnrollment={props.onRetryEnrollment}
          onReplaceSubject={props.onReplaceSubject}
          onToggleScheduleClash={props.onToggleScheduleClash}
          onSetTutorAssignment={props.onSetTutorAssignment}
        />
      )}
      {scope === 'promo_calendar' && (
        <section className="portal-card tutor-form">
          <h3 className="portal-section-title">Approve Marketing promo dates</h3>
          <p className="portal-muted">
            Marketing can schedule a free tutor class only on dates approved here. Choose a future date for this year's promo calendar.
          </p>
          <form className="tutor-date-form" onSubmit={handlePromoDateSubmit}>
            <label className="form-field">
              <span>Approved date</span>
              <input
                type="date"
                required
                min={new Date().toISOString().slice(0, 10)}
                value={promoDate}
                onChange={(event) => setPromoDate(event.target.value)}
              />
            </label>
            <button type="submit" className="btn btn-purple">Approve date</button>
          </form>
          {promoDateMessage && <p className="portal-form-message" role="status">{promoDateMessage}</p>}
          <div className="portal-student-list tutor-approved-dates">
            {props.opsData.approvedPromoDates.length === 0 ? (
              <p className="portal-muted">No promo dates have been approved yet.</p>
            ) : props.opsData.approvedPromoDates.map((date) => (
              <article className="portal-file-row" key={date}>
                <strong>{date}</strong>
                <div>
                  {props.opsData.marketingPromoDays.some((promo) => promo.date === date) && (
                    <span className="portal-muted">Promo scheduled · </span>
                  )}
                  <button
                    type="button"
                    className="btn portal-quiet-button"
                    disabled={props.opsData.marketingPromoDays.some((promo) => promo.date === date)}
                    onClick={() => props.onRemoveApprovedPromoDate(date)}
                  >
                    Remove date
                  </button>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}