import { useEffect, useState } from 'react';
import { MessageCircle } from 'lucide-react';
import DirectorChart from '../../shared/ui/charts/DirectorChart.jsx';
import { getTutorWelfareCheckIns } from '../../entities/session-log/api/analytics.js';
import AnalyticsBottleneckBadges from './AnalyticsBottleneckBadges.jsx';

export default function WellnessWelfareView({ opsData, registrations }) {
  const [tab, setTab] = useState('attendance');
  const [welfareCheckIns, setWelfareCheckIns] = useState([]);
  const [welfareCheckInError, setWelfareCheckInError] = useState('');
  const [welfareCheckInsLoading, setWelfareCheckInsLoading] = useState(true);

  useEffect(() => {
    const controller = new AbortController();
    getTutorWelfareCheckIns(controller.signal)
      .then((checkIns) => {
        if (!controller.signal.aborted) setWelfareCheckIns(checkIns);
      })
      .catch((error) => {
        if (!controller.signal.aborted) setWelfareCheckInError(error.message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setWelfareCheckInsLoading(false);
      });
    return () => controller.abort();
  }, []);
  const feedbackRatings = ['HS', 'UNI'].map((division) => {
    const divisionFeedback = opsData.studentFeedback.filter((feedback) => feedback.division === division);
    const average = divisionFeedback.length
      ? divisionFeedback.reduce((sum, feedback) => sum + Number(feedback.rating || 0), 0) / divisionFeedback.length
      : 0;
    return average;
  });
  const feedbackRatingData = {
    labels: ['High School', 'University'],
    datasets: [
      {
        label: 'Average feedback rating (out of 5)',
        data: feedbackRatings,
        backgroundColor: ['#9a6700', '#8c50fc'],
      },
    ],
  };

  return (
    <section>
      <AnalyticsBottleneckBadges />
      <div className="portal-kpi-grid">
        <div className="portal-card">
          <p className="portal-kpi-label">Tutor Session Feedback Notes</p>
          <strong className="portal-kpi-value">{opsData.sessionLogs.length}</strong>
        </div>
        <div className="portal-card">
          <p className="portal-kpi-label">Client Service Items</p>
          <strong className="portal-kpi-value">{opsData.studentFeedback.length}</strong>
        </div>
        <div className="portal-card">
          <p className="portal-kpi-label">Wellness &amp; Welfare Budget</p>
          <strong className="portal-kpi-value">R{opsData.budgets.wellness_welfare}</strong>
        </div>
      </div>

      <div className="portal-chart-grid">
        <DirectorChart
          title="Student experience ratings"
          description="Compare average feedback ratings by division to identify where service improvements may help."
          data={feedbackRatingData}
        />
      </div>

      <div className="portal-tabs">
        <button type="button" className="btn portal-tab" aria-pressed={tab === 'tutor_feedback'} onClick={() => setTab('tutor_feedback')}>
          Tutor Teaching &amp; Session Feedback
        </button>
        <button type="button" className="btn portal-tab" aria-pressed={tab === 'client_fixes'} onClick={() => setTab('client_fixes')}>
          Student Feedback &amp; Service Fixes
        </button>
        <button type="button" className="btn portal-tab" aria-pressed={tab === 'attendance'} onClick={() => setTab('attendance')}>
          Attendance follow-up
        </button>
        <button type="button" className="btn portal-tab" aria-pressed={tab === 'upcoming'} onClick={() => setTab('upcoming')}>
          + Future Wellness Pages
        </button>
      </div>

      {tab === 'tutor_feedback' && (
        <div>
          <div className="portal-student-list">
            {opsData.sessionLogs.map((log) => (
              <article key={log.id} className="portal-card">
                <span className="badge badge-purple">{log.division} · {log.subject} · {log.date}</span>
                <h3 style={{ marginTop: '0.4rem' }}>{log.tutorName}</h3>
                <p className="portal-muted"><strong>Session Feedback:</strong> {log.tutorFeedback}</p>
              </article>
            ))}
          </div>
          <article className="portal-card">
            <h3 className="portal-section-title">Confidential tutor welfare check-ins</h3>
            {welfareCheckInError && <p className="portal-form-error" role="alert">{welfareCheckInError}</p>}
            {welfareCheckInsLoading ? (
              <p className="portal-muted">Loading confidential check-ins…</p>
            ) : welfareCheckIns.length === 0 ? (
              <p className="portal-muted">No tutor welfare check-ins have been submitted.</p>
            ) : welfareCheckIns.map((checkIn) => (
              <div className="portal-file-row" key={checkIn.id}>
                <span>{checkIn.sessionDate} · Tutor {checkIn.tutorId} · {checkIn.tutorPulse}</span>
                <span className="portal-muted">{checkIn.notes || 'No confidential note supplied.'}</span>
              </div>
            ))}
          </article>
        </div>
      )}

      {tab === 'client_fixes' && (
        <div className="portal-student-list">
          {opsData.studentFeedback.map((fb) => (
            <article key={fb.id} className="portal-card">
              <span className="badge badge-registered">{fb.serviceIssue || 'General Client Feedback'}</span>
              <h3 style={{ marginTop: '0.4rem' }}>{fb.studentName} ({fb.division} · {fb.subject})</h3>
              <p className="portal-muted">"{fb.comment}"</p>
            </article>
          ))}
        </div>
      )}

      {tab === 'attendance' && (
        <div className="portal-student-list">
          {opsData.sessionLogs.filter((log) => Array.isArray(log.expectedStudentIds)).length === 0 ? (
            <article className="portal-card">
              <p className="portal-muted">Tutor attendance logs will appear here for welfare follow-up.</p>
            </article>
          ) : opsData.sessionLogs
            .filter((log) => Array.isArray(log.expectedStudentIds))
            .map((log) => {
              const attendedIds = new Set(log.attendedStudentIds || []);
              const absentStudents = log.expectedStudentIds
                .filter((studentId) => !attendedIds.has(studentId))
                .map((studentId) => registrations.find((registration) => registration.id === studentId))
                .filter(Boolean);
              return (
                <article className="portal-card" key={log.id}>
                  <span className="badge badge-purple">{log.date} · {log.subject} · {log.tutorName}</span>
                  <h3 className="portal-section-title">Absent students · {absentStudents.length}</h3>
                  {absentStudents.length === 0 ? (
                    <p className="portal-muted">All enrolled students were marked present.</p>
                  ) : absentStudents.map((student) => {
                    const email = student.invoiceEmail || student.studentEmail || student.email;
                    const phone = String(student.whatsapp || '').replace(/\D/g, '');
                    const waNumber = phone.startsWith('0') ? `27${phone.slice(1)}` : phone;
                    const followupText = `Hello, we noticed ${student.studentName} was marked absent from the ${log.subject} online tutoring session on ${log.date}. Please let us know if everything is okay or if you need support.`;
                    return (
                      <div className="portal-file-row" key={student.id}>
                        <div>
                          <strong>{student.studentName}</strong>
                          <p className="portal-muted">{student.gradeOrYear} · {log.topic}</p>
                        </div>
                        <div className="tutor-action-group">
                          {email && (
                            <a
                              className="btn portal-quiet-button"
                              href={`mailto:${encodeURIComponent(email)}?subject=${encodeURIComponent('Science Bees attendance check-in')}&body=${encodeURIComponent(followupText)}`}
                            >
                              Email first
                            </a>
                          )}
                          {waNumber && (
                            <a
                              className="btn portal-quiet-button"
                              href={`https://wa.me/${waNumber}?text=${encodeURIComponent(followupText)}`}
                              target="_blank"
                              rel="noreferrer"
                            >
                              <MessageCircle size={15} /> WhatsApp draft
                            </a>
                          )}
                          {!email && !waNumber && <span className="portal-muted">No contact details on file</span>}
                        </div>
                      </div>
                    );
                  })}
                </article>
              );
            })}
          <p className="portal-muted">
            These are drafts only. Review each message and send it manually; this browser-only app does not contact families automatically.
          </p>
        </div>
      )}

      {tab === 'upcoming' && (
        <div className="portal-card">
          <h3 className="portal-section-title" style={{ fontSize: '1.1rem' }}>Reserved Space — Tutor Well-Being &amp; Coaching</h3>
          <p className="portal-muted">Space reserved for tutor check-in forms, teaching workshops, and client service improvement trackers.</p>
        </div>
      )}
    </section>
  );
}