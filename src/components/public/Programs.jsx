import { useState } from 'react';
import {
  ArrowRight,
  Atom,
  Calculator,
  ChartNoAxesCombined,
  Code2,
  Dna,
  FlaskConical,
  Globe,
  LaptopMinimal,
  Sigma,
  Sparkles,
} from 'lucide-react';
import {
  DEFAULT_PRICING,
  HS_EXTRA_SUBJECT_PRICE,
  HS_PROMOTION_PRICES,
  SUBJECTS,
} from '../../data/subjects';
import BeeMeadow from './BeeMeadow';

const SUBJECT_ART = {
  HS: {
    Mathematics: { Icon: Sigma, color: '220 167 72' },
    'Physical Sciences': { Icon: Atom, color: '77 139 194' },
    'Life Sciences': { Icon: Dna, color: '82 153 112' },
    Geography: { Icon: Globe, color: '60 145 151' },
    Accounting: { Icon: Calculator, color: '132 107 177' },
    'Business Studies': { Icon: ChartNoAxesCombined, color: '208 128 76' },
  },
  UNI: {
    Informatics: { Icon: LaptopMinimal, color: '215 160 68' },
    'Computer Science': { Icon: Code2, color: '82 132 191' },
    Mathematics: { Icon: Sigma, color: '220 167 72' },
    Chemistry: { Icon: FlaskConical, color: '68 151 126' },
  },
};

export default function Programs({ onSelectProgram, pricing }) {
  const [activeTab, setActiveTab] = useState('HS');
  const isHighSchool = activeTab === 'HS';
  const monthlyPrice = isHighSchool ? pricing.hs1Subject : pricing.uniPerModule;
  const discountDivision = pricing.discountDivision || DEFAULT_PRICING.discountDivision;
  const promotionApplies = pricing.discountActive && discountDivision === activeTab;
  const discountPercent = Math.min(100, Math.max(0, Number(pricing.discountPercent) || 0));
  const discountedPrice = (amount) =>
    Number(amount) - Math.round(Number(amount) * discountPercent / 100);
  const hsTwoSubjectPromotionPrice = Math.min(
    Number(pricing.hs2Subjects),
    HS_PROMOTION_PRICES.twoSubjects,
  );
  const hsThreeSubjectPromotionPrice = Math.min(
    Number(pricing.hs3PlusSubjects),
    HS_PROMOTION_PRICES.firstThreeSubjects,
  );

  return (
    <section id="programs" className="section programs-section">
      <div className="container">
        <div className="section-heading programs-heading">
          <div>
            <p className="section-kicker">01 / Programs & pricing</p>
            <h2 className="section-title">Choose the subjects you want support with.</h2>
            <p className="programs-intro">
              Browse the current subject options, then choose one to start a plan and see your monthly quote.
            </p>
          </div>
          <div className="program-tabs" role="group" aria-label="Choose academic division">
            <button
              type="button"
              onClick={() => setActiveTab('HS')}
              className="program-tab"
              aria-pressed={activeTab === 'HS'}
            >
              High School · Grades 10–12
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('UNI')}
              className="program-tab"
              aria-pressed={activeTab === 'UNI'}
            >
              University · First-year
            </button>
          </div>
        </div>

        <BeeMeadow />

        <div className={`program-pricing-panel${isHighSchool ? ' program-pricing-panel-hs' : ' program-pricing-panel-uni'}`}>
          <div className="program-pricing-main">
            <p className="program-pricing-kicker">
              {promotionApplies
                ? isHighSchool
                  ? `${pricing.discountName} · HS bundle offer`
                  : `${pricing.discountName} · ${discountPercent}% off`
                : 'Clear monthly pricing'}
            </p>
            {isHighSchool ? (
              <>
                <h3>High School subject bundles</h3>
                {promotionApplies && (
                  <p className="program-discount-explainer">
                    The promotion offers fixed bundle prices. One subject and extra subjects after the first three stay at the standard rate.
                  </p>
                )}
                <div className={`program-price-tiers${promotionApplies ? ' has-discount' : ''}`}>
                  <div>
                    <span>1 subject</span>
                    <strong>
                      <span>R{pricing.hs1Subject}</span>
                    </strong>
                  </div>
                  <div>
                    <span>2 subjects</span>
                    {promotionApplies && hsTwoSubjectPromotionPrice < Number(pricing.hs2Subjects) && (
                      <span className="program-tier-saving">
                        Save R{Number(pricing.hs2Subjects) - hsTwoSubjectPromotionPrice}
                      </span>
                    )}
                    <strong>
                      {promotionApplies && hsTwoSubjectPromotionPrice < Number(pricing.hs2Subjects) && (
                        <del>R{pricing.hs2Subjects}</del>
                      )}
                      <span>R{promotionApplies ? hsTwoSubjectPromotionPrice : pricing.hs2Subjects}</span>
                    </strong>
                  </div>
                  <div>
                    <span>First 3 subjects</span>
                    {promotionApplies && hsThreeSubjectPromotionPrice < Number(pricing.hs3PlusSubjects) && (
                      <span className="program-tier-saving">
                        Save R{Number(pricing.hs3PlusSubjects) - hsThreeSubjectPromotionPrice}
                      </span>
                    )}
                    <strong>
                      {promotionApplies && hsThreeSubjectPromotionPrice < Number(pricing.hs3PlusSubjects) && (
                        <del>R{pricing.hs3PlusSubjects}</del>
                      )}
                      <span>R{promotionApplies ? hsThreeSubjectPromotionPrice : pricing.hs3PlusSubjects}</span>
                    </strong>
                  </div>
                  <div>
                    <span>{promotionApplies ? 'Each extra · full price' : 'Each additional subject'}</span>
                    <strong>+R{HS_EXTRA_SUBJECT_PRICE}</strong>
                  </div>
                </div>
                <p className="program-pricing-note">
                  {promotionApplies
                    ? `Save R${Math.max(0, Number(pricing.hs2Subjects) - hsTwoSubjectPromotionPrice)} on 2 subjects and R${Math.max(0, Number(pricing.hs3PlusSubjects) - hsThreeSubjectPromotionPrice)} on the first 3. Each extra subject remains R${HS_EXTRA_SUBJECT_PRICE} per month.`
                    : `Additional subjects after the first three are charged at R${HS_EXTRA_SUBJECT_PRICE} each per month.`}
                </p>
              </>
            ) : (
              <>
                <h3>University first-year modules</h3>
                {promotionApplies && (
                  <p className="program-discount-explainer">
                    The Director's promotion applies to each selected University module.
                  </p>
                )}
                <div className="university-price">
                  {promotionApplies && <del>R{pricing.uniPerModule}</del>}
                  <strong>R{promotionApplies ? discountedPrice(pricing.uniPerModule) : pricing.uniPerModule}</strong>
                  <span>per module / month</span>
                </div>
                <p className="program-pricing-note">
                  {promotionApplies
                    ? `Save R${Number(pricing.uniPerModule) - discountedPrice(pricing.uniPerModule)} per module each month. The plan lists 8 sessions per month.`
                    : 'The current plan lists 8 sessions per month for each selected module.'}
                </p>
              </>
            )}
          </div>

          <div className="program-pricing-aside">
            <span className={`program-pricing-status${promotionApplies ? ' is-active' : ''}`}>
              {promotionApplies ? 'Promotion active' : 'Standard pricing'}
            </span>
            <h4>
              {promotionApplies
                ? 'Your quote reflects this promotional rate.'
                : isHighSchool ? 'Built around your school subjects.' : 'Choose the modules you are taking.'}
            </h4>
            {promotionApplies ? (
              <p>
                {isHighSchool
                  ? 'The HS offer applies to 2- and 3-subject bundles; review your exact savings and total in the live quote.'
                  : 'Review the amount saved and the final monthly total in your live quote.'}
              </p>
            ) : (
              <>
                <p className="program-starting-price">From <strong>R{monthlyPrice}</strong> / month</p>
                <p>
                  Your quote updates as you select subjects and shows any additional charges and the monthly total before you send a request.
                </p>
              </>
            )}
            <a href="#register" className="program-pricing-link">
              Build your monthly plan <ArrowRight size={16} />
            </a>
          </div>
        </div>

        <div className="program-subject-heading">
          <div>
            <p className="section-kicker">{isHighSchool ? 'High School subjects' : 'University first-year modules'}</p>
            <h3>Start with what you are studying.</h3>
          </div>
          <span>From R{monthlyPrice} / month</span>
        </div>

        <div className="grid-3">
          {SUBJECTS[activeTab].map((subject, index) => {
            const { Icon: ArtIcon, color } = SUBJECT_ART[activeTab][subject];
            return (
              <a
                key={subject}
                href="#register"
                onClick={() => onSelectProgram?.(activeTab, subject)}
                className="program-card"
                style={{ '--program-art-rgb': color }}
              >
                <span className="program-card-label">
                  {isHighSchool ? 'High School' : 'University · First-year'}
                </span>
                <span className="program-card-number" aria-hidden="true">
                  {String(index + 1).padStart(2, '0')}
                </span>
                <span className="program-card-art" aria-hidden="true">
                  <span className="program-card-art-orbit" />
                  <ArtIcon className="program-card-art-icon" strokeWidth={1.5} />
                  <Sparkles className="program-card-art-sparkles" strokeWidth={1.5} />
                </span>
                <h3>{subject}</h3>
                <p className="program-card-price">
                  {isHighSchool ? 'Included in your subject bundle' : `R${pricing.uniPerModule} / month`}
                </p>
                <span className="program-card-link">
                  Choose {subject} <ArrowRight size={15} aria-hidden="true" />
                </span>
              </a>
            );
          })}
        </div>
      </div>
    </section>
  );
}
