export const TUTOR_DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
export const TUTOR_TIME_SLOTS = Array.from({ length: 28 }, (_, index) => {
  const totalMinutes = 8 * 60 + index * 30;
  return `${String(Math.floor(totalMinutes / 60)).padStart(2, '0')}:${String(totalMinutes % 60).padStart(2, '0')}`;
});

export function registrationMatchesTutor(registration, tutor) {
  if (registration.enrollmentAssignments?.length) {
    return registration.enrollmentAssignments.some((assignment) =>
      assignment.tutorId === tutor.id && assignment.status !== 'Completed'
    );
  }
  return registration.division === tutor.division &&
    registration.subjects?.some((subject) =>
      typeof subject === 'string' &&
      (subject === tutor.subject || subject.startsWith(`${tutor.subject} `))
    );
}

function registrationMatchesAssignedLevel(registration, assignments) {
  if (!assignments.length) return true;
  return assignments.some((assignment) =>
    assignment.gradeOrYear === registration.gradeOrYear ||
    (assignment.division === 'UNI' &&
      assignment.gradeOrYear === 'First Year' &&
      /^(first.year|semester)/i.test(registration.gradeOrYear || ''))
  );
}

export function getTutorRoster(registrations, tutor, tutorAssignments = []) {
  const subjectAssignments = tutorAssignments.filter((assignment) =>
    assignment.division === tutor.division && assignment.subject === tutor.subject
  );
  const assignedLevels = subjectAssignments.filter((assignment) => assignment.tutorId === tutor.id);
  const hasSubjectAssignments = subjectAssignments.length > 0;

  return registrations.filter((registration) => {
    const hasEnrollmentAssignments = registration.enrollmentAssignments?.length > 0;
    return registration.status === 'Enrolled' &&
      registrationMatchesTutor(registration, tutor) &&
      (hasEnrollmentAssignments ||
        !hasSubjectAssignments ||
        (assignedLevels.length > 0 && registrationMatchesAssignedLevel(registration, assignedLevels)));
  });
}

export function getTutorMonthlyShare(registrations, tutor, companyCommissionPercent, tutorAssignments = []) {
  const commissionRate = (100 - Number(companyCommissionPercent)) / 100;
  return getTutorRoster(registrations, tutor, tutorAssignments).reduce((total, student) => {
    const subjectCount = student.subjects?.length ?? 0;
    const monthlyTotal = Number(student.totalAmount);
    if (subjectCount === 0 || !Number.isFinite(monthlyTotal)) return total;
    const assignedSubjectCount = student.enrollmentAssignments?.length
      ? student.enrollmentAssignments.filter((assignment) =>
        assignment.tutorId === tutor.id && assignment.status !== 'Completed'
      ).length
      : Math.max(1, student.subjects.filter((subject) =>
        subject === tutor.subject || subject.startsWith(`${tutor.subject} `)
      ).length);
    return total + (monthlyTotal / subjectCount) * assignedSubjectCount * commissionRate;
  }, 0);
}

export function getTutorScheduledSlots(resources, tutor) {
  const dayIndexes = new Map(TUTOR_DAYS.map((day, index) => [day.slice(0, 3).toLowerCase(), index]));
  return resources
    .filter((resource) => resource.tutorName === tutor.name &&
      resource.division === tutor.division &&
      resource.subject === tutor.subject &&
      typeof resource.timetable === 'string')
    .flatMap((resource) => {
      const match = resource.timetable.match(/^(.+?)\s*[•·]\s*(\d{1,2}:\d{2})\s*[–-]\s*(\d{1,2}:\d{2})$/);
      if (!match) return [];
      return match[1].split(/\s*&\s*|,\s*/).flatMap((dayName) => {
        const day = dayIndexes.get(dayName.trim().slice(0, 3).toLowerCase());
        return day == null ? [] : [{
          day,
          startTime: match[2].padStart(5, '0'),
          endTime: match[3].padStart(5, '0'),
          subject: resource.subject,
          meetLink: resource.meetLink,
        }];
      });
    });
}

export function getMonthPeriod(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

export function getMonthLabel(period) {
  const [year, month] = period.split('-').map(Number);
  return new Date(year, month - 1, 1).toLocaleDateString('en-ZA', {
    month: 'long',
    year: 'numeric',
  });
}
