import { useEffect, useState } from 'react';
import DirectorChart from '../../shared/ui/charts/DirectorChart.jsx';
import { getMarketingRegistrationSummary } from '../../entities/registration/api/registrations.js';

export default function MarketingHeadView({ opsData, tutors = [], onAddMarketingPromoDay }) {
  const [tab, setTab] = useState('rates');
  const [selectedTutorId, setSelectedTutorId] = useState('');
  const [promoDate, setPromoDate] = useState('');
  const [promoTopic, setPromoTopic] = useState('');
  const [promoStart, setPromoStart] = useState('10:00');
  const [promoEnd, setPromoEnd] = useState('11:00');
  const [meetLink, setMeetLink] = useState('');
  const [promoMessage, setPromoMessage] = useState('');
  const [promoError, setPromoError] = useState('');
  const [marketingSummary, setMarketingSummary] = useState({ optedInCount: 0, monthly: [] });
  const [summaryError, setSummaryError] = useState('');
  useEffect(() => {
    const controller = new AbortController();
    getMarketingRegistrationSummary(controller.signal)
      .then((summary) => {
        if (!controller.signal.aborted) setMarketingSummary(summary);
      })
      .catch((error) => {
        if (!controller.signal.aborted) setSummaryError(error.message);
      });
    return () => controller.abort();
  }, []);
  const approvedDates = opsData.approvedPromoDates.filter((date) => date >= new Date().toISOString().slice(0, 10));

  const months = (marketingSummary.monthly || []).map((month) => month.month);
  const totalRegistrations = (marketingSummary.monthly || []).reduce((sum, month) => sum + month.total, 0);
  const registrationTrendData = {
    labels: months,
    datasets: [
      {
        label: 'High School',
        data: (marketingSummary.monthly || []).map((month) => month.highSchool),
        borderColor: '#9a6700',
        backgroundColor: 'rgba(230, 201, 118, 0.3)',
        tension: 0.3,
      },
      {
        label: 'University',
        data: (marketingSummary.monthly || []).map((month) => month.university),
        borderColor: '#8c50fc',
        backgroundColor: 'rgba(140, 82, 255, 0.3)',
        tension: 0.3,
      },
    ],
  };

  const handlePromoSubmit = (event) => {
    event.preventDefault();
    setPromoError('');
    const tutor = tutors.find((item) => item.id === selectedTutorId);
    if (!tutor || !opsData.approvedPromoDates.includes(promoDate)) {
      setPromoError('Choose a tutor and a date approved by the Supa Director.');
      return;
    }
    if (promoStart < '08:00' || promoEnd > '22:00' || promoEnd <= promoStart) {
      setPromoError('Choose a time between 08:00 and 22:00, with the end later than the start.');
      return;
    }
    onAddMarketingPromoDay({
      tutorId: tutor.id,
      tutorName: tutor.name,
      division: tutor.division,
      subject: tutor.subject,
      topic: promoTopic.trim(),
      date: promoDate,
      startTime: promoStart,
      endTime: promoEnd,
      meetLink: meetLink.trim(),
      price: 0,
    });
    setPromoMessage(`Free promo class added for ${promoDate}.`);
    setPromoTopic('');
    setMeetLink('');
  };

  return (
    <section>
      <div className="portal-kpi-grid">
        <div className="portal-card">
          <p className="portal-kpi-label">Total Registrations</p>
          <strong className="portal-kpi-value">{totalRegistrations}</strong>
        </div>
        <div className="portal-card">
          <p className="portal-kpi-label">High School vs University</p>
          <strong className="portal-kpi-value">
            {(marketingSummary.monthly || []).reduce((sum, month) => sum + month.highSchool, 0)} / {(marketingSummary.monthly || []).reduce((sum, month) => sum + month.university, 0)}
          </strong>
        </div>
        <div className="portal-card">
          <p className="portal-kpi-label">Allocated Marketing Budget</p>
          <strong className="portal-kpi-value">R{opsData.budgets.marketing_head}</strong>
        </div>
      </div>

      <div className="portal-chart-grid">
        <DirectorChart
          title="Monthly registration trend"
          description="Compare registration growth across High School and University programmes."
          type="line"
          data={registrationTrendData}
        />
      </div>

      <div className="portal-tabs">
        <button type="button" className="btn portal-tab" aria-pressed={tab === 'rates'} onClick={() => setTab('rates')}>
          Monthly Registration Rate
        </button>
        <button type="button" className="btn portal-tab" aria-pressed={tab === 'feedback'} onClick={() => setTab('feedback')}>
          Student Feedback ({opsData.studentFeedback.length})
        </button>
        <button type="button" className="btn portal-tab" aria-pressed={tab === 'promos'} onClick={() => setTab('promos')}>
          Free promo days ({opsData.marketingPromoDays.length})
        </button>
      </div>

      {tab === 'rates' && (
        <div className="portal-student-list">
          {summaryError && <p className="portal-form-error" role="alert">{summaryError}</p>}
          {(marketingSummary.monthly || []).map((stats) => (
            <article key={stats.month} className="portal-card portal-student-card">
              <div>
                <span className="badge badge-purple">{stats.month}</span>
                <h3>{stats.total} New Registration(s)</h3>
                <p className="portal-muted">High School: {stats.highSchool} · University: {stats.university}</p>
              </div>
            </article>
          ))}
        </div>
      )}

      {tab === 'feedback' && (
        <div className="portal-student-list">
          {opsData.studentFeedback.map((fb) => (
            <article key={fb.id} className="portal-card">
              <span className="badge badge-enrolled">{fb.division} · {fb.subject} · {fb.rating}/5</span>
              <h3 style={{ marginTop: '0.4rem' }}>{fb.studentName}</h3>
              <p className="portal-muted">"{fb.comment}"</p>
            </article>
          ))}
        </div>
      )}

      {tab === 'promos' && (
        <div className="grid-2 tutor-forms-grid">
          <form className="portal-card tutor-form" onSubmit={handlePromoSubmit}>
            <h3 className="portal-section-title">Schedule a free promo class</h3>
            <p className="portal-muted">
              Only dates approved by the Supa Director are selectable. The event appears on the tutor and Academic Head timetables.
            </p>
            {approvedDates.length === 0 ? (
              <p className="portal-form-error">No future dates are approved. Ask the Supa Director to add one to the promo calendar.</p>
            ) : (
              <>
                <label className="form-field">
                  <span>Approved date</span>
                  <select required className="form-control" value={promoDate} onChange={(event) => setPromoDate(event.target.value)}>
                    <option value="">Choose a date</option>
                    {approvedDates.map((date) => <option value={date} key={date}>{date}</option>)}
                  </select>
                </label>
                <label className="form-field">
                  <span>Tutor</span>
                  <select required className="form-control" value={selectedTutorId} onChange={(event) => setSelectedTutorId(event.target.value)}>
                    <option value="">Choose a tutor</option>
                    {tutors.map((tutor) => <option value={tutor.id} key={tutor.id}>{tutor.name} · {tutor.subject}</option>)}
                  </select>
                </label>
                <label className="form-field">
                  <span>Class topic</span>
                  <input type="text" required maxLength="120" value={promoTopic} onChange={(event) => setPromoTopic(event.target.value)} />
                </label>
                <div className="tutor-form-grid">
                  <label className="form-field">
                    <span>Start time</span>
                    <input type="time" required min="08:00" max="22:00" value={promoStart} onChange={(event) => setPromoStart(event.target.value)} />
                  </label>
                  <label className="form-field">
                    <span>End time</span>
                    <input type="time" required min="08:00" max="22:00" value={promoEnd} onChange={(event) => setPromoEnd(event.target.value)} />
                  </label>
                </div>
                <label className="form-field">
                  <span>Google Meet link</span>
                  <input type="url" required value={meetLink} onChange={(event) => setMeetLink(event.target.value)} placeholder="https://meet.google.com/..." />
                </label>
                {promoError && <p className="portal-form-error" role="alert">{promoError}</p>}
                {promoMessage && <p className="portal-form-message" role="status">{promoMessage}</p>}
                <button type="submit" className="btn btn-purple">Add free promo day</button>
              </>
            )}
          </form>
          <div className="portal-student-list">
            {opsData.marketingPromoDays.length === 0 ? (
              <article className="portal-card"><p className="portal-muted">No promo classes have been scheduled.</p></article>
            ) : opsData.marketingPromoDays.map((promo) => (
              <article className="portal-card" key={promo.id}>
                <span className="badge badge-enrolled">Free class · {promo.date}</span>
                <h3>{promo.topic} · {promo.subject}</h3>
                <p className="portal-muted">{promo.startTime}–{promo.endTime} · {promo.tutorName}</p>
                <a className="btn portal-quiet-button" href={promo.meetLink} target="_blank" rel="noreferrer">Google Meet</a>
              </article>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
