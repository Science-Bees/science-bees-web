import { useEffect, useState } from 'react';
import { AlertTriangle, Download, ExternalLink } from 'lucide-react';
import DirectorChart from '../../shared/ui/charts/DirectorChart.jsx';
import TutorAvailabilityGrid from '../../features/tutor-operations/TutorAvailabilityGrid.jsx';
import TutorApplicationReview from '../../features/director-governance/TutorApplicationReview.jsx';
import TutorInterviewMeetingLinkManager from '../../features/director-governance/TutorInterviewMeetingLinkManager.jsx';
import { HS_GRADES, SUBJECTS } from '../../shared/config/subjects.js';
import { getAcademicTermLabel } from '../../entities/course-offering/lib/academicTerms.js';
import RegistrationEnrollmentPanel from '../../features/director-catalog/RegistrationEnrollmentPanel.jsx';
import CourseGroupManager from '../../features/director-catalog/CourseGroupManager.jsx';
import CourseOfferingManager from '../../features/director-catalog/CourseOfferingManager.jsx';
import {
  getSemesterRolloverPreview,
  getTutorGroups,
  rollOverSemester,
} from '../../entities/course-offering/api/courseOfferings.js';
import {
  getTutorApplications,
  completeTutorInterview,
  scheduleTutorInterview,
  sendTutorOnboardingLink,
  updateTutorApplicationStatus,
} from '../../entities/tutor/api/tutorApplications.js';
import AnalyticsBottleneckBadges from '../../features/director-governance/AnalyticsBottleneckBadges.jsx';

export default function AcademicHeadView({
  opsData,
  tutors = [],
  registrations = [],
  onShiftToEnrolled,
  onRetryEnrollment,
  onReplaceSubject,
  onToggleScheduleClash,
  onSetTutorAssignment,
  showCourseOfferingManager = true,
  allowOnboardingOverride = false,
}) {
  const [divisionTab, setDivisionTab] = useState('HS'); // 'HS' | 'UNI'
  const [sectionTab, setSectionTab] = useState('timetable');
  const [fileError, setFileError] = useState('');
  const [savedApplications, setSavedApplications] = useState([]);
  const [applicationsLoading, setApplicationsLoading] = useState(true);
  const [applicationsError, setApplicationsError] = useState('');
  const [reviewingApplicationId, setReviewingApplicationId] = useState('');
  const [tutorGroups, setTutorGroups] = useState([]);
  const [tutorGroupsLoading, setTutorGroupsLoading] = useState(true);
  const [tutorGroupsError, setTutorGroupsError] = useState('');
  const [rolloverYear, setRolloverYear] = useState('2027');
  const [rolloverPending, setRolloverPending] = useState(false);
  const [rolloverError, setRolloverError] = useState('');
  const [rolloverResult, setRolloverResult] = useState(null);
  const [rolloverPreview, setRolloverPreview] = useState(null);
  const [rolloverPreviewError, setRolloverPreviewError] = useState('');
  const rolloverYearNumber = Number(rolloverYear);
  const validRolloverYear = Number.isInteger(rolloverYearNumber) &&
    rolloverYearNumber >= 2000 &&
    rolloverYearNumber <= 9999;
  const currentRolloverPreview = rolloverPreview?.academicYear === rolloverYearNumber
    ? rolloverPreview
    : null;
  const rolloverPreviewPending = validRolloverYear &&
    !rolloverPreviewError &&
    !currentRolloverPreview;

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    getTutorApplications({ signal: controller.signal })
      .then((applications) => {
        if (active) setSavedApplications(applications);
      })
      .catch((error) => {
        if (active && !controller.signal.aborted) setApplicationsError(error.message);
      })
      .finally(() => {
        if (active) setApplicationsLoading(false);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, []);

  useEffect(() => {
    const academicYear = Number(rolloverYear);
    if (!Number.isInteger(academicYear) || academicYear < 2000 || academicYear > 9999) {
      return undefined;
    }

    const controller = new AbortController();
    getSemesterRolloverPreview(academicYear, 'S1', controller.signal)
      .then((preview) => {
        setRolloverPreview(preview);
        setRolloverPreviewError('');
      })
      .catch((error) => {
        if (!controller.signal.aborted) {
          setRolloverPreviewError(error.message);
        }
      })
    return () => controller.abort();
  }, [rolloverYear]);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    getTutorGroups(controller.signal)
      .then((groups) => {
        if (active) setTutorGroups(groups);
      })
      .catch((error) => {
        if (active && !controller.signal.aborted) setTutorGroupsError(error.message);
      })
      .finally(() => {
        if (active) setTutorGroupsLoading(false);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, []);

  const refreshApplications = async () => {
    setApplicationsLoading(true);
    setApplicationsError('');
    try {
      setSavedApplications(await getTutorApplications());
    } catch (error) {
      setApplicationsError(error.message);
    } finally {
      setApplicationsLoading(false);
    }
  };

  const handleReviewApplication = async (applicationId, status, reviewPath, overrideOnboarding = false) => {
    setReviewingApplicationId(applicationId);
    try {
      const reviewResult = await updateTutorApplicationStatus(
        applicationId,
        status,
        reviewPath,
        overrideOnboarding
      );
      if (!reviewResult?.application) {
        throw new Error('The review request returned no application result. Refresh applications and try again.');
      }
      const updatedApplication = reviewResult.application;
      setSavedApplications((applications) => applications.map((application) =>
        application.id === updatedApplication.id ? updatedApplication : application
      ));
      return reviewResult;
    } finally {
      setReviewingApplicationId('');
    }
  };

  const handleSendOnboarding = async (applicationId) => {
    setReviewingApplicationId(applicationId);
    try {
      const result = await sendTutorOnboardingLink(applicationId);
      if (!result?.application) {
        throw new Error('The onboarding link request returned no application result. Refresh and try again.');
      }
      const updatedApplication = result.application;
      setSavedApplications((applications) => applications.map((application) =>
        application.id === updatedApplication.id ? updatedApplication : application
      ));
      return result;
    } finally {
      setReviewingApplicationId('');
    }
  };

  const handleScheduleInterview = async (applicationId, interviewAt) => {
    setReviewingApplicationId(applicationId);
    try {
      const result = await scheduleTutorInterview(applicationId, interviewAt);
      if (!result?.application) {
        throw new Error('The interview schedule was not returned. Refresh applications and try again.');
      }
      const updatedApplication = result.application;
      setSavedApplications((applications) => applications.map((application) =>
        application.id === updatedApplication.id ? updatedApplication : application
      ));
      return result;
    } finally {
      setReviewingApplicationId('');
    }
  };

  const handleCompleteInterview = async (applicationId) => {
    setReviewingApplicationId(applicationId);
    try {
      const updatedApplication = await completeTutorInterview(applicationId);
      if (!updatedApplication?.id) {
        throw new Error('The completed interview was not returned. Refresh applications and try again.');
      }
      setSavedApplications((applications) => applications.map((application) =>
        application.id === updatedApplication.id ? updatedApplication : application
      ));
      return updatedApplication;
    } finally {
      setReviewingApplicationId('');
    }
  };

  const handleSemesterRollover = async (event) => {
    event.preventDefault();
    const academicYear = Number(rolloverYear);
    if (!Number.isInteger(academicYear) || academicYear < 2000 || academicYear > 9999) {
      setRolloverError('Enter a valid academic year.');
      return;
    }
    if (rolloverPreview?.academicYear !== academicYear) {
      setRolloverError('Wait for a current rollover preview before proceeding.');
      return;
    }
    if (!window.confirm(
      `Roll over ${currentRolloverPreview.eligibleS1Enrollments.length} eligible Semester 1 registration(s) for ${academicYear} and email single-use Semester 2 renewal links? Full-Year and High School enrollments will remain active.`
    )) {
      return;
    }

    setRolloverPending(true);
    setRolloverError('');
    setRolloverResult(null);
    try {
      setRolloverResult(await rollOverSemester(academicYear, true));
      getSemesterRolloverPreview(academicYear, 'S1')
        .then((preview) => {
          setRolloverPreview(preview);
          setRolloverPreviewError('');
        })
        .catch((error) => setRolloverPreviewError(error.message));
    } catch (error) {
      setRolloverError(error.message);
    } finally {
      setRolloverPending(false);
    }
  };

  const filteredResources = opsData.academicResources.filter((r) => r.division === divisionTab);
  const filteredTutorGroups = tutorGroups.filter((group) =>
    group.division === divisionTab && group.isActive
  );
  const filteredAppsCount = savedApplications.filter((application) => application.division === divisionTab).length;
  const filteredAvailability = opsData.tutorAvailability.filter((slot) => slot.division === divisionTab);
  const filteredPromoDays = opsData.marketingPromoDays.filter((promo) => promo.division === divisionTab);
  const filteredFiles = opsData.resourceFiles.filter((file) => file.division === divisionTab);
  const filteredPromotions = opsData.tutorPromotions.filter((promo) => promo.division === divisionTab);
  const assignmentLevels = divisionTab === 'HS' ? HS_GRADES : ['First Year'];
  const assignmentTutors = tutors.filter((account) => account.division === divisionTab);
  const academicChartData = {
    labels: ['High School', 'University'],
    datasets: [
      {
        label: 'Active learning streams',
        data: ['HS', 'UNI'].map(
          (division) => opsData.academicResources.filter((resource) => resource.division === division).length
        ),
        backgroundColor: '#8c50fc',
      },
      {
        label: 'Timetable clashes',
        data: ['HS', 'UNI'].map(
          (division) => opsData.academicResources.filter((resource) => resource.division === division && resource.clashFlag).length
        ),
        backgroundColor: '#9a6700',
      },
      {
        label: 'Tutor applications',
        data: ['HS', 'UNI'].map(
          (division) => savedApplications.filter((application) => application.division === division).length
        ),
        backgroundColor: '#047857',
      },
    ],
  };

  return (
    <section>
      <AnalyticsBottleneckBadges />
      <div className="portal-kpi-grid">
        <div className="portal-card">
          <p className="portal-kpi-label">Active {divisionTab} Streams</p>
          <strong className="portal-kpi-value">{filteredResources.length}</strong>
        </div>
        <div className="portal-card">
          <p className="portal-kpi-label">Timetable Clashes</p>
          <strong className="portal-kpi-value">{filteredResources.filter((r) => r.clashFlag).length}</strong>
        </div>
        <div className="portal-card">
          <p className="portal-kpi-label">Academic Budget</p>
          <strong className="portal-kpi-value">R{opsData.budgets.academic_head}</strong>
        </div>
      </div>

      <div className="portal-chart-grid">
        <DirectorChart
          title="Academic operations by division"
          description="Compare active streams, flagged timetable clashes, and tutor applications before adjusting schedules or recruiting."
          data={academicChartData}
        />
      </div>

      {/* Separated HS and UNI Division Tabs */}
      <div className="portal-tabs">
        <button type="button" className="btn portal-tab" aria-pressed={divisionTab === 'HS'} onClick={() => setDivisionTab('HS')}>
          High School (HS)
        </button>
        <button type="button" className="btn portal-tab" aria-pressed={divisionTab === 'UNI'} onClick={() => setDivisionTab('UNI')}>
          University (UNI)
        </button>
      </div>

      {/* Sub-Navigation */}
      <div className="portal-tabs">
        <button type="button" className="btn portal-tab" aria-pressed={sectionTab === 'timetable'} onClick={() => setSectionTab('timetable')}>
          Notes, Slides, Timetable &amp; Live Links
        </button>
        <button type="button" className="btn portal-tab" aria-pressed={sectionTab === 'applications'} onClick={() => setSectionTab('applications')}>
          Tutor Applications ({filteredAppsCount})
        </button>
        <button type="button" className="btn portal-tab" aria-pressed={sectionTab === 'interview-links'} onClick={() => setSectionTab('interview-links')}>
          Interview meeting rooms
        </button>
        <button type="button" className="btn portal-tab" aria-pressed={sectionTab === 'assignments'} onClick={() => setSectionTab('assignments')}>
          Tutor assignments
        </button>
        <button type="button" className="btn portal-tab" aria-pressed={sectionTab === 'registrations'} onClick={() => setSectionTab('registrations')}>
          Registrations &amp; enrollment
        </button>
        <button type="button" className="btn portal-tab" aria-pressed={sectionTab === 'offerings'} onClick={() => setSectionTab('offerings')}>
          Active course groups
        </button>
        {divisionTab === 'UNI' && (
          <button type="button" className="btn portal-tab" aria-pressed={sectionTab === 'semester-rollover'} onClick={() => setSectionTab('semester-rollover')}>
            Semester rollover
          </button>
        )}
        <button type="button" className="btn portal-tab" aria-pressed={sectionTab === 'upcoming'} onClick={() => setSectionTab('upcoming')}>
          + Future Academic Pages
        </button>
      </div>

      {sectionTab === 'assignments' && (
        <div className="portal-student-list">
          <article className="portal-card">
            <h3 className="portal-section-title">Tutor responsibility by {divisionTab === 'HS' ? 'grade' : 'study level'} and subject</h3>
            <p className="portal-muted">
              Choose the tutor responsible for each learning group. These demo changes are held in memory only and reset on refresh.
            </p>
            {assignmentLevels.map((level) => (
              <section className="academic-assignment-level" key={level} aria-labelledby={`assignment-${divisionTab}-${level}`}>
                <h4 id={`assignment-${divisionTab}-${level}`}>{level}</h4>
                <div className="academic-assignment-grid">
                  {SUBJECTS[divisionTab].map((subject) => {
                    const assignment = opsData.tutorAssignments.find((item) =>
                      item.division === divisionTab &&
                      item.gradeOrYear === level &&
                      item.subject === subject
                    );
                    return (
                      <label className="academic-assignment-field" key={`${level}-${subject}`}>
                        <span>{subject}</span>
                        <select
                          aria-label={`${level} ${subject} tutor`}
                          value={assignment?.tutorId || ''}
                          onChange={(event) => {
                            const tutor = assignmentTutors.find((item) => item.id === event.target.value);
                            onSetTutorAssignment({
                              division: divisionTab,
                              gradeOrYear: level,
                              subject,
                              tutorId: tutor?.id || '',
                              tutorName: tutor?.name || '',
                            });
                          }}
                        >
                          <option value="">Unassigned</option>
                          {assignmentTutors.map((tutor) => (
                            <option key={tutor.id} value={tutor.id}>{tutor.name} · {tutor.subject}</option>
                          ))}
                        </select>
                      </label>
                    );
                  })}
                </div>
              </section>
            ))}
            {assignmentTutors.length === 0 && (
              <p className="portal-form-error">There are no tutor accounts for this division yet.</p>
            )}
          </article>
        </div>
      )}

      {sectionTab === 'registrations' && (
        <RegistrationEnrollmentPanel
          registrations={registrations}
          onEnroll={onShiftToEnrolled}
          onRetryEnrollment={onRetryEnrollment}
          onReplaceSubject={onReplaceSubject}
        />
      )}

      {sectionTab === 'offerings' && (
        <>
          {showCourseOfferingManager && <CourseOfferingManager />}
          <CourseGroupManager tutors={tutors} division={divisionTab} />
        </>
      )}

      {sectionTab === 'semester-rollover' && divisionTab === 'UNI' && (
        <div className="portal-student-list">
          <article className="portal-card">
            <h3 className="portal-section-title">University Semester 1 rollover</h3>
            <p className="portal-muted">
              Review eligible Semester 1 registrations before rollover. The system completes only University S1 assignments, leaves Full-Year and High School enrollments active, and sends single-use Semester 2 renewal links.
            </p>
            {rolloverError && <p className="portal-form-error" role="alert">{rolloverError}</p>}
            {(rolloverPreviewError || (!validRolloverYear && 'Enter a valid academic year to preview rollover eligibility.')) && (
              <p className="portal-form-error" role="alert">
                {rolloverPreviewError || 'Enter a valid academic year to preview rollover eligibility.'}
              </p>
            )}
            {rolloverPreviewPending ? (
              <p className="portal-muted" role="status">Loading rollover preview…</p>
            ) : currentRolloverPreview && (
              <div className="portal-card" aria-label="Semester rollover preview">
                <h4>Rollover preview · {currentRolloverPreview.academicYear}</h4>
                <p>{currentRolloverPreview.eligibleS1Enrollments.length} University S1 registration(s) will be invited to renew.</p>
                <p>{currentRolloverPreview.continuingUniversityFullYearEnrollments.length} University Full-Year registration(s) remain active.</p>
                <p>{currentRolloverPreview.continuingHighSchoolFullYearEnrollments.length} High School Full-Year registration(s) remain active.</p>
                {currentRolloverPreview.eligibleS1Enrollments.length > 0 && (
                  <ul>
                    {currentRolloverPreview.eligibleS1Enrollments.map((entry) => (
                      <li key={entry.registrationId}>
                        {entry.studentName} · {entry.subjects.join(', ')}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
            {rolloverResult && (
              <p className="portal-form-message" role="status">
                Academic year {rolloverResult.academicYear}: {rolloverResult.completedAssignments} assignment(s) completed across {rolloverResult.affectedRegistrations} registration(s). {rolloverResult.renewalEmailsQueued} renewal email(s) queued.
              </p>
            )}
            <form className="tutor-date-form" onSubmit={handleSemesterRollover}>
              <label className="form-field">
                <span>Academic year</span>
                <input
                  type="number"
                  required
                  min="2000"
                  max="9999"
                  value={rolloverYear}
                  onChange={(event) => {
                    setRolloverPreviewError('');
                    setRolloverYear(event.target.value);
                  }}
                />
              </label>
              <button type="submit" className="btn btn-purple" disabled={rolloverPending}>
                {rolloverPending ? 'Processing rollover…' : 'Roll over and send renewal links'}
              </button>
            </form>
          </article>
        </div>
      )}

      {sectionTab === 'timetable' && (
        <div className="portal-student-list">
          <article className="portal-card">
            <h3 className="portal-section-title">Tutor availability · {divisionTab === 'HS' ? 'High School' : 'University'}</h3>
            <p className="portal-muted">Weekly availability submitted by tutors, Monday–Sunday, 08:00–22:00.</p>
            {filteredAvailability.length === 0 ? (
              <p className="portal-muted">Tutors have not added availability for this division yet.</p>
            ) : (
              <div className="academic-head-availability-grid">
                <TutorAvailabilityGrid
                  tutor={{ id: 'academic-head', name: 'Academic Head', division: divisionTab, subject: '' }}
                  availability={filteredAvailability}
                  readOnly
                />
              </div>
            )}
            <h3 className="portal-section-title">Tutor group schedules · {divisionTab === 'HS' ? 'High School' : 'University'}</h3>
            {tutorGroupsLoading ? (
              <p className="portal-muted" role="status">Loading tutor group schedules…</p>
            ) : tutorGroupsError ? (
              <p className="portal-form-error" role="alert">{tutorGroupsError}</p>
            ) : filteredTutorGroups.length === 0 ? (
              <p className="portal-muted">There are no active tutor group schedules for this division.</p>
            ) : (
              <div className="portal-timetable-scroll">
                <table className="portal-timetable">
                  <thead>
                    <tr>
                      <th scope="col">Level</th>
                      <th scope="col">Subject / module</th>
                      <th scope="col">Academic year / term</th>
                      <th scope="col">Group</th>
                      <th scope="col">Tutor</th>
                      <th scope="col">Weekly sessions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredTutorGroups.map((group) => (
                      <tr key={group.id}>
                        <th scope="row">{group.gradeOrYear}</th>
                        <td>{group.subject}</td>
                        <td>{getAcademicTermLabel(group.term)} · {group.academicYear}</td>
                        <td>{group.tier}</td>
                        <td>{group.tutorName}</td>
                        <td>{group.schedule.map((slot) =>
                          `${slot.day} ${slot.startTime}–${slot.endTime}`
                        ).join(' · ')}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </article>

          {filteredPromoDays.length > 0 && (
            <article className="portal-card">
              <h3 className="portal-section-title">Approved free promo classes</h3>
              {filteredPromoDays.map((promo) => (
                <p className="portal-muted" key={promo.id}>
                  {promo.date} · {promo.startTime}–{promo.endTime} · {promo.subject} · {promo.tutorName} ·{' '}
                  <a href={promo.meetLink} target="_blank" rel="noreferrer">Join Google Meet</a>
                </p>
              ))}
            </article>
          )}

          {filteredPromotions.length > 0 && (
            <article className="portal-card">
              <h3 className="portal-section-title">Tutor class promotions</h3>
              {filteredPromotions.map((promo) => (
                <p className="portal-muted" key={promo.id}>
                  {promo.tutorName} · {promo.subject} · R{Number(promo.price).toFixed(2)} · {promo.status}
                </p>
              ))}
            </article>
          )}

          <div className="portal-student-list">
            <h3 className="portal-section-title">Scheduled lessons and live links</h3>
            {filteredResources.map((res) => (
              <article key={res.id} className="portal-card portal-student-card">
                <div>
                  <span className={`badge ${res.clashFlag ? 'badge-registered' : 'badge-enrolled'}`}>
                    {res.clashFlag ? 'Clash Flagged' : 'Schedule Clear'}
                  </span>
                  <h3>{res.subject} · {res.tutorName}</h3>
                  <p className="portal-muted">{res.gradeOrYear ? `${res.gradeOrYear} · ` : ''}Timetable: {res.timetable} · {res.materialsStatus}</p>
                </div>
                <div className="tutor-action-group">
                  <a href={res.meetLink} target="_blank" rel="noreferrer" className="btn btn-purple">
                    Join Live Stream <ExternalLink size={15} />
                  </a>
                  <button type="button" className="btn portal-quiet-button" onClick={() => onToggleScheduleClash(res.id)}>
                    <AlertTriangle size={15} /> {res.clashFlag ? 'Resolve Clash' : 'Flag Clash'}
                  </button>
                </div>
              </article>
            ))}
          </div>

          <article className="portal-card">
            <h3 className="portal-section-title">Tutor PDF resources</h3>
            {fileError && <p className="portal-form-error" role="alert">{fileError}</p>}
            {filteredFiles.length === 0 ? (
              <p className="portal-muted">No PDFs have been uploaded for this division.</p>
            ) : filteredFiles.map((file) => (
              <div className="portal-file-row" key={file.id}>
                <span>{file.fileName} · {file.tutorName} · {file.subject}</span>
                <button
                  type="button"
                  className="btn portal-quiet-button"
                  onClick={async () => {
                    try {
                      const fileUrl = URL.createObjectURL(file.file);
                      const downloadLink = document.createElement('a');
                      downloadLink.href = fileUrl;
                      downloadLink.download = file.fileName;
                      downloadLink.click();
                      window.setTimeout(() => URL.revokeObjectURL(fileUrl), 1000);
                      setFileError('');
                    } catch {
                      setFileError('This PDF is no longer available. Demo files are cleared when the session ends.');
                    }
                  }}
                >
                  <Download size={15} /> Download
                </button>
              </div>
            ))}
          </article>
        </div>
      )}

      {sectionTab === 'applications' && (
        <TutorApplicationReview
          applications={savedApplications}
          loading={applicationsLoading}
          error={applicationsError}
          reviewingApplicationId={reviewingApplicationId}
          onRefresh={refreshApplications}
          onReview={handleReviewApplication}
          onSendOnboarding={handleSendOnboarding}
          allowOnboardingOverride={allowOnboardingOverride}
          onScheduleInterview={handleScheduleInterview}
          onCompleteInterview={handleCompleteInterview}
        />
      )}

      {sectionTab === 'interview-links' && <TutorInterviewMeetingLinkManager />}

      {sectionTab === 'upcoming' && (
        <div className="portal-card">
          <h3 className="portal-section-title" style={{ fontSize: '1.1rem' }}>Reserved Space — Tutor Application Form &amp; Resource Vault</h3>
          <p className="portal-muted">Space reserved for the public Tutor Application form and slide/notes upload manager.</p>
        </div>
      )}
    </section>
  );
}