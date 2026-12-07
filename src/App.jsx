import { lazy, Suspense, useEffect, useState } from 'react';
import { ArrowUpRight, LockKeyhole, MessageCircle } from 'lucide-react';
import { useRegistrations } from './hooks/useRegistrations';
import { usePricing } from './hooks/usePricing';
import { getCompanyProfile } from './services/companyProfile';
import Navbar from './components/common/Navbar';
import Logo from './components/common/Logo';
import Hero from './components/public/Hero';
import Programs from './components/public/Programs';
import AboutHive from './components/public/AboutHive';
import HowItWorks from './components/public/HowItWorks';
import FAQs from './components/public/FAQs';
import RegisterForm from './components/public/RegisterForm';
const PortalLayout = lazy(() => import('./components/portal/PortalLayout'));
const TutorApplicationPage = lazy(() => import('./components/application/TutorApplicationPage'));
const TutorAssessmentPage = lazy(() => import('./components/application/TutorAssessmentPage'));
const TutorOnboardingPage = lazy(() => import('./components/application/TutorOnboardingPage'));

function getPathname() {
  return window.location.pathname.replace(/\/+$/, '') || '/';
}

export default function App() {
  const [pathname, setPathname] = useState(getPathname);
  const [companyProfile, setCompanyProfile] = useState(null);
  const [companyProfileError, setCompanyProfileError] = useState('');
  const {
    registrations,
    addRegistration,
    shiftToEnrolled,
    retryEnrollment,
    replaceSubject,
    toggleTutorConfirm,
    loadRegistrations,
    loadMoreRegistrations,
    hasMoreRegistrations,
    loadingMoreRegistrations,
    registrationError,
  } = useRegistrations();
  const {
    pricing,
    pricingError,
    calculateTotal,
    toggleDiscount,
    updatePricing,
    savePricingNow,
  } = usePricing();
  const [division, setDivision] = useState(() =>
    new URLSearchParams(window.location.search).get('division')?.toUpperCase() === 'UNI'
      ? 'UNI'
      : 'HS'
  );
  const [selectedSubjects, setSelectedSubjects] = useState([]);

  useEffect(() => {
    const handlePopState = () => setPathname(getPathname());
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  useEffect(() => {
    if (pathname !== '/register') return undefined;
    const frame = window.requestAnimationFrame(() => {
      document.getElementById('register')?.scrollIntoView({ block: 'start' });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [pathname]);

  useEffect(() => {
    const controller = new AbortController();
    getCompanyProfile(controller.signal)
      .then(setCompanyProfile)
      .catch((error) => {
        if (!controller.signal.aborted) setCompanyProfileError(error.message);
      });
    return () => controller.abort();
  }, []);

  const navigateTo = (path) => {
    window.history.pushState({}, '', path);
    setPathname(getPathname());
    window.scrollTo(0, 0);
  };

  const handleSelectProgram = (programDivision, subject) => {
    setDivision(programDivision);
    setSelectedSubjects([subject]);
  };

  if (pathname === '/team') {
    return (
      <Suspense fallback={<div className="portal-login-shell"><div className="portal-login-card" role="status">Loading team workspace…</div></div>}>
        <PortalLayout
          registrations={registrations}
          onLoadRegistrations={loadRegistrations}
          onLoadMoreRegistrations={loadMoreRegistrations}
          hasMoreRegistrations={hasMoreRegistrations}
          loadingMoreRegistrations={loadingMoreRegistrations}
          registrationError={registrationError}
          onShiftToEnrolled={shiftToEnrolled}
          onRetryEnrollment={retryEnrollment}
          onReplaceSubject={replaceSubject}
          onToggleTutorConfirm={toggleTutorConfirm}
          pricing={pricing}
          companyProfile={companyProfile}
          onUpdatePricing={updatePricing}
          onSavePricing={savePricingNow}
          onToggleDiscount={toggleDiscount}
          onClose={() => navigateTo('/')}
        />
      </Suspense>
    );
  }

  if (pathname === '/apply-tutor') {
    return (
      <Suspense fallback={<div className="application-page" role="status">Loading application form…</div>}>
        <TutorApplicationPage onBack={() => navigateTo('/')} />
      </Suspense>
    );
  }

  if (pathname === '/tutor-assessment') {
    return (
      <Suspense fallback={<div className="candidate-assessment-shell" role="status">Loading assessment…</div>}>
        <TutorAssessmentPage token={new URLSearchParams(window.location.search).get('token') || ''} />
      </Suspense>
    );
  }

  if (pathname === '/tutor-onboarding') {
    return (
      <Suspense fallback={<div className="application-page" role="status">Loading secure onboarding form…</div>}>
        <TutorOnboardingPage
          token={new URLSearchParams(window.location.search).get('token') || ''}
          onBack={() => navigateTo('/')}
        />
      </Suspense>
    );
  }

  if (pathname !== '/' && pathname !== '/register') {
    return (
      <main className="route-not-found">
        <h1>Page not found</h1>
        <p>This Science Bees page does not exist.</p>
        <a href="/">Return to the public website</a>
      </main>
    );
  }

  return (
    <div>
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
      <Navbar companyProfile={companyProfile} onOpenPortal={() => navigateTo('/team')} />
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
                  src={companyProfile?.logoDataUrl}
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
              <a href="#register">Build your plan</a>
            </nav>
            <button type="button" onClick={() => navigateTo('/team')} className="footer-portal-link">
              <LockKeyhole size={15} /> Team portal
            </button>
          </div>
        </div>
        <div className="container site-footer-bottom">
          <span>Online lessons across South Africa</span>
          <span>Google Meet lessons · WhatsApp support</span>
        </div>
      </footer>

    </div>
  );
}