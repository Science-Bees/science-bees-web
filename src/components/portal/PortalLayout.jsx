import { useState } from 'react';
import { ArrowLeft, Bell, LogOut } from 'lucide-react';
import { useOperationsData } from '../../hooks/useOperationsData';
import Logo from '../common/Logo';
import TeamLogin from './TeamLogin';
import TutorView from './TutorView';
import SupaDirectorView from './directors/SupaDirectorView';
import OperationsManagerView from './directors/OperationsManagerView';
import MarketingHeadView from './directors/MarketingHeadView';
import WellnessWelfareView from './directors/WellnessWelfareView';
import FinancialOfficerView from './directors/FinancialOfficerView';
import AcademicHeadView from './directors/AcademicHeadView';

export default function PortalLayout({
  registrations,
  onShiftToEnrolled,
  onToggleTutorConfirm,
  onMarkAlertRead,
  onMarkAllAlertsRead,
  pricing,
  onUpdatePricing,
  onToggleDiscount,
  onClose,
}) {
  const [currentUser, setCurrentUser] = useState(() => {
    return null;
  });
  const [alertsOpen, setAlertsOpen] = useState(false);

  const {
    opsData,
    signSessionLog,
    addSessionLog,
    toggleTutorAvailability,
    setTutorCommissionPercent,
    setTutorPromotion,
    reviewTutorPromotion,
    addApprovedPromoDate,
    removeApprovedPromoDate,
    addMarketingPromoDay,
    addResourceFile,
    addIssueReport,
    generateTutorPayouts,
    toggleFeedbackReviewed,
    allocateBudget,
    addTransaction,
    markPayoutPaid,
    toggleScheduleClash,
    setTutorAssignment,
  } = useOperationsData();

  const unreadRegistrations = registrations.filter(
    (registration) =>
      registration.directorRead === false ||
      (registration.directorRead == null && registration.status === 'Registered')
  );

  const handleLoginSuccess = (user) => {
    setCurrentUser(user);
  };

  const handleLogout = () => {
    setCurrentUser(null);
  };

  const renderRoleWorkspace = () => {
    switch (currentUser.role) {
      case 'supa_director':
        return (
          <SupaDirectorView
            registrations={registrations}
            onShiftToEnrolled={onShiftToEnrolled}
            pricing={pricing}
            onUpdatePricing={onUpdatePricing}
            onToggleDiscount={onToggleDiscount}
            opsData={opsData}
            onSignSessionLog={signSessionLog}
            onToggleFeedbackReviewed={toggleFeedbackReviewed}
            onAllocateBudget={allocateBudget}
            onAddTransaction={addTransaction}
            onMarkPayoutPaid={markPayoutPaid}
            onToggleScheduleClash={toggleScheduleClash}
            onAddApprovedPromoDate={addApprovedPromoDate}
            onRemoveApprovedPromoDate={removeApprovedPromoDate}
            onAddMarketingPromoDay={addMarketingPromoDay}
            onSetTutorCommissionPercent={setTutorCommissionPercent}
            onReviewTutorPromotion={reviewTutorPromotion}
            onGenerateTutorPayouts={generateTutorPayouts}
          />
        );
      case 'operations_manager':
        return (
          <OperationsManagerView
            registrations={registrations}
            opsData={opsData}
            onSignSessionLog={signSessionLog}
            onToggleFeedbackReviewed={toggleFeedbackReviewed}
          />
        );
      case 'marketing_head':
        return (
          <MarketingHeadView
            registrations={registrations}
            opsData={opsData}
            onAddMarketingPromoDay={addMarketingPromoDay}
          />
        );
      case 'wellness_welfare':
        return <WellnessWelfareView opsData={opsData} registrations={registrations} />;
      case 'financial_officer':
        return (
          <FinancialOfficerView
            registrations={registrations}
            opsData={opsData}
            onAllocateBudget={allocateBudget}
            onAddTransaction={addTransaction}
            onMarkPayoutPaid={markPayoutPaid}
            onSetTutorCommissionPercent={setTutorCommissionPercent}
            onReviewTutorPromotion={reviewTutorPromotion}
            onGenerateTutorPayouts={generateTutorPayouts}
          />
        );
      case 'academic_head':
        return (
          <AcademicHeadView
            opsData={opsData}
            onToggleScheduleClash={toggleScheduleClash}
            onSetTutorAssignment={setTutorAssignment}
          />
        );
      default:
        return (
          <TutorView
            currentUser={currentUser}
            registrations={registrations}
            opsData={opsData}
            onToggleTutorConfirm={onToggleTutorConfirm}
            onToggleAvailability={toggleTutorAvailability}
            onAddSessionLog={addSessionLog}
            onSetTutorPromotion={setTutorPromotion}
            onAddResourceFile={addResourceFile}
            onAddIssueReport={addIssueReport}
          />
        );
    }
  };

  return (
    <div className="portal-overlay">
      {!currentUser ? (
        <TeamLogin onLoginSuccess={handleLoginSuccess} onBack={onClose} />
      ) : (
        <>
          <header className="portal-header">
            <div className="container portal-header-inner">
              <div className="portal-header-brand">
                <Logo variant="team" size={44} />
                <div>
                  <span className="portal-header-kicker">
                    {currentUser.role === 'tutor'
                      ? `Tutor • ${currentUser.subject}`
                      : currentUser.title || 'Director Workspace'}
                  </span>
                  <h2>{currentUser.name}</h2>
                </div>
              </div>

              {currentUser.role !== 'tutor' && (
                <nav className="portal-header-nav" aria-label="Director workspace navigation">
                  <button
                    type="button"
                    onClick={() => setAlertsOpen((o) => !o)}
                    className="btn portal-notification-button"
                    aria-label={`Notifications, ${unreadRegistrations.length} unread`}
                    aria-expanded={alertsOpen}
                    aria-controls="portal-alerts"
                  >
                    <Bell size={16} />
                    <span>Notifications</span>
                    <span className="portal-notification-count" aria-live="polite">
                      {unreadRegistrations.length}
                    </span>
                  </button>
                </nav>
              )}

              <div className="portal-header-actions">
                <button type="button" onClick={handleLogout} className="btn portal-logout-button">
                  <LogOut size={16} /> Log Out
                </button>
                <button type="button" onClick={onClose} className="btn portal-quiet-button">
                  <ArrowLeft size={16} /> Public Site
                </button>
              </div>
            </div>
          </header>

          <div className="container">
            {currentUser.role !== 'tutor' && (
              <section
                id="portal-alerts"
                className="portal-card portal-alerts-panel"
                aria-labelledby="portal-alerts-title"
                hidden={!alertsOpen}
              >
                <div className="portal-alerts-heading">
                  <h2 id="portal-alerts-title" className="portal-section-title">
                    Registration notifications
                  </h2>
                  {unreadRegistrations.length > 0 && (
                    <button type="button" className="btn portal-quiet-button" onClick={onMarkAllAlertsRead}>
                      Mark all read
                    </button>
                  )}
                </div>
                {unreadRegistrations.length === 0 ? (
                  <p className="portal-muted">You’re all caught up. New registration alerts will appear here.</p>
                ) : (
                  <div className="portal-alert-list">
                    {unreadRegistrations.map((reg) => (
                      <article key={reg.id} className="portal-alert-item">
                        <p>
                          <strong>{reg.studentName}</strong> registered for{' '}
                          {reg.division === 'HS' ? 'High School' : reg.division === 'UNI' ? 'University' : reg.division}
                          {' '}({reg.subjects?.join(', ') || 'subjects'}) — R{reg.totalAmount}
                        </p>
                        <button type="button" className="btn btn-purple" onClick={() => onMarkAlertRead(reg.id)}>
                          Mark read
                        </button>
                      </article>
                    ))}
                  </div>
                )}
              </section>
            )}

            {renderRoleWorkspace()}
          </div>
        </>
      )}
    </div>
  );
}