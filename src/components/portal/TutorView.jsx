import { useMemo, useState } from 'react';
import {
  CalendarDays,
  CheckSquare,
  ClipboardList,
  Download,
  FileText,
  Mail,
  Square,
  Wallet,
} from 'lucide-react';
import DirectorChart from './DirectorChart';
import TutorAvailabilityGrid from './TutorAvailabilityGrid';
import { downloadTutorCalendar } from './calendarExport';
import TutorSessionDeliveryCard from './TutorSessionDeliveryCard';
import {
  getMonthPeriod,
  getTutorMonthlyShare,
  getTutorRoster,
  getTutorScheduledSlots,
} from './tutorData';

const SESSION_LIMIT_PER_MONTH = 8;
const MAX_PDF_SIZE = 10 * 1024 * 1024;

function getPayoutPeriod(payout) {
  if (payout.period) return payout.period;
  const parsedDate = new Date(`${payout.month} 1`);
  return Number.isNaN(parsedDate.getTime()) ? '' : `${parsedDate.getFullYear()}-${String(parsedDate.getMonth() + 1).padStart(2, '0')}`;
}

export default function TutorView({
  currentUser,
  companyProfile,
  registrations,
  opsData,
  onToggleTutorConfirm,
  onToggleAvailability,
  onAddSessionLog,
  onSetTutorPromotion,
  onAddResourceFile,
  onAddIssueReport,
}) {
  const [activeTab, setActiveTab] = useState('timetable');
  const [attendedStudentIds, setAttendedStudentIds] = useState([]);
  const [sessionMessage, setSessionMessage] = useState('');
  const [sessionSaving, setSessionSaving] = useState(false);
  const [promotionSaving, setPromotionSaving] = useState(false);
  const [issueSaving, setIssueSaving] = useState(false);
  const [pdfSaving, setPdfSaving] = useState(false);
  const [sessionDate, setSessionDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [sessionEndTime, setSessionEndTime] = useState('18:00');
  const [sessionTopic, setSessionTopic] = useState('');
  const [sessionDuration, setSessionDuration] = useState('1');
  const [sessionFeedback, setSessionFeedback] = useState('');
  const [promoPrice, setPromoPrice] = useState(() => {
    const savedPromotion = opsData.tutorPromotions.find((promotion) => promotion.tutorId === currentUser.id);
    return String(savedPromotion?.price ?? 0);
  });
  const [promoMessage, setPromoMessage] = useState('');
  const [pdfFile, setPdfFile] = useState(null);
  const [pdfMessage, setPdfMessage] = useState('');
  const [issueTitle, setIssueTitle] = useState('');
  const [issueDetails, setIssueDetails] = useState('');
  const [savedIssue, setSavedIssue] = useState(null);
  const [issueMessage, setIssueMessage] = useState('');
  const [fileError, setFileError] = useState('');

  const enrolledRoster = useMemo(
    () => getTutorRoster(registrations, currentUser, opsData.tutorAssignments),
    [registrations, currentUser, opsData.tutorAssignments]
  );
  const monthlyShare = getTutorMonthlyShare(
    registrations,
    currentUser,
    opsData.companyCommissionPercent,
    opsData.tutorAssignments
  );
  const sessionLogs = opsData.sessionLogs.filter(
    (log) => (log.tutorId === currentUser.id || log.tutorName === currentUser.name) &&
      log.division === currentUser.division &&
      log.subject === currentUser.subject
  );
  const currentPeriod = getMonthPeriod();
  const currentMonthLogs = sessionLogs.filter((log) => log.date?.slice(0, 7) === currentPeriod);
  const payableClassCount = Math.min(currentMonthLogs.length, SESSION_LIMIT_PER_MONTH);
  const scheduledSlots = getTutorScheduledSlots(opsData.academicResources, currentUser);
  const upcomingPromoDays = opsData.marketingPromoDays.filter((promo) => promo.tutorId === currentUser.id);
  const activePromotion = opsData.tutorPromotions.find((promo) => promo.tutorId === currentUser.id);
  const tutorFiles = opsData.resourceFiles.filter((file) => file.tutorId === currentUser.id);
  const tutorFeedback = opsData.studentFeedback.filter(
    (feedback) => feedback.tutorId
      ? feedback.tutorId === currentUser.id
      : feedback.division === currentUser.division &&
        (feedback.subject === currentUser.subject || feedback.subject?.startsWith(`${currentUser.subject} `))
  );
  const pendingPayouts = opsData.staffPayouts.filter(
    (payout) => (payout.tutorId === currentUser.id || payout.staffName === currentUser.name) &&
      payout.status === 'Pending'
  );
  const pendingPayoutAmount = pendingPayouts.reduce((sum, payout) => sum + Number(payout.amount || 0), 0);
  const currentYear = new Date().getFullYear();
  const yearPayouts = opsData.staffPayouts.filter(
    (payout) => (payout.tutorId === currentUser.id || payout.staffName === currentUser.name) &&
      getPayoutPeriod(payout).startsWith(String(currentYear))
  );
  const months = Array.from({ length: 12 }, (_, index) =>
    new Date(currentYear, index, 1).toLocaleDateString('en-ZA', { month: 'short' })
  );
  const payoutHistoryData = {
    labels: months,
    datasets: [
      {
        label: 'Paid (R)',
        data: months.map((_, index) => yearPayouts
          .filter((payout) => Number(getPayoutPeriod(payout).slice(5, 7)) === index + 1 && payout.status === 'Paid')
          .reduce((sum, payout) => sum + Number(payout.amount || 0), 0)),
        backgroundColor: '#047857',
      },
      {
        label: 'Pending (R)',
        data: months.map((_, index) => yearPayouts
          .filter((payout) => Number(getPayoutPeriod(payout).slice(5, 7)) === index + 1 && payout.status === 'Pending')
          .reduce((sum, payout) => sum + Number(payout.amount || 0), 0)),
        backgroundColor: '#9a6700',
      },
    ],
  };
  const timedLogs = sessionLogs.filter((log) => typeof log.loggedWithin24Hours === 'boolean');
  const attendanceLogs = sessionLogs.filter((log) => Array.isArray(log.expectedStudentIds));
  const attendanceExpected = attendanceLogs.reduce((sum, log) => sum + log.expectedStudentIds.length, 0);
  const attendancePresent = attendanceLogs.reduce((sum, log) => sum + (log.attendedStudentIds?.length || 0), 0);
  const scoreInputs = [];
  if (timedLogs.length) {
    scoreInputs.push((timedLogs.filter((log) => log.loggedWithin24Hours).length / timedLogs.length) * 100);
  }
  if (attendanceExpected) scoreInputs.push((attendancePresent / attendanceExpected) * 100);
  if (tutorFeedback.length) {
    scoreInputs.push(
      (tutorFeedback.reduce((sum, feedback) => sum + Number(feedback.rating || 0), 0) /
        tutorFeedback.length / 5) * 100
    );
  }
  const tutorScore = scoreInputs.length
    ? Math.round(scoreInputs.reduce((sum, score) => sum + score, 0) / scoreInputs.length)
    : null;

  const toggleAttendee = (studentId) => {
    setAttendedStudentIds((current) => current.includes(studentId)
      ? current.filter((id) => id !== studentId)
      : [...current, studentId]);
  };

  const handleSessionSubmit = async (event) => {
    event.preventDefault();
    if (sessionSaving) return;
    const endedAt = new Date(`${sessionDate}T${sessionEndTime}:00`);
    const now = new Date();
    if (Number.isNaN(endedAt.getTime()) || endedAt > now) {
      setSessionMessage('The session end date and time cannot be in the future.');
      return;
    }

    const expectedStudentIds = enrolledRoster.map((student) => student.id);
    setSessionSaving(true);
    try {
      const saved = await onAddSessionLog({
        tutorId: currentUser.id,
        tutorName: currentUser.name,
        division: currentUser.division,
        subject: currentUser.subject,
        date: sessionDate,
        sessionEndTime,
        topic: sessionTopic.trim(),
        durationHours: Number(sessionDuration),
        attendees: attendedStudentIds.length,
        attendedStudentIds,
        expectedStudentIds,
        loggedWithin24Hours: now.getTime() - endedAt.getTime() <= 24 * 60 * 60 * 1000,
        loggedAt: now.toISOString(),
        tutorFeedback: sessionFeedback.trim(),
      });
      if (!saved) {
        setSessionMessage('The session log was not saved. Please try again.');
        return;
      }
      setAttendedStudentIds([]);
      setSessionTopic('');
      setSessionFeedback('');
      setSessionMessage('Session log saved. Submit it within 24 hours for timely-log credit.');
    } catch (error) {
      setSessionMessage(error.message);
    } finally {
      setSessionSaving(false);
    }
  };

  const handlePromotionSubmit = async (event) => {
    event.preventDefault();
    if (promotionSaving) return;
    const price = Number(promoPrice);
    if (!Number.isFinite(price) || price < 0) {
      setPromoMessage('Enter a valid promotion price of R0 or more.');
      return;
    }
    setPromotionSaving(true);
    try {
      const saved = await onSetTutorPromotion({
        tutorId: currentUser.id,
        tutorName: currentUser.name,
        division: currentUser.division,
        subject: currentUser.subject,
        price,
      });
      setPromoMessage(saved === false
        ? 'The promotion was not saved. Please try again.'
        : price > Number(opsData.uniPerModule)
          ? 'Sent to Finance for approval. It will not be active until approved.'
          : `Your R${price.toFixed(2)} promotion is active.`);
    } catch (error) {
      setPromoMessage(error.message);
    } finally {
      setPromotionSaving(false);
    }
  };

  const handlePdfUpload = async (event) => {
    event.preventDefault();
    if (pdfSaving) return;
    setPdfMessage('');
    setFileError('');
    if (!pdfFile || (!pdfFile.type.includes('pdf') && !pdfFile.name.toLowerCase().endsWith('.pdf'))) {
      setFileError('Choose a PDF file to upload.');
      return;
    }
    if (pdfFile.size > MAX_PDF_SIZE) {
      setFileError('PDFs must be 10 MB or smaller.');
      return;
    }
    setPdfSaving(true);
    try {
      const saved = await onAddResourceFile({
        file: pdfFile,
        fileName: pdfFile.name,
        tutorId: currentUser.id,
        tutorName: currentUser.name,
        division: currentUser.division,
        subject: currentUser.subject,
        uploadedAt: new Date().toISOString(),
      });
      if (saved === false) {
        setPdfMessage('The PDF metadata was not saved. Please try again.');
        return;
      }
      setPdfFile(null);
      event.target.reset();
      setPdfMessage('PDF metadata saved for this demo session. File contents are not uploaded or retained after refresh.');
    } catch (error) {
      setPdfMessage(error.message);
    } finally {
      setPdfSaving(false);
    }
  };

  const handleIssueSubmit = async (event) => {
    event.preventDefault();
    if (issueSaving) return;
    const issue = {
      tutorId: currentUser.id,
      tutorName: currentUser.name,
      tutorEmail: currentUser.email,
      division: currentUser.division,
      subject: currentUser.subject,
      title: issueTitle.trim(),
      details: issueDetails.trim(),
    };
    setIssueSaving(true);
    try {
      const saved = await onAddIssueReport(issue);
      if (saved === false) {
        setIssueMessage('The issue was not saved. Please try again.');
        return;
      }
      setSavedIssue(issue);
      setIssueTitle('');
      setIssueDetails('');
      setIssueMessage('Issue saved. Use the email draft to send it to Operations.');
    } catch (error) {
      setIssueMessage(error.message);
    } finally {
      setIssueSaving(false);
    }
  };

  const issueMailto = savedIssue
    ? `mailto:${companyProfile?.operationsEmail || ''}?subject=${encodeURIComponent(`Tutor issue: ${savedIssue.title}`)}&body=${encodeURIComponent(
        `Tutor: ${savedIssue.tutorName}\nSubject: ${savedIssue.subject} (${savedIssue.division})\n\n${savedIssue.details}`
      )}`
    : '';

  const handleCalendarDownload = () => {
    downloadTutorCalendar(
      opsData.academicResources,
      upcomingPromoDays,
      currentUser,
      opsData.tutorAvailability
    );
  };

  return (
    <section className="tutor-workspace">
      <div className="grid-2 tutor-summary">
        <div className="portal-card">
          <p className="portal-kpi-label">Assigned subject</p>
          <h3 className="tutor-subject">{currentUser.subject}</h3>
          <p className="portal-muted">
            Division: {currentUser.division === 'HS' ? 'High School' : 'University'} · Tutor: {currentUser.name}
          </p>
        </div>
        <div className="portal-card tutor-earnings">
          <div>
            <p className="portal-kpi-label">Estimated monthly tutor share</p>
            <p className="tutor-earnings-value">R{monthlyShare.toFixed(2)}</p>
            <p className="portal-muted">
              Tutor share {100 - Number(opsData.companyCommissionPercent)}% after company commission of {opsData.companyCommissionPercent}% · {enrolledRoster.length} enrolled student(s)
            </p>
          </div>
          <Wallet size={34} aria-hidden="true" />
        </div>
      </div>

      <div className="portal-kpi-grid">
        <article className="portal-card">
          <p className="portal-kpi-label">Pending payout records</p>
          <strong className="portal-kpi-value">R{pendingPayoutAmount.toFixed(2)}</strong>
          <p className="portal-muted">{pendingPayouts.length} pending payment(s) recorded by Finance</p>
        </article>
        <article className="portal-card">
          <p className="portal-kpi-label">This month’s payable classes</p>
          <strong className="portal-kpi-value">{payableClassCount}/{SESSION_LIMIT_PER_MONTH}</strong>
          <p className="portal-muted">
            Extra logs are kept for history; the monthly tutor share does not increase beyond 8 classes.
          </p>
        </article>
        <article className="portal-card">
          <p className="portal-kpi-label">Tutor performance score</p>
          <strong className="portal-kpi-value">{tutorScore == null ? '—' : `${tutorScore}%`}</strong>
          <p className="portal-muted">Timely logs, attendance, and student feedback</p>
        </article>
      </div>

      <nav className="portal-tabs" aria-label="Tutor workspace">
        <button type="button" className="btn portal-tab" aria-pressed={activeTab === 'timetable'} onClick={() => setActiveTab('timetable')}>
          <CalendarDays size={16} /> Weekly timetable
        </button>
        <button type="button" className="btn portal-tab" aria-pressed={activeTab === 'roster'} onClick={() => setActiveTab('roster')}>
          My roster ({enrolledRoster.length})
        </button>
        <button type="button" className="btn portal-tab" aria-pressed={activeTab === 'logger'} onClick={() => setActiveTab('logger')}>
          <ClipboardList size={16} /> Session logger
        </button>
        <button type="button" className="btn portal-tab" aria-pressed={activeTab === 'resources'} onClick={() => setActiveTab('resources')}>
          <FileText size={16} /> PDFs &amp; issues
        </button>
        <button type="button" className="btn portal-tab" aria-pressed={activeTab === 'performance'} onClick={() => setActiveTab('performance')}>
          Earnings &amp; feedback
        </button>
      </nav>

      {activeTab === 'timetable' && (
        <div className="portal-student-list">
          <article className="portal-card">
            <div className="portal-student-card">
              <div>
                <h3 className="portal-section-title">Weekly availability and classes</h3>
                <p className="portal-muted">Set availability in 30-minute blocks, Monday–Sunday, 08:00–22:00.</p>
              </div>
              <button
                type="button"
                className="btn btn-purple"
                onClick={handleCalendarDownload}
                disabled={scheduledSlots.length === 0 && upcomingPromoDays.length === 0 &&
                  !opsData.tutorAvailability.some((slot) => slot.tutorId === currentUser.id)}
              >
                <CalendarDays size={16} /> Download calendar (.ics)
              </button>
            </div>
            <p className="portal-muted portal-calendar-note">
              {scheduledSlots.length === 0 && upcomingPromoDays.length === 0 &&
                !opsData.tutorAvailability.some((slot) => slot.tutorId === currentUser.id)
                ? 'No scheduled classes are available to export yet.'
                : 'Import the downloaded calendar on your phone or cloud calendar. Scheduled classes include a one-hour alert; availability appears as transparent recurring blocks without alerts. Download again after schedule changes.'}
            </p>
            <TutorAvailabilityGrid
              tutor={currentUser}
              availability={opsData.tutorAvailability}
              classSlots={scheduledSlots}
              onToggleSlot={onToggleAvailability}
            />
          </article>
          {upcomingPromoDays.length > 0 && (
            <article className="portal-card">
              <h3 className="portal-section-title">Free promo classes</h3>
              {upcomingPromoDays.map((promo) => (
                <p className="portal-muted" key={promo.id}>
                  {promo.date} · {promo.startTime}–{promo.endTime} · {promo.subject} ·{' '}
                  <a href={promo.meetLink} target="_blank" rel="noreferrer">Join Google Meet</a>
                </p>
              ))}
            </article>
          )}
          {currentUser.division === 'UNI' && (
            <form className="portal-card tutor-promo-form" onSubmit={handlePromotionSubmit}>
              <h3 className="portal-section-title">My University class promotion</h3>
              <p className="portal-muted">
                Set R0 for a free class. Prices above the current module price of R{opsData.uniPerModule} remain inactive until Finance approves them.
              </p>
              <label className="portal-pricing-field">
                <span>Promotional price (R)</span>
                <input type="number" min="0" step="0.01" value={promoPrice} onChange={(event) => setPromoPrice(event.target.value)} />
              </label>
              <button type="submit" className="btn btn-purple" disabled={promotionSaving}>
                {promotionSaving ? 'Saving...' : 'Set promotion'}
              </button>
              {activePromotion && (
                <p className="portal-muted">
                  Current promotion: R{Number(activePromotion.price).toFixed(2)} · {activePromotion.status}
                </p>
              )}
              {promoMessage && <p className="portal-form-message" role="status">{promoMessage}</p>}
            </form>
          )}
        </div>
      )}

      {activeTab === 'roster' && (
        <div className="portal-student-list">
          {enrolledRoster.length === 0 ? (
            <div className="portal-card">
              <p className="portal-muted">
                No enrolled students in <strong>{currentUser.subject}</strong> yet. Students appear here after the Director enrolls them.
              </p>
            </div>
          ) : enrolledRoster.map((student) => {
            const subjectCount = student.subjects?.length ?? 0;
            const subjectShare = subjectCount > 0
              ? (Number(student.totalAmount || 0) / subjectCount) * ((100 - Number(opsData.companyCommissionPercent)) / 100)
              : 0;
            return (
              <article key={student.id} className="portal-card portal-student-card">
                <div>
                  <strong>{student.studentName}</strong>
                  <p className="portal-muted">
                    {student.gradeOrYear} · Estimated subject share: R{subjectShare.toFixed(2)}/month
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onToggleTutorConfirm(student.id)}
                  className={`btn ${student.tutorConfirmed ? 'btn-enrollment-confirmed' : 'btn-enrollment-pending'}`}
                >
                  {student.tutorConfirmed ? <CheckSquare size={16} /> : <Square size={16} />}
                  {student.tutorConfirmed ? 'Enrollment Confirmed' : 'Confirm Enrolled'}
                </button>
              </article>
            );
          })}
        </div>
      )}

      {activeTab === 'logger' && (
        <div className="portal-student-list">
          <TutorSessionDeliveryCard />
          <div className="grid-2 tutor-forms-grid">
          <form className="portal-card tutor-form" onSubmit={handleSessionSubmit}>
            <h3 className="portal-section-title">Tutor session log</h3>
            <p className="portal-muted">Complete the log within 24 hours. Mark the enrolled students who attended.</p>
            <div className="tutor-form-grid">
              <label className="form-field">
                <span>Session date</span>
                <input type="date" required value={sessionDate} max={new Date().toISOString().slice(0, 10)} onChange={(event) => setSessionDate(event.target.value)} />
              </label>
              <label className="form-field">
                <span>Session end time</span>
                <input type="time" required min="08:00" max="22:00" value={sessionEndTime} onChange={(event) => setSessionEndTime(event.target.value)} />
              </label>
              <label className="form-field">
                <span>Duration (hours)</span>
                <input type="number" required min="0.25" max="8" step="0.25" value={sessionDuration} onChange={(event) => setSessionDuration(event.target.value)} />
              </label>
              <label className="form-field tutor-form-full">
                <span>Module / topic covered</span>
                <input type="text" required maxLength="160" value={sessionTopic} onChange={(event) => setSessionTopic(event.target.value)} />
              </label>
            </div>
            <fieldset className="tutor-attendance-list">
              <legend>Students present ({attendedStudentIds.length}/{enrolledRoster.length})</legend>
              {enrolledRoster.length === 0 ? (
                <p className="portal-muted">There are no enrolled students to mark present.</p>
              ) : enrolledRoster.map((student) => (
                <label key={student.id}>
                  <input
                    type="checkbox"
                    checked={attendedStudentIds.includes(student.id)}
                    onChange={() => toggleAttendee(student.id)}
                  />
                  {student.studentName}
                </label>
              ))}
            </fieldset>
            <label className="form-field">
              <span>Session notes / tutor feedback</span>
              <textarea rows="3" maxLength="1000" value={sessionFeedback} onChange={(event) => setSessionFeedback(event.target.value)} />
            </label>
            {sessionMessage && <p className="portal-form-message" role="status">{sessionMessage}</p>}
            <button type="submit" className="btn btn-purple" disabled={sessionSaving}>
              {sessionSaving ? 'Saving...' : 'Save session log'}
            </button>
          </form>

          <div className="portal-student-list">
            <article className="portal-card">
              <h3 className="portal-section-title">Recent session logs</h3>
              {sessionLogs.length === 0 ? (
                <p className="portal-muted">Your submitted session logs will appear here.</p>
              ) : sessionLogs.slice(0, 8).map((log) => (
                <div className="tutor-log-row" key={log.id}>
                  <span className={`badge ${log.loggedWithin24Hours === false ? 'badge-registered' : 'badge-enrolled'}`}>
                    {log.loggedWithin24Hours === false ? 'Logged late' : log.signedByOps ? 'Reviewed' : 'Awaiting review'}
                  </span>
                  <strong>{log.date} · {log.topic}</strong>
                  <span className="portal-muted">{log.attendees ?? 0} present · {log.durationHours || '—'} hour(s)</span>
                </div>
              ))}
            </article>
            <article className="portal-card">
              <h3 className="portal-section-title">After-class reminders</h3>
              <p className="portal-muted">
                Calendar events include a one-hour alert when imported. This browser-only version cannot automatically email or WhatsApp you after a class; after-class status is shown here and the logger records whether it was submitted within 24 hours.
              </p>
              {currentUser.email && (
                <a
                  className="btn portal-quiet-button"
                  href={`mailto:${encodeURIComponent(currentUser.email)}?subject=${encodeURIComponent('Science Bees session log reminder')}&body=${encodeURIComponent(`Please submit your ${currentUser.subject} session log within 24 hours.`)}`}
                >
                  <Mail size={16} /> Draft reminder email
                </a>
              )}
            </article>
          </div>
          </div>
        </div>
      )}

      {activeTab === 'resources' && (
        <div className="grid-2 tutor-forms-grid">
          <form className="portal-card tutor-form" onSubmit={handlePdfUpload}>
            <h3 className="portal-section-title">Upload a PDF resource</h3>
            <p className="portal-muted">PDFs up to 10 MB are listed for this demo session. File contents are not uploaded and do not persist after refresh.</p>
            <label className="form-field">
              <span>PDF file</span>
              <input type="file" accept="application/pdf,.pdf" required onChange={(event) => setPdfFile(event.target.files?.[0] || null)} />
            </label>
            {fileError && <p className="portal-form-error" role="alert">{fileError}</p>}
            {pdfMessage && <p className="portal-form-message" role="status">{pdfMessage}</p>}
            <button type="submit" className="btn btn-purple" disabled={pdfSaving}>
              <FileText size={16} /> {pdfSaving ? 'Saving...' : 'Save PDF'}
            </button>
            {tutorFiles.length > 0 && (
              <div className="portal-student-list tutor-file-list">
                {tutorFiles.map((file) => (
                  <article className="portal-file-row" key={file.id}>
                    <span>{file.fileName}</span>
                    {file.file instanceof Blob ? (
                      <button
                        type="button"
                        className="btn portal-quiet-button"
                        onClick={() => {
                          const fileUrl = URL.createObjectURL(file.file);
                          const downloadLink = document.createElement('a');
                          downloadLink.href = fileUrl;
                          downloadLink.download = file.fileName;
                          downloadLink.click();
                          URL.revokeObjectURL(fileUrl);
                        }}
                      >
                        <Download size={15} /> Download
                      </button>
                    ) : (
                      <span className="portal-muted">File content unavailable after refresh</span>
                    )}
                  </article>
                ))}
              </div>
            )}
          </form>

          <div className="portal-student-list">
            <form className="portal-card tutor-form" onSubmit={handleIssueSubmit}>
              <h3 className="portal-section-title">Report an issue</h3>
              <label className="form-field">
                <span>Issue title</span>
                <input type="text" required maxLength="120" value={issueTitle} onChange={(event) => setIssueTitle(event.target.value)} />
              </label>
              <label className="form-field">
                <span>Details</span>
                <textarea rows="4" required maxLength="2000" value={issueDetails} onChange={(event) => setIssueDetails(event.target.value)} />
              </label>
              {issueMessage && <p className="portal-form-message" role="status">{issueMessage}</p>}
              <button type="submit" className="btn btn-purple" disabled={issueSaving}>
                {issueSaving ? 'Saving...' : 'Save issue report'}
              </button>
              {savedIssue && (
                <a className="btn portal-quiet-button" href={issueMailto}>
                  <Mail size={16} /> Draft email to Operations
                </a>
              )}
            </form>
            <article className="portal-card">
              <h3 className="portal-section-title">Contact Science Bees</h3>
              <p className="portal-muted">Open an email draft to report a general tutor or platform concern.</p>
              <a className="btn portal-quiet-button" href={`mailto:${companyProfile?.operationsEmail || ''}?subject=${encodeURIComponent('Science Bees tutor support')}`}>
                <Mail size={16} /> Email Operations
              </a>
            </article>
          </div>
        </div>
      )}

      {activeTab === 'performance' && (
        <div className="portal-student-list">
          <DirectorChart
            title={`${currentYear} tutor payout history`}
            description="Paid and pending payment records entered by Finance. Estimates are shown separately above."
            type="bar"
            data={payoutHistoryData}
          />
          <div className="grid-2">
            <article className="portal-card">
              <h3 className="portal-section-title">Performance breakdown</h3>
              <p className="portal-muted">
                Score averages the available signals equally: session logs submitted within 24 hours, attendance against the roster saved with each log, and student feedback ratings.
              </p>
              <ul className="tutor-score-list">
                <li>Timely logs: {timedLogs.length ? Math.round((timedLogs.filter((log) => log.loggedWithin24Hours).length / timedLogs.length) * 100) : 'No data yet'}{timedLogs.length ? '%' : ''}</li>
                <li>Attendance: {attendanceExpected ? `${Math.round((attendancePresent / attendanceExpected) * 100)}%` : 'No data yet'}</li>
                <li>Feedback: {tutorFeedback.length ? `${(tutorFeedback.reduce((sum, feedback) => sum + Number(feedback.rating || 0), 0) / tutorFeedback.length).toFixed(1)}/5` : 'No data yet'}</li>
              </ul>
            </article>
            <article className="portal-card">
              <h3 className="portal-section-title">Student feedback</h3>
              {tutorFeedback.length === 0 ? (
                <p className="portal-muted">No feedback for this subject yet.</p>
              ) : tutorFeedback.map((feedback) => (
                <div className="tutor-log-row" key={feedback.id}>
                  <span className="badge badge-enrolled">{feedback.rating}/5</span>
                  <strong>{feedback.studentName}</strong>
                  <span className="portal-muted">{feedback.comment}</span>
                </div>
              ))}
            </article>
          </div>
          <article className="portal-card">
            <h3 className="portal-section-title">Monthly payout records</h3>
            {yearPayouts.length === 0 ? (
              <p className="portal-muted">Finance has not recorded a payout for this year yet.</p>
            ) : yearPayouts.map((payout) => (
              <div className="portal-file-row" key={payout.id}>
                <span>{payout.month} · R{Number(payout.amount || 0).toFixed(2)}</span>
                <span className={`badge ${payout.status === 'Paid' ? 'badge-enrolled' : 'badge-registered'}`}>{payout.status}</span>
              </div>
            ))}
          </article>
        </div>
      )}
    </section>
  );
}
