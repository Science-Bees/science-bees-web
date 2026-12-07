import { useState } from 'react';
import { LockKeyhole, Menu, X } from 'lucide-react';
import Logo from '../../shared/ui/Logo.jsx';

export default function Navbar({ onOpenPortal, companyProfile }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const closeMenu = () => setMenuOpen(false);

  return (
    <header className="site-header">
      <div className="container site-header-inner">
        <a href="#top" className="site-brand">
          <Logo
            variant="official"
            size={44}
            src={companyProfile?.logoDataUrl}
            alt={companyProfile?.companyName ? `${companyProfile.companyName} logo` : undefined}
          />
          <span>{companyProfile?.companyName || 'Science Bees'}</span>
        </a>

        <nav className="nav-links-desktop" aria-label="Main navigation">
          <a href="#programs">Programs</a>
          <a href="#how-it-works">How it works</a>
          <a href="#why-science-bees">Why Science Bees</a>
          <a href="#faq">FAQs</a>
          <a href="#register" className="btn btn-gold">Build your plan</a>
          <button type="button" onClick={onOpenPortal} className="nav-team-button">
            <LockKeyhole size={15} /> Team portal
          </button>
        </nav>

        <button
          type="button"
          className="nav-mobile-toggle"
          onClick={() => setMenuOpen(!menuOpen)}
          aria-label="Toggle menu"
          aria-expanded={menuOpen}
          aria-controls="mobile-navigation"
        >
          {menuOpen ? <X size={26} /> : <Menu size={26} />}
        </button>
      </div>

      {menuOpen && (
        <nav id="mobile-navigation" className="mobile-drawer" aria-label="Mobile navigation">
          <a href="#programs" onClick={closeMenu}>Programs</a>
          <a href="#how-it-works" onClick={closeMenu}>How it works</a>
          <a href="#why-science-bees" onClick={closeMenu}>Why Science Bees</a>
          <a href="#faq" onClick={closeMenu}>FAQs</a>
          <a href="#register" onClick={closeMenu} className="btn btn-gold">Build your plan</a>
          <button type="button" onClick={() => { closeMenu(); onOpenPortal(); }} className="nav-team-button">
            <LockKeyhole size={15} /> Team portal
          </button>
        </nav>
      )}
    </header>
  );
}
