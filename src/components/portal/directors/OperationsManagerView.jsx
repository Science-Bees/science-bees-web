import { useState } from 'react';
import { CheckCircle2, Mail, FileSignature } from 'lucide-react';
import { TEAM_ACCOUNTS } from '../../../data/subjects';
import DirectorChart from '../DirectorChart';

export default function OperationsManagerView({ registrations, opsData, onSignSessionLog, onToggleFeedbackReviewed }) {
  const [tab, setTab] = useState('loggers');
  const [parentEmail, setParentEmail] = useState('');
  const [emailSubject, setEmailSubject] = useState('Science Bees — Monthly Payment & Enrollment Follow-Up');
  const [emailBody, setEmailBody] = useState('Dear Parent/Guardian,\n\nPlease find your monthly Science Bees statement and payment instructions attached...');

  const activeTutors = TEAM_ACCOUNTS.filter((acc) => acc.role === 'tutor');
  const unsignedSessionLogs = opsData.sessionLogs.filter((log) => !log.signedByOps).length;
  const reviewedSessionLogs = opsData.sessionLogs.length - unsignedSessionLogs;
  const pendingFeedback = opsData.studentFeedback.filter((feedback) => !feedback.reviewed).length;
  const reviewedFeedback = opsData.studentFeedback.length - pendingFeedback;
  const operationsChartData = {
    labels: ['Session logs', 'Student feedback'],
    datasets: [
      {
        label: 'Needs review',
        data: [unsignedSessionLogs, pendingFeedback],
        backgroundColor: '#e6c976',
      },
      {
        label: 'Reviewed',
        data: [reviewedSessionLogs, reviewedFeedback],
        backgroundColor: '#8c52ff',
      },
    ],
  };

  const sendParentMailto = (e) => {
    e.preventDefault();
    window.location.href = `mailto:${encodeURIComponent(parentEmail)}?subject=${encodeURIComponent(emailSubject)}&body=${encodeURIComponent(emailBody)}`;
  };

  return (
    <section>
      <div className="portal-kpi-grid">
        <div className="portal-card">
          <p className="portal-kpi-label">Active Tutors</p>
          <strong className="portal-kpi-value">{activeTutors.length}</strong>
        </div>
        <div className="portal-card">
          <p className="portal-kpi-label">Unsigned Session Logs</p>
          <strong className="portal-kpi-value">{opsData.sessionLogs.filter((l) => !l.signedByOps).length}</strong>
        </div>
        <div className="portal-card">
          <p className="portal-kpi-label">Pending Student Feedback</p>
          <strong className="portal-kpi-value">{opsData.studentFeedback.filter((f) => !f.reviewed).length}</strong>
        </div>
        <div className="portal-card">
          <p className="portal-kpi-label">Tutor Issue Reports</p>
          <strong className="portal-kpi-value">{opsData.issueReports.length}</strong>
        </div>
      </div>

      <div className="portal-chart-grid">
        <DirectorChart
          title="Operations review queue"
          description="Track outstanding session signatures and student feedback that still needs attention."
          data={operationsChartData}
        />
      </div>

      <div className="portal-tabs">
        <button type="button" className="btn portal-tab" aria-pressed={tab === 'loggers'} onClick={() => setTab('loggers')}>
          Sign Session Loggers
        </button>
        <button type="button" className="btn portal-tab" aria-pressed={tab === 'tutors'} onClick={() => setTab('tutors')}>
          Active Tutors
        </button>
        <button type="button" className="btn portal-tab" aria-pressed={tab === 'feedback'} onClick={() => setTab('feedback')}>
          Student Feedback Forms
        </button>
        <button type="button" className="btn portal-tab" aria-pressed={tab === 'issues'} onClick={() => setTab('issues')}>
          Tutor Issue Reports ({opsData.issueReports.length})
        </button>
        <button type="button" className="btn portal-tab" aria-pressed={tab === 'parent_email'} onClick={() => setTab('parent_email')}>
          Parent Payment &amp; Inquiry Email
        </button>
        <button type="button" className="btn portal-tab" aria-pressed={tab === 'upcoming'} onClick={() => setTab('upcoming')}>
          + Future Ops Forms
        </button>
      </div>

      {tab === 'loggers' && (
        <div className="portal-student-list">
          {opsData.sessionLogs.map((log) => (
            <article key={log.id} className="portal-card portal-student-card">
              <div>
                <span className={`badge ${log.signedByOps ? 'badge-enrolled' : 'badge-registered'}`}>
                  {log.signedByOps ? 'Signed by Operations' : 'Awaiting Signature'}
                </span>
                <h3>{log.tutorName} · {log.subject} ({log.division})</h3>
                <p className="portal-muted">{log.date} · Topic: {log.topic} · Attendees: {log.attendees}</p>
              </div>
              {!log.signedByOps ? (
                <button type="button" className="btn btn-purple" onClick={() => onSignSessionLog(log.id)}>
                  <FileSignature size={16} /> Sign Session Log
                </button>
              ) : (
                <span style={{ color: 'var(--hive-green)', display: 'inline-flex', alignItems: 'center', gap: '0.4rem', fontWeight: 700, fontSize: '0.85rem' }}>
                  <CheckCircle2 size={16} /> Signed
                </span>
              )}
            </article>
          ))}
        </div>
      )}

      {tab === 'tutors' && (
        <div className="portal-student-list">
          {activeTutors.map((tutor) => {
            const count = registrations.filter((r) => r.status === 'Enrolled' && r.division === tutor.division && r.subjects.includes(tutor.subject)).length;
            return (
              <article key={tutor.id} className="portal-card portal-student-card">
                <div>
                  <span className="badge badge-enrolled">Active</span>
                  <h3>{tutor.name}</h3>
                  <p className="portal-muted">{tutor.division} · {tutor.subject} · {count} enrolled student(s)</p>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {tab === 'feedback' && (
        <div className="portal-student-list">
          {opsData.studentFeedback.map((fb) => (
            <article key={fb.id} className="portal-card portal-student-card">
              <div>
                <span className={`badge ${fb.reviewed ? 'badge-enrolled' : 'badge-registered'}`}>
                  {fb.reviewed ? 'Reviewed' : 'New Feedback'} · {fb.rating}/5
                </span>
                <h3>{fb.studentName} ({fb.division} · {fb.subject})</h3>
                <p className="portal-muted">"{fb.comment}"</p>
              </div>
              <button type="button" className="btn btn-purple" onClick={() => onToggleFeedbackReviewed(fb.id)}>
                {fb.reviewed ? 'Mark Unread' : 'Mark Reviewed'}
              </button>
            </article>
          ))}
        </div>
      )}

      {tab === 'issues' && (
        <div className="portal-student-list">
          {opsData.issueReports.length === 0 ? (
            <article className="portal-card"><p className="portal-muted">No tutor issues have been reported.</p></article>
          ) : opsData.issueReports.map((issue) => (
            <article className="portal-card" key={issue.id}>
              <span className="badge badge-registered">
                {issue.reportedAt ? new Date(issue.reportedAt).toLocaleString() : 'Recently reported'}
              </span>
              <h3>{issue.title} · {issue.tutorName}</h3>
              <p className="portal-muted">{issue.subject} ({issue.division})</p>
              <p>{issue.details}</p>
              <a
                className="btn portal-quiet-button"
                href={`mailto:${encodeURIComponent(issue.tutorEmail || '')}?subject=${encodeURIComponent(`Science Bees issue follow-up: ${issue.title}`)}&body=${encodeURIComponent(`Hello ${issue.tutorName},\n\nWe are following up on your report: ${issue.title}\n\n${issue.details}`)}`}
              >
                <Mail size={16} /> Draft reply
              </a>
            </article>
          ))}
        </div>
      )}

      {tab === 'parent_email' && (
        <form onSubmit={sendParentMailto} className="portal-card" style={{ display: 'flex', flexDirection: 'column', gap: '1rem', maxWidth: '640px' }}>
          <h3 className="portal-section-title" style={{ fontSize: '1.15rem', marginBottom: 0 }}>Email Parent / Guardian</h3>
          <label className="form-field">
            <span>Parent / Student Invoice Email</span>
            <input type="email" required className="form-control" value={parentEmail} onChange={(e) => setParentEmail(e.target.value)} placeholder="parent@example.com" />
          </label>
          <label className="form-field">
            <span>Subject</span>
            <input type="text" required className="form-control" value={emailSubject} onChange={(e) => setEmailSubject(e.target.value)} />
          </label>
          <label className="form-field">
            <span>Message</span>
            <textarea rows="4" required className="form-control" value={emailBody} onChange={(e) => setEmailBody(e.target.value)} />
          </label>
          <button type="submit" className="btn btn-purple"><Mail size={16} /> Open &amp; Send Email</button>
        </form>
      )}

      {tab === 'upcoming' && (
        <div className="portal-card">
          <h3 className="portal-section-title" style={{ fontSize: '1.1rem' }}>Reserved Space — Upcoming Operations Pages</h3>
          <p className="portal-muted">Space reserved for the full Student Feedback submission form and automated EFT Proof-of-Payment verification workflow.</p>
        </div>
      )}
    </section>
  );
}