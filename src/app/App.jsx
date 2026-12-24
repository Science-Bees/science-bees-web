import { lazy, Suspense, useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import './Marketing.css';
import { ArrowUpRight, MessageCircle } from 'lucide-react';
import { useRegistrations } from '@entities/registration';
import {
  COMPANY_PROFILE_QUERY_KEY,
  getCompanyProfile,
} from '@entities/company-profile';
import { usePricing } from '@entities/pricing';
import { Logo, Skeleton } from '@shared/ui';
import { getTeamNavigation, TeamSidebar } from '@widgets/team-shell';
import {
  getTeamSession,
  logoutTeam,
  getNotifications,
  markNotificationRead,
  markAllNotificationsRead,
} from '@entities/team-account';

const lazyNamed = (loadModule, exportName) => lazy(() =>
  loadModule().then((module) => ({ default: module[exportName] }))
);

const PublicHomePage = lazyNamed(() => import('@pages/public'), 'PublicHomePage');
const TutorApplicationPage = lazyNamed(() => import('@pages/public'), 'TutorApplicationPage');
const TutorOnboardingPage = lazyNamed(() => import('@pages/public'), 'TutorOnboardingPage');
const StudentFeedbackPage = lazyNamed(() => import('@features/student-feedback'), 'StudentFeedbackPage');
const Navbar = lazyNamed(() => import('@widgets/public-navigation'), 'Navbar');
const AboutHive = lazyNamed(() => import('@features/student-enrollment'), 'AboutHive');
const FAQs = lazyNamed(() => import('@features/student-enrollment'), 'FAQs');
const Hero = lazyNamed(() => import('@features/student-enrollment'), 'Hero');
const HowItWorks = lazyNamed(() => import('@features/student-enrollment'), 'HowItWorks');
const Programs = lazyNamed(() => import('@features/student-enrollment'), 'Programs');
const RegisterForm = lazyNamed(() => import('@features/student-enrollment'), 'RegisterForm');
const TeamLogin = lazyNamed(() => import('@features/auth'), 'TeamLogin');
const TeamPasswordChange = lazyNamed(() => import('@features/auth'), 'TeamPasswordChange');
const TeamMembers = lazyNamed(() => import('@features/supa-admin'), 'TeamMembers');
const SupaAdminDashboard = lazyNamed(() => import('@features/supa-admin'), 'SupaAdminDashboard');
const SystemAuditLogs = lazyNamed(() => import('@features/supa-admin'), 'SystemAuditLogs');
const OfferedModules = lazyNamed(() => import('@features/course-offerings'), 'OfferedModules');
const CompanyInformation = lazyNamed(() => import('@features/company-info'), 'CompanyInformation');
const PriceSettingsPage = lazyNamed(() => import('@features/price-settings'), 'PriceSettingsPage');
const PaymentVerificationPage = lazyNamed(() => import('@features/registration-management'), 'PaymentVerificationPage');
const RegistrationManagementPage = lazyNamed(() => import('@features/registration-management'), 'RegistrationManagementPage');
const TutorApplications = lazyNamed(() => import('@features/tutor-applications'), 'TutorApplications');
const TutorAssessmentPage = lazyNamed(() => import('@features/tutor-applications'), 'TutorAssessmentPage');
const TutorGroupAssignmentDialog = lazyNamed(() => import('@features/tutor-applications'), 'TutorGroupAssignmentDialog');
const TutorGroupsPage = lazyNamed(() => import('@features/tutor-groups'), 'TutorGroupsPage');
const WhatsappGroupLinksPage = lazyNamed(() => import('@features/tutor-groups'), 'WhatsappGroupLinksPage');
const TutorAvailabilityOverviewPage = lazyNamed(() => import('@features/tutor-availability'), 'TutorAvailabilityOverviewPage');
const TutorAvailabilityPage = lazyNamed(() => import('@features/tutor-availability'), 'TutorAvailabilityPage');
const TeamPortalWorkspace = lazyNamed(() => import('@features/team-portal'), 'TeamPortalWorkspace');
const OperationsManagerDashboard = lazyNamed(() => import('@features/team-portal'), 'OperationsManagerDashboard');
const HeadOfAcademicsDashboard = lazyNamed(() => import('@features/team-portal'), 'HeadOfAcademicsDashboard');
const HeadOfMarketingDashboard = lazyNamed(() => import('@features/team-portal'), 'HeadOfMarketingDashboard');
const HeadOfSocialWelfareDashboard = lazyNamed(() => import('@features/team-portal'), 'HeadOfSocialWelfareDashboard');
const SupaDirectorSupportDashboard = lazyNamed(() => import('@features/team-portal'), 'SupaDirectorSupportDashboard');
const FinanceSupportDashboard = lazyNamed(() => import('@features/team-portal'), 'FinanceSupportDashboard');
const OperationsSupportDashboard = lazyNamed(() => import('@features/team-portal'), 'OperationsSupportDashboard');
const AcademicsSupportDashboard = lazyNamed(() => import('@features/team-portal'), 'AcademicsSupportDashboard');
const MarketingSupportDashboard = lazyNamed(() => import('@features/team-portal'), 'MarketingSupportDashboard');
const WelfareSupportDashboard = lazyNamed(() => import('@features/team-portal'), 'WelfareSupportDashboard');
const FinanceWorkspace = lazyNamed(() => import('@features/finance'), 'FinanceWorkspace');
const FinancialOfficerDashboard = lazyNamed(() => import('@features/finance'), 'FinancialOfficerDashboard');
const ProfileSettings = lazyNamed(() => import('@features/profile-settings'), 'ProfileSettings');
const BankDetailChangeRequests = lazyNamed(() => import('@features/bank-detail-changes'), 'BankDetailChangeRequests');
const DashboardRouteResolver = lazy(() => import('@shared/ui/dashboard/DashboardRouteResolver.jsx'));

function getPathname() {
  return window.location.pathname.replace(/\/+$/, '') || '/';
}

function isTeamPortalPath(pathname) {
  return pathname === '/team' || pathname === '/dashboard';
}

const PORTAL_SCOPE_BY_ROLE = {
  supa_director: 'supa_admin',
  academic_head: 'academics',
  operations_manager: 'operations',
  wellness_welfare: 'wellness',
  financial_officer: 'finance',
  marketing_head: 'marketing',
  supporting_role: 'supporting_role',
  tutor: 'tutor',
};

export default function App() {
  return (
    <Suspense fallback={<main className="team-loading" role="status">Loading Science Bees…</main>}>
      <AppContent />
    </Suspense>
  );
}

function AppContent() {
  const [pathname, setPathname] = useState(getPathname);
  const [currentTeamUser, setCurrentTeamUser] = useState(null);
  const [teamAuthLoading, setTeamAuthLoading] = useState(true);
  const [teamAuthError, setTeamAuthError] = useState('');
  const [activeTeamView, setActiveTeamView] = useState('dashboard');
  const [tutorGroupCreateRequest, setTutorGroupCreateRequest] = useState(null);
  const [notifications, setNotifications] = useState([]);
  const [notificationsLoadedForUser, setNotificationsLoadedForUser] = useState(null);
  const companyProfileQuery = useQuery({
    queryKey: COMPANY_PROFILE_QUERY_KEY,
    queryFn: ({ signal }) => getCompanyProfile(signal),
    staleTime: 300_000,
    retry: false,
  });
  const companyProfile = companyProfileQuery.data ?? null;
  const companyProfileError = companyProfileQuery.error?.message ?? '';
  const companyProfileLoaded = companyProfileQuery.isFetched;
  const { addRegistration } = useRegistrations();
  const {
    pricing,
    pricingError,
    pricingLoading,
    calculateTotal,
  } = usePricing();
  const [division, setDivision] = useState(() =>
    new URLSearchParams(window.location.search).get('division')?.toUpperCase() === 'UNI'
      ? 'UNI'
      : 'HS'
  );
  const [selectedSubjects, setSelectedSubjects] = useState([]);
  const isSupaAdmin = currentTeamUser?.role === 'supa_director';
  const isOperationsManager = currentTeamUser?.role === 'operations_manager';
  const isFinancialOfficer = currentTeamUser?.role === 'financial_officer';
  const isFinanceAssistant = currentTeamUser?.role === 'supporting_role' &&
    currentTeamUser?.department?.trim().toLowerCase() === 'finance';

  const getDefaultTeamView = (user) => {
    if (user?.portalScope === 'operations') return 'audit-logs';
    return 'dashboard';
  };

  useEffect(() => {
    const handlePopState = () => setPathname(getPathname());
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  useEffect(() => {
    if (!isTeamPortalPath(pathname) || currentTeamUser) return undefined;
    let active = true;
    queueMicrotask(() => {
      if (active) setTeamAuthLoading(true);
    });
    getTeamSession()
      .then((session) => {
        if (!active) return;
        setCurrentTeamUser(session);
        setActiveTeamView(getDefaultTeamView(session));
        setTeamAuthError('');
      })
      .catch((error) => {
        if (!active) return;
        setCurrentTeamUser(null);
        setTeamAuthError(error.status === 401 ? '' : error.message);
      })
      .finally(() => {
        if (active) setTeamAuthLoading(false);
      });
    return () => {
      active = false;
    };
  }, [pathname, currentTeamUser]);

  useEffect(() => {
    if (!isTeamPortalPath(pathname) || !currentTeamUser) return undefined;
    const controller = new AbortController();
    let active = true;

    const loadNotifications = () => {
      getNotifications(controller.signal)
        .then((items) => {
          if (active) {
            setNotifications(items);
            setNotificationsLoadedForUser(currentTeamUser.id);
          }
        })
        .catch(() => undefined);
    };

    loadNotifications();
    const interval = window.setInterval(loadNotifications, 15000);
    return () => {
      active = false;
      controller.abort();
      window.clearInterval(interval);
    };
  }, [pathname, currentTeamUser]);

  useEffect(() => {
    if (pathname !== '/register') return undefined;
    const frame = window.requestAnimationFrame(() => {
      document.getElementById('register')?.scrollIntoView({ block: 'start' });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [pathname]);

  const navigateTo = (path) => {
    window.history.pushState({}, '', path);
    setPathname(getPathname());
    window.scrollTo(0, 0);
  };

  const replacePath = (path) => {
    window.history.replaceState({}, '', path);
    setPathname(getPathname());
    window.scrollTo(0, 0);
  };

  const handleSelectProgram = (programDivision, subject) => {
    setDivision(programDivision);
    setSelectedSubjects([subject]);
  };

  if (pathname.toLowerCase() === '/apply-tutor') {
    return (
      <div className="public-site">
        <TutorApplicationPage onBack={() => navigateTo('/')} />
      </div>
    );
  }

  if (pathname.toLowerCase() === '/tutor-onboarding') {
    return (
      <div className="public-site">
        <TutorOnboardingPage
          token={new URLSearchParams(window.location.search).get('token') || ''}
          onBack={() => navigateTo('/')}
        />
      </div>
    );
  }

  if (pathname.toLowerCase() === '/feedback') {
    return (
      <div className="public-site">
        <StudentFeedbackPage onBack={() => navigateTo('/')} />
      </div>
    );
  }

  if (pathname.toLowerCase() === '/tutor-assessment') {
    return (
      <div className="public-site">
        <TutorAssessmentPage
          token={new URLSearchParams(window.location.search).get('token') || ''}
        />
      </div>
    );
  }

  if (isTeamPortalPath(pathname)) {
    if (teamAuthLoading) {
      return (
        <main className="team-loading" role="status">
          Checking team session…
        </main>
      );
    }

    if (!currentTeamUser) {
      return (
        <TeamLogin
          onLoginSuccess={(user) => {
            setTutorGroupCreateRequest(null);
            setNotifications([]);
            setNotificationsLoadedForUser(null);
            setCurrentTeamUser(user);
            setActiveTeamView(getDefaultTeamView(user));
          }}
          onBack={() => navigateTo('/')}
          sessionError={teamAuthError}
        />
      );
    }

    const handleTeamLogout = async () => {
      try {
        await logoutTeam();
      } finally {
        setTutorGroupCreateRequest(null);
        setNotifications([]);
        setNotificationsLoadedForUser(null);
        setCurrentTeamUser(null);
        setActiveTeamView('dashboard');
        setTeamAuthError('');
      }
    };

    const handleTeamRoleChange = (role, initialView = 'dashboard') => {
      const availableRoles = currentTeamUser.availableRoles?.length
        ? currentTeamUser.availableRoles
        : [currentTeamUser.role];
      const portalScope = PORTAL_SCOPE_BY_ROLE[role];
      if (!availableRoles.includes(role) || !portalScope) return;
      setTutorGroupCreateRequest(null);
      setCurrentTeamUser((user) => ({ ...user, role, portalScope }));
      setActiveTeamView(initialView);
    };

    let teamContent;
    if (currentTeamUser.mustChangePassword) {
      teamContent = (
        <TeamPasswordChange
          onPasswordChanged={() => {
            setCurrentTeamUser((user) => ({ ...user, mustChangePassword: false }));
          }}
        />
      );
    } else if (
      pathname === '/dashboard' ||
      (activeTeamView === 'dashboard' && currentTeamUser.role !== 'tutor')
    ) {
      const dashboardFallback = (
        <main className="team-loading" role="status" aria-label="Loading role dashboard">
          <Skeleton width="100%" height="var(--dashboard-chart-height)" />
        </main>
      );
      teamContent = currentTeamUser.role === 'operations_manager'
        ? (
            <Suspense fallback={dashboardFallback}>
              <OperationsManagerDashboard
                currentUser={currentTeamUser}
                companyProfile={companyProfile}
                companyProfileError={companyProfileError}
                companyProfileLoaded={companyProfileLoaded}
                onNavigateView={(view) => {
                  if (pathname === '/dashboard' && view !== 'dashboard') navigateTo('/team');
                  setActiveTeamView(view);
                }}
              />
            </Suspense>
          )
        : currentTeamUser.role === 'academic_head'
        ? (
            <Suspense fallback={dashboardFallback}>
              <HeadOfAcademicsDashboard
                currentUser={currentTeamUser}
                onNavigateView={(view) => {
                  if (pathname === '/dashboard' && view !== 'dashboard') navigateTo('/team');
                  setActiveTeamView(view);
                }}
                onSwitchToTutor={(view) => handleTeamRoleChange('tutor', view)}
              />
            </Suspense>
          )
        : currentTeamUser.role === 'marketing_head'
        ? (
            <Suspense fallback={dashboardFallback}>
              <HeadOfMarketingDashboard
                currentUser={currentTeamUser}
                onNavigateView={(view) => {
                  if (pathname === '/dashboard' && view !== 'dashboard') navigateTo('/team');
                  setActiveTeamView(view);
                }}
                livePricing={pricing}
                pricingLoading={pricingLoading}
                pricingError={pricingError}
              />
            </Suspense>
          )
        : currentTeamUser.role === 'wellness_welfare'
        ? (
            <Suspense fallback={dashboardFallback}>
              <HeadOfSocialWelfareDashboard
                currentUser={currentTeamUser}
                onNavigateView={(view) => {
                  if (pathname === '/dashboard' && view !== 'dashboard') navigateTo('/team');
                  setActiveTeamView(view);
                }}
              />
            </Suspense>
          )
        : currentTeamUser.role === 'supporting_role' &&
          currentTeamUser.department?.trim().toLowerCase() === 'executive'
        ? (
            <Suspense fallback={dashboardFallback}>
              <SupaDirectorSupportDashboard
                currentUser={currentTeamUser}
                notifications={notifications}
                notificationsLoaded={notificationsLoadedForUser === currentTeamUser.id}
              />
            </Suspense>
          )
        : currentTeamUser.role === 'supporting_role' &&
          currentTeamUser.department?.trim().toLowerCase() === 'finance'
        ? (
            <Suspense fallback={dashboardFallback}>
              <FinanceSupportDashboard currentUser={currentTeamUser} />
            </Suspense>
          )
        : currentTeamUser.role === 'supporting_role' &&
          currentTeamUser.department?.trim().toLowerCase() === 'operations'
        ? (
            <Suspense fallback={dashboardFallback}>
              <OperationsSupportDashboard currentUser={currentTeamUser} />
            </Suspense>
          )
        : currentTeamUser.role === 'supporting_role' &&
          currentTeamUser.department?.trim().toLowerCase() === 'academics'
        ? (
            <Suspense fallback={dashboardFallback}>
              <AcademicsSupportDashboard currentUser={currentTeamUser} />
            </Suspense>
          )
        : currentTeamUser.role === 'supporting_role' &&
          currentTeamUser.department?.trim().toLowerCase() === 'marketing'
        ? (
            <Suspense fallback={dashboardFallback}>
              <MarketingSupportDashboard currentUser={currentTeamUser} />
            </Suspense>
          )
        : currentTeamUser.role === 'supporting_role' &&
          ['social and welfare', 'social & welfare', 'wellness & welfare'].includes(
            currentTeamUser.department?.trim().toLowerCase(),
          )
        ? (
            <Suspense fallback={dashboardFallback}>
              <WelfareSupportDashboard currentUser={currentTeamUser} />
            </Suspense>
          )
        : currentTeamUser.role === 'financial_officer'
        ? (
            <Suspense fallback={dashboardFallback}>
              <FinancialOfficerDashboard
                currentUser={currentTeamUser}
                onNavigateView={(view) => {
                  if (pathname === '/dashboard' && view !== 'dashboard') navigateTo('/team');
                  setActiveTeamView(view);
                }}
              />
            </Suspense>
          )
        : currentTeamUser.role === 'supa_director'
        ? (
            <Suspense fallback={dashboardFallback}>
              <SupaAdminDashboard
                currentUser={currentTeamUser}
                onNavigateView={(view) => {
                  if (pathname === '/dashboard' && view !== 'dashboard') navigateTo('/team');
                  setActiveTeamView(view);
                }}
              />
            </Suspense>
          )
        : (
            <Suspense fallback={dashboardFallback}>
              <DashboardRouteResolver
                currentUser={currentTeamUser}
                livePricing={pricing}
                pricingLoaded={!pricingLoading}
                onUnauthorized={() => {
                  if (pathname === '/dashboard') {
                    replacePath('/team');
                  } else {
                    const defaultView = getDefaultTeamView(currentTeamUser);
                    setActiveTeamView(defaultView === 'dashboard' ? 'profile-settings' : defaultView);
                  }
                }}
              />
            </Suspense>
          );
    } else if (
      activeTeamView === 'session-delivery-logs' &&
      ['operations_manager', 'supa_director'].includes(currentTeamUser.role)
    ) {
      teamContent = (
        <TeamPortalWorkspace
          currentUser={currentTeamUser}
          pageTitle="Session-delivery logs"
        />
      );
    } else if (
      activeTeamView === 'team' &&
      (isSupaAdmin || isOperationsManager || isFinancialOfficer || isFinanceAssistant)
    ) {
      teamContent = <TeamMembers currentUser={currentTeamUser} />;
    } else if (
      activeTeamView === 'audit-logs' &&
      (isSupaAdmin || isOperationsManager)
    ) {
      teamContent = <SystemAuditLogs />;
    } else if (activeTeamView === 'company-info' && isSupaAdmin) {
      teamContent = (
        <CompanyInformation />
      );
    } else if (activeTeamView === 'price-settings' && isSupaAdmin) {
      teamContent = <PriceSettingsPage />;
    } else if (
      activeTeamView === 'registrations' &&
      ['academic_head', 'supa_director'].includes(currentTeamUser.role)
    ) {
      teamContent = <RegistrationManagementPage />;
    } else if (
      activeTeamView === 'payment-verification' &&
      ['financial_officer', 'operations_manager', 'supa_director'].includes(currentTeamUser.role)
    ) {
      teamContent = <PaymentVerificationPage currentUser={currentTeamUser} />;
    } else if (activeTeamView === 'profile-settings') {
      teamContent = (
        <ProfileSettings
          onProfileUpdated={(profile) => {
            setCurrentTeamUser((user) => ({
              ...user,
              firstName: profile.firstName,
              surname: profile.surname,
            }));
          }}
        />
      );
    } else if (
      activeTeamView === 'bank-change-requests' &&
      (isFinancialOfficer || isSupaAdmin)
    ) {
      teamContent = <BankDetailChangeRequests currentUser={currentTeamUser} />;
    } else if (
      activeTeamView === 'tutor-groups' &&
      ['academic_head', 'supa_director', 'operations_manager'].includes(currentTeamUser.role)
    ) {
      teamContent = (
        <>
          <TutorGroupsPage
            canAssignTutor={isOperationsManager}
            canManageGroups
            onCreateGroup={(application, onComplete) => {
              setTutorGroupCreateRequest({ application, onComplete });
            }}
          />
          {tutorGroupCreateRequest && (
            <TutorGroupAssignmentDialog
              application={{
                ...tutorGroupCreateRequest.application,
                applicantName: `${tutorGroupCreateRequest.application.firstName} ${tutorGroupCreateRequest.application.surname}`.trim(),
              }}
              mode="create"
              onClose={() => setTutorGroupCreateRequest(null)}
              onComplete={() => {
                tutorGroupCreateRequest.onComplete();
                setTutorGroupCreateRequest(null);
              }}
            />
          )}
        </>
      );
    } else if (
      activeTeamView === 'tutor-whatsapp-groups' &&
      ['operations_manager', 'supa_director'].includes(currentTeamUser.role)
    ) {
      teamContent = <WhatsappGroupLinksPage />;
    } else if (
      activeTeamView === 'tutor-availability' &&
      currentTeamUser.role === 'tutor'
    ) {
      teamContent = <TutorAvailabilityPage />;
    } else if (
      activeTeamView === 'tutor-availability-overview' &&
      ['academic_head', 'supa_director', 'operations_manager'].includes(currentTeamUser.role)
    ) {
      teamContent = (
        <TutorAvailabilityOverviewPage
          canSyncOffering={['academic_head', 'supa_director'].includes(currentTeamUser.role)}
          canAssignAvailabilityGroup={['operations_manager', 'supa_director'].includes(currentTeamUser.role)}
        />
      );
    } else if (
      [
        'tutor-applications',
        'tutor-assessments',
        'tutor-interview-scheduling',
        'tutor-interview-rooms',
      ].includes(activeTeamView) &&
      ['academic_head', 'supa_director'].includes(currentTeamUser.role)
    ) {
      teamContent = (
        <TutorApplications
          currentTeamUser={currentTeamUser}
          activeView={activeTeamView}
        />
      );
    } else if (
      activeTeamView === 'course-offerings' &&
      ['supa_director', 'academic_head', 'operations_manager'].includes(currentTeamUser.role)
    ) {
      teamContent = <OfferedModules currentUser={currentTeamUser} />;
    } else if (
      currentTeamUser.portalScope === 'finance' &&
      ['dashboard', 'finances', 'payouts', 'budgets', 'snapshots'].includes(activeTeamView)
    ) {
      const activeItem = getTeamNavigation(
        currentTeamUser.portalScope,
        currentTeamUser.role,
        currentTeamUser.department,
      )
        .flatMap((group) => group.items)
        .find((item) => item.id === activeTeamView);
      teamContent = (
        <FinanceWorkspace
          currentUser={currentTeamUser}
          activeView={activeTeamView}
          pageTitle={activeItem?.label || 'Finance Dashboard'}
        />
      );
    } else {
      const activeItem = getTeamNavigation(
        currentTeamUser.portalScope,
        currentTeamUser.role,
        currentTeamUser.department,
      )
        .flatMap((group) => group.items)
        .find((item) => item.id === activeTeamView);
      teamContent = (
        <TeamPortalWorkspace
          currentUser={currentTeamUser}
          pageTitle={activeItem?.label || 'Dashboard'}
        />
      );
    }

    return (
      <TeamSidebar
        currentUser={currentTeamUser}
        activeView={pathname === '/dashboard' ? 'dashboard' : activeTeamView}
        onSelectView={(view) => {
          if (view === 'team' && !isSupaAdmin && !isOperationsManager &&
              !isFinancialOfficer && !isFinanceAssistant) return;
          if (view === 'welfare' && currentTeamUser.role !== 'wellness_welfare') return;
          if (view === 'audit-logs' && !isSupaAdmin && !isOperationsManager) return;
          if (
            view === 'session-delivery-logs' &&
            !['operations_manager', 'supa_director'].includes(currentTeamUser.role)
          ) return;
          if (view === 'company-info' && !isSupaAdmin) return;
          if (
            view === 'tutor-whatsapp-groups' &&
            !['operations_manager', 'supa_director'].includes(currentTeamUser.role)
          ) return;
          if (view === 'bank-change-requests' && !isFinancialOfficer && !isSupaAdmin) return;
          if (
            view === 'registrations' &&
            !['academic_head', 'supa_director'].includes(currentTeamUser.role)
          ) return;
          if (
            view === 'payment-verification' &&
            !['financial_officer', 'operations_manager', 'supa_director'].includes(currentTeamUser.role)
          ) return;
          if (view === 'tutor-availability' && currentTeamUser.role !== 'tutor') return;
          if (
            view === 'tutor-availability-overview' &&
            !['academic_head', 'supa_director', 'operations_manager'].includes(currentTeamUser.role)
          ) return;
          if (
            [
              'tutor-applications',
              'tutor-assessments',
              'tutor-interview-scheduling',
              'tutor-interview-rooms',
            ].includes(view) &&
            !['academic_head', 'supa_director'].includes(currentTeamUser.role)
          ) return;
          if (
            view === 'tutor-groups' &&
            !['academic_head', 'supa_director', 'operations_manager'].includes(currentTeamUser.role)
          ) return;
          if (
            view === 'course-offerings' &&
            !['supa_director', 'academic_head', 'operations_manager'].includes(currentTeamUser.role)
          ) return;
          setTutorGroupCreateRequest(null);
          if (pathname === '/dashboard' && view !== 'dashboard') navigateTo('/team');
          setActiveTeamView(view);
        }}
        onRoleChange={handleTeamRoleChange}
        onLogout={handleTeamLogout}
        notifications={notifications}
        onMarkNotificationRead={async (id) => {
          await markNotificationRead(id);
          setNotifications((items) =>
            items.map((item) =>
              item.id === id
                ? { ...item, readAtUtc: new Date().toISOString() }
                : item
            )
          );
        }}
        onMarkAllNotificationsRead={async () => {
          await markAllNotificationsRead();
          const readAt = new Date().toISOString();
          setNotifications((items) =>
            items.map((item) => ({
              ...item,
              readAtUtc: item.readAtUtc || readAt,
            }))
          );
        }}
      >
        {teamContent}
      </TeamSidebar>
    );
  }

  if (pathname !== '/' && pathname !== '/register' && !isTeamPortalPath(pathname)) {
    return (
      <main className="route-not-found">
        <h1>Page not found</h1>
        <p>This Science Bees page does not exist.</p>
        <a href="/">Return to the public website</a>
      </main>
    );
  }

  return (
    <PublicHomePage>
    <div className="public-site">
      {pricing.offline && (
        <p className="portal-form-message" role="status">
          Offline demo: requests saved here stay in this browser and are not shared with the team.
        </p>
      )}
      {pricingError && <p className="portal-form-error" role="alert">{pricingError}</p>}
      {companyProfileError && (
        <p className="portal-form-error" role="alert">
          Company contact details could not be loaded: {companyProfileError}
        </p>
      )}
      <Navbar companyProfile={companyProfile} />
      <main>
        <Hero pricing={pricing} />
        <section className="credibility-strip" aria-label="Science Bees at a glance">
          <div className="container credibility-grid">
            <div className="credibility-item">
              <strong className="credibility-value">Grades 10–12</strong>
              <span className="credibility-label">High School support</span>
            </div>
            <div className="credibility-item">
              <strong className="credibility-value">First-year</strong>
              <span className="credibility-label">University modules</span>
            </div>
            <div className="credibility-item">
              <strong className="credibility-value">
                From R{Math.min(Number(pricing.hs1Subject), Number(pricing.uniPerModule))}
              </strong>
              <span className="credibility-label">Monthly plans</span>
            </div>
            <div className="credibility-item">
              <strong className="credibility-value">Online nationwide</strong>
              <span className="credibility-label">Google Meet + WhatsApp</span>
            </div>
          </div>
        </section>
        <Programs
          pricing={pricing}
          onSelectProgram={handleSelectProgram}
        />
        <HowItWorks />
        <AboutHive />
        <FAQs pricing={pricing} companyProfile={companyProfile} />
        <RegisterForm
          division={division}
          setDivision={setDivision}
          selectedSubjects={selectedSubjects}
          setSelectedSubjects={setSelectedSubjects}
          pricing={pricing}
          calculateTotal={calculateTotal}
          onRegister={addRegistration}
          companyProfile={companyProfile}
        />
      </main>

      <footer className="site-footer">
        <div className="container site-footer-inner">
          <div className="site-footer-brand-block">
            <a href="#top" className="site-footer-brand">
              <span className="site-footer-logo">
                <Logo
                  variant="official"
                  size={34}
                  src={companyProfile?.logoUrl || companyProfile?.logoDataUrl}
                  alt={companyProfile?.companyName ? `${companyProfile.companyName} logo` : undefined}
                />
              </span>
              <span>
                <strong>{companyProfile?.companyName || 'Science Bees'}</strong>
                <small>{companyProfile?.tagline}</small>
              </span>
            </a>
            <p>Subject-focused tutoring for Grade 10–12 learners and first-year university students.</p>
            {companyProfile?.adminWhatsapp && (
              <a
                href={`https://wa.me/${companyProfile.adminWhatsapp.replace(/\D/g, '')}?text=${encodeURIComponent(`Hi ${companyProfile.companyName}, I would like to ask about tutoring.`)}`}
                className="footer-contact-link"
                target="_blank"
                rel="noreferrer"
              >
                <MessageCircle size={16} /> WhatsApp the team · {companyProfile.adminWhatsapp} <ArrowUpRight size={14} />
              </a>
            )}
            {companyProfile?.socialLinks?.length > 0 && (
              <div className="footer-socials">
                <span className="footer-socials-label">Follow {companyProfile.companyName}</span>
                <nav className="footer-social-links" aria-label={`${companyProfile.companyName} social media`}>
                  {companyProfile.socialLinks.map((link) => (
                    <a
                      key={link.name}
                      href={link.url}
                      className="footer-social-link"
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      {link.name} <ArrowUpRight size={13} />
                    </a>
                  ))}
                </nav>
              </div>
            )}
          </div>
          <div className="site-footer-navigation">
            <nav className="site-footer-nav" aria-label="Explore Science Bees">
              <a href="#programs">Programs & pricing</a>
              <a href="#how-it-works">How it works</a>
              <a href="#why-science-bees">Why Science Bees</a>
              <a href="#faq">FAQs</a>
              <a href="/feedback">Give Feedback</a>
              <a href="#register">Build your plan</a>
            </nav>
          </div>
        </div>
        <div className="container site-footer-bottom">
          <span>Online lessons across South Africa</span>
          <span>Google Meet lessons · WhatsApp support</span>
        </div>
      </footer>

    </div>
    </PublicHomePage>
  );
}