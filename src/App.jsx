import { lazy, Suspense, useEffect, useState } from 'react';
import { ArrowUpRight, LockKeyhole, MessageCircle } from 'lucide-react';
import { useRegistrations } from './hooks/useRegistrations';
import { usePricing } from './hooks/usePricing';
import { ADMIN_WHATSAPP } from './data/subjects';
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

function getPathname() {
  return window.location.pathname.replace(/\/+$/, '') || '/';
}

export default function App() {
  const [pathname, setPathname] = useState(getPathname);
  const {
    registrations,
    addRegistration,
    shiftToEnrolled,
    toggleTutorConfirm,
    markAlertRead,
    markAllAlertsRead,
    loadRegistrations,
    loadMoreRegistrations,
    hasMoreRegistrations,
    loadingMoreRegistrations,
    registrationError,
  } = useRegistrations();
  const { pricing, pricingError, calculateTotal, toggleDiscount, updatePricing } = usePricing();
  const [division, setDivision] = useState('HS');
  const [selectedSubjects, setSelectedSubjects] = useState([]);

  useEffect(() => {
    const handlePopState = () => setPathname(getPathname());
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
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
          onToggleTutorConfirm={toggleTutorConfirm}
          onMarkAlertRead={markAlertRead}
          onMarkAllAlertsRead={markAllAlertsRead}
          pricing={pricing}
          onUpdatePricing={updatePricing}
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

  if (pathname !== '/') {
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
      <Navbar onOpenPortal={() => navigateTo('/team')} />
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
        <FAQs pricing={pricing} />
        <RegisterForm
          division={division}
          setDivision={setDivision}
          selectedSubjects={selectedSubjects}
          setSelectedSubjects={setSelectedSubjects}
          pricing={pricing}
          calculateTotal={calculateTotal}
          onRegister={addRegistration}
        />
      </main>

      <footer className="site-footer">
        <div className="container site-footer-inner">
          <div className="site-footer-brand-block">
            <a href="#top" className="site-footer-brand">
              <span className="site-footer-logo"><Logo variant="official" size={34} /></span>
              <span>
                <strong>Science Bees</strong>
                <small>Smart study. Sweet results.</small>
              </span>
            </a>
            <p>Subject-focused tutoring for Grade 10–12 learners and first-year university students.</p>
            <a
              href={`https://wa.me/${ADMIN_WHATSAPP}?text=${encodeURIComponent('Hi Science Bees, I would like to ask about tutoring.')}`}
              className="footer-contact-link"
              target="_blank"
              rel="noreferrer"
            >
              <MessageCircle size={16} /> WhatsApp the team · +27 61 370 3836 <ArrowUpRight size={14} />
            </a>
            <div className="footer-socials">
              <span className="footer-socials-label">Follow Science Bees</span>
              <nav className="footer-social-links" aria-label="Science Bees social media">
                <a
                  href="https://www.tiktok.com/@sciencebeestuts"
                  className="footer-social-link"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  TikTok · @sciencebeestuts <ArrowUpRight size={13} />
                </a>
                <a
                  href="https://www.instagram.com/sciencebeestuts/"
                  className="footer-social-link"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Instagram · @sciencebeestuts <ArrowUpRight size={13} />
                </a>
                <a
                  href="https://www.facebook.com/profile.php?id=61584868630589"
                  className="footer-social-link"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Facebook · Science Bees Tuts <ArrowUpRight size={13} />
                </a>
              </nav>
            </div>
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