import { useCallback, useEffect, useState } from 'react';
import {
  completeTutorInterview,
  getTutorApplications,
  resendTutorInterviewInvitation,
  scheduleTutorInterview,
  sendTutorOnboardingLink,
  updateTutorApplicationStatus,
} from '@entities/tutor-application';
import { createTutorAssessmentAssignment } from '@entities/tutor-assessment';
import TutorApplicationReview from './TutorApplicationReview.jsx';
import TutorAssessmentWorkspace from './TutorAssessmentWorkspace.jsx';
import InterviewMeetingLinkManager from './InterviewMeetingLinkManager.jsx';
import TutorInterviewSchedulingPage from './TutorInterviewSchedulingPage.jsx';
import styles from './TutorApplications.module.css';

function adaptApplication(application) {
  const courseOfferings = application.courseOfferings || [];
  const isApproved = application.status?.toLowerCase() === 'approved';
  const approvedCourseOfferings = application.approvedCourseOfferings || [];
  const displayedOfferings = isApproved && approvedCourseOfferings.length
    ? approvedCourseOfferings
    : courseOfferings;
  return {
    ...application,
    applicantName: `${application.firstName} ${application.surname}`.trim(),
    qualification: application.occupation,
    submittedAt: application.submittedAtUtc,
    courseOfferings,
    approvedCourseOfferings,
    assignedTutorGroups: application.assignedTutorGroups || [],
    subjects: displayedOfferings.length
      ? displayedOfferings.map(({ name, gradeOrLevel, code }) => (
        `${code ? `${code} · ` : ''}${name}${gradeOrLevel ? ` · ${gradeOrLevel}` : ''}`
      ))
      : application.subjects || [],
    cv: application.hasCv
      ? { fileName: 'Tutor application CV', sizeBytes: 0 }
      : null,
    interviewAt: application.interviewAtUtc,
    interviewEndsAt: application.interviewEndsAtUtc,
    interviewCompletedAt: application.interviewCompletedAtUtc,
    interviewInvitationStatus: application.interviewInvitationStatus,
    interviewInvitationSentAtUtc: application.interviewInvitationSentAtUtc,
    interviewInvitationError: application.interviewInvitationError,
    interviewReminderSentAt: application.interviewReminderSentAtUtc,
  };
}

function getLoadErrorMessage(error) {
  if (error.status === 401) return 'Your team session has expired. Sign in again.';
  if (error.status === 403) return 'Your account is not permitted to review tutor applications.';
  return error.message || 'Tutor applications could not be loaded.';
}

export default function TutorApplications({ currentTeamUser, activeView }) {
  const [applications, setApplications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [reviewingApplicationId, setReviewingApplicationId] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    getTutorApplications({ signal: controller.signal })
      .then((result) => {
        if (!Array.isArray(result)) {
          throw new Error('The API returned an invalid tutor-application response.');
        }
        setApplications(result.map(adaptApplication));
        setLoadError('');
      })
      .catch((error) => {
        if (!controller.signal.aborted) setLoadError(getLoadErrorMessage(error));
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [refreshKey]);

  useEffect(() => {
    if (!applications.some((application) => application.interviewInvitationStatus === 'Pending')) {
      return undefined;
    }

    const timer = window.setInterval(() => {
      setRefreshKey((current) => current + 1);
    }, 5000);
    return () => window.clearInterval(timer);
  }, [applications]);

  const refreshApplications = useCallback(() => {
    setLoading(true);
    setLoadError('');
    setRefreshKey((current) => current + 1);
  }, []);

  const withReviewLock = async (applicationId, operation) => {
    setReviewingApplicationId(applicationId);
    try {
      return await operation();
    } finally {
      setReviewingApplicationId('');
    }
  };

  const handleReview = (applicationId, status, reviewPath, overrideOnboarding) => {
    const application = applications.find((item) => item.id === applicationId);
    return withReviewLock(applicationId, async () => {
      try {
        const result = await updateTutorApplicationStatus(
          applicationId,
          status,
          reviewPath,
          overrideOnboarding
        );
        const updatedApplication = {
          ...application,
          status: result.status,
          reviewPath: result.reviewPath,
          onboardingStatus: result.onboardingStatus,
        };
        setApplications((current) => current.map((item) => (
          item.id === applicationId ? updatedApplication : item
        )));
        refreshApplications();
        return {
          application: updatedApplication,
          emailSent: result.emailSent,
          emailQueued: result.emailQueued,
          emailError: result.deliveryWarning,
          accountProvisioned: result.accountProvisioned,
        };
      } catch (error) {
        if (error.details === 'timeout') refreshApplications();
        throw error;
      }
    });
  };

  const handleIssueAssessment = (applicationId, request) => withReviewLock(
    applicationId,
    async () => {
      try {
        const result = await createTutorAssessmentAssignment({
          applicationId,
          questions: request.questions,
          timeLimitMinutes: request.timeLimitMinutes,
        });
        refreshApplications();
        return result;
      } catch (error) {
        if (error.details === 'timeout') refreshApplications();
        throw error;
      }
    }
  );

  const handleSendOnboarding = (applicationId, courseOfferingIds) => {
    const application = applications.find((item) => item.id === applicationId);
    return withReviewLock(applicationId, async () => {
      const result = await sendTutorOnboardingLink(applicationId, courseOfferingIds);
      refreshApplications();
      return {
        application: {
          ...application,
          onboardingStatus: result.emailSent
            ? 'PendingSubmission'
            : application?.onboardingStatus,
        },
        emailSent: result.emailSent,
        emailError: result.deliveryWarning,
      };
    });
  };

  const handleScheduleInterview = (applicationId, interviewAtUtc) => {
    const application = applications.find((item) => item.id === applicationId);
    return withReviewLock(applicationId, async () => {
      try {
        const result = await scheduleTutorInterview(applicationId, interviewAtUtc);
        refreshApplications();
        return {
          application: {
            ...application,
            status: result.status,
            reviewPath: result.reviewPath,
            interviewAt: result.interviewAtUtc,
            interviewEndsAt: result.interviewEndsAtUtc,
            interviewMeetingLinkUrl: result.interviewMeetingLinkUrl,
            interviewInvitationStatus: result.interviewInvitationStatus,
            interviewInvitationSentAtUtc: result.interviewInvitationSentAtUtc,
            interviewInvitationError: result.interviewInvitationError,
          },
          emailSent: result.emailSent,
          emailError: result.deliveryWarning,
          notificationWarning: result.notificationWarning,
        };
      } catch (error) {
        if (error.details !== 'timeout') throw error;

        refreshApplications();
        return {
          processing: true,
          application: {
            ...application,
            status: 'Interview Scheduled',
            reviewPath: 'Interview',
            interviewAt: interviewAtUtc,
            interviewInvitationStatus: 'Pending',
            interviewInvitationSentAtUtc: null,
            interviewInvitationError: null,
          },
        };
      }
    });
  };

  const handleResendInterviewInvitation = (applicationId) => withReviewLock(
    applicationId,
    async () => {
      try {
        const result = await resendTutorInterviewInvitation(applicationId);
        refreshApplications();
        return {
          emailSent: result.emailSent,
          emailError: result.deliveryWarning,
          application: {
            interviewAt: result.interviewAtUtc,
            interviewMeetingLinkUrl: result.interviewMeetingLinkUrl,
            interviewInvitationStatus: result.interviewInvitationStatus,
            interviewInvitationSentAtUtc: result.interviewInvitationSentAtUtc,
            interviewInvitationError: result.interviewInvitationError,
          },
          notificationWarning: result.notificationWarning,
        };
      } catch (error) {
        if (error.details !== 'timeout') throw error;

        refreshApplications();
        return {
          processing: true,
          application: { interviewInvitationStatus: 'Pending' },
        };
      }
    }
  );

  const handleCompleteInterview = (applicationId) => {
    const application = applications.find((item) => item.id === applicationId);
    return withReviewLock(applicationId, async () => {
      const result = await completeTutorInterview(applicationId);
      refreshApplications();
      return {
        ...application,
        status: result.status,
        reviewPath: result.reviewPath,
        interviewCompletedAt: result.interviewCompletedAtUtc,
        notificationWarning: result.notificationWarning,
      };
    });
  };

  return (
    <section className={styles.workspace} aria-label="Tutor recruitment workspace">
      {activeView === 'tutor-interview-rooms' ? (
        <InterviewMeetingLinkManager />
      ) : activeView === 'tutor-assessments' ? (
        <TutorAssessmentWorkspace
          applications={applications}
          loading={loading}
          error={loadError}
          reviewingApplicationId={reviewingApplicationId}
          refreshSignal={refreshKey}
          onRefresh={refreshApplications}
          onIssueAssessment={handleIssueAssessment}
          onReviewed={refreshApplications}
        />
      ) : activeView === 'tutor-interview-scheduling' ? (
        <TutorInterviewSchedulingPage
          applications={applications}
          loading={loading}
          error={loadError}
          reviewingApplicationId={reviewingApplicationId}
          onRefresh={refreshApplications}
          onScheduleInterview={handleScheduleInterview}
          onResendInterviewInvitation={handleResendInterviewInvitation}
          onCompleteInterview={handleCompleteInterview}
        />
      ) : (
        <TutorApplicationReview
          applications={applications}
          loading={loading}
          error={loadError}
          reviewingApplicationId={reviewingApplicationId}
          onRefresh={refreshApplications}
          onReview={handleReview}
          onSendOnboarding={handleSendOnboarding}
          allowOnboardingOverride={currentTeamUser?.role === 'supa_director'}
        />
      )}
    </section>
  );
}
