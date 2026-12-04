import { ArrowUpRight, CircleHelp } from 'lucide-react';
import {
  DEFAULT_PRICING,
  HS_EXTRA_SUBJECT_PRICE,
  HS_PROMOTION_PRICES,
} from '../../data/subjects';

export default function FAQs({ pricing, companyProfile }) {
  const discountDivision = pricing.discountDivision || DEFAULT_PRICING.discountDivision;
  const hsTwoSubjectPromotionPrice = Math.min(
    Number(pricing.hs2Subjects),
    HS_PROMOTION_PRICES.twoSubjects,
  );
  const hsThreeSubjectPromotionPrice = Math.min(
    Number(pricing.hs3PlusSubjects),
    HS_PROMOTION_PRICES.firstThreeSubjects,
  );

  return (
    <section id="faq" className="section faq-section">
      <div className="container faq-layout">
        <header className="faq-intro">
          <p className="section-kicker">04 / Frequently asked questions</p>
          <h2 className="section-title">Good questions deserve clear answers.</h2>
          <p>
            Still unsure whether the programme fits? Ask the team before sending a registration request.
          </p>
          {companyProfile?.adminWhatsapp && (
            <a
              href={`https://wa.me/${companyProfile.adminWhatsapp.replace(/\D/g, '')}?text=${encodeURIComponent(`Hi ${companyProfile.companyName}, I have a question about tutoring.`)}`}
              className="faq-contact-link"
              target="_blank"
              rel="noreferrer"
            >
              Ask on WhatsApp <ArrowUpRight size={15} />
            </a>
          )}
        </header>

        <div className="faq-list">
          <details>
            <summary><span>Which students and subjects are available?</span><CircleHelp size={17} aria-hidden="true" /></summary>
            <p>
              Science Bees currently lists High School support for Grades 10–12 and selected first-year University modules. Choose a division in Programs to see the current subject options.
            </p>
          </details>
          <details>
            <summary><span>How is the monthly price calculated?</span><CircleHelp size={17} aria-hidden="true" /></summary>
            <p>
              High School standard prices are R{pricing.hs1Subject} for one subject, R{pricing.hs2Subjects} for two, and R{pricing.hs3PlusSubjects} for the first three. Each additional subject is R{HS_EXTRA_SUBJECT_PRICE}. University modules are R{pricing.uniPerModule} per module per month; the current plan lists eight sessions per month per module.
            </p>
          </details>
          <details>
            <summary><span>How do discounts work?</span><CircleHelp size={17} aria-hidden="true" /></summary>
            <p>
              The Director can activate a promotion for either High School or University. An HS promotion sets two subjects to R{hsTwoSubjectPromotionPrice} and the first three to R{hsThreeSubjectPromotionPrice}, without raising a price above the standard rate; one subject and each extra remain at the standard rate. University promotions use the percentage set by the Director. The live quote shows the applicable saving.
              {pricing.discountActive
                ? ` The current ${pricing.discountName} promotion is set for ${discountDivision === 'HS' ? 'High School' : `University at ${pricing.discountPercent}% off`}.`
                : ' Promotions are not currently active.'}
            </p>
          </details>
          <details>
            <summary><span>Does filling out the form send my details?</span><CircleHelp size={17} aria-hidden="true" /></summary>
            <p>
              No. The form prepares a quote in your browser and does not email or send your details automatically. Review the quote, then use the WhatsApp option to send your request to Admin.
            </p>
          </details>
          <details>
            <summary><span>What happens after I contact the team?</span><CircleHelp size={17} aria-hidden="true" /></summary>
            <p>
              Admin can confirm availability and the next steps for your chosen subjects. Follow the payment instructions you receive, and send proof of payment only after you have paid.
            </p>
          </details>
          <details>
            <summary><span>Where and how are lessons delivered?</span><CircleHelp size={17} aria-hidden="true" /></summary>
            <p>
              All lessons are online and available throughout South Africa via Google Meet. We use WhatsApp for communication and support; in-person lessons are not available.
            </p>
          </details>
          <details>
            <summary><span>How do I share my schedule needs?</span><CircleHelp size={17} aria-hidden="true" /></summary>
            <p>
              High School students can select a preferred frequency and general availability in the form. University students can ask Admin to confirm scheduling for their selected modules.
            </p>
          </details>
          <details>
            <summary><span>Are specific grades or results guaranteed?</span><CircleHelp size={17} aria-hidden="true" /></summary>
            <p>
              No specific result can be guaranteed. Tutoring is intended to support understanding and preparation; progress depends on the learner’s participation and individual circumstances.
            </p>
          </details>
          <details>
            <summary><span>What are the tutor boundaries?</span><CircleHelp size={17} aria-hidden="true" /></summary>
            <p>
              Tutors guide learning; they do not complete graded assignments or exams for students. The registration form asks University students to acknowledge the Academic Integrity and Tutor Boundaries policy.
            </p>
          </details>
        </div>
      </div>
    </section>
  );
}
