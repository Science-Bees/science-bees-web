import { useState } from 'react';
import DirectorView from './DirectorView.jsx';
import OperationsManagerView from '../../features/director-governance/OperationsManagerView.jsx';
import MarketingHeadView from '../../features/director-governance/MarketingHeadView.jsx';
import WellnessWelfareView from '../../features/director-governance/WellnessWelfareView.jsx';
import FinancialOfficerView from '../../features/director-finance/FinancialOfficerView.jsx';
import AcademicHeadView from './AcademicHeadView.jsx';
import CompanyProfileSettings from '../../features/director-governance/CompanyProfileSettings.jsx';
import CourseOfferingManager from '../../features/director-catalog/CourseOfferingManager.jsx';
import BusinessAnalyticsPanel from '../../features/director-governance/BusinessAnalyticsPanel.jsx';
import SystemAuditLogPanel from '../../features/director-governance/SystemAuditLogPanel.jsx';
import TutorSchedulingWorkspace from './TutorSchedulingWorkspace.jsx';

export default function SupaDirectorView(props) {
  const [scope, setScope] = useState('master');
  const [promoDate, setPromoDate] = useState('');
  const [promoDateMessage, setPromoDateMessage] = useState('');
  const [academicsView, setAcademicsView] = useState('workspace');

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
        <button type="button" className="btn portal-tab" aria-pressed={scope === 'analytics'} onClick={() => setScope('analytics')}>
          Experiments &amp; bottlenecks
        </button>
        <button type="button" className="btn portal-tab" aria-pressed={scope === 'promo_calendar'} onClick={() => setScope('promo_calendar')}>
          Promo calendar dates
        </button>
        <button type="button" className="btn portal-tab" aria-pressed={scope === 'company'} onClick={() => setScope('company')}>
          Company profile
        </button>
        <button type="button" className="btn portal-tab" aria-pressed={scope === 'audit'} onClick={() => setScope('audit')}>
          System audit log
        </button>
        <button type="button" className="btn portal-tab" aria-pressed={scope === 'scheduling'} onClick={() => setScope('scheduling')}>
          Tutor assignments &amp; scheduling
        </button>
      </div>

      {scope === 'master' && <DirectorView {...props} />}
      {scope === 'analytics' && <BusinessAnalyticsPanel />}
      {scope === 'audit' && <SystemAuditLogPanel />}
      {scope === 'scheduling' && <TutorSchedulingWorkspace tutors={props.tutors} />}
      {scope === 'company' && <CompanyProfileSettings />}
      {scope === 'ops' && (
        <OperationsManagerView
          registrations={props.registrations}
          opsData={props.opsData}
          tutors={props.tutors}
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
          onSavePricing={props.onSavePricing}
          onAllocateBudget={props.onAllocateBudget}
          onAddTransaction={props.onAddTransaction}
          onMarkPayoutPaid={props.onMarkPayoutPaid}
          onReviewTutorPromotion={props.onReviewTutorPromotion}
          onGenerateTutorPayouts={props.onGenerateTutorPayouts}
          loadOperations={props.loadOperations}
        />
      )}
      {scope === 'academics' && (
        <>
          <div className="portal-tabs" role="group" aria-label="Academics workspace">
            <button type="button" className="btn portal-tab" aria-pressed={academicsView === 'workspace'} onClick={() => setAcademicsView('workspace')}>
              Academic workspace
            </button>
            <button type="button" className="btn portal-tab" aria-pressed={academicsView === 'catalog'} onClick={() => setAcademicsView('catalog')}>
              Subject &amp; module catalog
            </button>
          </div>
          {academicsView === 'catalog' ? (
            <CourseOfferingManager />
          ) : (
            <AcademicHeadView
              opsData={props.opsData}
              tutors={props.tutors}
              registrations={props.registrations}
              onShiftToEnrolled={props.onShiftToEnrolled}
              onRetryEnrollment={props.onRetryEnrollment}
              onReplaceSubject={props.onReplaceSubject}
              onToggleScheduleClash={props.onToggleScheduleClash}
              onSetTutorAssignment={props.onSetTutorAssignment}
              showCourseOfferingManager={false}
              allowOnboardingOverride
            />
          )}
        </>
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