export const TUTOR_DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
export const TUTOR_SESSION_LIMIT_PER_MONTH = 8;
export const TUTOR_TIME_SLOTS = Array.from({ length: 28 }, (_, index) => {
  const totalMinutes = 8 * 60 + index * 30;
  return `${String(Math.floor(totalMinutes / 60)).padStart(2, '0')}:${String(totalMinutes % 60).padStart(2, '0')}`;
});

export function registrationMatchesTutor(registration, tutor) {
  return registration.enrollmentAssignments?.some((assignment) =>
    assignment.tutorId === tutor.id && assignment.status !== 'Completed'
  ) ?? false;
}

export function getTutorRoster(registrations, tutor) {
  return registrations.filter((registration) =>
    registration.status === 'Enrolled' &&
    registrationMatchesTutor(registration, tutor)
  );
}

export function getTutorMonthlyShare(registrations, tutor) {
  return getTutorRoster(registrations, tutor).reduce((total, student) => {
    if (Number.isFinite(Number(student.tutorEstimatedMonthlyShare))) {
      return total + Number(student.tutorEstimatedMonthlyShare);
    }
    return total;
  }, 0);
}

export function getVerifiedTutorMonthlyPayout(
  registrations,
  tutor,
  companyCommissionPercent,
  sessionLogs,
  period
) {
  const monthlyShareByGroup = new Map();

  registrations
    .filter((registration) => registration.status === 'Enrolled')
    .forEach((registration) => {
      const subjectCount = registration.subjects?.length ?? 0;
      const monthlyTotal = Number(registration.totalAmount);
      if (subjectCount === 0 || !Number.isFinite(monthlyTotal)) return;

      const appliedCommissionPercent = Number.isFinite(Number(registration.appliedCompanyCommissionPercent))
        ? Number(registration.appliedCompanyCommissionPercent)
        : Number(companyCommissionPercent);
      const sharePerAssignment = monthlyTotal / subjectCount * (100 - appliedCommissionPercent) / 100;
      (registration.enrollmentAssignments || [])
        .filter((assignment) =>
          assignment.tutorId === tutor.id && assignment.status === 'Active'
        )
        .forEach((assignment) => {
          monthlyShareByGroup.set(
            assignment.tutorGroupId,
            (monthlyShareByGroup.get(assignment.tutorGroupId) || 0) + sharePerAssignment
          );
        });
    });

  const logsByGroup = new Map();
  sessionLogs
    .filter((log) =>
      log.tutorId === tutor.id &&
      log.sessionDate?.slice(0, 7) === period &&
      monthlyShareByGroup.has(log.tutorGroupId)
    )
    .forEach((log) => {
      const counts = logsByGroup.get(log.tutorGroupId) || { logged: 0, payable: 0 };
      counts.logged += 1;
      if (log.status === 'Held' && log.isVerified) counts.payable += 1;
      logsByGroup.set(log.tutorGroupId, counts);
    });

  let amount = 0;
  let loggedClasses = 0;
  let payableClasses = 0;
  monthlyShareByGroup.forEach((monthlyShare, groupId) => {
    const counts = logsByGroup.get(groupId) || { logged: 0, payable: 0 };
    const payableForGroup = Math.min(counts.payable, TUTOR_SESSION_LIMIT_PER_MONTH);
    loggedClasses += counts.logged;
    payableClasses += payableForGroup;
    amount += monthlyShare * payableForGroup / TUTOR_SESSION_LIMIT_PER_MONTH;
  });

  return {
    amount: Number(amount.toFixed(2)),
    loggedClasses,
    payableClasses,
    groupBreakdown: [...monthlyShareByGroup.keys()],
  };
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
