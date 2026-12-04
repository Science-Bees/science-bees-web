import { useState } from 'react';
import { CheckCircle, MessageCircle, Printer } from 'lucide-react';
import {
  DEFAULT_PRICING,
  SUBJECTS,
  HS_GRADES,
  HS_FREQUENCIES,
  HS_GOALS,
  HS_AVAILABILITY,
  ADMIN_WHATSAPP,
  HS_EXTRA_SUBJECT_PRICE,
  HS_PROMOTION_PRICES,
} from '../../data/subjects';

export default function RegisterForm({
  division,
  setDivision,
  selectedSubjects,
  setSelectedSubjects,
  pricing,
  calculateTotal,
  onRegister,
}) {

  // Shared Fields
  const [studentName, setStudentName] = useState('');
  const [studentEmail, setStudentEmail] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');

  // High School Specific Fields
  const [grade, setGrade] = useState(HS_GRADES[0]);
  const [frequency, setFrequency] = useState(HS_FREQUENCIES[0]);
  const [currentLevel, setCurrentLevel] = useState('4');
  const [schoolName, setSchoolName] = useState('');
  const [primaryGoal, setPrimaryGoal] = useState(HS_GOALS[1]);
  const [availability, setAvailability] = useState([]);
  const [guarantorName, setGuarantorName] = useState('');
  const [guarantorEmail, setGuarantorEmail] = useState('');

  // University Specific Fields
  const [moduleCode, setModuleCode] = useState('');
  const [agreedTerms, setAgreedTerms] = useState(false);

  const [confirmedInvoice, setConfirmedInvoice] = useState(null);

  const handleDivisionChange = (newDiv) => {
    setDivision(newDiv);
    setSelectedSubjects([]);
  };

  const toggleItem = (setList, item) => {
    setList((currentList) =>
      currentList.includes(item)
        ? currentList.filter((currentItem) => currentItem !== item)
        : [...currentList, item],
    );
  };

  const billing = calculateTotal(division, selectedSubjects.length);
  const discountDivision = pricing.discountDivision || DEFAULT_PRICING.discountDivision;
  const promotionAppliesToDivision =
    pricing.discountActive && discountDivision === division;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSubmitting) return;
    if (selectedSubjects.length === 0) {
      setSubmitError('Please select at least one subject/module.');
      return;
    }
    if (division === 'HS' && availability.length === 0) {
      setSubmitError('Please select at least one general availability slot.');
      return;
    }
    if (division === 'UNI' && !agreedTerms) {
      setSubmitError('Please agree to the Academic Integrity & Tutor Boundaries policy.');
      return;
    }
    setSubmitError('');
    setIsSubmitting(true);

    const payload =
      division === 'HS'
        ? {
            division: 'HS',
            studentName,
            studentEmail,
            whatsapp,
            gradeOrYear: grade,
            subjects: selectedSubjects,
            frequency,
            currentLevel,
            schoolName,
            primaryGoal,
            availability,
            guarantorName,
            invoiceEmail: guarantorEmail,
          }
        : {
            division: 'UNI',
            studentName,
            studentEmail,
            guarantorName,
            invoiceEmail: guarantorEmail,
            whatsapp,
            gradeOrYear: moduleCode || 'First-Year Module',
            subjects: selectedSubjects,
          };

    try {
      const record = await onRegister(payload);
      setConfirmedInvoice(record);
      setStudentName('');
      setStudentEmail('');
      setWhatsapp('');
      setSelectedSubjects([]);
      setSchoolName('');
      setGuarantorName('');
      setGuarantorEmail('');
      setAvailability([]);
      setModuleCode('');
      setAgreedTerms(false);
    } catch (error) {
      setSubmitError(error.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  // The customer reviews and sends this request directly to Science Bees Admin.
  const buildAdminRequestLink = (inv) => {
    const msg =
      `Hi Science Bees Admin, I would like to request tutoring. Please confirm availability and next steps before I make payment.\n\n` +
      `• Request reference: ${inv.id}\n` +
      `• Student: ${inv.studentName}\n` +
      `• Student email: ${inv.studentEmail}\n` +
      `• WhatsApp: ${inv.whatsapp}\n` +
      `• Email for follow-up: ${inv.invoiceEmail}\n` +
      `• Division and level: ${inv.division} · ${inv.gradeOrYear}\n` +
      `• Subjects: ${inv.subjects.join(', ')}\n` +
      (inv.frequency ? `• Preferred frequency: ${inv.frequency}\n` : '') +
      (inv.availability?.length ? `• Availability: ${inv.availability.join(', ')}\n` : '') +
      `• Monthly quote: R${inv.totalAmount}\n` +
      `Please confirm the payment instructions. I will send proof of payment after I have paid.`;
    return `https://wa.me/${ADMIN_WHATSAPP}?text=${encodeURIComponent(msg)}`;
  };

  return (
    <section id="register" className="section" style={{ background: 'var(--bg-subtle)' }}>
      <div className="container">
        <div className="registration-intro">
          <p className="section-kicker">05 / Your next step</p>
          <h2 className="section-title">Build a plan that starts with your goals.</h2>
          <p>
            Choose a division and subjects to see a live monthly quote. After registration, your invoice and agreement are emailed to the student and guarantor.
          </p>
        </div>

        {confirmedInvoice ? (
          <div style={{ background: '#ffffff', border: '1px solid var(--border-hairline)', padding: '2rem', maxWidth: '660px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '1rem', color: 'var(--hive-green-dark)' }}>
              <CheckCircle size={28} />
              <h3 style={{ fontSize: '1.4rem', color: 'var(--text-dark)' }}>Your invoice is ready</h3>
            </div>
            <p className={confirmedInvoice.emailSent ? 'registration-email-status' : 'registration-email-status is-error'} role={confirmedInvoice.emailSent ? 'status' : 'alert'}>
              {confirmedInvoice.emailSent
                ? `Your agreement and invoice were emailed to ${confirmedInvoice.studentEmail} and ${confirmedInvoice.invoiceEmail}.`
                : confirmedInvoice.emailError || 'Your registration was saved, but we could not send the invoice email. Please contact Science Bees Admin.'}
            </p>

            <div className="registration-print-invoice">
              <header className="registration-invoice-header">
                <div>
                  <p className="registration-invoice-brand">SCIENCE BEES</p>
                  <p>KHULAMAKHUBO AND SONS TRADING (PTY) LTD.</p>
                  <p>Reg: 2024/220741/07 · WhatsApp: +27 61 370 3836</p>
                </div>
                <h3>TAX INVOICE</h3>
              </header>
              <div className="registration-invoice-meta">
                <p><strong>Invoice No:</strong> {confirmedInvoice.id}</p>
                <p><strong>Date:</strong> {new Date(confirmedInvoice.createdAt).toLocaleDateString('en-ZA')}</p>
              </div>
              <h4>Billed to</h4>
              <p><strong>Guarantor:</strong> {confirmedInvoice.guarantorName} · {confirmedInvoice.invoiceEmail}</p>
              <p><strong>Student:</strong> {confirmedInvoice.studentName} · {confirmedInvoice.studentEmail}</p>
              <p><strong>Division / level:</strong> {confirmedInvoice.division} · {confirmedInvoice.gradeOrYear}</p>
              <p><strong>Subjects / modules:</strong> {confirmedInvoice.subjects.join(', ')}</p>
              <table className="registration-invoice-lines">
                <tbody>
                  <tr><td>Monthly {confirmedInvoice.division === 'HS' ? 'group session' : 'module'} subscription</td><td>R{Number(confirmedInvoice.packageAmount).toFixed(2)}</td></tr>
                  {confirmedInvoice.additionalAmount > 0 && (
                    <tr><td>Additional subjects</td><td>R{Number(confirmedInvoice.additionalAmount).toFixed(2)}</td></tr>
                  )}
                  {confirmedInvoice.discountAmount > 0 && (
                    <tr><td>{confirmedInvoice.discountApplied}</td><td>−R{Number(confirmedInvoice.discountAmount).toFixed(2)}</td></tr>
                  )}
                  <tr className="registration-invoice-total"><th>Total due</th><th>R{Number(confirmedInvoice.totalAmount).toFixed(2)}</th></tr>
                </tbody>
              </table>
              <h4>Banking details for EFT</h4>
              <p>TymeBank · Account Name: Science Bees · Account No: 53003575089 · Branch Code: 678910</p>
              <p><strong>Payment reference:</strong> {confirmedInvoice.studentName} - {confirmedInvoice.division}</p>
              <p>Please send proof of payment to +27 61 370 3836 to activate your subscription and receive your class links.</p>
            </div>

            <div className="registration-print-actions" style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
              <a href={buildAdminRequestLink(confirmedInvoice)} target="_blank" rel="noreferrer" className="btn" style={{ background: '#25D366', color: '#ffffff' }}>
                <MessageCircle size={18} /> Send request to Admin WhatsApp
              </a>
              <button type="button" onClick={() => window.print()} className="btn btn-outline">
                <Printer size={18} /> Print invoice
              </button>
              <button type="button" onClick={() => setConfirmedInvoice(null)} className="btn btn-gold">
                Start another request
              </button>
            </div>
            <p className="registration-whatsapp-note">
              The WhatsApp message opens as a draft. Check its details and press Send to contact the team. Confirm availability with Admin before paying.
            </p>
          </div>
        ) : (
          <div className="grid-2" style={{ alignItems: 'start' }}>
            <form onSubmit={handleSubmit} style={{ background: '#ffffff', border: '1px solid var(--border-hairline)', padding: '2rem', display: 'flex', flexDirection: 'column', gap: '1.2rem' }}>
              {/* HS / UNI Division Switcher */}
              <div style={{ display: 'flex', gap: '0.5rem' }}>
                <button type="button" onClick={() => handleDivisionChange('HS')} className={`btn ${division === 'HS' ? 'btn-gold' : 'btn-outline'}`} style={{ flex: 1 }}>
                  High School (Grades 10–12)
                </button>
                <button type="button" onClick={() => handleDivisionChange('UNI')} className={`btn ${division === 'UNI' ? 'btn-gold' : 'btn-outline'}`} style={{ flex: 1 }}>
                  University
                </button>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.3rem' }}>
                  Full Name * <span style={{ fontWeight: 400, color: 'var(--text-muted)' }}>(as written on your ID)</span>
                </label>
                <input type="text" required value={studentName} onChange={(e) => setStudentName(e.target.value)} style={{ width: '100%', padding: '0.65rem', border: '1px solid var(--border-hairline)' }} />
              </div>

              <div className="grid-2" style={{ gap: '1rem' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.3rem' }}>Student Email *</label>
                  <input type="email" required value={studentEmail} onChange={(e) => setStudentEmail(e.target.value)} style={{ width: '100%', padding: '0.65rem', border: '1px solid var(--border-hairline)' }} />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.3rem' }}>WhatsApp Number *</label>
                  <input type="tel" required placeholder="e.g. 0613703836" value={whatsapp} onChange={(e) => setWhatsapp(e.target.value)} style={{ width: '100%', padding: '0.65rem', border: '1px solid var(--border-hairline)' }} />
                </div>
              </div>

              {division === 'HS' ? (
                <>
                  <div className="grid-2" style={{ gap: '1rem' }}>
                    <div>
                      <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.3rem' }}>Grade *</label>
                      <select value={grade} onChange={(e) => setGrade(e.target.value)} style={{ width: '100%', padding: '0.65rem', border: '1px solid var(--border-hairline)', background: '#fff' }}>
                        {HS_GRADES.map((g) => <option key={g} value={g}>{g}</option>)}
                      </select>
                    </div>
                    <div>
                      <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.3rem' }}>School Name *</label>
                      <input type="text" required value={schoolName} onChange={(e) => setSchoolName(e.target.value)} style={{ width: '100%', padding: '0.65rem', border: '1px solid var(--border-hairline)' }} />
                    </div>
                  </div>

                  <div>
                    <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.4rem' }}>
                      Subject Needed * (standard: 1 R{pricing.hs1Subject} | 2 R{pricing.hs2Subjects} | first 3 R{pricing.hs3PlusSubjects}; each extra: R{HS_EXTRA_SUBJECT_PRICE}
                      {promotionAppliesToDivision && division === 'HS'
                        ? ` · HS promo: 2 for R${Math.min(Number(pricing.hs2Subjects), HS_PROMOTION_PRICES.twoSubjects)} | first 3 for R${Math.min(Number(pricing.hs3PlusSubjects), HS_PROMOTION_PRICES.firstThreeSubjects)}`
                        : ''})
                    </label>
                    {promotionAppliesToDivision && division === 'HS' && (
                      <p className="subject-selection-note is-promo" role="note">
                        {`Selection order matters: the first 2 subjects you click make the R${Math.min(Number(pricing.hs2Subjects), HS_PROMOTION_PRICES.twoSubjects)} bundle; if you choose 3, those first 3 make the R${Math.min(Number(pricing.hs3PlusSubjects), HS_PROMOTION_PRICES.firstThreeSubjects)} bundle. One subject stays R${pricing.hs1Subject}; each later subject is R${HS_EXTRA_SUBJECT_PRICE}.`}
                      </p>
                    )}
                    <div className="grid-2" style={{ gap: '0.45rem' }}>
                      {SUBJECTS.HS.map((sub) => (
                        <label key={sub} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer', fontSize: '0.9rem' }}>
                          <input type="checkbox" checked={selectedSubjects.includes(sub)} onChange={() => toggleItem(setSelectedSubjects, sub)} />
                          <span>{sub}</span>
                        </label>
                      ))}
                    </div>
                  </div>

                  <div className="grid-2" style={{ gap: '1rem' }}>
                    <div>
                      <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.3rem' }}>Preferred Frequency *</label>
                      <select value={frequency} onChange={(e) => setFrequency(e.target.value)} style={{ width: '100%', padding: '0.65rem', border: '1px solid var(--border-hairline)', background: '#fff' }}>
                        {HS_FREQUENCIES.map((f) => <option key={f} value={f}>{f}</option>)}
                      </select>
                    </div>
                    <div>
                      <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.3rem' }}>Primary Goal *</label>
                      <select value={primaryGoal} onChange={(e) => setPrimaryGoal(e.target.value)} style={{ width: '100%', padding: '0.65rem', border: '1px solid var(--border-hairline)', background: '#fff' }}>
                        {HS_GOALS.map((g) => <option key={g} value={g}>{g}</option>)}
                      </select>
                    </div>
                  </div>

                  <div>
                    <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.35rem' }}>
                      Current Grade on Subjects * (1 = Fail, 7 = Distinction)
                    </label>
                    <div style={{ display: 'flex', gap: '0.65rem', flexWrap: 'wrap' }}>
                      {['1', '2', '3', '4', '5', '6', '7'].map((lvl) => (
                        <label key={lvl} style={{ display: 'flex', alignItems: 'center', gap: '0.3rem', cursor: 'pointer' }}>
                          <input type="radio" name="currentLevel" value={lvl} checked={currentLevel === lvl} onChange={(e) => setCurrentLevel(e.target.value)} />
                          <span>{lvl}</span>
                        </label>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.4rem' }}>General Availability *</label>
                    <div className="grid-2" style={{ gap: '0.45rem' }}>
                      {HS_AVAILABILITY.map((slot) => (
                        <label key={slot} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer', fontSize: '0.9rem' }}>
                          <input type="checkbox" checked={availability.includes(slot)} onChange={() => toggleItem(setAvailability, slot)} />
                          <span>{slot}</span>
                        </label>
                      ))}
                    </div>
                  </div>

                  <div className="grid-2" style={{ gap: '1rem' }}>
                    <div>
                      <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.3rem' }}>Guarantor Full Name (first and surname) *</label>
                      <input type="text" required autoComplete="name" value={guarantorName} onChange={(e) => setGuarantorName(e.target.value)} style={{ width: '100%', padding: '0.65rem', border: '1px solid var(--border-hairline)' }} />
                    </div>
                    <div>
                      <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.3rem' }}>Guarantor Email Address *</label>
                      <input type="email" required autoComplete="email" value={guarantorEmail} onChange={(e) => setGuarantorEmail(e.target.value)} style={{ width: '100%', padding: '0.65rem', border: '1px solid var(--border-hairline)' }} />
                    </div>
                  </div>
                </>
              ) : (
                <>
                  <div>
                    <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.4rem' }}>
                      Select First-Year Modules * (R{pricing.uniPerModule} / module per month — 8 sessions/mo)
                    </label>
                    <div className="grid-2" style={{ gap: '0.5rem' }}>
                      {SUBJECTS.UNI.map((mod) => (
                        <label key={mod} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer' }}>
                          <input type="checkbox" checked={selectedSubjects.includes(mod)} onChange={() => toggleItem(setSelectedSubjects, mod)} />
                          <span>{mod}</span>
                        </label>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.3rem' }}>
                      Specific Module Code(s) (Optional)
                    </label>
                    <input type="text" placeholder="e.g. IFM01A1, CSC01A1, MAT01A1" value={moduleCode} onChange={(e) => setModuleCode(e.target.value)} style={{ width: '100%', padding: '0.65rem', border: '1px solid var(--border-hairline)' }} />
                  </div>

                  <div className="grid-2" style={{ gap: '1rem' }}>
                    <div>
                      <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.3rem' }}>Guarantor Full Name (first and surname) *</label>
                      <input type="text" required autoComplete="name" value={guarantorName} onChange={(e) => setGuarantorName(e.target.value)} style={{ width: '100%', padding: '0.65rem', border: '1px solid var(--border-hairline)' }} />
                    </div>
                    <div>
                      <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.3rem' }}>Guarantor Email Address *</label>
                      <input type="email" required autoComplete="email" value={guarantorEmail} onChange={(e) => setGuarantorEmail(e.target.value)} style={{ width: '100%', padding: '0.65rem', border: '1px solid var(--border-hairline)' }} />
                    </div>
                  </div>

                  <label style={{ display: 'flex', alignItems: 'flex-start', gap: '0.6rem', fontSize: '0.85rem', color: 'var(--text-muted)', cursor: 'pointer' }}>
                    <input type="checkbox" required checked={agreedTerms} onChange={(e) => setAgreedTerms(e.target.checked)} style={{ marginTop: '0.25rem' }} />
                    <span>
                      I acknowledge the <strong>Academic Integrity</strong> policy (tutors do not complete graded assignments/exams) and <strong>Tutor Boundaries</strong> (all communication stays inside the official Private Module Hive).
                    </span>
                  </label>
                </>
              )}

              {submitError && <p className="portal-form-error" role="alert">{submitError}</p>}
              <button type="submit" className="btn btn-gold registration-submit" style={{ width: '100%', marginTop: '0.5rem' }} disabled={isSubmitting}>
                {isSubmitting ? 'Saving request…' : 'Save my request'}
              </button>
            </form>

            {/* Sticky Live Invoice Summary */}
            <aside className="invoice-summary">
              <p className="invoice-summary-kicker">
                Live Monthly Quote
              </p>
              <h3 className="invoice-summary-title">
                {division === 'HS' ? `High School (${grade})` : 'University First-Year'}
              </h3>

              {promotionAppliesToDivision && (
                <div className="invoice-promotion">
                  {division === 'HS'
                    ? `${pricing.discountName}: 2 subjects R${Math.min(Number(pricing.hs2Subjects), HS_PROMOTION_PRICES.twoSubjects)} and the first 3 R${Math.min(Number(pricing.hs3PlusSubjects), HS_PROMOTION_PRICES.firstThreeSubjects)}. One subject and extras remain full price.`
                    : `${pricing.discountName}: ${pricing.discountPercent}% off UNI modules.`}
                </div>
              )}
              {pricing.discountActive && discountDivision !== division && (
                <p className="invoice-ineligible">
                  The active promotion applies to {discountDivision === 'HS' ? 'High School' : 'University'} registrations, not this quote.
                </p>
              )}

              {selectedSubjects.length === 0 ? (
                <p className="invoice-empty">Select subjects/modules on the left to see your monthly total.</p>
              ) : (
                <ul className="invoice-items">
                  {selectedSubjects.map((sub, index) => (
                    <li key={sub}>
                      <span>{sub}</span>
                      <span>
                        {division === 'HS' && index >= 3
                          ? `Add-on · R${HS_EXTRA_SUBJECT_PRICE}`
                          : division === 'UNI'
                            ? `R${pricing.uniPerModule}`
                            : 'In bundle'}
                      </span>
                    </li>
                  ))}
                </ul>
              )}

              {selectedSubjects.length > 0 && (
                <div className="invoice-breakdown">
                  <div>
                    <span>
                      {division === 'HS'
                        ? selectedSubjects.length > 3 ? 'First 3 subject bundle' : `${selectedSubjects.length}-subject bundle`
                        : `Modules (${selectedSubjects.length} × R${pricing.uniPerModule})`}
                    </span>
                    <strong>R{billing.packageTotal}</strong>
                  </div>
                  {billing.addOnCount > 0 && (
                    <div>
                      <span>Extra subjects ({billing.addOnCount} × R{HS_EXTRA_SUBJECT_PRICE}, not discounted)</span>
                      <strong>R{billing.addOnTotal}</strong>
                    </div>
                  )}
                  {billing.discountAmount > 0 && (
                    <div>
                      <span>
                        {division === 'HS'
                          ? `${pricing.discountName} (HS bundle saving)`
                          : `${pricing.discountName} (${pricing.discountPercent}% off)`}
                      </span>
                      <strong>−R{billing.discountAmount}</strong>
                    </div>
                  )}
                </div>
              )}

              {billing.discountAmount > 0 && (
                <p className="invoice-savings">
                  You save <strong>R{billing.discountAmount} / month</strong>
                </p>
              )}

              <div className="invoice-total">
                <span>Total Monthly</span>
                <span>R{billing.finalTotal}</span>
              </div>
            </aside>
          </div>
        )}
      </div>
    </section>
  );
}