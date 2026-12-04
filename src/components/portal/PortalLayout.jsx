import { lazy, Suspense, useEffect, useState } from 'react';
import { Bug, Bell, LogOut, X } from 'lucide-react';
import { getTeamSession, getTeamTutors, logoutTeam } from '../../data/teamAuth';
import { useOperationsData } from '../../hooks/useOperationsData';
import { getNotifications, markAllNotificationsRead, markNotificationRead } from '../../services/notifications';
import TeamLogin from './TeamLogin';
const TutorView = lazy(() => import('./TutorView'));
const SupaDirectorView = lazy(() => import('./directors/SupaDirectorView'));
const OperationsManagerView = lazy(() => import('./directors/OperationsManagerView'));
const MarketingHeadView = lazy(() => import('./directors/MarketingHeadView'));
const WellnessWelfareView = lazy(() => import('./directors/WellnessWelfareView'));
const FinancialOfficerView = lazy(() => import('./directors/FinancialOfficerView'));
const AcademicHeadView = lazy(() => import('./directors/AcademicHeadView'));

export default function PortalLayout({
  registrations,
  onLoadRegistrations,
  onLoadMoreRegistrations,
  hasMoreRegistrations,
  loadingMoreRegistrations,
  registrationError,
  onShiftToEnrolled,
  onRetryEnrollment,
  onReplaceSubject,
  onToggleTutorConfirm,
  pricing,
  companyProfile,
  onUpdatePricing,
  onToggleDiscount,
  onClose,
}) {
  const [currentUser, setCurrentUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authError, setAuthError] = useState('');
  const [teamTutors, setTeamTutors] = useState(null);
  const [workspaceError, setWorkspaceError] = useState('');
  const [logoutError, setLogoutError] = useState('');
  const [logoutPending, setLogoutPending] = useState(false);
  const [registrationSearch, setRegistrationSearch] = useState('');
  const [debouncedRegistrationSearch, setDebouncedRegistrationSearch] = useState('');
  const [alertsOpen, setAlertsOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [notificationsError, setNotificationsError] = useState('');
  const workspaceLoading = Boolean(currentUser && teamTutors === null);

  useEffect(() => {
    let active = true;
    getTeamSession()
      .then((user) => {
        if (active) setCurrentUser(user);
      })
      .catch((error) => {
        if (active) setAuthError(error.message);
      })
      .finally(() => {
        if (active) setAuthLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const {
    opsData,
    persistenceError,
    loadOperations,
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

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedRegistrationSearch(registrationSearch.trim()), 300);
    return () => clearTimeout(timer);
  }, [registrationSearch]);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    if (currentUser?.id) {
      Promise.allSettled([
        getTeamTutors(controller.signal),
        loadOperations(controller.signal),
      ]).then(([tutorsResult, operationsResult]) => {
        if (!active) return;
        const errors = [];
        if (tutorsResult.status === 'fulfilled') {
          setTeamTutors(tutorsResult.value);
        } else {
          setTeamTutors([]);
          errors.push(tutorsResult.reason.message);
        }
        if (operationsResult.status === 'rejected') errors.push(operationsResult.reason.message);
        setWorkspaceError(errors.join(' '));
      });
    }

    return () => {
      active = false;
      controller.abort();
    };
  }, [currentUser?.id, loadOperations]);

  useEffect(() => {
    if (!currentUser?.id) return undefined;
    const controller = new AbortController();
    onLoadRegistrations(debouncedRegistrationSearch, controller.signal)
      .catch((error) => setWorkspaceError(error.message));
    return () => controller.abort();
  }, [currentUser?.id, debouncedRegistrationSearch, onLoadRegistrations]);

  useEffect(() => {
    if (!currentUser?.id) return undefined;
    const controller = new AbortController();
    const loadNotifications = () => getNotifications(controller.signal)
      .then((items) => {
        setNotifications(items);
        setNotificationsError('');
      })
      .catch((error) => {
        if (!controller.signal.aborted) setNotificationsError(error.message);
      });

    loadNotifications();
    const intervalId = window.setInterval(loadNotifications, 30_000);
    return () => {
      controller.abort();
      window.clearInterval(intervalId);
    };
  }, [currentUser?.id]);

  const unreadNotifications = notifications.filter((notification) => !notification.readAt);

  const handleMarkNotificationRead = async (id) => {
    try {
      await markNotificationRead(id);
      setNotifications((items) => items.map((item) =>
        item.id === id ? { ...item, readAt: new Date().toISOString() } : item
      ));
    } catch (error) {
      setNotificationsError(error.message);
    }
  };

  const handleMarkAllNotificationsRead = async () => {
    try {
      await markAllNotificationsRead();
      const readAt = new Date().toISOString();
      setNotifications((items) => items.map((item) => ({ ...item, readAt: item.readAt || readAt })));
    } catch (error) {
      setNotificationsError(error.message);
    }
  };

  const handleLoginSuccess = (user) => {
    setAuthError('');
    setTeamTutors(null);
    setWorkspaceError('');
    setCurrentUser(user);
  };

  const handleLogout = async () => {
    if (logoutPending) return;
    setLogoutError('');
    setLogoutPending(true);
    try {
      await logoutTeam();
      setCurrentUser(null);
      setTeamTutors(null);
      setNotifications([]);
      setNotificationsError('');
      setWorkspaceError('');
      setRegistrationSearch('');
      setDebouncedRegistrationSearch('');
    } catch (error) {
      setLogoutError(error.message);
    } finally {
      window.sessionStorage.removeItem('science_bees_auth_token');
      window.sessionStorage.removeItem('science_bees_team_session');
      setLogoutPending(false);
    }
  };

  const renderRoleWorkspace = () => {
    switch (currentUser.role) {
      case 'supa_director':
        return (
          <SupaDirectorView
            registrations={registrations}
            tutors={teamTutors}
            onShiftToEnrolled={onShiftToEnrolled}
            onRetryEnrollment={onRetryEnrollment}
            onReplaceSubject={onReplaceSubject}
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
            tutors={teamTutors}
            onSignSessionLog={signSessionLog}
            onToggleFeedbackReviewed={toggleFeedbackReviewed}
          />
        );
      case 'marketing_head':
        return (
          <MarketingHeadView
            registrations={registrations}
            opsData={opsData}
            tutors={teamTutors}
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
            tutors={teamTutors}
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
            tutors={teamTutors}
            registrations={registrations}
            onShiftToEnrolled={onShiftToEnrolled}
            onRetryEnrollment={onRetryEnrollment}
            onReplaceSubject={onReplaceSubject}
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
            companyProfile={companyProfile}
          />
        );
    }
  };

  return (
    <div className="portal-overlay">
      {authLoading || (currentUser && workspaceLoading) ? (
        <div className="portal-login-shell">
          <div className="portal-login-card" role="status">
            {authLoading ? 'Checking team session…' : 'Loading team workspace…'}
          </div>
        </div>
      ) : !currentUser ? (
        <TeamLogin onLoginSuccess={handleLoginSuccess} onBack={onClose} sessionError={authError} />
      ) : (
        <>
          <header className="portal-header">
            <div className="container portal-header-inner">
              <div className="portal-header-brand">
                <span className="portal-header-mark" aria-hidden="true">
                  <Bug size={23} strokeWidth={2.2} />
                </span>
                <div>
                  <span className="portal-header-kicker">
                    Science Bees Internal Team Portal — Restricted Access
                  </span>
                  <h2>
                    {currentUser.role === 'tutor'
                      ? `Tutor Operations · ${currentUser.subject}`
                      : currentUser.role === 'supa_director'
                        ? 'Director & Tutor Operations'
                        : currentUser.title || 'Director & Tutor Operations'}
                  </h2>
                </div>
              </div>

              <nav className="portal-header-nav" aria-label="Portal notifications">
                  <button
                    type="button"
                    onClick={() => setAlertsOpen((o) => !o)}
                    className="btn portal-notification-button"
                    aria-label={`Notifications, ${unreadNotifications.length} unread`}
                    aria-expanded={alertsOpen}
                    aria-controls="portal-alerts"
                  >
                    <Bell size={16} />
                    <span>Notifications</span>
                    <span className="portal-notification-count" aria-live="polite">
                      {unreadNotifications.length}
                    </span>
                  </button>
              </nav>

              <div className="portal-header-actions">
                <button type="button" onClick={handleLogout} className="btn portal-logout-button" disabled={logoutPending}>
                  <LogOut size={16} /> {logoutPending ? 'Logging out…' : 'Log Out'}
                </button>
                <button type="button" onClick={onClose} className="btn portal-exit-button" aria-label="Exit team portal" title="Exit team portal">
                  <X size={18} />
                </button>
              </div>
            </div>
          </header>

          <div className="container">
            {logoutError && <p className="portal-error" role="alert">{logoutError}</p>}
            {workspaceError && <p className="portal-error" role="alert">{workspaceError}</p>}
            {notificationsError && <p className="portal-error" role="alert">{notificationsError}</p>}
            {persistenceError && <p className="portal-error" role="alert">{persistenceError}</p>}
            {registrationError && <p className="portal-error" role="alert">{registrationError}</p>}
            {opsData.offline && (
              <p className="portal-form-message" role="status">
                Offline mode: changes are saved in this browser only and are not shared with other team members.
              </p>
            )}
            {currentUser.role !== 'tutor' && (
              <label className="form-field" style={{ maxWidth: '32rem', marginBlock: '1rem' }}>
                <span>Search registrations</span>
                <input
                  type="search"
                  className="form-control"
                  value={registrationSearch}
                  onChange={(event) => setRegistrationSearch(event.target.value)}
                  placeholder="Name, email, grade, or subject"
                />
              </label>
            )}
            <section
                id="portal-alerts"
                className="portal-card portal-alerts-panel"
                aria-labelledby="portal-alerts-title"
                hidden={!alertsOpen}
              >
                <div className="portal-alerts-heading">
                  <h2 id="portal-alerts-title" className="portal-section-title">
                    Your notifications
                  </h2>
                  {unreadNotifications.length > 0 && (
                    <button
                      type="button"
                      className="btn portal-quiet-button"
                      onClick={handleMarkAllNotificationsRead}
                    >
                      Mark all read
                    </button>
                  )}
                </div>
                {notifications.length === 0 ? (
                  <p className="portal-muted">You’re all caught up. Notifications addressed to your account will appear here.</p>
                ) : (
                  <div className="portal-alert-list">
                    {notifications.map((notification) => (
                      <article key={notification.id} className={`portal-alert-item${notification.readAt ? ' is-read' : ''}`}>
                        <p>
                          <strong>{notification.title}</strong>
                          <br />
                          {notification.message}
                          <br />
                          <small>{new Date(notification.createdAt).toLocaleString()}</small>
                          {!notification.emailSent && notification.emailError && (
                            <small className="portal-form-error"> · {notification.emailError}</small>
                          )}
                        </p>
                        {!notification.readAt && (
                          <button
                            type="button"
                            className="btn btn-purple"
                            onClick={() => handleMarkNotificationRead(notification.id)}
                          >
                            Mark read
                          </button>
                        )}
                      </article>
                    ))}
                  </div>
                )}
              </section>

            <Suspense fallback={<div className="portal-card" role="status">Loading this workspace…</div>}>
              {renderRoleWorkspace()}
            </Suspense>
            {hasMoreRegistrations && (
              <div className="portal-card" style={{ textAlign: 'center', marginBlock: '1rem' }}>
                <p className="portal-muted">Showing the latest {registrations.length} matching registrations.</p>
                <button
                  type="button"
                  className="btn btn-purple"
                  disabled={loadingMoreRegistrations}
                  onClick={() => onLoadMoreRegistrations().catch((error) => setWorkspaceError(error.message))}
                >
                  {loadingMoreRegistrations ? 'Loading…' : 'Load 50 more registrations'}
                </button>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}