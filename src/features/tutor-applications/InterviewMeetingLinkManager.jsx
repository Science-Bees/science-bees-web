import { PageHeader } from '@shared/ui';
import SharedMeetingRoomsManager from '@entities/meeting-room';

export default function InterviewMeetingLinkManager() {
  return (
    <>
      <PageHeader
        eyebrow="Academic recruitment"
        title="Shared meeting rooms"
        titleAs="h2"
        description="Manage the shared rooms available for tutor interviews and classes."
      />
      <SharedMeetingRoomsManager />
    </>
  );
}
