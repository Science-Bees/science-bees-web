import { ArrowRight, BookOpen, Calculator, MessageCircle } from 'lucide-react';

const steps = [
  {
    number: '01',
    icon: BookOpen,
    title: 'Choose your subjects',
    description: 'Select High School subjects or first-year University modules and tell us a little about your study needs.',
  },
  {
    number: '02',
    icon: Calculator,
    title: 'Review your monthly quote',
    description: 'See the package, any eligible discount, additional-subject charges and monthly total before you send a request.',
  },
  {
    number: '03',
    icon: MessageCircle,
    title: 'Connect with Science Bees',
    description: 'When you are ready, send your request to Admin on WhatsApp to ask about availability and confirm next steps.',
  },
];

export default function HowItWorks() {
  return (
    <section id="how-it-works" className="section process-section">
      <div className="container">
        <header className="process-heading">
          <div>
            <p className="section-kicker">02 / How it works</p>
            <h2 className="section-title">Know what happens before you begin.</h2>
          </div>
          <p>
            A straightforward first step: choose what you are studying, check the price, then decide whether to contact the team.
          </p>
        </header>

        <ol className="process-steps">
          {steps.map(({ number, icon: Icon, title, description }) => (
            <li key={number} className="process-step">
              <div className="process-step-top">
                <span>{number}</span>
                <Icon size={22} strokeWidth={1.7} aria-hidden="true" />
              </div>
              <h3>{title}</h3>
              <p>{description}</p>
            </li>
          ))}
        </ol>

        <div className="process-transparency">
          <span className="process-transparency-mark" aria-hidden="true">i</span>
          <p>
            Preparing the form creates a quote in this browser; your details are not sent automatically. You choose whether to share the request through WhatsApp.
          </p>
          <a href="#register">Start a quote <ArrowRight size={15} /></a>
        </div>
      </div>
    </section>
  );
}
