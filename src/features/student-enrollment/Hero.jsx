import { ArrowRight, CheckCircle2 } from 'lucide-react';
import Logo from '../../shared/ui/Logo.jsx';

export default function Hero({ pricing }) {
  const startingPrice = Math.min(Number(pricing.hs1Subject), Number(pricing.uniPerModule));

  return (
    <section id="top" className="hero">
      <div className="hero-grid-pattern" aria-hidden="true" />
      <div className="container hero-layout">
        <div className="hero-content">
          <p className="hero-kicker">Online across South Africa · High School & University</p>
          <h1 className="hero-title">
            Study with a plan.
            <span> Move with confidence.</span>
          </h1>
          <p className="hero-copy">
            Subject-focused tutoring for Grade 10–12 learners and first-year university students.
            Lessons run online via Google Meet throughout South Africa, with WhatsApp for communication and support.
            Choose what you need, see your monthly quote, and decide your next step with clarity.
          </p>
          <div className="hero-actions">
            <a href="#register" className="btn btn-gold">
              Build your study plan <ArrowRight size={17} />
            </a>
            <a href="#how-it-works" className="btn btn-outline-light">How it works</a>
          </div>
          <ul className="hero-assurances" aria-label="At a glance">
            <li><CheckCircle2 size={16} /> Clear monthly pricing</li>
            <li><CheckCircle2 size={16} /> Director-reviewed enrolment</li>
          </ul>
        </div>

        <aside className="hero-plan-card" aria-label="How Science Bees gets you started">
          <div className="hero-plan-heading">
            <div>
              <p className="hero-plan-kicker">A clearer way to get started</p>
              <h2>Your learning plan, made simple.</h2>
            </div>
            <Logo variant="hive" size={48} />
          </div>

          <ol className="hero-plan-steps">
            <li>
              <span>01</span>
              <div><strong>Choose your subjects</strong><small>High School or first-year University</small></div>
            </li>
            <li>
              <span>02</span>
              <div><strong>See the monthly quote</strong><small>Bundles, add-ons and savings shown clearly</small></div>
            </li>
            <li>
              <span>03</span>
              <div><strong>Connect with the team</strong><small>Review your request and confirm next steps</small></div>
            </li>
          </ol>

          <div className="hero-plan-price">
            <span>Monthly plans from</span>
            <strong>R{startingPrice}<small> / month</small></strong>
          </div>
        </aside>
      </div>
    </section>
  );
}
