import { useEffect, useMemo, useState } from 'react';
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
import DirectorChart from '../../shared/ui/charts/DirectorChart.jsx';
import { formatUtc } from '../../shared/lib/formatters.js';
import TutorAvailabilityGrid from '../../features/tutor-operations/TutorAvailabilityGrid.jsx';
import { downloadTutorCalendar } from '../../features/tutor-operations/calendarExport.js';
import TutorSessionDeliveryCard from '../../features/tutor-operations/TutorSessionDeliveryCard.jsx';
import { getSessionDeliveryLogs } from '../../entities/session-log/api/analytics.js';
import {
  createTutorAvailability,
  getTutorAvailability,
} from '../../entities/tutor/api/tutorAvailability.js';
import { getTutorAssignments } from '../../entities/tutor/api/tutorAssignments.js';
import { getMyTutorPayouts } from '../../entities/finance/api/tutorPayouts.js';
import {
  getMonthPeriod,
  getTutorMonthlyShare,
  getTutorRoster,
  getTutorScheduledSlots,
  TUTOR_SESSION_LIMIT_PER_MONTH,
} from '../../entities/tutor/lib/tutorData.js';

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
  onSetTutorPromotion,
  onAddResourceFile,
  onAddIssueReport,
}) {
  const [activeTab, setActiveTab] = useState('timetable');
  const [promotionSaving, setPromotionSaving] = useState(false);
  const [issueSaving, setIssueSaving] = useState(false);
  const [pdfSaving, setPdfSaving] = useState(false);
  const [deliveryLogs, setDeliveryLogs] = useState([]);
  const [deliveryLogError, setDeliveryLogError] = useState('');
  const [deliveryLogsLoading, setDeliveryLogsLoading] = useState(true);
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
  const [moduleAssignments, setModuleAssignments] = useState([]);
  const [autoAvailability, setAutoAvailability] = useState([]);
  const [myPayouts, setMyPayouts] = useState([]);
  const [scheduleForm, setScheduleForm] = useState({
    courseOfferingId: '',
    dayOfWeek: 'Monday',
    startTime: '17:00',
    endTime: '18:00',
  });
  const [scheduleError, setScheduleError] = useState('');
  const [scheduleMessage, setScheduleMessage] = useState('');
  const [scheduleSaving, setScheduleSaving] = useState(false);
  const [paymentsError, setPaymentsError] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    getSessionDeliveryLogs(controller.signal)
      .then((logs) => {
        if (!controller.signal.aborted) setDeliveryLogs(logs);
      })
      .catch((error) => {
        if (!controller.signal.aborted) setDeliveryLogError(error.message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setDeliveryLogsLoading(false);
      });
    return () => controller.abort();
  }, [currentUser.id]);

  useEffect(() => {
    const controller = new AbortController();
    Promise.all([
      getTutorAssignments(controller.signal),
      getTutorAvailability(controller.signal),
      getMyTutorPayouts(controller.signal),
    ])
      .then(([assignments, availability, payouts]) => {
        if (controller.signal.aborted) return;
        setModuleAssignments(assignments);
        setAutoAvailability(availability);
        setMyPayouts(payouts);
      })
      .catch((error) => {
        if (!controller.signal.aborted) {
          setPaymentsError(error.message);
          setScheduleError(error.message);
        }
      });
    return () => controller.abort();
  }, [currentUser.id]);

  const submitAutoAvailability = async (event) => {
    event.preventDefault();
    setScheduleSaving(true);
    setScheduleError('');
    setScheduleMessage('');
    try {
      const created = await createTutorAvailability(scheduleForm);
      setAutoAvailability((current) => [...current, created]);
      setScheduleMessage(`Your ${created.dayOfWeek} slot is set. ${created.assignedMeetLabel} has been assigned.`);
    } catch (error) {
      setScheduleError(error.message);
    } finally {
      setScheduleSaving(false);
    }
  };

  const enrolledRoster = useMemo(
    () => getTutorRoster(registrations, currentUser),
    [registrations, currentUser]
  );
  const monthlyShare = getTutorMonthlyShare(registrations, currentUser);
  const sessionLogs = deliveryLogs.filter((log) => log.tutorId === currentUser.id);
  const currentPeriod = getMonthPeriod();
  const currentMonthLogs = sessionLogs.filter((log) => log.sessionDate?.slice(0, 7) === currentPeriod);
  const payableClassesByGroup = new Map();
  currentMonthLogs
    .filter((log) => log.status === 'Held' && log.isVerified)
    .forEach((log) => payableClassesByGroup.set(
      log.tutorGroupId,
      (payableClassesByGroup.get(log.tutorGroupId) || 0) + 1
    ));
  const payableClassCount = [...payableClassesByGroup.values()]
    .reduce((total, count) => total + Math.min(count, TUTOR_SESSION_LIMIT_PER_MONTH), 0);
  const scheduledSlots = getTutorScheduledSlots(opsData.academicResources, currentUser);
  const upcomingPromoDays = opsData.marketingPromoDays.filter((promo) => promo.tutorId === currentUser.id);
  const activePromotion = opsData.tutorPromotions.find((promo) => promo.tutorId === currentUser.id);
  const tutorFiles = opsData.resourceFiles.filter((file) => file.tutorId === currentUser.id);
  const tutorFeedback = opsData.studentFeedback.filter(
    (feedback) => feedback.tutorId === currentUser.id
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
  const scoreInputs = [];
  if (sessionLogs.length) {
    scoreInputs.push((sessionLogs.filter((log) => !log.isLateSubmission).length / sessionLogs.length) * 100);
  }
  if (tutorFeedback.length) {
    scoreInputs.push(
      (tutorFeedback.reduce((sum, feedback) => sum + Number(feedback.rating || 0), 0) /
        tutorFeedback.length / 5) * 100
    );
  }
  const tutorScore = scoreInputs.length
    ? Math.round(scoreInputs.reduce((sum, score) => sum + score, 0) / scoreInputs.length)
    : null;

  const handleSessionLogSaved = (saved) => {
    setDeliveryLogs((current) => [
      saved,
      ...current.filter((log) => log.id !== saved.id),
    ]);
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
          <p className="portal-kpi-label">This month’s verified payable classes</p>
          <strong className="portal-kpi-value">{payableClassCount}</strong>
          <p className="portal-muted">
            Only held logs verified by Operations count; payment is capped at 8 classes per assigned group.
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
        <button type="button" className="btn portal-tab" aria-pressed={activeTab === 'availability'} onClick={() => setActiveTab('availability')}>
          Availability &amp; Meet links
        </button>
        <button type="button" className="btn portal-tab" aria-pressed={activeTab === 'payments'} onClick={() => setActiveTab('payments')}>
          My payments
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

      {activeTab === 'availability' && (
        <div className="portal-student-list">
          <form className="portal-card tutor-form" onSubmit={submitAutoAvailability}>
            <h3 className="portal-section-title">Availability &amp; Auto-Meet Schedule</h3>
            <p className="portal-muted">Choose an assigned module and weekly time window. The system assigns an available Google Meet room without overlapping another booked room.</p>
            {scheduleError && <p className="portal-form-error" role="alert">{scheduleError}</p>}
            {scheduleMessage && <p className="portal-form-message" role="status">{scheduleMessage}</p>}
            <label className="form-field">
              <span>Assigned module</span>
              <select required value={scheduleForm.courseOfferingId} onChange={(event) => setScheduleForm((current) => ({ ...current, courseOfferingId: event.target.value }))}>
                <option value="">Select a module</option>
                {moduleAssignments.filter((assignment) => assignment.status === 'Active').map((assignment) => (
                  <option key={assignment.courseOfferingId} value={assignment.courseOfferingId}>{assignment.courseCode} · {assignment.courseName} · {assignment.termType}</option>
                ))}
              </select>
            </label>
            <div className="course-group-fields">
              <label className="form-field">
                <span>Day</span>
                <select value={scheduleForm.dayOfWeek} onChange={(event) => setScheduleForm((current) => ({ ...current, dayOfWeek: event.target.value }))}>
                  {['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'].map((day) => <option key={day}>{day}</option>)}
                </select>
              </label>
              <label className="form-field"><span>Start time</span><input type="time" required value={scheduleForm.startTime} onChange={(event) => setScheduleForm((current) => ({ ...current, startTime: event.target.value }))} /></label>
              <label className="form-field"><span>End time</span><input type="time" required value={scheduleForm.endTime} onChange={(event) => setScheduleForm((current) => ({ ...current, endTime: event.target.value }))} /></label>
            </div>
            <button type="submit" className="btn btn-purple" disabled={scheduleSaving || moduleAssignments.length === 0}>{scheduleSaving ? 'Assigning room…' : 'Save availability & assign Meet link'}</button>
          </form>
          <article className="portal-card">
            <h3 className="portal-section-title">My scheduled availability</h3>
            {autoAvailability.length === 0 ? <p className="portal-muted">No auto-assigned availability slots yet.</p> : autoAvailability.map((slot) => (
              <div className="portal-file-row" key={slot.id}>
                <div>
                  <strong>{slot.dayOfWeek} · {slot.startTime}–{slot.endTime} · {slot.assignedMeetLabel}</strong>
                  <p className="portal-muted">Module {slot.courseOfferingId} · {slot.status}</p>
                </div>
                <a className="btn portal-quiet-button" href={slot.assignedMeetUrl} target="_blank" rel="noreferrer">Open Google Meet</a>
              </div>
            ))}
          </article>
        </div>
      )}

      {activeTab === 'payments' && (
        <article className="portal-card">
          <h3 className="portal-section-title">My Payments &amp; Earnings</h3>
          <p className="portal-muted">Confirmed monthly payouts and EFT references recorded by Finance.</p>
          {paymentsError && <p className="portal-form-error" role="alert">{paymentsError}</p>}
          {myPayouts.length === 0 ? <p className="portal-muted">No monthly payouts have been recorded yet.</p> : (
            <div className="portal-student-list">
              {myPayouts.map((payout) => (
                <article className="portal-file-row" key={payout.id}>
                  <div>
                    <strong>{payout.period} · {payout.module || 'Tutor earnings'}</strong>
                    <p className="portal-muted">{payout.activeStudents} active student(s) · Gross billing R{Number(payout.grossBilling || 0).toFixed(2)} · Tutor share {payout.tutorCommissionPercent}% · Amount due R{Number(payout.amount || 0).toFixed(2)}</p>
                    {payout.groupBreakdown?.length > 0 && <p className="portal-muted">Groups: {payout.groupBreakdown.join(', ')}</p>}
                    {payout.paymentReference && <p className="portal-muted">EFT reference: {payout.paymentReference}</p>}
                    {payout.paidAtUtc && <p className="portal-muted">Paid {formatUtc(payout.paidAtUtc)}</p>}
                  </div>
                  <span className={`badge ${payout.status === 'Paid' ? 'badge-enrolled' : 'badge-registered'}`}>{payout.status}</span>
                </article>
              ))}
            </div>
          )}
        </article>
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
            return (
              <article key={student.id} className="portal-card portal-student-card">
                <div>
                  <strong>{student.studentName}</strong>
                  <p className="portal-muted">
                    {student.gradeOrYear} · Estimated monthly tutor share: R{Number(student.tutorEstimatedMonthlyShare || 0).toFixed(2)}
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
          {deliveryLogError && <p className="portal-form-error" role="alert">{deliveryLogError}</p>}
          {deliveryLogsLoading ? (
            <article className="portal-card"><p className="portal-muted">Loading official session logs…</p></article>
          ) : (
            <TutorSessionDeliveryCard
              logs={sessionLogs}
              onSessionLogSaved={handleSessionLogSaved}
            />
          )}
          <div className="portal-student-list">
            <article className="portal-card">
              <h3 className="portal-section-title">After-class reminders</h3>
              <p className="portal-muted">
                Calendar events include a one-hour alert when imported. Submit the official session log within 24 hours; Operations verifies attendance before Finance includes the session in a payout.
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
                Score averages the available signals equally: official session logs submitted within 24 hours and tutor-specific student feedback.
              </p>
              <ul className="tutor-score-list">
                <li>Timely logs: {sessionLogs.length ? Math.round((sessionLogs.filter((log) => !log.isLateSubmission).length / sessionLogs.length) * 100) : 'No data yet'}{sessionLogs.length ? '%' : ''}</li>
                <li>Verified payable classes this month: {payableClassCount}</li>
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
