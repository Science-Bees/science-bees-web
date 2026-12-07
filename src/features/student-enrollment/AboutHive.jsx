import {
  BadgeCheck,
  ClipboardCheck,
  HandHeart,
  ShieldCheck,
} from 'lucide-react';
import Logo from '../../shared/ui/Logo.jsx';

const reasons = [
  {
    number: '01',
    icon: HandHeart,
    title: 'Start with the learner',
    description: 'Choose the subjects or modules you are studying, then share your goals and availability in the registration form.',
  },
  {
    number: '02',
    icon: ClipboardCheck,
    title: 'See the full monthly quote',
    description: 'Review the bundle, any eligible discount, additional-subject charges and final total before you send a request.',
  },
  {
    number: '03',
    icon: BadgeCheck,
    title: 'A clear enrolment process',
    description: 'A Director reviews registrations, and the assigned tutor confirms the enrolment before tutoring begins.',
  },
  {
    number: '04',
    icon: ShieldCheck,
    title: 'Learn with integrity',
    description: 'Tutors provide guidance and subject support; they do not complete graded assignments or exams for students.',
  },
];

export default function AboutHive() {
  return (
    <section id="why-science-bees" className="section why-section">
      <div className="container">
        <header className="why-heading">
          <div>
            <p className="section-kicker">03 / Why Science Bees</p>
            <h2 className="section-title">Good tutoring starts with clarity and care.</h2>
          </div>
          <p>
            The right support should be clear before the first session: what you are studying, what it costs, and how the next step works.
          </p>
        </header>

        <div className="why-grid">
          {reasons.map(({ number, icon: Icon, title, description }) => (
            <article key={number} className="why-card">
              <div className="why-card-top">
                <span>{number}</span>
                <Icon size={22} strokeWidth={1.7} aria-hidden="true" />
              </div>
              <h3>{title}</h3>
              <p>{description}</p>
            </article>
          ))}
        </div>

        <p className="why-honesty-note">
          Tutoring can support learning and preparation, but no particular mark or result is guaranteed.
        </p>

        <article className="hive-story">
          <div className="hive-story-brand">
            <Logo variant="hive" size={76} />
            <span>The Hive · Science Bees community</span>
          </div>
          <div className="hive-story-copy">
            <p className="section-kicker">Beyond the lesson</p>
            <h3>Learning feels stronger when support is shared.</h3>
            <p>
              The Hive brings students and tutors together around study tips, advice and encouragement—so learners have a community alongside their subject support.
            </p>
            <a href="#register" className="text-link">
              Find your support plan <span aria-hidden="true">→</span>
            </a>
          </div>
        </article>
      </div>
    </section>
  );
}
